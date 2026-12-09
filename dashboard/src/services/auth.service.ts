import { api } from '@/lib/axios'
import type { ApiResponse, AuthResponse, User } from '@/types/api.types'

export const authService = {
  register: (data: { name: string; email: string; password: string; phone?: string }) =>
    api.post<ApiResponse<AuthResponse>>('/auth/register', data).then((r) => r.data.data),

  // `portal: 'admin'` makes the API refuse a customer account exactly like a
  // wrong password — this panel is for admin and staff only.
  login: (data: { email: string; password: string }) =>
    api.post<ApiResponse<AuthResponse>>('/auth/login', { ...data, portal: 'admin' }).then((r) => r.data.data),

  logout: (refreshToken: string) =>
    api.post<ApiResponse<{ message: string }>>('/auth/logout', { refreshToken }).then((r) => r.data.data),

  forgotPassword: (email: string) =>
    api.post<ApiResponse<{ message: string }>>('/auth/forgot-password', { email }).then((r) => r.data.data),

  resetPassword: (data: { email: string; otp: string; newPassword: string }) =>
    api.post<ApiResponse<{ message: string }>>('/auth/reset-password', data).then((r) => r.data.data),
}

export const userService = {
  getProfile: () =>
    api.get<ApiResponse<User>>('/users/me').then((r) => r.data.data),

  updateProfile: (data: { name?: string; phone?: string; avatarUrl?: string }) =>
    api.patch<ApiResponse<User>>('/users/me', data).then((r) => r.data.data),
}
