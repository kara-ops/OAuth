import axios from 'axios';

// Use environment variable for backend URL, fallback to localhost for development
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// Create base instance
const apiClient = axios.create({
  baseURL: API_URL,
  withCredentials: true, // Important for sending/receiving the refresh cookie
});

// State for deduplicating refresh requests (Single-flight token refresh)
let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

const subscribeTokenRefresh = (cb: (token: string) => void) => {
  refreshSubscribers.push(cb);
};

const onRefreshed = (token: string) => {
  refreshSubscribers.map((cb) => cb(token));
  refreshSubscribers = [];
};

// Interceptor to attach access token to requests
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Interceptor to handle 401s and refresh token
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const requestUrl: string = originalRequest?.url || '';
    const isAuthEndpoint =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/create-user') ||
      requestUrl.includes('/auth/onboarding') ||
      requestUrl.includes('/auth/refresh');

    // If error is 401 on a protected request and we haven't retried yet
    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        // If a refresh is already in progress, queue this request
        return new Promise((resolve) => {
          subscribeTokenRefresh((token: string) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            resolve(apiClient(originalRequest));
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;
      
      try {
        // Attempt to refresh the token
        const response = await axios.post(
          `${API_URL}/auth/refresh`,
          {},
          { withCredentials: true }
        );
        
        const { access_token } = response.data;
        
        // Save new token
        localStorage.setItem('access_token', access_token);
        
        // Notify all queued requests
        isRefreshing = false;
        onRefreshed(access_token);
        
        // Update header and retry original request
        originalRequest.headers.Authorization = `Bearer ${access_token}`;
        return apiClient(originalRequest);
        
      } catch (refreshError) {
        // Refresh failed (e.g. refresh token expired or missing)
        isRefreshing = false;
        refreshSubscribers = []; // clear queue
        localStorage.removeItem('access_token');
        // Optional: emit an event or call a function to log out globally
        window.dispatchEvent(new Event('auth:unauthorized'));
        return Promise.reject(refreshError);
      }
    }
    
    return Promise.reject(error);
  }
);

export default apiClient;
