import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { usersAPI } from "../../services/api";
import {
  BarChart3,
  FileSpreadsheet,
  Upload,
  TrendingUp,
  Activity,
  Clock,
  FileText,
  PieChart,
} from "lucide-react";

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await usersAPI.getStats();
        setStats(response.data.stats);
      } catch (error) {
        console.error("Failed to fetch stats:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, []);

  const statCards = [
    {
      name: "Total Files",
      value: stats?.totalFiles || 0,
      icon: FileSpreadsheet,
      color: "bg-blue-500",
      href: "/files",
    },
    {
      name: "Total Charts",
      value: stats?.totalCharts || 0,
      icon: BarChart3,
      color: "bg-green-500",
      href: "/charts",
    },
    {
      name: "Storage Used",
      value: stats?.totalStorage
        ? `${(stats.totalStorage / (1024 * 1024)).toFixed(2)} MB`
        : "0 MB",
      icon: TrendingUp,
      color: "bg-purple-500",
      href: "/files",
    },
    {
      name: "Upload Count",
      value: user?.uploadCount || 0,
      icon: Upload,
      color: "bg-orange-500",
      href: "/upload",
    },
  ];

  const quickActions = [
    {
      name: "Upload New File",
      description: "Upload and parse Excel files",
      icon: Upload,
      href: "/upload",
      color: "bg-blue-600 hover:bg-blue-700",
    },
    {
      name: "Create Chart",
      description: "Generate charts from your data",
      icon: BarChart3,
      href: "/charts/create",
      color: "bg-green-600 hover:bg-green-700",
    },
    {
      name: "View Files",
      description: "Browse uploaded files",
      icon: FileSpreadsheet,
      href: "/files",
      color: "bg-purple-600 hover:bg-purple-700",
    },
    {
      name: "My Charts",
      description: "View created charts",
      icon: PieChart,
      href: "/charts",
      color: "bg-orange-600 hover:bg-orange-700",
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-lg p-6 text-white">
        <h1 className="text-2xl font-bold mb-2">
          Welcome back, {user?.username}! 👋
        </h1>
        <p className="text-primary-100">
          Ready to analyze some data? Upload Excel files and create beautiful
          charts.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => (
          <div
            key={stat.name}
            className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate(stat.href)}
          >
            <div className="flex items-center">
              <div className={`${stat.color} rounded-lg p-3`}>
                <stat.icon className="h-6 w-6 text-white" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">{stat.name}</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {stat.value}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickActions.map((action) => (
            <div
              key={action.name}
              className={`${action.color} rounded-lg p-4 text-white cursor-pointer transition-colors`}
              onClick={() => navigate(action.href)}
            >
              <div className="flex items-center mb-2">
                <action.icon className="h-5 w-5 mr-2" />
                <h3 className="font-medium">{action.name}</h3>
              </div>
              <p className="text-sm text-white/90">{action.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            Recent Activity
          </h2>
          <Activity className="h-5 w-5 text-gray-400" />
        </div>

        {stats?.recentActivity && stats.recentActivity.length > 0 ? (
          <div className="space-y-3">
            {stats.recentActivity.slice(0, 5).map((activity, index) => (
              <div
                key={index}
                className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg"
              >
                <div className="flex-shrink-0">
                  {activity.type === "file_upload" ? (
                    <FileText className="h-5 w-5 text-blue-500" />
                  ) : (
                    <PieChart className="h-5 w-5 text-green-500" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">
                    {activity.type === "file_upload"
                      ? "File uploaded"
                      : "Chart created"}
                  </p>
                  <p className="text-sm text-gray-500">
                    {activity.type === "file_upload"
                      ? activity.fileName
                      : activity.chartName}
                  </p>
                </div>
                <div className="flex-shrink-0 flex items-center text-sm text-gray-500">
                  <Clock className="h-4 w-4 mr-1" />
                  {new Date(activity.timestamp).toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <Activity className="h-12 w-12 mx-auto text-gray-300 mb-4" />
            <p>No recent activity</p>
            <p className="text-sm">
              Start by uploading a file or creating a chart!
            </p>
          </div>
        )}
      </div>

      {/* Tips Section */}
      <div className="bg-gradient-to-r from-green-50 to-blue-50 rounded-lg p-6 border border-green-200">
        <h2 className="text-lg font-semibold text-gray-900 mb-3">
          💡 Pro Tips
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-700">
          <div>
            <p className="font-medium mb-1">• Use descriptive column names</p>
            <p>Clear column headers make chart creation easier</p>
          </div>
          <div>
            <p className="font-medium mb-1">• Choose appropriate chart types</p>
            <p>Bar charts for comparisons, line charts for trends</p>
          </div>
          <div>
            <p className="font-medium mb-1">• Keep data clean</p>
            <p>Remove empty rows and format numbers consistently</p>
          </div>
          <div>
            <p className="font-medium mb-1">• Save your charts</p>
            <p>Don't forget to save your chart configurations</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
