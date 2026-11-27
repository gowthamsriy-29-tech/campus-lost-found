/** Registration page with client-side validation mirroring the API rules. */
import { api } from '../api.js';
import { initLayout, qs, qsa, toast, setButtonLoading, escapeHtml } from '../ui.js';
import { setSession, isLoggedIn } from '../auth.js';

initLayout('register.html');

if (isLoggedIn()) {
  window.location.replace('dashboard.html');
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
      <span>${escapeHtml(message)}</span>
    </div>`;
};

/* -------------------------------- submit -------------------------------- */
qs('#registerForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();

  const payload = {
    name: qs('#name').value.trim(),
    email: qs('#email').value.trim(),
    studentId: qs('#studentId').value.trim().toUpperCase(),
    password: qs('#password').value,
    confirmPassword: qs('#confirmPassword').value,
  };

  let valid = true;

  if (payload.name.length < 2) {
    showFieldError('name', 'Enter your full name (at least 2 characters)');
    valid = false;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    showFieldError('email', 'Enter a valid email address');
    valid = false;
  } else if (!/saiuniversity\.edu\.in$/i.test(payload.email)) {
    showFieldError('email', 'Use your Sai University email (@saiuniversity.edu.in)');
    valid = false;
  }

  if (!/^[A-Z0-9-]{4,20}$/.test(payload.studentId)) {
    showFieldError('studentId', 'Student ID must be 4-20 letters, numbers or hyphens');
    valid = false;
  }

  if (payload.password.length < 8) {
    showFieldError('password', 'Password must be at least 8 characters');
    valid = false;
  }

  if (payload.password !== payload.confirmPassword) {
    showFieldError('confirmPassword', 'Passwords do not match');
    valid = false;
  }

  if (!valid) return;

  const button = qs('#registerBtn');
  setButtonLoading(button, true, 'Creating account...');

  try {
    const response = await api.post('/auth/register', payload);
    setSession(response.token, response.data);
    toast('Your account is ready. Redirecting to your dashboard...', 'success', 'Welcome to Campus Lost & Found');
    window.setTimeout(() => {
      window.location.href = 'dashboard.html';
    }, 900);
  } catch (error) {
    setButtonLoading(button, false);

    if (error.errors?.length) {
      error.errors.forEach((fieldError) => showFieldError(fieldError.field, fieldError.message));
      showAlert(error.message);
    } else if (error.status === 409) {
      showAlert(error.message);
      showFieldError('email', 'This email or student ID is already registered');
    } else {
      showAlert(error.message);
    }
  }
});
