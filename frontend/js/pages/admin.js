/**
 * Admin panel - role protected.
 * The UI hides nothing security-wise: every call below also requires the admin
 * role on the server (middleware/auth.js + adminRoutes.js).
 */
import { api } from '../api.js';
import {
  initLayout,
  qs,
  qsa,
  toast,
  escapeHtml,
  formatDate,
  statusBadge,
  typeBadge,
  confirmDialog,
  debounce,
  icon,
} from '../ui.js';
import { requireAdmin, getUser, initials } from '../auth.js';

initLayout('admin.html');
if (requireAdmin()) {
  startAdminPanel();
}

function startAdminPanel() {

  const admin = getUser();
  qs('#adminAvatar').textContent = initials(admin.name);
  qs('#adminSubtitle').textContent = `Signed in as ${admin.name} · ${admin.email}`;

  /* --------------------------------- tabs --------------------------------- */
  qsa('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      qsa('.tab').forEach((element) => {
        element.classList.toggle('is-active', element === tab);
        element.setAttribute('aria-selected', String(element === tab));
      });
      qsa('.tab-panel').forEach((panel) => panel.classList.remove('is-active'));
      qs(`#panel-${tab.dataset.tab}`).classList.add('is-active');

      if (tab.dataset.tab === 'items' && !itemsLoaded) loadItems();
      if (tab.dataset.tab === 'claims' && !claimsLoaded) loadClaims();
      if (tab.dataset.tab === 'users' && !usersLoaded) loadUsers();
    });
  });

  /* -------------------------------- charts -------------------------------- */
  function barChart(container, rows, palette = ['', 'is-green', 'is-amber']) {
    const max = Math.max(...rows.map((row) => row.count), 1);
    container.innerHTML = rows
      .map(
        (row, index) => `
        <div class="bar-row">
          <span class="bar-label" title="${escapeHtml(row.label)}">${escapeHtml(row.label)}</span>
          <span class="bar-track"><span class="bar-fill ${palette[index % palette.length]}" style="width: ${Math.round(
            (row.count / max) * 100
          )}%"></span></span>
          <span class="bar-value">${row.count}</span>
        </div>`
      )
      .join('');
  }

  /* ------------------------------- dashboard ------------------------------ */
  async function loadDashboard() {
    try {
      const { data } = await api.get('/admin/dashboard');
      const { stats, charts } = data;

      qs('#statUsers').textContent = stats.totalUsers;
      qs('#statItems').textContent = stats.totalItems;
      qs('#statPending').textContent = stats.pendingClaims;
      qs('#statRecovered').textContent = stats.recoveredItems;

      barChart(qs('#categoryChart'), charts.byCategory.map((row) => ({ label: row.category, count: row.count })));

      barChart(
        qs('#claimChart'),
        charts.claims.map((row) => ({ label: row.label, count: row.count })),
        ['is-amber', 'is-green', 'is-rose']
      );

      barChart(
        qs('#statusChart'),
        charts.byStatus.map((row) => ({ label: row.label, count: row.count })),
        ['', 'is-amber', 'is-green']
      );
    } catch (error) {
      toast(error.message, 'error', 'Could not load statistics');
    }
  }

  /* -------------------------------- listings ------------------------------ */
  let itemsLoaded = false;
  let claimsLoaded = false;
  let usersLoaded = false;

  async function loadItems() {
    const body = qs('#itemsTableBody');
    body.innerHTML = '<tr><td colspan="7"><div class="loading-block"><span class="spinner spinner-dark"></span> Loading listings...</div></td></tr>';

    const params = new URLSearchParams({ limit: 100, status: qs('#itemStatusFilter').value, type: qs('#itemTypeFilter').value });

    try {
      const { data } = await api.get(`/admin/items?${params.toString()}`);
      itemsLoaded = true;

      if (!data.length) {
        body.innerHTML = '<tr><td colspan="7"><div class="empty-state" style="border: 0"><p>No listings match this filter.</p></div></td></tr>';
        return;
      }

      body.innerHTML = data
        .map(
          (item) => `
          <tr>
            <td>
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
                <a class="cell-strong" href="item-details.html?id=${item._id}">${escapeHtml(item.itemName)}</a>
                ${typeBadge(item.type)}
              </div>
            </td>
            <td>${escapeHtml(item.reportedBy?.name || '—')}</td>
            <td>${escapeHtml(item.category)}</td>
            <td>${escapeHtml(item.location)}</td>
            <td>
              <select class="select-inline" data-status-for="${item._id}" aria-label="Update status for ${escapeHtml(item.itemName)}">
                <option value="active" ${item.status === 'active' ? 'selected' : ''}>Active</option>
                <option value="claimed" ${item.status === 'claimed' ? 'selected' : ''}>Claim pending</option>
                <option value="recovered" ${item.status === 'recovered' ? 'selected' : ''}>Recovered</option>
              </select>
            </td>
            <td class="nowrap">${formatDate(item.date)}</td>
            <td>
              <div class="cell-actions">
                <a class="btn btn-icon btn-sm" href="item-details.html?id=${item._id}" aria-label="View ${escapeHtml(item.itemName)}">${icon('eye')}</a>
                <button class="btn btn-icon btn-sm" data-delete-item="${item._id}" aria-label="Delete ${escapeHtml(item.itemName)}" style="color: var(--rose-600)">${icon('trash')}</button>
              </div>
            </td>
          </tr>`
        )
        .join('');

      qsa('[data-status-for]').forEach((select) => {
        select.addEventListener('change', async () => {
          try {
            await api.put(`/items/${select.dataset.statusFor}`, { status: select.value });
            toast('Item status updated.', 'success', 'Saved');
            loadDashboard();
          } catch (error) {
            toast(error.message, 'error', 'Could not update status');
          }
        });
      });

      qsa('[data-delete-item]').forEach((button) => {
        button.addEventListener('click', async () => {
          const confirmed = await confirmDialog({
            title: 'Remove this listing?',
            message: 'The listing and all of its claims will be deleted from the database.',
            confirmText: 'Remove listing',
            danger: true,
          });
          if (!confirmed) return;

          try {
            await api.delete(`/items/${button.dataset.deleteItem}`);
            toast('Listing removed.', 'success', 'Deleted');
            loadItems();
            loadDashboard();
          } catch (error) {
            toast(error.message, 'error', 'Could not delete');
          }
        });
      });
    } catch (error) {
      body.innerHTML = `<tr><td colspan="7"><div class="alert alert-error" style="margin: 16px">${escapeHtml(error.message)}</div></td></tr>`;
    }
  }

  /* --------------------------------- claims ------------------------------- */
  async function loadClaims() {
    const body = qs('#claimsTableBody');
    body.innerHTML = '<tr><td colspan="6"><div class="loading-block"><span class="spinner spinner-dark"></span> Loading claims...</div></td></tr>';

    const params = new URLSearchParams({ limit: 100, status: qs('#claimStatusFilter').value });

    try {
      const { data } = await api.get(`/admin/claims?${params.toString()}`);
      claimsLoaded = true;

      if (!data.length) {
        body.innerHTML = '<tr><td colspan="6"><div class="empty-state" style="border: 0"><p>No claims match this filter.</p></div></td></tr>';
        return;
      }

      body.innerHTML = data
        .map(
          (claim) => `
          <tr>
            <td>
              ${
                claim.item
                  ? `<a class="cell-strong" href="item-details.html?id=${claim.item._id}">${escapeHtml(claim.item.itemName)}</a>
                     <div>${typeBadge(claim.item.type)}</div>`
                  : '<span class="badge badge-neutral">Item removed</span>'
              }
            </td>
            <td>
              <div class="cell-strong">${escapeHtml(claim.claimant?.name || '—')}</div>
              <small class="text-muted">${escapeHtml(claim.claimant?.studentId || '')}</small>
            </td>
            <td style="max-width: 280px">
              <div style="font-size: 0.82rem; color: var(--muted)">${escapeHtml((claim.explanation || '').slice(0, 120))}${(claim.explanation || '').length > 120 ? '…' : ''}</div>
            </td>
            <td>${statusBadge(claim.status)}</td>
            <td class="nowrap">${formatDate(claim.createdAt)}</td>
            <td>
              <div class="cell-actions">
                ${
                  claim.status === 'pending'
                    ? `<button class="btn btn-success btn-sm" data-approve-claim="${claim._id}" type="button">Approve</button>
                       <button class="btn btn-danger btn-sm" data-reject-claim="${claim._id}" type="button">Reject</button>`
                    : '<span class="text-muted" style="font-size: 0.8rem">Reviewed</span>'
                }
              </div>
            </td>
          </tr>`
        )
        .join('');

      const review = async (claimId, status) => {
        try {
          const response = await api.patch(`/admin/claims/${claimId}/status`, { status });
          toast(response.message, 'success', 'Claim updated');
          loadClaims();
          loadDashboard();
        } catch (error) {
          toast(error.message, 'error', 'Could not update claim');
        }
      };

      qsa('[data-approve-claim]').forEach((button) =>
        button.addEventListener('click', () => review(button.dataset.approveClaim, 'approved'))
      );
      qsa('[data-reject-claim]').forEach((button) =>
        button.addEventListener('click', () => review(button.dataset.rejectClaim, 'rejected'))
      );
    } catch (error) {
      body.innerHTML = `<tr><td colspan="6"><div class="alert alert-error" style="margin: 16px">${escapeHtml(error.message)}</div></td></tr>`;
    }
  }

  /* ---------------------------------- users ------------------------------- */
  async function loadUsers(search = '') {
    const body = qs('#usersTableBody');
    body.innerHTML = '<tr><td colspan="6"><div class="loading-block"><span class="spinner spinner-dark"></span> Loading users...</div></td></tr>';

    try {
      const { data } = await api.get(`/admin/users?limit=100${search ? `&search=${encodeURIComponent(search)}` : ''}`);
      usersLoaded = true;

      if (!data.length) {
        body.innerHTML = '<tr><td colspan="6"><div class="empty-state" style="border: 0"><p>No users found.</p></div></td></tr>';
        return;
      }

      body.innerHTML = data
        .map(
          (user) => `
          <tr>
            <td class="cell-strong">${escapeHtml(user.name)}</td>
            <td>${escapeHtml(user.email)}</td>
            <td>${escapeHtml(user.studentId)}</td>
            <td>${user.role === 'admin' ? '<span class="badge badge-admin">Admin</span>' : '<span class="badge badge-neutral">Student</span>'}</td>
            <td>${user.reportsCount}</td>
            <td class="nowrap">${formatDate(user.createdAt)}</td>
          </tr>`
        )
        .join('');
    } catch (error) {
      body.innerHTML = `<tr><td colspan="6"><div class="alert alert-error" style="margin: 16px">${escapeHtml(error.message)}</div></td></tr>`;
    }
  }

  /* -------------------------------- events -------------------------------- */
  qs('#itemStatusFilter').addEventListener('change', loadItems);
  qs('#itemTypeFilter').addEventListener('change', loadItems);
  qs('#claimStatusFilter').addEventListener('change', loadClaims);
  qs('#userSearch').addEventListener(
    'input',
    debounce((event) => loadUsers(event.target.value.trim()), 400)
  );

  qs('#refreshAdmin').addEventListener('click', () => {
    loadDashboard();
    if (itemsLoaded) loadItems();
    if (claimsLoaded) loadClaims();
    if (usersLoaded) loadUsers(qs('#userSearch').value.trim());
    toast('Dashboard refreshed.', 'info', 'Up to date');
  });

  /* --------------------------------- start -------------------------------- */
  loadDashboard();
  loadItems();
}
