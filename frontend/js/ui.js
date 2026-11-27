/**
 * Shared UI layer: navigation, footer, toasts, modals, cards, formatting.
 * Every page imports this so the design system stays consistent.
 */
import { icon, categoryIcon } from './icons.js';
import { assetUrl } from './api.js';
import { getUser, isLoggedIn, isAdmin, initials, logout } from './auth.js';
import { BUILD } from './config.js';

/* ------------------------------- helpers -------------------------------- */
export const qs = (selector, scope = document) => scope.querySelector(selector);
export const qsa = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function timeAgo(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  const units = [
    [60, 'second'],
    [60, 'minute'],
    [24, 'hour'],
    [7, 'day'],
    [4.34, 'week'],
    [12, 'month'],
  ];

  let amount = Math.abs(seconds);
  let unit = 'second';

  for (const [size, name] of units) {
    if (amount < size) {
      unit = name;
      break;
    }
    amount /= size;
    unit = name;
  }

  if (unit === 'second' && amount < 45) return 'just now';
  const rounded = Math.max(1, Math.round(amount));
  return `${rounded} ${unit}${rounded === 1 ? '' : 's'} ago`;
}

export const debounce = (fn, wait = 350) => {
  let timer;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), wait);
  };
};

/* -------------------------------- badges -------------------------------- */
export function typeBadge(type) {
  const isLost = String(type).toLowerCase() === 'lost';
  return `<span class="badge ${isLost ? 'badge-lost' : 'badge-found'}">${icon(isLost ? 'search' : 'check-circle')}${isLost ? 'Lost' : 'Found'}</span>`;
}

export function statusBadge(status) {
  const key = String(status || 'active').toLowerCase();
  const labels = { active: 'Active', claimed: 'Claim pending', recovered: 'Recovered', pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };
  return `<span class="badge badge-${key}">${labels[key] || key}</span>`;
}

/* ------------------------------ item cards ------------------------------ */
export function itemCard(item, { showStatus = true } = {}) {
  const image = item.image
    ? `<img src="${assetUrl(item.image)}" alt="${escapeHtml(item.itemName)}" loading="lazy" />`
    : `<div class="media-placeholder">${icon(categoryIcon(item.category))}</div>`;

  return `
    <article class="item-card">
      <div class="item-media">
        ${image}
        <div class="media-badges">
          ${typeBadge(item.type)}
          ${showStatus ? statusBadge(item.status) : ''}
        </div>
      </div>
      <div class="item-body">
        <h3 class="item-title">${escapeHtml(item.itemName)}</h3>
        <p class="item-desc">${escapeHtml(item.description)}</p>
        <div class="item-meta">
          <span>${icon('tag')}<span class="truncate">${escapeHtml(item.category)}</span></span>
          <span>${icon('pin')}<span class="truncate">${escapeHtml(item.location)}</span></span>
          <span>${icon('calendar')}<span>${formatDate(item.date)}</span></span>
        </div>
      </div>
      <div class="item-card-footer">
        <a class="btn btn-outline btn-sm" href="item-details.html?id=${item._id}">View details ${icon('arrow-right')}</a>
      </div>
    </article>`;
}

export function skeletonCards(count = 6) {
  return Array.from({ length: count })
    .map(() => '<div class="skeleton skeleton-card"></div>')
    .join('');
}

export function emptyState({ iconName = 'inbox', title, text, action = '' }) {
  return `
    <div class="empty-state">
      <div class="empty-art">${icon(iconName)}</div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(text)}</p>
      ${action}
    </div>`;
}

/* -------------------------------- toasts -------------------------------- */
let toastStack;

function ensureToastStack() {
  if (!toastStack) {
    toastStack = document.createElement('div');
    toastStack.className = 'toast-stack';
    toastStack.setAttribute('role', 'status');
    toastStack.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastStack);
  }
  return toastStack;
}

/**
 * Show a notification.
 * @param {string} message
 * @param {'success'|'error'|'info'} type
 * @param {string} title
 */
export function toast(message, type = 'success', title = '') {
  const stack = ensureToastStack();
  const icons = { success: 'check', error: 'alert', info: 'info' };
  const element = document.createElement('div');
  element.className = `toast ${type}`;
  element.innerHTML = `
    <span class="toast-icon">${icon(icons[type] || 'info')}</span>
    <div class="toast-body">
      ${title ? `<strong>${escapeHtml(title)}</strong>` : ''}
      <span>${escapeHtml(message)}</span>
    </div>
    <button class="toast-close" type="button" aria-label="Dismiss notification">${icon('x')}</button>`;

  const remove = () => {
    element.classList.add('is-hiding');
    window.setTimeout(() => element.remove(), 200);
  };

  element.querySelector('.toast-close').addEventListener('click', remove);
  stack.appendChild(element);
  window.setTimeout(remove, type === 'error' ? 6500 : 4200);
}

