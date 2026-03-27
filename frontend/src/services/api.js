import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('userType');
      window.location.href = '/';
    }
    return Promise.reject(error);
  }
);

// Auth APIs
export const authAPI = {
  studentLogin: (data) => api.post('/auth/student/login', data),
  studentRegister: (data) => api.post('/auth/student/register', data),
  adminLogin: (data) => api.post('/auth/admin/login', data),
  adminRegister: (data) => api.post('/auth/admin/register', data),
};

// Student APIs
export const studentAPI = {
  getMe: () => api.get('/student/me'),
  getMyToken: () => api.get('/student/token'),
  getActiveToken: () => api.get('/student/token'),
  raiseToken: () => api.post('/student/token/raise'),
  confirmArrival: (confirmed) => api.post('/student/token/confirm', { confirmed }),
  respondReadyCheck: (confirmed) => api.post('/student/token/ready-check', { confirmed }),
  cancelToken: () => api.post('/student/token/cancel'),
  downloadToken: () => api.get('/student/token/download', { responseType: 'blob' }),
  downloadReceipt: () => api.get('/student/token/download', { responseType: 'blob' }),
  getQueueStatus: () => api.get('/student/queue/status'),
  getCurrentServing: () => api.get('/student/queue/status').then(res => res.data.current_token ? { data: res.data.current_token } : { data: null }),
  getTokenHistory: () => api.get('/student/token/history'),
  getCabinStatus: () => api.get('/student/cabin-status'),
};

// Standalone function for ready check
export const respondReadyCheck = (confirmed) => api.post('/student/token/ready-check', { confirmed });

// Admin APIs
export const adminAPI = {
  getMe: () => api.get('/admin/me'),
  getQueue: () => api.get('/admin/queue'),
  getCurrentToken: () => api.get('/admin/queue/current'),
  getCurrentServing: () => api.get('/admin/queue/current'),
  callToken: (tokenId) => api.post(`/admin/token/${tokenId}/call`),
  callNext: () => adminAPI.getQueue().then(async (res) => {
    const queue = res.data;
    const waiting = queue.find(t => t.status === 'ACTIVE' || t.status === 'RAISED');
    if (waiting) {
      await api.post(`/admin/token/${waiting.id || waiting._id}/call`);
      return { data: waiting };
    }
    throw new Error('No tokens in queue');
  }),
  finishToken: (tokenId) => api.post(`/admin/token/${tokenId}/finish`),
  skipToken: (tokenId) => api.post(`/admin/token/${tokenId}/cancel`),
  cancelToken: (tokenId) => api.post(`/admin/token/${tokenId}/cancel`),
  advanceQueue: () => api.post('/admin/queue/advance'),
  pauseQueue: () => api.post('/admin/queue/pause'),
  resumeQueue: () => api.post('/admin/queue/resume'),
  getQueueSettings: () => api.get('/admin/queue/settings'),
  getStats: () => api.get('/admin/stats'),
  getReceipt: (tokenId) => api.get(`/admin/token/${tokenId}/receipt`, { responseType: 'blob' }),
  
  // Cabin Status APIs
  getCabinStatus: () => api.get('/admin/cabin-status'),
  updateCabinStatus: (status) => api.post(`/admin/cabin-status/${status}`),
  
  // Daily Report APIs
  getDailyReport: (date = null) => {
    const params = date ? { date } : {};
    return api.get('/admin/report/daily', { params });
  },
  getDailyReportPDF: (date = null) => {
    const params = date ? { date } : {};
    return api.get('/admin/report/daily/pdf', { params, responseType: 'blob' });
  },
};

export default api;
