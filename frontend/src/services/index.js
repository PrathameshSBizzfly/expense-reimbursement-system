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
  team: () => unwrap(api.get('/manager/team')),
};

/** Returns { ...data, message } for endpoints whose message matters (e.g. "email could not be sent"). */
const withMessage = (promise) => promise.then((res) => ({ ...res.data.data, message: res.data.message }));

export const adminService = {
  dashboard: () => unwrap(api.get('/admin/dashboard')),
  users: (params) => unwrap(api.get('/admin/users', { params })),
  user: (id) => unwrap(api.get(`/admin/users/${id}`)),
  // Creates a PENDING account and sends the invitation. Result: { user, invitation, email: { sent, reason? }, message }
  createUser: (data) => withMessage(api.post('/admin/users', data)),
  updateUser: (id, data) => unwrap(api.put(`/admin/users/${id}`, data)),
  deleteUser: (id) => unwrap(api.delete(`/admin/users/${id}`)),
  claims: (params) => unwrap(api.get('/admin/claims', { params })),
  invitations: (params) => unwrap(api.get('/admin/invitations', { params })),
  resendInvitation: (userId) => withMessage(api.post(`/admin/users/${userId}/resend-invitation`)),
  emailStatus: () => unwrap(api.get('/admin/email/status')),
};

export const notificationService = {
  list: (params) => unwrap(api.get('/notifications', { params })),
  unreadCount: () => unwrap(api.get('/notifications/unread-count')).then((d) => d.count),
  markRead: (id) => unwrap(api.patch(`/notifications/${id}/read`)),
  markAllRead: () => unwrap(api.patch('/notifications/mark-all-read')),
  remove: (id) => unwrap(api.delete(`/notifications/${id}`)),
};

// Public: used by the Accept Invitation page (no login).
export const invitationService = {
  validate: (token) => unwrap(api.post('/invitations/validate', { token })),
  accept: (data) => withMessage(api.post('/invitations/accept', data)),
};
