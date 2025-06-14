import axios, { AxiosResponse } from 'axios';
import { API_ENDPOINTS, API_CONFIG } from '../config/api';

// Create axios instance with default config
const apiClient = axios.create({
  timeout: API_CONFIG.timeout,
  headers: API_CONFIG.headers,
});

// Request interceptor for logging
apiClient.interceptors.request.use(
  (config) => {
    if (import.meta.env.DEV) {
      console.log(`🚀 API Request: ${config.method?.toUpperCase()} ${config.url}`);
    }
    return config;
  },
  (error) => {
    console.error('❌ API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for logging and error handling
apiClient.interceptors.response.use(
  (response) => {
    if (import.meta.env.DEV) {
      console.log(`✅ API Response: ${response.status} ${response.config.url}`);
    }
    return response;
  },
  (error) => {
    console.error('❌ API Response Error:', error.response?.data || error.message);
    
    // Enhanced error handling for production
    if (error.code === 'ECONNABORTED') {
      console.error('⏰ Request timeout - server may be slow to respond');
    } else if (error.response?.status >= 500) {
      console.error('🔥 Server error - backend may be experiencing issues');
    } else if (error.response?.status === 404) {
      console.error('🔍 Endpoint not found - check API configuration');
    }
    
    return Promise.reject(error);
  }
);

export interface FormData {
  name: string;
  phone: string;
  email: string;
  address: string;
  visitorType: string;
  infoInterests: string[];
  prayerRequest: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error_code?: string;
}

export interface HealthResponse {
  status: string;
  message: string;
  timestamp: string;
  version?: string;
  environment?: string;
  database?: string;
  database_name?: string;
  stats?: {
    total_invitations: number;
    month_count: number;
  };
}

export const apiService = {
  // Submit invitation form
  submitInvitation: async (formData: FormData): Promise<ApiResponse> => {
    try {
      const response: AxiosResponse<ApiResponse> = await apiClient.post(
        API_ENDPOINTS.INVITE,
        formData
      );
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          throw new Error('Request timed out. The server may be starting up, please wait a moment and try again.');
        } else if (error.response?.status >= 500) {
          throw new Error('Server error. Please try again in a few moments.');
        } else if (error.response?.status === 404) {
          throw new Error('Service not found. Please check your connection.');
        } else if (error.response) {
          const errorMessage = error.response.data?.message || 'Server error. Please try again.';
          throw new Error(errorMessage);
        } else if (error.request) {
          throw new Error('Unable to connect to server. Please check your internet connection and try again.');
        }
      }
      throw new Error('An unexpected error occurred. Please try again.');
    }
  },

  // Health check
  checkHealth: async (): Promise<HealthResponse> => {
    try {
      const response: AxiosResponse<HealthResponse> = await apiClient.get(
        API_ENDPOINTS.HEALTH
      );
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          throw new Error('Health check timed out - server may be starting up');
        }
      }
      throw new Error('Health check failed');
    }
  },

  // Get invitations (admin)
  getInvitations: async (params?: {
    limit?: number;
    skip?: number;
    visitor_type?: string;
    status?: string;
  }): Promise<ApiResponse> => {
    try {
      const response: AxiosResponse<ApiResponse> = await apiClient.get(
        API_ENDPOINTS.INVITATIONS,
        { params }
      );
      return response.data;
    } catch (error) {
      throw new Error('Failed to fetch invitations');
    }
  },

  // Get statistics
  getStats: async (): Promise<ApiResponse> => {
    try {
      const response: AxiosResponse<ApiResponse> = await apiClient.get(
        API_ENDPOINTS.STATS
      );
      return response.data;
    } catch (error) {
      throw new Error('Failed to fetch statistics');
    }
  },
};

export default apiService;