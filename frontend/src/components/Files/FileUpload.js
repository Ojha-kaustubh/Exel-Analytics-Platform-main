import React, { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { useNavigate } from "react-router-dom";
import { filesAPI } from "../../services/api";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle,
  AlertCircle,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

const FileUpload = () => {
  const [uploadedFile, setUploadedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const navigate = useNavigate();

  const onDrop = useCallback(async (acceptedFiles) => {
    if (acceptedFiles.length === 0) return;

    const file = acceptedFiles[0];

    // Validate file type
    const validTypes = [
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/octet-stream",
    ];

    const isValidType =
      validTypes.includes(file.type) ||
      file.name.endsWith(".xls") ||
      file.name.endsWith(".xlsx");

    if (!isValidType) {
      toast.error("Please upload a valid Excel file (.xls or .xlsx)");
      return;
    }

    // Validate file size (10MB limit)
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size must be less than 10MB");
      return;
    }

    await handleUpload(file);
  }, []);

  const { getRootProps, getInputProps, isDragActive, isDragReject } =
    useDropzone({
      onDrop,
      accept: {
        "application/vnd.ms-excel": [".xls"],
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [
          ".xlsx",
        ],
        "application/octet-stream": [".xls", ".xlsx"],
      },
      multiple: false,
      maxSize: 10 * 1024 * 1024, // 10MB
    });

  const handleUpload = async (file) => {
    setIsUploading(true);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append("excelFile", file);

      // Simulate upload progress
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 200);

      const response = await filesAPI.upload(formData);

      clearInterval(progressInterval);
      setUploadProgress(100);

      setUploadedFile(response.data.file);
      toast.success("File uploaded successfully!");

      // Navigate to file details after a short delay
      setTimeout(() => {
        navigate("/files");
      }, 1500);
    } catch (error) {
      console.error("Upload error:", error);
      toast.error(error.response?.data?.message || "Upload failed");
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const getFileIcon = (fileName) => {
    if (fileName.endsWith(".xlsx")) {
      return <FileSpreadsheet className="h-8 w-8 text-green-500" />;
    }
    return <FileSpreadsheet className="h-8 w-8 text-blue-500" />;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Upload Excel File
        </h1>
        <p className="text-gray-600">
          Upload your Excel files (.xls or .xlsx) to start analyzing data and
          creating charts
        </p>
      </div>

      {/* Upload Area */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-colors ${
            isDragActive
              ? "border-primary-400 bg-primary-50"
              : isDragReject
              ? "border-red-400 bg-red-50"
              : "border-gray-300 hover:border-primary-400 hover:bg-primary-50"
          }`}
        >
          <input {...getInputProps()} />

          {isDragActive ? (
            <div className="space-y-4">
              <Upload className="h-16 w-16 text-primary-500 mx-auto" />
              <p className="text-lg font-medium text-primary-700">
                Drop your Excel file here
              </p>
            </div>
          ) : isDragReject ? (
            <div className="space-y-4">
              <AlertCircle className="h-16 w-16 text-red-500 mx-auto" />
              <p className="text-lg font-medium text-red-700">
                Invalid file type. Please upload an Excel file.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <Upload className="h-16 w-16 text-gray-400 mx-auto" />
              <p className="text-lg font-medium text-gray-700">
                Drag & drop your Excel file here
              </p>
              <p className="text-gray-500">or click to browse</p>
              <p className="text-sm text-gray-400">
                Supports .xls and .xlsx files up to 10MB
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Upload Progress */}
      {isUploading && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">
                Uploading...
              </h3>
              <span className="text-sm text-gray-500">{uploadProgress}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              ></div>
            </div>
            <p className="text-sm text-gray-600">
              Please wait while we process your file...
            </p>
          </div>
        </div>
      )}

      {/* Upload Success */}
      {uploadedFile && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-start space-x-3">
            <CheckCircle className="h-6 w-6 text-green-500 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-lg font-medium text-green-900 mb-2">
                File uploaded successfully!
              </h3>
              <div className="bg-white rounded-lg p-4 border border-green-200">
                <div className="flex items-center space-x-3">
                  {getFileIcon(uploadedFile.originalName)}
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">
                      {uploadedFile.originalName}
                    </p>
                    <p className="text-sm text-gray-500">
                      {uploadedFile.rowCount} rows •{" "}
                      {uploadedFile.columns.length} columns
                    </p>
                    <p className="text-sm text-gray-500">
                      Processed in {uploadedFile.processingTime}ms
                    </p>
                  </div>
                </div>

                {uploadedFile.columns.length > 0 && (
                  <div className="mt-4">
                    <p className="text-sm font-medium text-gray-700 mb-2">
                      Detected columns:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {uploadedFile.columns.map((column, index) => (
                        <span
                          key={index}
                          className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                        >
                          {column.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* File Requirements */}
      <div className="bg-gray-50 rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">
          File Requirements
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span>Excel files (.xls, .xlsx)</span>
            </div>
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span>Maximum file size: 10MB</span>
            </div>
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span>First row should contain headers</span>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span>Data should start from second row</span>
            </div>
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span>Supported data types: text, numbers, dates</span>
            </div>
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span>Multiple sheets supported</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tips */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h3 className="text-lg font-medium text-blue-900 mb-3">
          💡 Upload Tips
        </h3>
        <ul className="space-y-2 text-sm text-blue-800">
          <li>• Ensure your first row contains clear column headers</li>
          <li>• Remove any empty rows at the top of your spreadsheet</li>
          <li>• Use consistent formatting for dates and numbers</li>
          <li>• Avoid merged cells as they can cause parsing issues</li>
          <li>• For large datasets, consider splitting into smaller files</li>
        </ul>
      </div>
    </div>
  );
};

export default FileUpload;
