const express = require("express");
const { body, validationResult } = require("express-validator");
const { auth } = require("../middleware/auth");
const Chart = require("../models/Chart");
const ExcelFile = require("../models/ExcelFile");
const User = require("../models/User");

const router = express.Router();

// @route   POST /api/charts
// @desc    Create a new chart
// @access  Private
router.post(
  "/",
  auth,
  [
    body("name").notEmpty().withMessage("Chart name is required"),
    body("excelFileId")
      .isMongoId()
      .withMessage("Valid Excel file ID is required"),
    body("chartType")
      .isIn(["bar", "line", "pie", "scatter", "3d-column"])
      .withMessage("Valid chart type is required"),
    body("chartConfig.xAxis.column")
      .notEmpty()
      .withMessage("X-axis column is required"),
    body("chartConfig.yAxis.column")
      .notEmpty()
      .withMessage("Y-axis column is required"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { name, description, excelFileId, chartType, chartConfig, tags } =
        req.body;

      // Verify file ownership
      const excelFile = await ExcelFile.findOne({
        _id: excelFileId,
        userId: req.user._id,
      });

      if (!excelFile) {
        return res.status(404).json({ message: "Excel file not found" });
      }

      // Get file data for chart generation
      const fileData = await ExcelFile.findById(excelFileId);
      if (!fileData) {
        return res.status(404).json({ message: "File data not found" });
      }

      // Generate chart data
      const chartData = generateChartData(
        fileData.parsedData,
        chartConfig,
        chartType
      );

      // Create chart record
      const chart = new Chart({
        name,
        description,
        userId: req.user._id,
        excelFileId,
        chartType,
        chartConfig,
        chartData,
        tags: tags || [],
      });

      await chart.save();

      // Update user chart count
      await User.findByIdAndUpdate(req.user._id, {
        $inc: { chartCount: 1 },
      });

      res.status(201).json({
        message: "Chart created successfully",
        chart: {
          id: chart._id,
          name: chart.name,
          chartType: chart.chartType,
          chartData: chart.chartData,
          createdAt: chart.createdAt,
        },
      });
    } catch (error) {
      console.error("Chart creation error:", error);
      res.status(500).json({ message: "Server error while creating chart" });
    }
  }
);

// @route   GET /api/charts
// @desc    Get user's charts
// @access  Private
router.get("/", auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, chartType, search } = req.query;
    const skip = (page - 1) * limit;

    let query = { userId: req.user._id };

    if (chartType) {
      query.chartType = chartType;
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }

    const charts = await Chart.find(query)
      .populate("excelFileId", "originalName")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select("-chartData");

    const total = await Chart.countDocuments(query);

    res.json({
      charts,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalCharts: total,
        hasNext: skip + charts.length < total,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error("Charts fetch error:", error);
    res.status(500).json({ message: "Server error while fetching charts" });
  }
});

// @route   GET /api/charts/:id
// @desc    Get specific chart
// @access  Private
router.get("/:id", auth, async (req, res) => {
  try {
    const chart = await Chart.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).populate("excelFileId", "originalName columns");

    if (!chart) {
      return res.status(404).json({ message: "Chart not found" });
    }

    // Increment view count
    chart.viewCount += 1;
    chart.lastViewed = new Date();
    await chart.save();

    res.json({ chart });
  } catch (error) {
    console.error("Chart fetch error:", error);
    res.status(500).json({ message: "Server error while fetching chart" });
  }
});

// @route   PUT /api/charts/:id
// @desc    Update chart
// @access  Private
router.put(
  "/:id",
  auth,
  [
    body("name")
      .optional()
      .notEmpty()
      .withMessage("Chart name cannot be empty"),
    body("chartType")
      .optional()
      .isIn(["bar", "line", "pie", "scatter", "3d-column"])
      .withMessage("Valid chart type is required"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const chart = await Chart.findOne({
        _id: req.params.id,
        userId: req.user._id,
      });

      if (!chart) {
        return res.status(404).json({ message: "Chart not found" });
      }

      const updates = req.body;

      // If chart config changed, regenerate chart data
      if (
        updates.chartConfig &&
        JSON.stringify(updates.chartConfig) !==
          JSON.stringify(chart.chartConfig)
      ) {
        const fileData = await ExcelFile.findById(chart.excelFileId);
        if (fileData) {
          updates.chartData = generateChartData(
            fileData.parsedData,
            updates.chartConfig,
            updates.chartType || chart.chartType
          );
        }
      }

      const updatedChart = await Chart.findByIdAndUpdate(
        req.params.id,
        updates,
        { new: true, runValidators: true }
      );

      res.json({
        message: "Chart updated successfully",
        chart: updatedChart,
      });
    } catch (error) {
      console.error("Chart update error:", error);
      res.status(500).json({ message: "Server error while updating chart" });
    }
  }
);

