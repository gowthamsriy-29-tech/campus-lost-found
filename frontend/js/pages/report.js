/**
 * Shared controller for report-lost.html and report-found.html.
 * The page sets <body data-report-type="lost|found">.
 */
import { api } from '../api.js';
import { initLayout, qs, qsa, toast, setButtonLoading, escapeHtml, formatDate, statusBadge, typeBadge } from '../ui.js';
import { requireAuth } from '../auth.js';
import { CATEGORIES, CAMPUS_LOCATIONS } from '../config.js';
import { matchesBlock } from '../matches.js';

const type = document.body.dataset.reportType === 'found' ? 'found' : 'lost';
const isLost = type === 'lost';
const noun = isLost ? 'lost' : 'found';

initLayout(isLost ? 'report-lost.html' : 'report-found.html');

// Only logged in students may report items.
requireAuth();

/* ------------------------------ page setup ------------------------------ */
qs('#category').insertAdjacentHTML(
  'beforeend',
  CATEGORIES.map((category) => `<option value="${category}">${category}</option>`).join('')
);

qs('#campusLocations').innerHTML = CAMPUS_LOCATIONS.map((location) => `<option value="${location}"></option>`).join('');

const dateInput = qs('#date');
const today = new Date().toISOString().split('T')[0];
dateInput.max = today;
dateInput.value = today;

/* --------------------------- image preview ------------------------------ */
const fileInput = qs('#image');
const preview = qs('#uploadPreview');
const previewImage = qs('#previewImage');
const previewName = qs('#previewName');
const uploadZone = qs('#uploadZone');
const MAX_BYTES = 5 * 1024 * 1024;

function clearPreview() {
  fileInput.value = '';
  preview.classList.remove('is-visible');
  uploadZone.style.display = '';
  previewImage.removeAttribute('src');
}

function handleFile(file) {
  if (!file) return;

  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowed.includes(file.type)) {
    showFieldError('image', 'Please choose a JPG, PNG, WEBP or GIF image.');
    clearPreview();
    return;
  }

  if (file.size > MAX_BYTES) {
    showFieldError('image', 'That image is larger than 5 MB. Please choose a smaller file.');
    clearPreview();
    return;
  }

  showFieldError('image', '');
  const reader = new FileReader();
  reader.onload = (event) => {
    previewImage.src = event.target.result;
    previewName.textContent = `${file.name} · ${(file.size / 1024).toFixed(0)} KB`;
    preview.classList.add('is-visible');
    uploadZone.style.display = 'none';
  };
  reader.readAsDataURL(file);
}

fileInput.addEventListener('change', (event) => handleFile(event.target.files[0]));
qs('#removeImage').addEventListener('click', clearPreview);

['dragenter', 'dragover'].forEach((name) => {
  uploadZone.addEventListener(name, (event) => {
    event.preventDefault();
    uploadZone.classList.add('is-dragover');
  });
});

['dragleave', 'drop'].forEach((name) => {
  uploadZone.addEventListener(name, (event) => {
    event.preventDefault();
    uploadZone.classList.remove('is-dragover');
  });
});

uploadZone.addEventListener('drop', (event) => {
  const file = event.dataTransfer.files[0];
  if (!file) return;
  const transfer = new DataTransfer();
  transfer.items.add(file);
  fileInput.files = transfer.files;
  handleFile(file);
});

/* ------------------------------ validation ------------------------------ */
function clearErrors() {
  qsa('.field').forEach((field) => field.classList.remove('has-error'));
  qsa('.field-error').forEach((element) => {
    element.textContent = '';
  });
  qs('#formAlert').innerHTML = '';
}

function showFieldError(field, message) {
  const wrapper = qs(`#${field}`)?.closest('.field');
  const errorElement = qs(`[data-error-for="${field}"]`);
  if (wrapper) wrapper.classList.add('has-error');
  if (errorElement) errorElement.textContent = message;
}

function showAlert(message) {
  qs('#formAlert').innerHTML = `
    <div class="alert alert-error">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>
      <span>${escapeHtml(message)}</span>
    </div>`;
}

function validate(payload) {
  let valid = true;

  if (payload.itemName.length < 3) {
    showFieldError('itemName', 'Item name must be at least 3 characters');
    valid = false;
  }
  if (!payload.category) {
    showFieldError('category', 'Please choose a category');
    valid = false;
  }
  if (payload.description.length < 10) {
    showFieldError('description', 'Please write at least 10 characters');
    valid = false;
  }
  if (!payload.location) {
    showFieldError('location', 'Location is required');
    valid = false;
  }
  if (!payload.date) {
    showFieldError('date', 'Please choose a date');
    valid = false;
  } else if (payload.date > today) {
    showFieldError('date', 'The date cannot be in the future');
    valid = false;
  }

  return valid;
}

