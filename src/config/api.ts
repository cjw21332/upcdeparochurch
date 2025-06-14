// API Configuration
const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://upcdeparochurch.onrender.com';

export const API_ENDPOINTS = {
  INVITE: `${API_BASE_URL}/api/invite`,
  HEALTH: `${API_BASE_URL}/api/health`,
  INVITATIONS: `${API_BASE_URL}/api/invitations`,
  STATS: `${API_BASE_URL}/api/stats`,
} as const;

export const API_CONFIG = {
  timeout: 30000, // Increased timeout for production
  headers: {
    'Content-Type': 'application/json',
  },
} as const;

// Debug logging for development
if (import.meta.env.DEV) {
  console.log('🔧 API Configuration:', {
    baseUrl: API_BASE_URL,
    endpoints: API_ENDPOINTS,
    isDev: import.meta.env.DEV,
    isProd: import.meta.env.PROD,
    envVar: import.meta.env.VITE_API_URL,
  });
}

export default API_BASE_URL;