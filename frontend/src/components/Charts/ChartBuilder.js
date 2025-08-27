import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { filesAPI, chartsAPI } from "../../services/api";
import { BarChart, LineChart, PieChart, ScatterChart } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Text } from "@react-three/drei";
import { BarChart3, Settings, Save, Eye, Download } from "lucide-react";
import toast from "react-hot-toast";

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const ChartBuilder = () => {
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileData, setFileData] = useState(null);
  const [chartConfig, setChartConfig] = useState({
    name: "",
    description: "",
    chartType: "bar",
    xAxis: { column: "", label: "", dataType: "" },
    yAxis: { column: "", label: "", dataType: "" },
    datasets: [],
    options: {
      title: "",
      legend: true,
      gridLines: true,
      responsive: true,
      maintainAspectRatio: false,
    },
  });
  const [previewData, setPreviewData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    fetchFiles();
  }, []);

  useEffect(() => {
    if (selectedFile) {
      fetchFileData(selectedFile);
    }
  }, [selectedFile]);

  const fetchFiles = async () => {
    try {
      const response = await filesAPI.getAll();
      setFiles(response.data.files);
    } catch (error) {
      console.error("Failed to fetch files:", error);
      toast.error("Failed to fetch files");
    }
  };

  const fetchFileData = async (fileId) => {
    try {
      const response = await filesAPI.getData(fileId);
      setFileData(response.data);
    } catch (error) {
      console.error("Failed to fetch file data:", error);
      toast.error("Failed to fetch file data");
    }
  };

  const handleFileChange = (fileId) => {
    const file = files.find((f) => f._id === fileId);
    setSelectedFile(fileId);
    setChartConfig((prev) => ({
      ...prev,
      xAxis: { column: "", label: "", dataType: "" },
      yAxis: { column: "", label: "", dataType: "" },
      datasets: [],
    }));
  };

  const handleChartTypeChange = (type) => {
    setChartConfig((prev) => ({ ...prev, chartType: type }));
  };

  const handleAxisChange = (axis, field, value) => {
    setChartConfig((prev) => ({
      ...prev,
      [axis]: { ...prev[axis], [field]: value },
    }));
  };

  const addDataset = () => {
    if (!chartConfig.xAxis.column || !chartConfig.yAxis.column) {
      toast.error("Please select X and Y axis columns first");
      return;
    }

    const newDataset = {
      column: chartConfig.yAxis.column,
      label: chartConfig.yAxis.label || chartConfig.yAxis.column,
      color: getRandomColor(),
      dataType: chartConfig.yAxis.dataType,
    };

    setChartConfig((prev) => ({
      ...prev,
      datasets: [...prev.datasets, newDataset],
    }));
  };

  const removeDataset = (index) => {
    setChartConfig((prev) => ({
      ...prev,
      datasets: prev.datasets.filter((_, i) => i !== index),
    }));
  };

  const getRandomColor = () => {
    const colors = [
      "#FF6384",
      "#36A2EB",
      "#FFCE56",
      "#4BC0C0",
      "#9966FF",
      "#FF9F40",
      "#FF6384",
      "#C9CBCF",
      "#4BC0C0",
      "#FF6384",
    ];
    return colors[Math.floor(Math.random() * colors.length)];
  };

  const generatePreview = () => {
    if (!fileData || !chartConfig.xAxis.column || !chartConfig.yAxis.column) {
      toast.error("Please select a file and configure axes");
      return;
    }

    try {
      const headers = fileData.data[0];
      const dataRows = fileData.data.slice(1);

      const xColumnIndex = headers.findIndex(
        (h) => h === chartConfig.xAxis.column
      );
      const yColumnIndex = headers.findIndex(
        (h) => h === chartConfig.yAxis.column
      );

      if (xColumnIndex === -1 || yColumnIndex === -1) {
        toast.error("Selected columns not found in data");
        return;
      }

      const labels = dataRows.map((row) => row[xColumnIndex] || "N/A");
      const data = dataRows.map((row) => {
        const value = row[yColumnIndex];
        return typeof value === "number" ? value : parseFloat(value) || 0;
      });

      const chartData = {
        labels,
        datasets: [
          {
            label: chartConfig.yAxis.label || chartConfig.yAxis.column,
            data,
            backgroundColor: getRandomColor(),
            borderColor: getRandomColor(),
            borderWidth: 1,
          },
        ],
      };

      setPreviewData(chartData);
    } catch (error) {
      console.error("Preview generation error:", error);
      toast.error("Failed to generate preview");
    }
  };

  const handleSave = async () => {
    if (!selectedFile || !chartConfig.name) {
      toast.error("Please provide a chart name and select a file");
      return;
    }

    setIsLoading(true);
    try {
      const chartData = {
        ...chartConfig,
        excelFileId: selectedFile,
      };

      await chartsAPI.create(chartData);
      toast.success("Chart created successfully!");
      navigate("/charts");
    } catch (error) {
      console.error("Chart creation error:", error);
      toast.error(error.response?.data?.message || "Failed to create chart");
    } finally {
      setIsLoading(false);
    }
  };

  const renderChartPreview = () => {
    if (!previewData) return null;

    const options = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: chartConfig.options.legend,
        },
        title: {
          display: !!chartConfig.options.title,
          text: chartConfig.options.title,
        },
      },
      scales: {
        x: {
          display: true,
          grid: {
            display: chartConfig.options.gridLines,
          },
        },
        y: {
          display: true,
          grid: {
            display: chartConfig.options.gridLines,
          },
        },
      },
    };

    switch (chartConfig.chartType) {
      case "bar":
        return <BarChart data={previewData} options={options} height={400} />;
      case "line":
        return <LineChart data={previewData} options={options} height={400} />;
      case "pie":
        return <PieChart data={previewData} options={options} height={400} />;
      case "scatter":
        return (
          <ScatterChart data={previewData} options={options} height={400} />
        );
      case "3d-column":
        return (
          <div className="h-96">
            <Canvas camera={{ position: [5, 5, 5] }}>
              <ambientLight intensity={0.5} />
              <pointLight position={[10, 10, 10]} />
              <OrbitControls />
              {previewData.labels.map((label, index) => (
                <group
                  key={index}
                  position={[index - previewData.labels.length / 2, 0, 0]}
                >
                  <mesh
                    position={[0, previewData.datasets[0].data[index] / 2, 0]}
                  >
                    <boxGeometry
                      args={[0.8, previewData.datasets[0].data[index], 0.8]}
                    />
                    <meshStandardMaterial
                      color={previewData.datasets[0].backgroundColor}
                    />
                  </mesh>
                  <Text
                    position={[0, -0.5, 0]}
                    fontSize={0.3}
                    color="black"
                    anchorX="center"
                    anchorY="middle"
                  >
                    {label}
                  </Text>
                </group>
              ))}
            </Canvas>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Create New Chart</h1>
          <p className="text-gray-600 mt-2">
            Build beautiful charts from your Excel data
          </p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={generatePreview}
            className="btn-secondary flex items-center"
          >
            <Eye className="h-4 w-4 mr-2" />
            Preview
          </button>
          <button
            onClick={handleSave}
            disabled={isLoading}
            className="btn-primary flex items-center"
          >
            {isLoading ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Save Chart
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Configuration Panel */}
        <div className="lg:col-span-1 space-y-6">
          {/* Basic Settings */}
          <div className="card">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Basic Settings
            </h3>
            <div className="space-y-4">
              <div>
                <label className="form-label">Chart Name</label>
                <input
                  type="text"
                  value={chartConfig.name}
                  onChange={(e) =>
                    setChartConfig((prev) => ({
                      ...prev,
                      name: e.target.value,
                    }))
                  }
                  className="input-field"
                  placeholder="Enter chart name"
                />
              </div>
              <div>
                <label className="form-label">Description</label>
                <textarea
                  value={chartConfig.description}
                  onChange={(e) =>
                    setChartConfig((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  className="input-field"
                  rows={3}
                  placeholder="Enter chart description"
                />
              </div>
            </div>
          </div>

          {/* File Selection */}
          <div className="card">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Select File
            </h3>
            <select
              value={selectedFile || ""}
              onChange={(e) => handleFileChange(e.target.value)}
              className="input-field"
            >
              <option value="">Choose a file...</option>
              {files.map((file) => (
                <option key={file._id} value={file._id}>
                  {file.originalName} ({file.rowCount} rows)
                </option>
              ))}
            </select>
          </div>

          {/* Chart Type */}
          <div className="card">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Chart Type
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {["bar", "line", "pie", "scatter", "3d-column"].map((type) => (
                <button
                  key={type}
                  onClick={() => handleChartTypeChange(type)}
                  className={`p-3 rounded-lg border-2 text-center transition-colors ${
                    chartConfig.chartType === type
                      ? "border-primary-500 bg-primary-50 text-primary-700"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <BarChart3 className="h-6 w-6 mx-auto mb-2" />
                  <span className="text-sm font-medium capitalize">{type}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Axis Configuration */}
          {selectedFile && fileData && (
            <div className="card">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Axis Configuration
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="form-label">X-Axis Column</label>
                  <select
                    value={chartConfig.xAxis.column}
                    onChange={(e) =>
                      handleAxisChange("xAxis", "column", e.target.value)
                    }
                    className="input-field"
                  >
                    <option value="">Select column...</option>
                    {fileData.columns.map((column) => (
                      <option key={column.name} value={column.name}>
                        {column.name} ({column.type})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label">Y-Axis Column</label>
                  <select
                    value={chartConfig.yAxis.column}
                    onChange={(e) =>
                      handleAxisChange("yAxis", "column", e.target.value)
                    }
                    className="input-field"
                  >
                    <option value="">Select column...</option>
                    {fileData.columns.map((column) => (
                      <option key={column.name} value={column.name}>
                        {column.name} ({column.type})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Chart Options */}
          <div className="card">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Chart Options
            </h3>
            <div className="space-y-4">
              <div>
                <label className="form-label">Title</label>
                <input
                  type="text"
                  value={chartConfig.options.title}
                  onChange={(e) =>
                    setChartConfig((prev) => ({
                      ...prev,
                      options: { ...prev.options, title: e.target.value },
                    }))
                  }
                  className="input-field"
                  placeholder="Enter chart title"
                />
              </div>
              <div className="flex items-center space-x-4">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={chartConfig.options.legend}
                    onChange={(e) =>
                      setChartConfig((prev) => ({
                        ...prev,
                        options: { ...prev.options, legend: e.target.checked },
                      }))
                    }
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">
                    Show Legend
                  </span>
                </label>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={chartConfig.options.gridLines}
                    onChange={(e) =>
                      setChartConfig((prev) => ({
                        ...prev,
                        options: {
                          ...prev.options,
                          gridLines: e.target.checked,
                        },
                      }))
                    }
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">Grid Lines</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Preview Panel */}
        <div className="lg:col-span-2">
          <div className="card">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Chart Preview
            </h3>
            {previewData ? (
              <div className="space-y-4">
                {renderChartPreview()}
                <div className="text-sm text-gray-500 text-center">
                  Preview generated from {previewData.labels.length} data points
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-gray-500">
                <BarChart3 className="h-16 w-16 mx-auto text-gray-300 mb-4" />
                <p>Configure your chart and click Preview to see it here</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChartBuilder;
