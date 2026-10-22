// API service for communicating with the backend
// Production API URL - UPDATED WITH CORRECT RENDER URL
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.PROD
  ? 'https://upc-deparo-backend.onrender.com/api'
  : 'http://localhost:5000/api');
const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, '');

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
  dateOfBaptism: string;
  contactNumber: string;
  email: string;
  dateOfSubmission: string;
  attendeesStatus: string;
  interests: {
    christian: boolean;
    volunteer: boolean;
    member: boolean;
    baptism: boolean;
  };
  department: string;
  prayerRequest: string;
}

class ApiService {
  private async makeRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const url = `${API_BASE_URL}${endpoint}`;
      console.log(`🌐 Making API request to: ${url}`);
      
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        ...options,
      });

      console.log(`📡 API Response Status: ${response.status}`);
      
      const data = await response.json();
      console.log('📊 API Response Data:', data);
      
      if (!response.ok) {
        throw new Error(data.message || `HTTP error! status: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('❌ API request failed:', error);
      return {
        status: 'error',
        message: error instanceof Error ? error.message : 'An unknown error occurred',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async submitForm(formData: SubmissionData): Promise<ApiResponse> {
    console.log('📝 Submitting form data:', formData);
    return this.makeRequest('/submit-form', {
      method: 'POST',
      body: JSON.stringify(formData),
    });
  }

  async getSubmissions(params?: {
    page?: number;
    limit?: number;
    sort?: 'newest' | 'oldest' | 'a-z' | 'z-a';
    search?: string;
    guestStatus?: string;
    attendeesStatus?: string;
    department?: string;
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
    
    console.log('📋 Fetching submissions with params:', params);
    return this.makeRequest(endpoint);
  }

  async getSubmission(id: string): Promise<ApiResponse> {
    return this.makeRequest(`/submissions/${id}`);
  }

  async updateSubmission(id: string, formData: SubmissionData): Promise<ApiResponse> {
    console.log('📝 Updating submission:', id, formData);
    return this.makeRequest(`/submissions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(formData),
    });
  }

  async deleteSubmission(id: string): Promise<ApiResponse> {
    console.log('🗑️ Deleting submission:', id);
    return this.makeRequest(`/submissions/${id}`, {
      method: 'DELETE',
    });
  }

  async batchDeleteSubmissions(): Promise<ApiResponse> {
    console.log('🗑️ Initiating batch delete of all submissions...');
    return this.makeRequest('/submissions/batch-delete', {
      method: 'DELETE',
    });
  }

  async getStats(): Promise<ApiResponse> {
    console.log('📊 Fetching statistics...');
    return this.makeRequest('/stats');
  }

  async healthCheck(): Promise<ApiResponse> {
    try {
      console.log(`🏥 Health check URL: ${API_ROOT_URL}/`);
      
      const response = await fetch(`${API_ROOT_URL}/`);
      const data = await response.json();
      
      console.log('🏥 Health check response:', data);
      return data;
    } catch (error) {
      console.error('❌ Health check failed:', error);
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
