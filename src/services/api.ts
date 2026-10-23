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
  mongodb_connected?: boolean;
  deleted_count?: number;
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
  private token: string | null = null;
  sessionExpiresAt = 0;

  async login(password: string): Promise<ApiResponse<{ token: string; expiresIn: number }>> {
    this.logout();
    const response = await this.makeRequest<{ token: string; expiresIn: number }>('/auth/login', {
      method: 'POST', body: JSON.stringify({ password }),
    });
    if (response.status === 'success' && response.data) {
      this.token = response.data.token;
      this.sessionExpiresAt = Date.now() + (response.data.expiresIn || 3600) * 1000;
    }
    return response;
  }

  logout() {
    this.token = null;
    this.sessionExpiresAt = 0;
  }

  private async makeRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const url = `${API_BASE_URL}${endpoint}`;
      
      const response = await fetch(url, {
        ...options,
        signal: options.signal ?? AbortSignal.timeout(15000),
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
          ...options.headers,
        },
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        if (response.status === 401 && endpoint !== '/auth/login') {
          this.logout();
          window.dispatchEvent(new Event('admin-session-expired'));
        }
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
    attendeesStatus?: string;
    department?: string;
    dateFrom?: string;
    dateTo?: string;
    infoRequested?: string;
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

  async updateSubmission(id: string, formData: SubmissionData): Promise<ApiResponse> {
    return this.makeRequest(`/submissions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(formData),
    });
  }

  async deleteSubmission(id: string): Promise<ApiResponse> {
    return this.makeRequest(`/submissions/${id}`, {
      method: 'DELETE',
    });
  }

  async batchDeleteSubmissions(ids: string[]): Promise<ApiResponse> {
    return this.makeRequest('/submissions/batch-delete', {
      method: 'DELETE',
      body: JSON.stringify({ ids }),
    });
  }

  async getStats(): Promise<ApiResponse> {
    return this.makeRequest('/stats');
  }

  async healthCheck(): Promise<ApiResponse> {
    try {
      
      const response = await fetch(`${API_ROOT_URL}/`, { signal: AbortSignal.timeout(10000), cache: 'no-store' });
      const data = await response.json();
      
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
