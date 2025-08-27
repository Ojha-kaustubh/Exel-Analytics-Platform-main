import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  sidebarOpen: false,
  theme: "light",
  notifications: [],
  modals: {
    confirmDelete: {
      isOpen: false,
      title: "",
      message: "",
      onConfirm: null,
      onCancel: null,
    },
  },
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    toggleSidebar: (state) => {
      state.sidebarOpen = !state.sidebarOpen;
    },
    setSidebarOpen: (state, action) => {
      state.sidebarOpen = action.payload;
    },
    setTheme: (state, action) => {
      state.theme = action.payload;
    },
    addNotification: (state, action) => {
      state.notifications.push({
        id: Date.now(),
        type: "info",
        message: "",
        duration: 5000,
        ...action.payload,
      });
    },
    removeNotification: (state, action) => {
      state.notifications = state.notifications.filter(
        (notification) => notification.id !== action.payload
      );
    },
    clearNotifications: (state) => {
      state.notifications = [];
    },
    openConfirmModal: (state, action) => {
      state.modals.confirmDelete = {
        isOpen: true,
        title: action.payload.title || "Confirm Action",
        message: action.payload.message || "Are you sure you want to proceed?",
        onConfirm: action.payload.onConfirm,
        onCancel: action.payload.onCancel,
      };
    },
    closeConfirmModal: (state) => {
      state.modals.confirmDelete = {
        ...state.modals.confirmDelete,
        isOpen: false,
      };
    },
  },
});

export const {
  toggleSidebar,
  setSidebarOpen,
  setTheme,
  addNotification,
  removeNotification,
  clearNotifications,
  openConfirmModal,
  closeConfirmModal,
} = uiSlice.actions;

export default uiSlice.reducer;