// @route   DELETE /api/charts/:id
// @desc    Delete chart
// @access  Private
router.delete("/:id", auth, async (req, res) => {
  try {
    const chart = await Chart.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!chart) {
      return res.status(404).json({ message: "Chart not found" });
    }

    await Chart.findByIdAndDelete(req.params.id);

    // Update user chart count
    await User.findByIdAndUpdate(req.user._id, {
      $inc: { chartCount: -1 },
    });

    res.json({ message: "Chart deleted successfully" });
  } catch (error) {
    console.error("Chart deletion error:", error);
    res.status(500).json({ message: "Server error while deleting chart" });
  }
});

// @route   POST /api/charts/:id/download
// @desc    Download chart as image
// @access  Private
router.post("/:id/download", auth, async (req, res) => {
  try {
    const chart = await Chart.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!chart) {
      return res.status(404).json({ message: "Chart not found" });
    }

    // Increment download count
    chart.downloadCount += 1;
    await chart.save();

    // For now, return chart data for frontend to handle download
    // In production, you might want to generate actual image files
    res.json({
      message: "Download initiated",
      chartData: chart.chartData,
      chartConfig: chart.chartConfig,
      chartType: chart.chartType,
    });
  } catch (error) {
    console.error("Chart download error:", error);
    res.status(500).json({ message: "Server error while downloading chart" });
  }
});

// @route   GET /api/charts/public
// @desc    Get public charts
// @access  Public
router.get("/public", async (req, res) => {
  try {
    const { page = 1, limit = 10, chartType } = req.query;
    const skip = (page - 1) * limit;

    let query = { isPublic: true };
    if (chartType) {
      query.chartType = chartType;
    }

    const charts = await Chart.find(query)
      .populate("userId", "username")
      .populate("excelFileId", "originalName")
      .sort({ viewCount: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select("-chartData");

    const total = await Chart.countDocuments(query);

    res.json({
      charts,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalCharts: total,
        hasNext: skip + charts.length < total,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error("Public charts fetch error:", error);
    res
      .status(500)
      .json({ message: "Server error while fetching public charts" });
  }
});

// Helper function to generate chart data
function generateChartData(parsedData, chartConfig, chartType) {
  if (!parsedData || parsedData.length === 0) {
    return { labels: [], datasets: [] };
  }

  const headers = parsedData[0];
  const dataRows = parsedData.slice(1);

  const xColumnIndex = headers.findIndex((h) => h === chartConfig.xAxis.column);
  const yColumnIndex = headers.findIndex((h) => h === chartConfig.yAxis.column);

  if (xColumnIndex === -1 || yColumnIndex === -1) {
    return { labels: [], datasets: [] };
  }

  const labels = dataRows.map((row) => row[xColumnIndex] || "N/A");
  const data = dataRows.map((row) => {
    const value = row[yColumnIndex];
    return typeof value === "number" ? value : parseFloat(value) || 0;
  });

  // Handle multiple datasets if specified
  const datasets = [];
  if (chartConfig.datasets && chartConfig.datasets.length > 0) {
    chartConfig.datasets.forEach((dataset, index) => {
      const columnIndex = headers.findIndex((h) => h === dataset.column);
      if (columnIndex !== -1) {
        const datasetData = dataRows.map((row) => {
          const value = row[columnIndex];
          return typeof value === "number" ? value : parseFloat(value) || 0;
        });

        datasets.push({
          label: dataset.label || dataset.column,
          data: datasetData,
          backgroundColor: dataset.color || getDefaultColor(index),
          borderColor: dataset.color || getDefaultColor(index),
          borderWidth: 1,
        });
      }
    });
  } else {
    // Single dataset
    datasets.push({
      label: chartConfig.yAxis.label || chartConfig.yAxis.column,
      data: data,
      backgroundColor: getDefaultColor(0),
      borderColor: getDefaultColor(0),
      borderWidth: 1,
    });
  }

  return { labels, datasets };
}

// Helper function to get default colors
function getDefaultColor(index) {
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
  return colors[index % colors.length];
}

module.exports = router;
