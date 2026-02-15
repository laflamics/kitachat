import axios from 'axios';
import { User } from '../types';

const API_URL = (import.meta.env.VITE_API_URL as string) || 'http://localhost:8080/api';

interface AuthResponse {
  token: string;
  user: User;
}

const api = axios.create({
  baseURL: API_URL,
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const registerUser = async (name: string): Promise<AuthResponse> => {
  const response = await api.post('/auth/register', { name });

  localStorage.setItem('auth_token', response.data.token);
  localStorage.setItem('user_id', response.data.user.id);

  return response.data;
};

export const loginUser = async (privateKey: string): Promise<AuthResponse> => {
  const response = await api.post('/auth/login', { private_key: privateKey });

  localStorage.setItem('auth_token', response.data.token);
  localStorage.setItem('user_id', response.data.user.id);

  return response.data;
};

export const logoutUser = async () => {
  try {
    await api.post('/auth/logout');
  } catch (error) {
    console.error('Logout error:', error);
  }

  localStorage.removeItem('auth_token');
  localStorage.removeItem('user_id');
};

export const getAuthToken = () => localStorage.getItem('auth_token');
export const getUserId = () => localStorage.getItem('user_id');
export const isAuthenticated = () => !!getAuthToken();

export default api;
