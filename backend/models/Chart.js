const mongoose = require("mongoose");

const chartSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    excelFileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ExcelFile",
      required: true,
    },
    chartType: {
      type: String,
      enum: ["bar", "line", "pie", "scatter", "3d-column"],
      required: true,
    },
    chartConfig: {
      xAxis: {
        column: String,
        label: String,
        dataType: String,
      },
      yAxis: {
        column: String,
        label: String,
        dataType: String,
      },
      datasets: [
        {
          column: String,
          label: String,
          color: String,
          dataType: String,
        },
      ],
      options: {
        title: String,
        legend: Boolean,
        gridLines: Boolean,
        responsive: Boolean,
        maintainAspectRatio: Boolean,
      },
    },
    chartData: {
      labels: [String],
      datasets: [
        {
          label: String,
          data: [mongoose.Schema.Types.Mixed],
          backgroundColor: String,
          borderColor: String,
          borderWidth: Number,
        },
      ],
    },
    chartImage: {
      url: String,
      filename: String,
      size: Number,
    },
    isPublic: {
      type: Boolean,
      default: false,
    },
    tags: [String],
    viewCount: {
      type: Number,
      default: 0,
    },
    downloadCount: {
      type: Number,
      default: 0,
    },
    lastViewed: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster queries
chartSchema.index({ userId: 1, createdAt: -1 });
chartSchema.index({ chartType: 1 });
chartSchema.index({ isPublic: 1 });

module.exports = mongoose.model("Chart", chartSchema);
