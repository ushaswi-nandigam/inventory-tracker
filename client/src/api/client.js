import axios from 'axios';

/**
 * One axios instance for the whole app, pointed at the relative /api path.
 * In development Vite proxies that to the backend; in production the API is
 * served from the same origin. Either way the browser holds no backend URL
 * and no secret.
 */
export const api = axios.create({
  baseURL: '/api',
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Turns an axios failure into a plain message the UI can show. The backend
 * sends { success, message, errors? }; a network failure sends nothing at all,
 * and the two need to read differently to the user.
 */
export function toErrorMessage(error) {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.code === 'ECONNABORTED') return 'The request timed out. Is the API running?';
  if (!error.response) return 'Cannot reach the API. Is the server running on port 5000?';
  return error.message ?? 'Something went wrong.';
}

export async function getHealth() {
  const { data } = await api.get('/health');
  return data;
}

export default api;
