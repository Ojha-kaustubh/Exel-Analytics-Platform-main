import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { chartsAPI } from "../../services/api";

export const createChart = createAsyncThunk(
  "charts/createChart",
  async (chartData, { rejectWithValue }) => {
    try {
      const response = await chartsAPI.create(chartData);
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to create chart"
      );
    }
  }
);

export const fetchCharts = createAsyncThunk(
  "charts/fetchCharts",
  async (params, { rejectWithValue }) => {
    try {
      const response = await chartsAPI.getAll(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to fetch charts"
      );
    }
  }
);

export const fetchChartById = createAsyncThunk(
  "charts/fetchChartById",
  async (chartId, { rejectWithValue }) => {
    try {
      const response = await chartsAPI.getById(chartId);
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to fetch chart"
      );
    }
  }
);

export const updateChart = createAsyncThunk(
  "charts/updateChart",
  async ({ chartId, chartData }, { rejectWithValue }) => {
    try {
      const response = await chartsAPI.update(chartId, chartData);
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to update chart"
      );
    }
  }
);

export const deleteChart = createAsyncThunk(
  "charts/deleteChart",
  async (chartId, { rejectWithValue }) => {
    try {
      await chartsAPI.delete(chartId);
      return chartId;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to delete chart"
      );
    }
  }
);

export const downloadChart = createAsyncThunk(
  "charts/downloadChart",
  async (chartId, { rejectWithValue }) => {
    try {
      const response = await chartsAPI.download(chartId);
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to download chart"
      );
    }
  }
);

const initialState = {
  charts: [],
  currentChart: null,
  isLoading: false,
  error: null,
  pagination: {
    currentPage: 1,
    totalPages: 1,
    totalCharts: 0,
    hasNext: false,
    hasPrev: false,
  },
};

const chartSlice = createSlice({
  name: "charts",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    setCurrentChart: (state, action) => {
      state.currentChart = action.payload;
    },
    clearCurrentChart: (state) => {
      state.currentChart = null;
    },
    updateChartInList: (state, action) => {
      const index = state.charts.findIndex(
        (chart) => chart._id === action.payload._id
      );
      if (index !== -1) {
        state.charts[index] = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // Create Chart
      .addCase(createChart.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(createChart.fulfilled, (state, action) => {
        state.isLoading = false;
        state.charts.unshift(action.payload.chart);
        state.pagination.totalCharts += 1;
      })
      .addCase(createChart.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })

      // Fetch Charts
      .addCase(fetchCharts.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchCharts.fulfilled, (state, action) => {
        state.isLoading = false;
        state.charts = action.payload.charts;
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchCharts.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })

      // Fetch Chart by ID
      .addCase(fetchChartById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchChartById.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentChart = action.payload.chart;
      })
      .addCase(fetchChartById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })

      // Update Chart
      .addCase(updateChart.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(updateChart.fulfilled, (state, action) => {
        state.isLoading = false;
        const index = state.charts.findIndex(
          (chart) => chart._id === action.payload.chart._id
        );
        if (index !== -1) {
          state.charts[index] = action.payload.chart;
        }
        if (
          state.currentChart &&
          state.currentChart._id === action.payload.chart._id
        ) {
          state.currentChart = action.payload.chart;
        }
      })
      .addCase(updateChart.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })

      // Delete Chart
      .addCase(deleteChart.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(deleteChart.fulfilled, (state, action) => {
        state.isLoading = false;
        state.charts = state.charts.filter(
          (chart) => chart._id !== action.payload
        );
        state.pagination.totalCharts -= 1;
        if (state.currentChart && state.currentChart._id === action.payload) {
          state.currentChart = null;
        }
      })
      .addCase(deleteChart.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })

      // Download Chart
      .addCase(downloadChart.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(downloadChart.fulfilled, (state, action) => {
        state.isLoading = false;
        // Update download count in current chart
        if (state.currentChart) {
          state.currentChart.downloadCount += 1;
        }
      })
      .addCase(downloadChart.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      });
  },
});

export const {
  clearError,
  setCurrentChart,
  clearCurrentChart,
  updateChartInList,
} = chartSlice.actions;

export default chartSlice.reducer;
