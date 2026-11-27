/** Home page: live statistics, recent listings and the hero search. */
import { api } from '../api.js';
import { icon, categoryIcon } from '../icons.js';
import { initLayout, qs, itemCard, countUp, escapeHtml, formatDate, typeBadge } from '../ui.js';
import { assetUrl } from '../api.js';

initLayout('index.html');

/* ------------------------------ hero search ----------------------------- */
qs('#heroSearch')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const term = qs('#heroSearchInput').value.trim();
  window.location.href = term ? `browse.html?search=${encodeURIComponent(term)}` : 'browse.html';
});

/* ------------------------------ statistics ------------------------------ */
async function loadStats() {
  try {
    const { data } = await api.get('/stats');
    const mapping = [
      ['#statTotal', data.totalItems],
      ['#statRecovered', data.recoveredItems],
      ['#statLost', data.activeLost],
      ['#statFound', data.activeFound],
    ];

    mapping.forEach(([selector, value]) => {
      const element = qs(selector);
      if (!element) return;
      element.dataset.target = String(value);
      countUp(element, value);
    });
  } catch (error) {
    document.querySelectorAll('.stat-value').forEach((element) => {
      element.textContent = '—';
    });
    console.error('Could not load statistics:', error.message);
  }
}

/* --------------------------- recent listings ---------------------------- */
function heroRow(item) {
  return `
    <a class="hero-visual-item" href="item-details.html?id=${item._id}">
      <span class="hero-visual-thumb">${icon(categoryIcon(item.category))}</span>
      <span>
        <strong>${escapeHtml(item.itemName)}</strong>
        <small>${escapeHtml(item.location)} &middot; ${formatDate(item.date)}</small>
      </span>
      <span class="hero-visual-badge">${typeBadge(item.type)}</span>
    </a>`;
}

async function loadRecentItems() {
  const grid = qs('#recentItems');
  const heroList = qs('#heroVisualList');

  try {
    const { data } = await api.get('/items?limit=6&sort=newest');

    if (!data.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1">
          <div class="empty-art">${icon('inbox')}</div>
          <h3>No items reported yet</h3>
          <p>Be the first to report a lost or found item on campus.</p>
          <a class="btn" href="report-lost.html">Report an item</a>
        </div>`;
      heroList.innerHTML = '<p class="text-muted" style="color: rgba(255,255,255,.75); margin: 0">Nothing reported yet.</p>';
      return;
    }

    grid.innerHTML = data.map((item) => itemCard(item)).join('');
    heroList.innerHTML = data.slice(0, 3).map(heroRow).join('');
  } catch (error) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1">
        <div class="empty-art">${icon('alert')}</div>
        <h3>Could not load listings</h3>
        <p>${escapeHtml(error.message)}</p>
        <button class="btn btn-outline" type="button" onclick="window.location.reload()">Try again</button>
      </div>`;
    heroList.innerHTML = '';
  }
}

loadStats();
loadRecentItems();
