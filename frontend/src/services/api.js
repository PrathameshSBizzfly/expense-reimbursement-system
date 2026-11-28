import axios from 'axios';

/**
 * Shared Axios instance. The JWT lives in an httpOnly cookie set by the server,
 * so it is never stored in localStorage or readable by JavaScript.
 */
export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 20000,
});

export const UNAUTHORIZED_EVENT = 'auth:unauthorized';

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    // Session expired or invalid while using the app -> let AuthContext log the user out.
    if (error.response?.status === 401 && !url.includes('/auth/')) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    return Promise.reject(error);
  },
);

/** Unwraps the { success, data } envelope used by every API response. */
export const unwrap = (promise) => promise.then((res) => res.data.data);

/** Turns any Axios error into a human-readable message. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.error?.message) return error.response.data.error.message;
  if (error?.code === 'ERR_NETWORK') return 'Cannot reach the server. Is the backend running?';
  if (error?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  return fallback;
}

/** Field-level validation errors from the API: { fieldName: message }. */
export function getFieldErrors(error) {
  const details = error?.response?.data?.error?.details;
  if (!Array.isArray(details)) return {};
  return details.reduce((acc, d) => {
    if (d.field && !acc[d.field]) acc[d.field] = d.message;
    return acc;
  }, {});
}
