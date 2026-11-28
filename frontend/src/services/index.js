import { api, unwrap } from './api.js';

export const authService = {
  login: (email, password) => unwrap(api.post('/auth/login', { email, password })).then((d) => d.user),
  logout: () => api.post('/auth/logout'),
  me: () => unwrap(api.get('/auth/me')).then((d) => d.user),
};

export const claimService = {
  create: (formData) => unwrap(api.post('/claims', formData)),
  update: (id, formData) => unwrap(api.put(`/claims/${id}`, formData)),
  myClaims: (params) => unwrap(api.get('/claims/my', { params })),
  get: (id) => unwrap(api.get(`/claims/${id}`)),
  receipt: (id, download = false) =>
    api.get(`/claims/${id}/receipt`, { params: download ? { download: 1 } : {}, responseType: 'blob' }),
};

export const employeeService = {
  dashboard: () => unwrap(api.get('/employee/dashboard')),
};

export const managerService = {
  dashboard: () => unwrap(api.get('/manager/dashboard')),
  claims: (params) => unwrap(api.get('/manager/claims', { params })),
  claim: (id) => unwrap(api.get(`/manager/claims/${id}`)),
  approve: (id, note) => unwrap(api.patch(`/manager/claims/${id}/approve`, { note })),
  reject: (id, note) => unwrap(api.patch(`/manager/claims/${id}/reject`, { note })),
  history: (params) => unwrap(api.get('/manager/history', { params })),
};

export const adminService = {
  dashboard: () => unwrap(api.get('/admin/dashboard')),
  users: (params) => unwrap(api.get('/admin/users', { params })),
  user: (id) => unwrap(api.get(`/admin/users/${id}`)),
  createUser: (data) => unwrap(api.post('/admin/users', data)),
  updateUser: (id, data) => unwrap(api.put(`/admin/users/${id}`, data)),
  deleteUser: (id) => unwrap(api.delete(`/admin/users/${id}`)),
  claims: (params) => unwrap(api.get('/admin/claims', { params })),
};
