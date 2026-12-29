import api from './axiosInstance';

export type UserRole = 'USER' | 'PARTNER' | 'ADMIN';

export const getMyRole = async (): Promise<UserRole> => {
  const res = await api.get('/api/v1/users/role');
  return res.data.data.role;
};

export const updateMyName = (name: string) => api.patch('/api/v1/users/name', { name });

export const deleteProfileImage = () => api.delete('/api/v1/users/profile-image');

export const withdrawMyAccount = () => api.delete('/api/v1/users/withdrawal');
