// api.js
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ✅ Mets ton IP actuelle ici (vérifie avec ipconfig)
export const API_BASE_URL = 'http://10.120.47.75:5000';
export const API_URL = `${API_BASE_URL}/api`;

const api = axios.create({
  baseURL: API_URL,
  timeout: 120000, // 2 minutes
});

// Intercepteur de requête
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // IMPORTANT pour FormData sur Android
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
    } else if (config.data !== undefined) {
      config.headers['Content-Type'] = 'application/json';
    }

    console.log(`→ ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => Promise.reject(error)
);

// Intercepteur de réponse
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      await AsyncStorage.removeItem('token');
    }
    return Promise.reject(error);
  }
);

export default api;