import api from './authService';
import { User } from '../types';

// Users
export const getCurrentUser = async (): Promise<User> => {
  const response = await api.get('/users/me');
  return response.data.user;
};

export const getUser = async (userId: string): Promise<User> => {
  const response = await api.get(`/users/${userId}`);
  return response.data.user;
};

export const updateUser = async (userId: string, data: Partial<User>): Promise<User> => {
  const response = await api.put(`/users/${userId}`, data);
  return response.data.user;
};

export const searchUsers = async (query: string): Promise<User[]> => {
  const response = await api.get('/users/search', { params: { q: query } });
  return response.data.users || [];
};