/* -------------------------------- submit -------------------------------- */
qs('#reportForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();

  const payload = {
    itemName: qs('#itemName').value.trim(),
    category: qs('#category').value,
    description: qs('#description').value.trim(),
    location: qs('#location').value.trim(),
    date: qs('#date').value,
    additionalDetails: qs('#additionalDetails').value.trim(),
    type,
  };

  if (!validate(payload)) {
    window.scrollTo({ top: 240, behavior: 'smooth' });
    return;
  }

  const formData = new FormData();
  Object.entries(payload).forEach(([key, value]) => formData.append(key, value));
  if (fileInput.files[0]) formData.append('image', fileInput.files[0]);

  const button = qs('#submitBtn');
  setButtonLoading(button, true, 'Submitting report...');

  try {
    const response = await api.post('/items', formData);
    showSuccess(response);
    toast(response.message || 'Report submitted.', 'success', 'Report created');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (error) {
    setButtonLoading(button, false);

    if (error.errors?.length) {
      error.errors.forEach((fieldError) => showFieldError(fieldError.field, fieldError.message));
    }
    if (error.status === 401) {
      showAlert('Your session has expired. Please log in again.');
      window.setTimeout(() => (window.location.href = 'login.html'), 1200);
      return;
    }
    showAlert(error.message);
  }
});

/* ------------------------------ success UI ------------------------------ */
function showSuccess(response) {
  const item = response.data;
  const matches = response.matches || [];

  qs('#reportArea').innerHTML = `
    <div class="card card-pad mb-3" style="border-color: var(--green-500); background: linear-gradient(180deg, #f4fdf8, #ffffff)">
      <div class="inline-flex" style="gap: 14px; align-items: flex-start">
        <span style="width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; background: var(--green-50); color: var(--green-600); flex: none">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.5 2.5L16 9.5"/></svg>
        </span>
        <div>
          <h2 style="font-size: 1.3rem; margin: 0 0 4px">Your ${noun} item report is live</h2>
          <p class="text-muted mb-0" style="font-size: 0.92rem">
            Report ID <code>${escapeHtml(item._id)}</code> &middot; ${escapeHtml(item.category)} &middot; ${escapeHtml(item.location)}
          </p>
        </div>
      </div>

      <div class="detail-meta-grid" style="margin-bottom: 0">
        <div class="meta-item">
          <span class="meta-icon">${iconTag('box')}</span>
          <div>
            <small>Item</small>
            <strong>${escapeHtml(item.itemName)}</strong>
          </div>
        </div>
        <div class="meta-item">
          <span class="meta-icon">${iconTag('calendar')}</span>
          <div>
            <small>Date ${noun}</small>
            <strong>${formatDate(item.date)}</strong>
          </div>
        </div>
        <div class="meta-item">
          <span class="meta-icon">${iconTag('tag')}</span>
          <div>
            <small>Listing</small>
            <strong style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap">
              ${typeBadge(item.type)} ${statusBadge(item.status)}
            </strong>
          </div>
        </div>
        <div class="meta-item">
          <span class="meta-icon">${iconTag('pin')}</span>
          <div>
            <small>Location</small>
            <strong>${escapeHtml(item.location)}</strong>
          </div>
        </div>
      </div>

      <div class="form-actions" style="margin-top: 18px">
        <a class="btn" href="item-details.html?id=${item._id}">View my report</a>
        <a class="btn btn-outline" href="dashboard.html">Go to dashboard</a>
        <button class="btn btn-ghost" type="button" onclick="window.location.reload()">Report another item</button>
      </div>
    </div>

    <div class="card card-pad">
      <div class="section-head" style="margin-bottom: 18px">
        <div>
          <span class="eyebrow">Smart matching</span>
          <h2 style="font-size: 1.25rem">Possible matches for your ${noun} item</h2>
        </div>
      </div>
      ${matchesBlock(matches, type)}
    </div>`;
}

/** Tiny inline icon helper so the template above stays readable. */
function iconTag(name) {
  const paths = {
    box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    tag: '<path d="M3 12V4h8l9 9-8 8z"/><circle cx="7.5" cy="7.5" r="1.3"/>',
    pin: '<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.box}</svg>`;
}
