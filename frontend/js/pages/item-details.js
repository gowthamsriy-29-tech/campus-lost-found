/** Item details page: full listing, claim submission, owner actions, matches. */
import { api, assetUrl } from '../api.js';
import {
  initLayout,
  qs,
  toast,
  escapeHtml,
  formatDate,
  timeAgo,
  statusBadge,
  typeBadge,
  emptyState,
  setButtonLoading,
  openModal,
  confirmDialog,
  icon,
  qsa,
} from '../ui.js';
import { categoryIcon } from '../icons.js';
import { getUser, isLoggedIn } from '../auth.js';
import { matchesBlock } from '../matches.js';
import { openEditItemModal } from '../edit-item.js';
import { openClaimsModal } from '../claim-review.js';

initLayout('browse.html');

const itemId = new URLSearchParams(window.location.search).get('id');
const root = qs('#detailRoot');

/* ------------------------------- helpers -------------------------------- */
const metaItem = (iconName, label, value, extra = '') => `
  <div class="meta-item">
    <span class="meta-icon">${icon(iconName)}</span>
    <div>
      <small>${escapeHtml(label)}</small>
      <strong>${value}${extra}</strong>
    </div>
  </div>`;

function showError(title, text) {
  root.innerHTML = emptyState({
    iconName: 'alert',
    title,
    text,
    action: '<a class="btn" href="browse.html">Back to all items</a>',
  });
}

/* ------------------------------ claim modal ----------------------------- */
function openClaimModal(item) {
  const modal = openModal({
    title: 'Submit a claim',
    subtitle: 'Explain why this item is yours. The finder will review your answer before approving.',
    body: `
      <div class="alert alert-info">
        ${icon('info')}
        <span>Only claim items that genuinely belong to you. False claims may lead to disciplinary action.</span>
      </div>
      <form id="claimForm" novalidate>
        <div class="form-grid" style="grid-template-columns: 1fr">
          <div class="field">
            <label for="claimExplanation">Why does this item belong to you? <span class="req">*</span></label>
            <textarea class="textarea" id="claimExplanation" maxlength="1000" placeholder="Where and when did you lose it? What were the circumstances?" required></textarea>
            <span class="hint">Minimum 20 characters.</span>
          </div>
          <div class="field">
            <label for="claimDetails">Identifying details only the owner would know <span class="req">*</span></label>
            <textarea class="textarea" id="claimDetails" maxlength="500" placeholder="e.g. contents of the wallet, a scratch, the wallpaper on the phone, a name written inside." style="min-height: 90px" required></textarea>
          </div>
          <div class="field">
            <label for="claimExtra">Additional proof or information</label>
            <textarea class="textarea" id="claimExtra" maxlength="500" placeholder="Optional: receipts, photos, IMEI number, anything that supports your claim." style="min-height: 80px"></textarea>
          </div>
        </div>
      </form>`,
    footer: `
      <button class="btn btn-outline" type="button" data-action="cancel">Cancel</button>
      <button class="btn" type="button" data-action="submit">${icon('check')} Submit claim</button>`,
  });

  qs('[data-action="cancel"]', modal.element).addEventListener('click', modal.close);

  const submitButton = qs('[data-action="submit"]', modal.element);
  submitButton.addEventListener('click', async () => {
    const explanation = qs('#claimExplanation', modal.element).value.trim();
    const identifyingDetails = qs('#claimDetails', modal.element).value.trim();
    const additionalInfo = qs('#claimExtra', modal.element).value.trim();

    if (explanation.length < 20 || identifyingDetails.length < 5) {
      toast('Please write at least 20 characters explaining your ownership and 5 for the identifying details.', 'error', 'Missing details');
      return;
    }

    setButtonLoading(submitButton, true, 'Submitting...');
    try {
      const response = await api.post('/claims', { item: item._id, explanation, identifyingDetails, additionalInfo });
      toast(response.message, 'success', 'Claim submitted');
      modal.close();
      loadItem();
    } catch (error) {
      setButtonLoading(submitButton, false);
      toast(error.message, 'error', 'Could not submit claim');
    }
  });
}

/* ------------------------------ delete flow ----------------------------- */
async function deleteItem(item) {
  const confirmed = await confirmDialog({
    title: 'Delete this report?',
    message: 'The listing and every claim linked to it will be permanently removed. This cannot be undone.',
    confirmText: 'Delete report',
    danger: true,
  });

  if (!confirmed) return;

  try {
    await api.delete(`/items/${item._id}`);
    toast('Report deleted.', 'success', 'Deleted');
    window.setTimeout(() => {
      window.location.href = 'dashboard.html';
    }, 600);
  } catch (error) {
    toast(error.message, 'error', 'Could not delete');
  }
}

