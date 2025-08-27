const mongoose = require("mongoose");

const excelFileSchema = new mongoose.Schema(
  {
    filename: {
      type: String,
      required: true,
    },
    originalName: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    fileType: {
      type: String,
      required: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    columns: [
      {
        name: String,
        type: String,
        sampleValues: [String],
      },
    ],
    rowCount: {
      type: Number,
      default: 0,
    },
    sheetNames: [String],
    activeSheet: {
      type: String,
      default: "Sheet1",
    },
    parsedData: {
      type: mongoose.Schema.Types.Mixed,
      default: [],
    },
    uploadStatus: {
      type: String,
      enum: ["processing", "completed", "failed"],
      default: "processing",
    },
    processingTime: {
      type: Number,
      default: 0,
    },
    errorMessage: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster queries
excelFileSchema.index({ userId: 1, createdAt: -1 });
excelFileSchema.index({ uploadStatus: 1 });

module.exports = mongoose.model("ExcelFile", excelFileSchema);
