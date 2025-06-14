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
    console.log(`🚀 API Request: ${config.method?.toUpperCase()} ${config.url}`);
    console.log('📋 Request Headers:', config.headers);
    console.log('📦 Request Data:', config.data);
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
    console.log(`✅ API Response: ${response.status} ${response.config.url}`);
    console.log('📄 Response Data:', response.data);
    return response;
  },
  (error) => {
    console.error('❌ API Response Error Details:', {
      message: error.message,
      code: error.code,
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      headers: error.response?.headers,
      config: {
        url: error.config?.url,
        method: error.config?.method,
        headers: error.config?.headers,
      }
    });
    
    // Enhanced error handling for production
    if (error.code === 'ECONNABORTED') {
      console.error('⏰ Request timeout - server may be slow to respond');
    } else if (error.response?.status >= 500) {
      console.error('🔥 Server error - backend may be experiencing issues');
    } else if (error.response?.status === 404) {
      console.error('🔍 Endpoint not found - check API configuration');
    } else if (error.code === 'ERR_NETWORK') {
      console.error('🌐 Network error - possible CORS or connectivity issue');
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
      console.log('📝 Submitting to URL:', API_ENDPOINTS.INVITE);
      
      const response: AxiosResponse<ApiResponse> = await apiClient.post(
        API_ENDPOINTS.INVITE,
        formData
      );
      return response.data;
    } catch (error) {
      console.error('❌ Submit invitation error:', error);
      
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          throw new Error('Request timed out. The server may be starting up, please wait a moment and try again.');
        } else if (error.code === 'ERR_NETWORK') {
          throw new Error('Network error. Please check if the server is running and accessible.');
        } else if (error.response?.status >= 500) {
          throw new Error('Server error. Please try again in a few moments.');
        } else if (error.response?.status === 404) {
          throw new Error('Service endpoint not found. Please check the server configuration.');
        } else if (error.response?.status === 0) {
          throw new Error('Unable to reach server. Please check your internet connection or try again later.');
        } else if (error.response) {
          const errorMessage = error.response.data?.message || `Server responded with error: ${error.response.status}`;
          throw new Error(errorMessage);
        } else if (error.request) {
          throw new Error('No response from server. Please check your internet connection and try again.');
        }
      }
      throw new Error('An unexpected error occurred. Please try again.');
    }
  },

  // Health check
  checkHealth: async (): Promise<HealthResponse> => {
    try {
      console.log('🏥 Health check URL:', API_ENDPOINTS.HEALTH);
      
      const response: AxiosResponse<HealthResponse> = await apiClient.get(
        API_ENDPOINTS.HEALTH
      );
      return response.data;
    } catch (error) {
      console.error('❌ Health check error:', error);
      
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          throw new Error('Health check timed out - server may be starting up');
        } else if (error.code === 'ERR_NETWORK') {
          throw new Error('Network error during health check');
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

  // Test direct connection
  testConnection: async (): Promise<boolean> => {
    try {
      console.log('🧪 Testing direct connection to:', API_ENDPOINTS.HEALTH);
      
      // Try with a simple fetch first
      const fetchResponse = await fetch(API_ENDPOINTS.HEALTH, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        mode: 'cors',
      });
      
      console.log('🔍 Fetch response:', {
        status: fetchResponse.status,
        statusText: fetchResponse.statusText,
        headers: Object.fromEntries(fetchResponse.headers.entries()),
      });
      
      if (fetchResponse.ok) {
        const data = await fetchResponse.json();
        console.log('✅ Direct fetch successful:', data);
        return true;
      } else {
        console.error('❌ Direct fetch failed:', fetchResponse.status, fetchResponse.statusText);
        return false;
      }
    } catch (error) {
      console.error('❌ Direct connection test failed:', error);
      return false;
    }
  },
};

export default apiService;