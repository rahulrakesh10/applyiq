const API_BASE_URL = 'http://localhost:5005/api';

export const getAuthToken = (): string | null => {
  return localStorage.getItem('applyiq_token');
};

export const setAuthToken = (token: string) => {
  localStorage.setItem('applyiq_token', token);
};

export const removeAuthToken = () => {
  localStorage.removeItem('applyiq_token');
};

export const apiRequest = async (endpoint: string, options: RequestInit = {}) => {
  const token = getAuthToken();
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong');
  }

  return data;
};
export default apiRequest;
