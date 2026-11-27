/** Login page. */
import { api } from '../api.js';
import { initLayout, qs, qsa, toast, setButtonLoading } from '../ui.js';
import { setSession, isLoggedIn, isAdmin } from '../auth.js';

initLayout('login.html');

const params = new URLSearchParams(window.location.search);
const redirectTo = params.get('redirect');

// Already signed in? Go straight to the dashboard.
if (isLoggedIn()) {
  window.location.replace(redirectTo || 'dashboard.html');
}

/* ------------------------- password visibility -------------------------- */
qsa('[data-toggle-password]').forEach((button) => {
  button.addEventListener('click', () => {
    const input = qs(`#${button.dataset.togglePassword}`);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    button.style.color = show ? 'var(--purple-600)' : '';
  });
});

/* ------------------------------ validation ------------------------------ */
const clearErrors = () => {
  qsa('.field').forEach((field) => field.classList.remove('has-error'));
  qsa('.field-error').forEach((element) => {
    element.textContent = '';
  });
  qs('#formAlert').innerHTML = '';
};

const showFieldError = (field, message) => {
  const wrapper = qs(`#${field}`)?.closest('.field');
  const errorElement = qs(`[data-error-for="${field}"]`);
  if (wrapper) wrapper.classList.add('has-error');
  if (errorElement) errorElement.textContent = message;
};

const showAlert = (message) => {
  qs('#formAlert').innerHTML = `
    <div class="alert alert-error">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>
      <span>${message}</span>
    </div>`;
};

/* -------------------------------- submit -------------------------------- */
qs('#loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();

  const email = qs('#email').value.trim();
  const password = qs('#password').value;
  let valid = true;

  if (!email) {
    showFieldError('email', 'Email is required');
    valid = false;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showFieldError('email', 'Enter a valid email address');
    valid = false;
  }

  if (!password) {
    showFieldError('password', 'Password is required');
    valid = false;
  }

  if (!valid) return;

  const button = qs('#loginBtn');
  setButtonLoading(button, true, 'Logging in...');

  try {
    const response = await api.post('/auth/login', { email, password });
    setSession(response.token, response.data);
    toast(response.message || 'Logged in successfully.', 'success', 'Welcome back');

    const destination = redirectTo || (isAdmin() ? 'admin.html' : 'dashboard.html');
    window.setTimeout(() => {
      window.location.href = destination;
    }, 500);
  } catch (error) {
    setButtonLoading(button, false);
    showAlert(error.message);
    if (error.status === 401) showFieldError('password', 'Check your email and password');
  }
});
