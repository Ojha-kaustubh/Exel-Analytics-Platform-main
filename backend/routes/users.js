const express = require("express");
const { body, validationResult } = require("express-validator");
const { auth, adminAuth } = require("../middleware/auth");
const User = require("../models/User");
const ExcelFile = require("../models/ExcelFile");
const Chart = require("../models/Chart");

const router = express.Router();

// @route   GET /api/users/stats
// @desc    Get user statistics
// @access  Private
router.get("/stats", auth, async (req, res) => {
  try {
    const stats = {
      totalFiles: 0,
      totalCharts: 0,
      totalStorage: 0,
      recentActivity: [],
    };

    if (req.user.role === "admin") {
      // Admin gets global stats
      stats.totalFiles = await ExcelFile.countDocuments();
      stats.totalCharts = await Chart.countDocuments();

      const files = await ExcelFile.find().select("fileSize");
      stats.totalStorage = files.reduce((sum, file) => sum + file.fileSize, 0);

      // Recent uploads across all users
      const recentFiles = await ExcelFile.find()
        .populate("userId", "username")
        .sort({ createdAt: -1 })
        .limit(10);

      stats.recentActivity = recentFiles.map((file) => ({
        type: "file_upload",
        user: file.userId.username,
        fileName: file.originalName,
        timestamp: file.createdAt,
      }));
    } else {
      // Regular user gets their own stats
      stats.totalFiles = await ExcelFile.countDocuments({
        userId: req.user._id,
      });
      stats.totalCharts = await Chart.countDocuments({ userId: req.user._id });

      const files = await ExcelFile.find({ userId: req.user._id }).select(
        "fileSize"
      );
      stats.totalStorage = files.reduce((sum, file) => sum + file.fileSize, 0);

      // Recent activity for the user
      const recentFiles = await ExcelFile.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(5);

      const recentCharts = await Chart.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(5);

      const allActivity = [
        ...recentFiles.map((file) => ({
          type: "file_upload",
          fileName: file.originalName,
          timestamp: file.createdAt,
        })),
        ...recentCharts.map((chart) => ({
          type: "chart_created",
          chartName: chart.name,
          timestamp: chart.createdAt,
        })),
      ];

      stats.recentActivity = allActivity
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 10);
    }

    res.json({ stats });
  } catch (error) {
    console.error("Stats fetch error:", error);
    res.status(500).json({ message: "Server error while fetching stats" });
  }
});

// @route   GET /api/users
// @desc    Get all users (admin only)
// @access  Admin
router.get("/", adminAuth, async (req, res) => {
  try {
    const { page = 1, limit = 20, search, role, status } = req.query;
    const skip = (page - 1) * limit;

    let query = {};

    if (search) {
      query.$or = [
        { username: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    if (role) {
      query.role = role;
    }

    if (status !== undefined) {
      query.isActive = status === "active";
    }

    const users = await User.find(query)
      .select("-password")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await User.countDocuments(query);

    res.json({
      users,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalUsers: total,
        hasNext: skip + users.length < total,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error("Users fetch error:", error);
    res.status(500).json({ message: "Server error while fetching users" });
  }
});

// @route   GET /api/users/:id
// @desc    Get specific user (admin only)
// @access  Admin
router.get("/:id", adminAuth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Get user's files and charts
    const files = await ExcelFile.find({ userId: user._id })
      .select("originalName fileSize uploadStatus createdAt")
      .sort({ createdAt: -1 })
      .limit(10);

    const charts = await Chart.find({ userId: user._id })
      .select("name chartType viewCount downloadCount createdAt")
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({
      user,
      files,
      charts,
    });
  } catch (error) {
    console.error("User fetch error:", error);
    res.status(500).json({ message: "Server error while fetching user" });
  }
});

// @route   PUT /api/users/:id
// @desc    Update user (admin only)
// @access  Admin
router.put(
  "/:id",
  adminAuth,
  [
    body("role").optional().isIn(["user", "admin"]).withMessage("Invalid role"),
    body("isActive")
      .optional()
      .isBoolean()
      .withMessage("isActive must be boolean"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { role, isActive } = req.body;
      const updates = {};

      if (role !== undefined) updates.role = role;
      if (isActive !== undefined) updates.isActive = isActive;

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: "No valid updates provided" });
      }

      const updatedUser = await User.findByIdAndUpdate(req.params.id, updates, {
        new: true,
        runValidators: true,
      }).select("-password");

      if (!updatedUser) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json({
        message: "User updated successfully",
        user: updatedUser,
      });
    } catch (error) {
      console.error("User update error:", error);
      res.status(500).json({ message: "Server error while updating user" });
    }
  }
);

// @route   DELETE /api/users/:id
// @desc    Delete user (admin only)
// @access  Admin
router.delete("/:id", adminAuth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Check if user has files or charts
    const fileCount = await ExcelFile.countDocuments({ userId: user._id });
    const chartCount = await Chart.countDocuments({ userId: user._id });

    if (fileCount > 0 || chartCount > 0) {
      return res.status(400).json({
        message:
          "Cannot delete user with existing files or charts. Please delete them first.",
      });
    }

    await User.findByIdAndDelete(req.params.id);

    res.json({ message: "User deleted successfully" });
  } catch (error) {
    console.error("User deletion error:", error);
    res.status(500).json({ message: "Server error while deleting user" });
  }
});

// @route   GET /api/users/:id/files
// @desc    Get user's files (admin only)
// @access  Admin
router.get("/:id/files", adminAuth, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const files = await ExcelFile.find({ userId: req.params.id })
      .select("-parsedData -filePath")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await ExcelFile.countDocuments({ userId: req.params.id });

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
    console.error("User files fetch error:", error);
    res.status(500).json({ message: "Server error while fetching user files" });
  }
});

// @route   GET /api/users/:id/charts
// @desc    Get user's charts (admin only)
// @access  Admin
router.get("/:id/charts", adminAuth, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const charts = await Chart.find({ userId: req.params.id })
      .populate("excelFileId", "originalName")
      .select("-chartData")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Chart.countDocuments({ userId: req.params.id });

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
    console.error("User charts fetch error:", error);
    res
      .status(500)
      .json({ message: "Server error while fetching user charts" });
  }
});

module.exports = router;
