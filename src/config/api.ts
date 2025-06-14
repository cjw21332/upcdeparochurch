// API Configuration
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const API_ENDPOINTS = {
  INVITE: `${API_BASE_URL}/api/invite`,
  HEALTH: `${API_BASE_URL}/api/health`,
  INVITATIONS: `${API_BASE_URL}/api/invitations`,
  STATS: `${API_BASE_URL}/api/stats`,
} as const;

export const API_CONFIG = {
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
} as const;

export default API_BASE_URL;