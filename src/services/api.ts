// API service for communicating with the backend
// Production API URL - replace with your actual Render URL after deployment
const API_BASE_URL = import.meta.env.PROD 
  ? 'https://upc-deparo-backend.onrender.com/api'  // Replace with your actual Render URL
  : 'http://localhost:5000/api';

export interface ApiResponse<T = any> {
  status: 'success' | 'error';
  message?: string;
  data?: T;
  error?: string;
  id?: string;
  timestamp?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface SubmissionData {
  surname: string;
  firstName: string;
  middleName: string;
  suffix: string;
  address: string;
  birthdate: string;
  contactNumber: string;
  email: string;
  date: string;
  guestStatus: string;
  interests: {
    christian: boolean;
    volunteer: boolean;
    member: boolean;
    baptism: boolean;
  };
  prayerRequest: string;
}

class ApiService {
  private async makeRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        ...options,
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || `HTTP error! status: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('API request failed:', error);
      return {
        status: 'error',
        message: error instanceof Error ? error.message : 'An unknown error occurred',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async submitForm(formData: SubmissionData): Promise<ApiResponse> {
    return this.makeRequest('/submit-form', {
      method: 'POST',
      body: JSON.stringify(formData),
    });
  }

  async getSubmissions(params?: {
    page?: number;
    limit?: number;
    search?: string;
    guestStatus?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<ApiResponse> {
    const queryParams = new URLSearchParams();
    
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== '') {
          queryParams.append(key, value.toString());
        }
      });
    }

    const queryString = queryParams.toString();
    const endpoint = `/submissions${queryString ? `?${queryString}` : ''}`;
    
    return this.makeRequest(endpoint);
  }

  async getSubmission(id: string): Promise<ApiResponse> {
    return this.makeRequest(`/submissions/${id}`);
  }

  async deleteSubmission(id: string): Promise<ApiResponse> {
    return this.makeRequest(`/submissions/${id}`, {
      method: 'DELETE',
    });
  }

  async getStats(): Promise<ApiResponse> {
    return this.makeRequest('/stats');
  }

  async healthCheck(): Promise<ApiResponse> {
    try {
      const baseUrl = import.meta.env.PROD 
        ? 'https://upc-deparo-backend.onrender.com'  // Replace with your actual Render URL
        : 'http://localhost:5000';
      
      const response = await fetch(`${baseUrl}/`);
      const data = await response.json();
      return data;
    } catch (error) {
      return {
        status: 'error',
        message: 'Backend server is not running',
        error: error instanceof Error ? error.message : 'Connection failed'
      };
    }
  }
}

export const apiService = new ApiService();
export default apiService;