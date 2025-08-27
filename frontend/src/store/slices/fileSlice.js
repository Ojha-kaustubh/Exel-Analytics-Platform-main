import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { filesAPI } from "../../services/api";

export const uploadFile = createAsyncThunk(
  "files/upload",
  async (formData, { rejectWithValue }) => {
    try {
      const response = await filesAPI.upload(formData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Upload failed");
    }
  }
);

export const fetchFiles = createAsyncThunk(
  "files/fetchFiles",
  async (params, { rejectWithValue }) => {
    try {
      const response = await filesAPI.getAll(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to fetch files"
      );
    }
  }
);

export const deleteFile = createAsyncThunk(
  "files/deleteFile",
  async (fileId, { rejectWithValue }) => {
    try {
      await filesAPI.delete(fileId);
      return fileId;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to delete file"
      );
    }
  }
);

const initialState = {
  files: [],
  currentFile: null,
  isLoading: false,
  error: null,
  pagination: {
    currentPage: 1,
    totalPages: 1,
    totalFiles: 0,
    hasNext: false,
    hasPrev: false,
  },
};

const fileSlice = createSlice({
  name: "files",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    setCurrentFile: (state, action) => {
      state.currentFile = action.payload;
    },
    clearCurrentFile: (state) => {
      state.currentFile = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Upload File
      .addCase(uploadFile.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(uploadFile.fulfilled, (state, action) => {
        state.isLoading = false;
        state.files.unshift(action.payload.file);
        state.pagination.totalFiles += 1;
      })
      .addCase(uploadFile.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })

      // Fetch Files
      .addCase(fetchFiles.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchFiles.fulfilled, (state, action) => {
        state.isLoading = false;
        state.files = action.payload.files;
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchFiles.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })

      // Delete File
      .addCase(deleteFile.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(deleteFile.fulfilled, (state, action) => {
        state.isLoading = false;
        state.files = state.files.filter((file) => file._id !== action.payload);
        state.pagination.totalFiles -= 1;
      })
      .addCase(deleteFile.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      });
  },
});

export const { clearError, setCurrentFile, clearCurrentFile } =
  fileSlice.actions;
export default fileSlice.reducer;
