const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const XLSX = require("xlsx");
const { auth } = require("../middleware/auth");
const ExcelFile = require("../models/ExcelFile");
const User = require("../models/User");

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, "../uploads");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(
      null,
      file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname)
    );
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/octet-stream",
  ];

  if (
    allowedTypes.includes(file.mimetype) ||
    file.originalname.endsWith(".xls") ||
    file.originalname.endsWith(".xlsx")
  ) {
    cb(null, true);
  } else {
    cb(new Error("Only Excel files (.xls, .xlsx) are allowed"), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

// @route   POST /api/files/upload
// @desc    Upload Excel file
// @access  Private
router.post("/upload", auth, upload.single("excelFile"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const startTime = Date.now();
    const filePath = req.file.path;
    const originalName = req.file.originalname;
    const fileSize = req.file.size;
    const fileType = req.file.mimetype;

    // Parse Excel file
    let workbook;
    try {
      workbook = XLSX.readFile(filePath);
    } catch (error) {
      // Clean up file if parsing fails
      fs.unlinkSync(filePath);
      return res.status(400).json({ message: "Invalid Excel file format" });
    }

    const sheetNames = workbook.SheetNames;
    const activeSheet = sheetNames[0];
    const worksheet = workbook.Sheets[activeSheet];

    // Convert to JSON
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

    if (jsonData.length === 0) {
      fs.unlinkSync(filePath);
      return res.status(400).json({ message: "Excel file is empty" });
    }

    // Extract headers and sample data
    const headers = jsonData[0];
    const dataRows = jsonData.slice(1);
    const rowCount = dataRows.length;

    const columns = headers.map((header, index) => {
      const sampleValues = dataRows
        .slice(0, 5)
        .map((row) => (row[index] ? String(row[index]).substring(0, 50) : ""))
        .filter((val) => val !== "");

      return {
        name: header || `Column${index + 1}`,
        type: determineDataType(dataRows.map((row) => row[index])),
        sampleValues,
      };
    });

    // Create ExcelFile record
    const excelFile = new ExcelFile({
      filename: req.file.filename,
      originalName,
      fileSize,
      fileType,
      filePath,
      userId: req.user._id,
      columns,
      rowCount,
      sheetNames,
      activeSheet,
      parsedData: dataRows,
      uploadStatus: "completed",
      processingTime: Date.now() - startTime,
    });

    await excelFile.save();

    // Update user upload count
    await User.findByIdAndUpdate(req.user._id, {
      $inc: { uploadCount: 1 },
    });

    res.status(201).json({
      message: "File uploaded and parsed successfully",
      file: {
        id: excelFile._id,
        originalName: excelFile.originalName,
        columns: excelFile.columns,
        rowCount: excelFile.rowCount,
        sheetNames: excelFile.sheetNames,
        activeSheet: excelFile.activeSheet,
        uploadStatus: excelFile.uploadStatus,
        processingTime: excelFile.processingTime,
      },
    });
  } catch (error) {
    console.error("File upload error:", error);

    // Clean up file if error occurs
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.status(500).json({ message: "Server error during file upload" });
  }
});

// @route   GET /api/files
// @desc    Get user's uploaded files
// @access  Private
router.get("/", auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const skip = (page - 1) * limit;

    let query = { userId: req.user._id };
    if (status) {
      query.uploadStatus = status;
    }

    const files = await ExcelFile.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select("-parsedData -filePath");

    const total = await ExcelFile.countDocuments(query);

    res.json({
      files,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalFiles: total,
        hasNext: skip + files.length < total,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error("Files fetch error:", error);
    res.status(500).json({ message: "Server error while fetching files" });
  }
});

// @route   GET /api/files/:id
// @desc    Get specific file details
// @access  Private
router.get("/:id", auth, async (req, res) => {
  try {
    const file = await ExcelFile.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).select("-parsedData -filePath");

    if (!file) {
      return res.status(404).json({ message: "File not found" });
    }

    res.json({ file });
  } catch (error) {
    console.error("File fetch error:", error);
    res.status(500).json({ message: "Server error while fetching file" });
  }
});

// @route   DELETE /api/files/:id
// @desc    Delete uploaded file
// @access  Private
router.delete("/:id", auth, async (req, res) => {
  try {
    const file = await ExcelFile.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!file) {
      return res.status(404).json({ message: "File not found" });
    }

    // Delete physical file
    if (fs.existsSync(file.filePath)) {
      fs.unlinkSync(file.filePath);
    }

    // Delete database record
    await ExcelFile.findByIdAndDelete(req.params.id);

    // Update user upload count
    await User.findByIdAndUpdate(req.user._id, {
      $inc: { uploadCount: -1 },
    });

    res.json({ message: "File deleted successfully" });
  } catch (error) {
    console.error("File deletion error:", error);
    res.status(500).json({ message: "Server error while deleting file" });
  }
});

// @route   GET /api/files/:id/data
// @desc    Get file data for chart generation
// @access  Private
router.get("/:id/data", auth, async (req, res) => {
  try {
    const { sheet = "Sheet1", limit = 1000 } = req.query;

    const file = await ExcelFile.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!file) {
      return res.status(404).json({ message: "File not found" });
    }

    // If sheet name is provided and different from active sheet, re-parse
    let data = file.parsedData;
    if (sheet !== file.activeSheet && file.sheetNames.includes(sheet)) {
      const workbook = XLSX.readFile(file.filePath);
      const worksheet = workbook.Sheets[sheet];
      data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    }

    // Limit data rows
    const limitedData = data.slice(0, parseInt(limit));

    res.json({
      columns: file.columns,
      data: limitedData,
      totalRows: data.length,
      sheetNames: file.sheetNames,
      activeSheet: sheet,
    });
  } catch (error) {
    console.error("File data fetch error:", error);
    res.status(500).json({ message: "Server error while fetching file data" });
  }
});

// Helper function to determine data type
function determineDataType(values) {
  const nonNullValues = values.filter(
    (val) => val !== null && val !== undefined && val !== ""
  );

  if (nonNullValues.length === 0) return "string";

  const sample = nonNullValues.slice(0, 10);
  let hasNumbers = false;
  let hasDates = false;
  let hasStrings = false;

  sample.forEach((val) => {
    if (typeof val === "number" || !isNaN(Number(val))) {
      hasNumbers = true;
    } else if (val instanceof Date || !isNaN(Date.parse(val))) {
      hasDates = true;
    } else {
      hasStrings = true;
    }
  });

  if (hasDates) return "date";
  if (hasNumbers && !hasStrings) return "number";
  return "string";
}

module.exports = router;
