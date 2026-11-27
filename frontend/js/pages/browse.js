/**
 * Browse page: server-side search, filtering, sorting and pagination.
 * The state lives in the URL, so a filtered view can be shared or refreshed.
 */
import { api } from '../api.js';
import { initLayout, qs, qsa, itemCard, emptyState, renderPagination, debounce, escapeHtml, icon } from '../ui.js';
import { CATEGORIES } from '../config.js';

initLayout('browse.html');

const PAGE_SIZE = 9;

const state = {
  search: '',
  category: '',
  location: '',
  type: '',
  sort: 'newest',
  page: 1,
};

/* ------------------------- read state from URL -------------------------- */
function readUrlState() {
  const params = new URLSearchParams(window.location.search);
  state.search = params.get('search') || '';
  state.category = params.get('category') || '';
  state.location = params.get('location') || '';
  state.type = params.get('type') || '';
  state.sort = params.get('sort') || 'newest';
  state.page = Math.max(1, Number(params.get('page')) || 1);
}

function writeUrlState() {
  const params = new URLSearchParams();
  if (state.search) params.set('search', state.search);
  if (state.category) params.set('category', state.category);
  if (state.location) params.set('location', state.location);
  if (state.type) params.set('type', state.type);
  if (state.sort && state.sort !== 'newest') params.set('sort', state.sort);
  if (state.page > 1) params.set('page', String(state.page));

  const query = params.toString();
  window.history.replaceState({}, '', query ? `browse.html?${query}` : 'browse.html');
}

/* --------------------------- filter dropdowns --------------------------- */
async function loadFilterOptions() {
  try {
    const { data } = await api.get('/items/filters');

    const categorySelect = qs('#categoryFilter');
    const categories = data.categories?.length ? data.categories : CATEGORIES;
    categorySelect.insertAdjacentHTML(
      'beforeend',
      categories.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('')
    );

    const locationSelect = qs('#locationFilter');
    locationSelect.insertAdjacentHTML(
      'beforeend',
      (data.locations || []).map((location) => `<option value="${escapeHtml(location)}">${escapeHtml(location)}</option>`).join('')
    );
  } catch (error) {
    console.error('Could not load filter options:', error.message);
  }
}

/* ------------------------------ active chips ---------------------------- */
function renderActiveFilters() {
  const container = qs('#activeFilters');
  const chips = [];

  if (state.search) chips.push({ key: 'search', label: `“${state.search}”` });
  if (state.category) chips.push({ key: 'category', label: state.category });
  if (state.location) chips.push({ key: 'location', label: state.location });
  if (state.type) chips.push({ key: 'type', label: state.type === 'lost' ? 'Lost only' : 'Found only' });

  container.innerHTML = chips
    .map(
      (chip) => `
      <span class="filter-chip">
        ${escapeHtml(chip.label)}
        <button type="button" data-clear="${chip.key}" aria-label="Remove ${escapeHtml(chip.label)} filter">${icon('x')}</button>
      </span>`
    )
    .join('');

  container.querySelectorAll('[data-clear]').forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.dataset.clear;
      state[key] = '';
      if (key === 'search') qs('#searchInput').value = '';
      else if (key === 'category') qs('#categoryFilter').value = '';
      else if (key === 'location') qs('#locationFilter').value = '';
      else if (key === 'type') qs('#typeFilter').value = '';
      state.page = 1;
      fetchItems();
    });
  });
}

/* -------------------------------- fetch -------------------------------- */
async function fetchItems() {
  const grid = qs('#itemsGrid');
  grid.innerHTML = Array.from({ length: 6 }).map(() => '<div class="skeleton skeleton-card"></div>').join('');

  const params = new URLSearchParams({ page: state.page, limit: PAGE_SIZE, sort: state.sort });
  if (state.search) params.set('search', state.search);
  if (state.category) params.set('category', state.category);
  if (state.location) params.set('location', state.location);
  if (state.type) params.set('type', state.type);

  writeUrlState();
  renderActiveFilters();

  try {
    const response = await api.get(`/items?${params.toString()}`);
    const { data, total, pages, page } = response;

    qs('#resultsCount').innerHTML = total
      ? `Showing <strong>${data.length}</strong> of <strong>${total}</strong> active listings`
      : 'No listings found';

    if (!data.length) {
      grid.innerHTML = emptyState({
        iconName: 'search',
        title: 'No items match your filters',
        text: 'Try a different keyword, or clear the filters to see every active listing on campus.',
        action: '<button class="btn btn-outline" type="button" id="emptyReset">Clear all filters</button>',
      });
      qs('#emptyReset')?.addEventListener('click', clearFilters);
      qs('#pagination').innerHTML = '';
      return;
    }

    grid.innerHTML = data.map((item) => itemCard(item)).join('');
    renderPagination(qs('#pagination'), {
      page,
      pages,
      onChange: (nextPage) => {
        state.page = nextPage;
        fetchItems();
        window.scrollTo({ top: 220, behavior: 'smooth' });
      },
    });
  } catch (error) {
    qs('#resultsCount').textContent = 'Could not load listings';
    grid.innerHTML = emptyState({
      iconName: 'alert',
      title: 'Something went wrong',
      text: error.message,
      action: '<button class="btn btn-outline" type="button" onclick="window.location.reload()">Reload page</button>',
    });
  }
}

function clearFilters() {
  state.search = '';
  state.category = '';
  state.location = '';
  state.type = '';
  state.sort = 'newest';
  state.page = 1;

  qs('#searchInput').value = '';
  qs('#categoryFilter').value = '';
  qs('#locationFilter').value = '';
  qs('#typeFilter').value = '';
  qs('#sortFilter').value = 'newest';

  fetchItems();
}

/* ------------------------------- events -------------------------------- */
qs('#searchInput').addEventListener(
  'input',
  debounce((event) => {
    state.search = event.target.value.trim();
    state.page = 1;
    fetchItems();
  }, 400)
);

['categoryFilter', 'locationFilter', 'typeFilter', 'sortFilter'].forEach((id) => {
  qs(`#${id}`).addEventListener('change', (event) => {
    const key = id.replace('Filter', '');
    state[key] = event.target.value;
    state.page = 1;
    fetchItems();
  });
});

qs('#filtersForm').addEventListener('submit', (event) => event.preventDefault());
qs('#clearFilters').addEventListener('click', clearFilters);

/* -------------------------------- start -------------------------------- */
async function start() {
  readUrlState();

  qs('#searchInput').value = state.search;
  qs('#sortFilter').value = state.sort;
  qs('#typeFilter').value = state.type;

  await loadFilterOptions();

  qs('#categoryFilter').value = state.category;
  qs('#locationFilter').value = state.location;

  fetchItems();
}

start();
