import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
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
      // Token expired or invalid
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  verifyOTP: (data) => api.post('/auth/verify-otp', data),
  enableMFA: () => api.post('/auth/enable-mfa'),
  verifyMFASetup: (data) => api.post('/auth/verify-mfa-setup', data),
  disableMFA: () => api.post('/auth/disable-mfa'),
  getCurrentUser: () => api.get('/auth/me'),
};

// Users API
export const usersAPI = {
  getAll: () => api.get('/users'),
  getById: (id) => api.get(`/users/${id}`),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
  unlock: (id) => api.post(`/users/${id}/unlock`),
};

// Logs API
export const logsAPI = {
  getAll: (params) => api.get('/logs', { params }),
  getStats: (params) => api.get('/logs/stats', { params }),
  verify: (logId) => api.get(`/logs/verify/${logId}`),
  createTest: (data) => api.post('/logs/test', data),
};

// Anomalies API
export const anomaliesAPI = {
  getAll: (params) => api.get('/anomalies', { params }),
  getStats: () => api.get('/anomalies/stats'),
  detect: (data) => api.post('/anomalies/detect', data),
  getRules: () => api.get('/anomalies/rules'),
};

export default api;