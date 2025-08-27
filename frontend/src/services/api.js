import axios from "axios";

// Create axios instance
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || "http://localhost:5000/api",
  timeout: 10000,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  register: (userData) => api.post("/auth/register", userData),
  login: (credentials) => api.post("/auth/login", credentials),
  getProfile: () => api.get("/auth/profile"),
  updateProfile: (profileData) => api.put("/auth/profile", profileData),
  changePassword: (passwordData) =>
    api.post("/auth/change-password", passwordData),
};

// Files API
export const filesAPI = {
  upload: (formData) =>
    api.post("/files/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  getAll: (params) => api.get("/files", { params }),
  getById: (id) => api.get(`/files/${id}`),
  getData: (id, params) => api.get(`/files/${id}/data`, { params }),
  delete: (id) => api.delete(`/files/${id}`),
};

// Charts API
export const chartsAPI = {
  create: (chartData) => api.post("/charts", chartData),
  getAll: (params) => api.get("/charts", { params }),
  getById: (id) => api.get(`/charts/${id}`),
  update: (id, chartData) => api.put(`/charts/${id}`, chartData),
  delete: (id) => api.delete(`/charts/${id}`),
  download: (id) => api.post(`/charts/${id}/download`),
  getPublic: (params) => api.get("/charts/public", { params }),
};

// Users API
export const usersAPI = {
  getStats: () => api.get("/users/stats"),
  getAll: (params) => api.get("/users", { params }),
  getById: (id) => api.get(`/users/${id}`),
  update: (id, userData) => api.put(`/users/${id}`, userData),
  delete: (id) => api.delete(`/users/${id}`),
  getFiles: (id, params) => api.get(`/users/${id}/files`, { params }),
  getCharts: (id, params) => api.get(`/users/${id}/charts`, { params }),
};

export default api;