/* -------------------------------- modals -------------------------------- */
export function openModal({ title, subtitle = '', body = '', footer = '', wide = false }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="modal-head">
        <div>
          <h3>${escapeHtml(title)}</h3>
          ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
        </div>
        <button class="modal-close" type="button" aria-label="Close dialog">${icon('x')}</button>
      </div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-actions">${footer}</div>` : ''}
    </div>`;

  const close = () => {
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
    document.body.style.overflow = '';
  };

  function onKey(event) {
    if (event.key === 'Escape') close();
  }

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) close();
  });
  backdrop.querySelector('.modal-close').addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  document.body.style.overflow = 'hidden';
  document.body.appendChild(backdrop);

  return { element: backdrop, close, body: backdrop.querySelector('.modal-body') };
}

export function confirmDialog({ title = 'Are you sure?', message = '', confirmText = 'Confirm', cancelText = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    const modal = openModal({
      title,
      body: `<p class="mb-0">${escapeHtml(message)}</p>`,
      footer: `
        <button class="btn btn-outline" data-action="cancel" type="button">${escapeHtml(cancelText)}</button>
        <button class="btn ${danger ? 'btn-danger' : ''}" data-action="confirm" type="button">${escapeHtml(confirmText)}</button>`,
    });

    modal.element.querySelector('[data-action="cancel"]').addEventListener('click', () => {
      modal.close();
      resolve(false);
    });
    modal.element.querySelector('[data-action="confirm"]').addEventListener('click', () => {
      modal.close();
      resolve(true);
    });
  });
}

/* ------------------------------- buttons -------------------------------- */
export function setButtonLoading(button, loading, loadingText = 'Please wait...') {
  if (!button) return;
  if (loading) {
    button.dataset.originalHtml = button.innerHTML;
    button.setAttribute('aria-busy', 'true');
    button.disabled = true;
    button.innerHTML = `<span class="spinner"></span>${escapeHtml(loadingText)}`;
  } else {
    button.removeAttribute('aria-busy');
    button.disabled = false;
    if (button.dataset.originalHtml) button.innerHTML = button.dataset.originalHtml;
  }
}

/* ------------------------------- header --------------------------------- */
function navLink(href, label, active) {
  const isActive = active === href;
  return `<a class="nav-link ${isActive ? 'is-active' : ''}" href="${href}" ${isActive ? 'aria-current="page"' : ''}>${label}</a>`;
}

export function renderHeader(active = '') {
  const header = qs('#site-header');
  if (!header) return;

  const user = getUser();
  const loggedIn = isLoggedIn();

  const actions = loggedIn
    ? `<div class="user-menu">
         <button class="user-chip" id="userChip" type="button" aria-haspopup="true" aria-expanded="false">
           <span class="avatar">${escapeHtml(initials(user?.name || 'Student'))}</span>
           <span>${escapeHtml((user?.name || 'Student').split(' ')[0])}</span>
           ${icon('chevron-down')}
         </button>
         <div class="user-dropdown" id="userDropdown">
           <div class="user-dropdown-head">
             <strong>${escapeHtml(user?.name || 'Student')}</strong>
             <span>${escapeHtml(user?.email || '')}</span>
           </div>
           <a class="dropdown-item" href="dashboard.html">${icon('dashboard')} My dashboard</a>
           ${isAdmin() ? `<a class="dropdown-item" href="admin.html">${icon('shield')} Admin panel</a>` : ''}
           <button class="dropdown-item danger" id="logoutBtn" type="button">${icon('logout')} Log out</button>
         </div>
       </div>`
    : `<a class="btn btn-ghost btn-sm" href="login.html">Log in</a>
       <a class="btn btn-sm" href="register.html">Register</a>`;

  header.innerHTML = `
    <nav class="nav container" aria-label="Main navigation">
      <a class="brand" href="index.html" aria-label="Campus Lost and Found home">
        <span class="brand-mark">${icon('logo')}</span>
        <span>
          Campus <strong>Lost &amp; Found</strong>
          <span class="brand-sub">Sai University</span>
        </span>
      </a>
      <button class="nav-toggle" id="navToggle" type="button" aria-label="Toggle navigation" aria-expanded="false" aria-controls="navLinks">
        ${icon('menu')}
      </button>
      <div class="nav-links" id="navLinks">
        ${navLink('index.html', 'Home', active)}
        ${navLink('browse.html', 'Browse Items', active)}
        ${navLink('report-lost.html', 'Report Lost', active)}
        ${navLink('report-found.html', 'Report Found', active)}
        ${navLink('dashboard.html', 'Dashboard', active)}
        <div class="nav-actions">${actions}</div>
      </div>
    </nav>`;

  // Mobile menu
  const toggle = qs('#navToggle', header);
  const links = qs('#navLinks', header);
  toggle?.addEventListener('click', () => {
    const open = links.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.innerHTML = icon(open ? 'x' : 'menu');
  });

  // User dropdown
  const chip = qs('#userChip', header);
  const dropdown = qs('#userDropdown', header);
  chip?.addEventListener('click', (event) => {
    event.stopPropagation();
    const open = dropdown.classList.toggle('is-open');
    chip.setAttribute('aria-expanded', String(open));
  });

  document.addEventListener('click', (event) => {
    if (dropdown?.classList.contains('is-open') && !dropdown.contains(event.target) && event.target !== chip) {
      dropdown.classList.remove('is-open');
      chip?.setAttribute('aria-expanded', 'false');
    }
  });

  qs('#logoutBtn', header)?.addEventListener('click', () => logout());
}

/* ------------------------------- footer --------------------------------- */
export function renderFooter() {
  const footer = qs('#site-footer');
  if (!footer) return;

  footer.innerHTML = `
    <div class="container">
      <div class="footer-grid">
        <div>
          <a class="brand" href="index.html">
            <span class="brand-mark">${icon('logo')}</span>
            <span>Campus <strong>Lost &amp; Found</strong></span>
          </a>
          <p>
            A student-run portal for Sai University that connects people who lose
            things on campus with the people who find them. Report, search, claim
            and recover - all in one place.
          </p>
        </div>
        <div>
          <h4>Explore</h4>
          <ul class="footer-links">
            <li><a href="index.html">Home</a></li>
            <li><a href="browse.html">Browse items</a></li>
            <li><a href="report-lost.html">Report a lost item</a></li>
            <li><a href="report-found.html">Report a found item</a></li>
            <li><a href="dashboard.html">My dashboard</a></li>
          </ul>
        </div>
        <div>
          <h4>Account</h4>
          <ul class="footer-links">
            <li><a href="register.html">Create an account</a></li>
            <li><a href="login.html">Log in</a></li>
            <li><a href="admin.html">Admin panel</a></li>
            <li><a href="browse.html?type=found">Recently found</a></li>
          </ul>
        </div>
        <div>
          <h4>Contact</h4>
          <div class="footer-contact">
            <span>${icon('mail')} lostfound@saiuniversity.edu.in</span>
            <span>${icon('pin')} Student Affairs Office, Sai University, Chennai</span>
            <span>${icon('clock')} Help desk: Mon - Fri, 9:00 to 17:00</span>
            <span>${icon('graduation-cap')} School of Computing and Data Science</span>
          </div>
        </div>
      </div>
      <div class="footer-bottom">
        <span>&copy; ${new Date().getFullYear()} Sai University - Campus Lost &amp; Found. Built for Web Technology and Internet Programming.</span>
        <span class="build-stamp">${escapeHtml(BUILD.label)}</span>
      </div>
    </div>`;
}

/* ------------------------------ page setup ------------------------------ */
export function initLayout(activePage = '') {
  renderHeader(activePage);
  renderFooter();
  ensureToastStack();
  observeReveals();
}

export function observeReveals() {
  const items = qsa('.reveal');
  if (!items.length || !('IntersectionObserver' in window)) {
    items.forEach((item) => item.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  items.forEach((item) => observer.observe(item));
}

/* ------------------------------ pagination ------------------------------ */
export function renderPagination(container, { page, pages, onChange }) {
  if (!container) return;
  if (!pages || pages <= 1) {
    container.innerHTML = '';
    return;
  }

  const numbers = [];
  const push = (value) => {
    if (value >= 1 && value <= pages && !numbers.includes(value)) numbers.push(value);
  };

  push(1);
  for (let value = page - 1; value <= page + 1; value += 1) push(value);
  push(pages);

  const sorted = numbers.sort((a, b) => a - b);
  let previous = 0;
  const buttons = [];

  sorted.forEach((value) => {
    if (previous && value - previous > 1) buttons.push('<span class="text-muted">...</span>');
    buttons.push(
      `<button class="page-btn ${value === page ? 'is-active' : ''}" type="button" data-page="${value}" ${
        value === page ? 'aria-current="page"' : ''
      }>${value}</button>`
    );
    previous = value;
  });

  container.innerHTML = `
    <button class="page-btn" type="button" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Previous page">${icon('chevron-left')}</button>
    ${buttons.join('')}
    <button class="page-btn" type="button" data-page="${page + 1}" ${page >= pages ? 'disabled' : ''} aria-label="Next page">${icon('chevron-right')}</button>`;

  container.querySelectorAll('[data-page]').forEach((button) => {
    button.addEventListener('click', () => {
      const target = Number(button.dataset.page);
      if (target >= 1 && target <= pages && target !== page) onChange(target);
    });
  });
}

/** Animated number counter used by the home page statistics. */
export function countUp(element, target, duration = 900) {
  if (!element) return;
  const value = Number(target) || 0;
  const start = performance.now();

  const step = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = String(Math.round(value * eased));
    if (progress < 1) requestAnimationFrame(step);
  };

  requestAnimationFrame(step);
}

/* Re-export the icon helpers so pages only need one import from ui.js. */
export { icon, categoryIcon };
