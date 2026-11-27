/** User dashboard: my reports, my claims and account details (all from MongoDB). */
import { api, assetUrl } from '../api.js';
import {
  initLayout,
  qs,
  qsa,
  toast,
  escapeHtml,
  formatDate,
  statusBadge,
  typeBadge,
  emptyState,
  confirmDialog,
  icon,
} from '../ui.js';
import { requireAuth, getUser, logout, initials } from '../auth.js';
import { categoryIcon } from '../icons.js';
import { openEditItemModal } from '../edit-item.js';
import { openClaimsModal } from '../claim-review.js';

initLayout('dashboard.html');
if (requireAuth()) {
  startDashboard();
}

function startDashboard() {

  const user = getUser();

  /* ------------------------------ page chrome ----------------------------- */
  qs('#dashAvatar').textContent = initials(user.name);
  qs('#accountAvatar').textContent = initials(user.name);
  qs('#dashGreeting').textContent = `Welcome back, ${user.name.split(' ')[0]}`;
  qs('#dashSubtitle').textContent = `${user.email} · ${user.studentId}`;
  qs('#lastUpdated').textContent = `Last updated ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
  qs('#logoutDashboard').addEventListener('click', () => logout());

  qs('#accountList').innerHTML = `
    <div class="account-item"><small>Full name</small><strong>${escapeHtml(user.name)}</strong></div>
    <div class="account-item"><small>University email</small><strong>${escapeHtml(user.email)}</strong></div>
    <div class="account-item"><small>Student ID</small><strong>${escapeHtml(user.studentId)}</strong></div>
    <div class="account-item"><small>Role</small><strong>${user.role === 'admin' ? 'Administrator' : 'Student'}</strong></div>
    <div class="account-item"><small>Member since</small><strong>${formatDate(user.createdAt)}</strong></div>`;

  /* --------------------------------- tabs --------------------------------- */
  qsa('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      qsa('.tab').forEach((element) => {
        element.classList.toggle('is-active', element === tab);
        element.setAttribute('aria-selected', String(element === tab));
      });
      qsa('.tab-panel').forEach((panel) => panel.classList.remove('is-active'));
      qs(`#panel-${tab.dataset.tab}`).classList.add('is-active');
    });
  });

  /* ------------------------------ report rows ----------------------------- */
  function reportRow(item) {
    const thumb = item.image
      ? `<img src="${assetUrl(item.image)}" alt="${escapeHtml(item.itemName)}" loading="lazy" />`
      : icon(categoryIcon(item.category));

    return `
      <article class="row-card" data-item="${item._id}">
        <div class="row-thumb">${thumb}</div>
        <div class="row-main">
          <h3>
            ${escapeHtml(item.itemName)}
            ${typeBadge(item.type)}
            ${statusBadge(item.status)}
          </h3>
          <p>
            <span>${icon('tag')}${escapeHtml(item.category)}</span>
            <span>${icon('pin')}${escapeHtml(item.location)}</span>
            <span>${icon('calendar')}${formatDate(item.date)}</span>
          </p>
        </div>
        <div class="row-actions">
          <a class="btn btn-outline btn-sm" href="item-details.html?id=${item._id}">View</a>
          <button class="btn btn-outline btn-sm" data-edit="${item._id}" type="button">${icon('edit')} Edit</button>
          ${
            item.type === 'found'
              ? `<button class="btn btn-outline btn-sm" data-claims="${item._id}" type="button">${icon('inbox')} Claims</button>`
              : ''
          }
          <button class="btn btn-ghost btn-sm" data-delete="${item._id}" type="button" style="color: var(--rose-600)">${icon('trash')} Delete</button>
        </div>
      </article>`;
  }

  function claimRow(claim) {
    const item = claim.item || {};
    const thumb = item.image
      ? `<img src="${assetUrl(item.image)}" alt="${escapeHtml(item.itemName || '')}" loading="lazy" />`
      : icon(categoryIcon(item.category));

    return `
      <article class="row-card">
        <div class="row-thumb">${thumb}</div>
        <div class="row-main">
          <h3>${escapeHtml(item.itemName || 'Item removed')} ${statusBadge(claim.status)}</h3>
          <p>
            <span>${icon('calendar')}Claimed ${formatDate(claim.createdAt)}</span>
            ${item.location ? `<span>${icon('pin')}${escapeHtml(item.location)}</span>` : ''}
            ${claim.reviewedBy ? `<span>${icon('user')}Reviewed by ${escapeHtml(claim.reviewedBy.name || 'admin')}</span>` : ''}
          </p>
          ${claim.reviewNote ? `<p class="text-muted" style="font-size: 0.8rem; margin-top: 6px">Note: ${escapeHtml(claim.reviewNote)}</p>` : ''}
        </div>
        <div class="row-actions">
          ${
            item._id
              ? `<a class="btn btn-outline btn-sm" href="item-details.html?id=${item._id}">View item</a>`
              : '<span class="badge badge-neutral">Removed</span>'
          }
        </div>
      </article>`;
  }

  /* -------------------------------- loading ------------------------------- */
  let myItems = [];
  let myClaims = [];

  async function loadDashboard() {
    try {
      const [itemsResponse, claimsResponse] = await Promise.all([
        api.get('/items?mine=true&limit=60&sort=newest'),
        api.get('/claims/my-claims'),
      ]);

      myItems = itemsResponse.data;
      myClaims = claimsResponse.data;

      const lost = myItems.filter((item) => item.type === 'lost');
      const found = myItems.filter((item) => item.type === 'found');
      const pending = myClaims.filter((claim) => claim.status === 'pending');
      const approved = myClaims.filter((claim) => claim.status === 'approved');

      qs('#myLostCount').textContent = lost.length;
      qs('#myFoundCount').textContent = found.length;
      qs('#pendingClaimCount').textContent = pending.length;
      qs('#approvedClaimCount').textContent = approved.length;

      /* Lost list */
      qs('#myLostList').innerHTML = lost.length
        ? lost.map(reportRow).join('')
        : emptyState({
            iconName: 'search',
            title: 'No lost items reported',
            text: 'When you report something you lost, it will appear here with its live status.',
            action: '<a class="btn btn-outline" href="report-lost.html">Report a lost item</a>',
          });

      /* Found list */
      qs('#myFoundList').innerHTML = found.length
        ? found.map(reportRow).join('')
        : emptyState({
            iconName: 'gift',
            title: 'No found items reported',
            text: 'Found something on campus? Post it here so the owner can claim it.',
            action: '<a class="btn btn-outline" href="report-found.html">Report a found item</a>',
          });

      /* Claims list */
      qs('#myClaimsList').innerHTML = myClaims.length
        ? myClaims.map(claimRow).join('')
        : emptyState({
            iconName: 'inbox',
            title: 'No claims yet',
            text: 'Browse the found items and submit a claim if something belongs to you.',
            action: '<a class="btn btn-outline" href="browse.html?type=found">Browse found items</a>',
          });

      bindRowActions();
    } catch (error) {
      toast(error.message, 'error', 'Could not load dashboard');
      if (error.status === 401) logout({ redirect: 'login.html' });
    }
  }

  /* ------------------------------- row actions ---------------------------- */
  function bindRowActions() {
    qsa('[data-edit]').forEach((button) => {
      button.addEventListener('click', () => {
        const item = myItems.find((entry) => entry._id === button.dataset.edit);
        if (item) openEditItemModal(item, { onSaved: loadDashboard });
      });
    });

    qsa('[data-claims]').forEach((button) => {
      button.addEventListener('click', () => {
        const item = myItems.find((entry) => entry._id === button.dataset.claims);
        if (item) openClaimsModal(item, { onChange: loadDashboard });
      });
    });

    qsa('[data-delete]').forEach((button) => {
      button.addEventListener('click', async () => {
        const item = myItems.find((entry) => entry._id === button.dataset.delete);
        if (!item) return;

        const confirmed = await confirmDialog({
          title: 'Delete this report?',
          message: `“${item.itemName}” and every claim linked to it will be permanently removed.`,
          confirmText: 'Delete report',
          danger: true,
        });

        if (!confirmed) return;

        try {
          await api.delete(`/items/${item._id}`);
          toast('Report deleted.', 'success', 'Deleted');
          loadDashboard();
        } catch (error) {
          toast(error.message, 'error', 'Could not delete');
        }
      });
    });
  }

  loadDashboard();
}