/* -------------------------------- render -------------------------------- */
function renderItem(item) {
  document.title = `${item.itemName} - Campus Lost & Found`;
  qs('#breadcrumbTitle').textContent = item.itemName;

  const reporter = item.reportedBy || {};
  const isOwner = Boolean(item.isOwner);
  const loggedIn = isLoggedIn();
  const image = item.image
    ? `<img src="${assetUrl(item.image)}" alt="${escapeHtml(item.itemName)}" />`
    : `<div class="media-placeholder">${icon(categoryIcon(item.category))}</div>`;

  const claimBlock = item.myClaim
    ? `<div class="claim-box">${icon('info')}<div>
         <strong>You have already claimed this item.</strong><br />
         Current status: ${statusBadge(item.myClaim.status)}
       </div></div>`
    : '';

  root.innerHTML = `
    <div class="detail-layout">
      <div>
        <div class="detail-media">
          ${image}
          <div class="media-badges">
            ${typeBadge(item.type)}
            ${statusBadge(item.status)}
          </div>
        </div>

        <div class="card card-pad mt-3" style="padding: 20px">
          <div class="flex-between" style="gap: 12px">
            <div>
              <small class="text-muted" style="font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.1em; font-weight: 700">Listing status</small>
              <div class="mt-1" style="display: flex; gap: 8px; flex-wrap: wrap">
                ${typeBadge(item.type)} ${statusBadge(item.status)}
              </div>
            </div>
            <div style="text-align: right">
              <small class="text-muted" style="font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.1em; font-weight: 700">Reported</small>
              <div class="mt-1" style="font-size: 0.88rem; font-weight: 600">${timeAgo(item.createdAt)}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="detail-panel">
        <div style="display: flex; gap: 8px; flex-wrap: wrap">${typeBadge(item.type)} ${statusBadge(item.status)}</div>
        <h1 class="detail-title">${escapeHtml(item.itemName)}</h1>
        <p class="text-muted" style="font-size: 0.9rem; margin: 0">
          ${escapeHtml(item.category)} &middot; reported ${formatDate(item.createdAt)}
        </p>

        <div class="detail-meta-grid">
          ${metaItem('tag', 'Category', escapeHtml(item.category))}
          ${metaItem('pin', 'Location', escapeHtml(item.location))}
          ${metaItem('calendar', item.type === 'lost' ? 'Date lost' : 'Date found', formatDate(item.date))}
          ${metaItem('user', 'Reported by', escapeHtml(reporter.name || 'Student'))}
        </div>

        <div class="detail-section">
          <h3>Description</h3>
          <p>${escapeHtml(item.description)}</p>
        </div>

        ${
          item.additionalDetails
            ? `<div class="detail-section">
                 <h3>Additional identifying information</h3>
                 <p>${escapeHtml(item.additionalDetails)}</p>
               </div>`
            : ''
        }

        <div class="reporter-card">
          <span class="avatar">${escapeHtml((reporter.name || 'S').slice(0, 1).toUpperCase())}</span>
          <div style="flex: 1; min-width: 0">
            <strong>${escapeHtml(reporter.name || 'Student')}</strong>
            <small>${isOwner ? 'This is your report' : 'Contact is shared only after a claim is approved'}</small>
          </div>
          ${reporter.role === 'admin' ? '<span class="badge badge-admin">Admin</span>' : ''}
        </div>

        ${claimBlock}

        <div class="detail-actions">
          ${
            item.canClaim
              ? `<button class="btn" id="claimBtn" type="button">${icon('gift')} Submit claim</button>`
              : ''
          }
          ${
            !loggedIn
              ? `<a class="btn" href="login.html?redirect=${encodeURIComponent(`item-details.html?id=${item._id}`)}">${icon('login')} Log in to claim</a>`
              : ''
          }
          ${
            isOwner
              ? `<button class="btn btn-outline" id="editBtn" type="button">${icon('edit')} Edit report</button>
                 <button class="btn btn-danger" id="deleteBtn" type="button">${icon('trash')} Delete</button>`
              : ''
          }
          <a class="btn btn-ghost" href="browse.html">${icon('arrow-left')} Back to items</a>
        </div>

        ${
          item.type === 'lost' && item.status === 'active'
            ? `<div class="alert alert-info mt-3" style="margin-bottom: 0">
                 ${icon('info')}
                 <span>This is a <strong>lost</strong> report. Claims are submitted on found items - if someone posts your item, use the possible matches below or browse the found listings.</span>
               </div>`
            : ''
        }
      </div>
    </div>`;

  qs('#claimBtn')?.addEventListener('click', () => openClaimModal(item));
  qs('#editBtn')?.addEventListener('click', () =>
    openEditItemModal(item, { onSaved: () => loadItem() })
  );
  qs('#deleteBtn')?.addEventListener('click', () => deleteItem(item));

  if (isOwner || getUser()?.role === 'admin') {
    const section = qs('#claimsSection');
    section.classList.remove('hidden');
    qs('#reviewClaimsBtn').onclick = () => openClaimsModal(item, { onChange: loadItem });
  }
}

/* ------------------------------- matches -------------------------------- */
async function loadMatches(item) {
  try {
    const { data } = await api.get(`/items/${item._id}/matches`);
    const section = qs('#matchesSection');
    section.classList.remove('hidden');
    qs('#matchesList').innerHTML = matchesBlock(data, item.type);
  } catch (error) {
    console.error('Could not load matches:', error.message);
  }
}

/* --------------------------------- load --------------------------------- */
async function loadItem() {
  if (!itemId) {
    showError('No item selected', 'The link is missing an item id. Browse the listings to find an item.');
    return;
  }

  try {
    const { data } = await api.get(`/items/${itemId}`);
    renderItem(data);
    loadMatches(data);
  } catch (error) {
    if (error.status === 404) showError('Item not found', 'This listing may have been deleted or the link is incorrect.');
    else showError('Could not load the item', error.message);
  }
}

loadItem();
