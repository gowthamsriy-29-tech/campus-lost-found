/**
 * Session helpers - the JWT and the user profile live in localStorage.
 * The token is always sent in the Authorization header by api.js; the server
 * never trusts anything the browser says about roles.
 */
import { api } from './api.js';

const TOKEN_KEY = 'clf_token';
const USER_KEY = 'clf_user';

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export function getUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setSession(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export const isLoggedIn = () => Boolean(getToken() && getUser());
export const isAdmin = () => getUser()?.role === 'admin';

export function logout({ redirect = 'index.html', silent = false } = {}) {
  clearSession();
  if (!silent) {
    // Imported lazily to avoid a circular import with ui.js
    import('./ui.js').then(({ toast }) => toast('You have been logged out.', 'info', 'Signed out'));
  }
  window.setTimeout(() => {
    window.location.href = redirect;
  }, silent ? 0 : 500);
}

/** Re-validate the stored token against the API and refresh the cached profile. */
export async function refreshUser() {
  if (!getToken()) return null;
  try {
    const { data } = await api.get('/auth/me');
    setSession(getToken(), data);
    return data;
  } catch (error) {
    if (error.status === 401) clearSession();
    return null;
  }
}

/** Redirect to the login page when the visitor is not authenticated. */
export function requireAuth() {
  if (isLoggedIn()) return true;
  const current = `${window.location.pathname.split('/').pop() || 'index.html'}${window.location.search}`;
  window.location.href = `login.html?redirect=${encodeURIComponent(current)}`;
  return false;
}

/** Admin-only guard for admin.html. */
export function requireAdmin() {
  if (!requireAuth()) return false;
  if (isAdmin()) return true;
  window.location.href = 'dashboard.html';
  return false;
}

/** Initials for the avatar chip, e.g. "Aarav Sharma" -> "AS". */
export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}
