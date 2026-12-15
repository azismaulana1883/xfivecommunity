import axios, { type AxiosRequestConfig } from 'axios';
import { getApiBaseUrl, resolveApiRequestUrl } from '@/utils/apiUrl';

export const adminClient = axios.create({
  baseURL: '',
  withCredentials: false,
  headers: {
    'Content-Type': 'application/json'
  }
});

adminClient.interceptors.request.use((config) => {
  if (typeof config.url === 'string' && !/^https?:\/\//i.test(config.url)) {
    const resolved = resolveApiRequestUrl(config.url);
    config.url = resolved;
  } else if (!config.baseURL) {
    config.baseURL = getApiBaseUrl();
  }
  const token = localStorage.getItem('xfive_admin_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

adminClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('xfive_admin_token');
      localStorage.removeItem('xfive_admin_logged');
      localStorage.removeItem('xfive_admin_last_activity');
      delete axios.defaults.headers.common['Authorization'];
      if (typeof window !== 'undefined' && !String(error.config?.url || '').includes('/auth/login')) {
        window.dispatchEvent(new CustomEvent('xfive:admin-unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export const adminApi = {
  get: <T = any>(url: string, config?: AxiosRequestConfig) => adminClient.get<T>(url, config),
  post: <T = any>(url: string, data?: any, config?: AxiosRequestConfig) => adminClient.post<T>(url, data, config),
  put: <T = any>(url: string, data?: any, config?: AxiosRequestConfig) => adminClient.put<T>(url, data, config),
  patch: <T = any>(url: string, data?: any, config?: AxiosRequestConfig) => adminClient.patch<T>(url, data, config),
  delete: <T = any>(url: string, config?: AxiosRequestConfig) => adminClient.delete<T>(url, config),
};

export default adminApi;
