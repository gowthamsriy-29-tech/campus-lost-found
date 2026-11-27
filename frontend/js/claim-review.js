/**
 * Claim review modal - used by the dashboard ("Review claims" on a found item)
 * and by the item details page. Only the reporter of the item (or an admin) can
 * approve or reject, which the API enforces as well.
 */
import { api } from './api.js';
import { openModal, qs, qsa, toast, escapeHtml, formatDate, statusBadge, confirmDialog, icon } from './ui.js';

function claimCard(claim, { canReview }) {
  const pending = claim.status === 'pending';
  const claimant = claim.claimant || {};

  return `
    <article class="card card-pad" style="box-shadow: none; margin-bottom: 14px">
      <div class="flex-between" style="margin-bottom: 10px">
        <div class="inline-flex" style="gap: 10px">
          <span class="avatar">${escapeHtml((claimant.name || '?').slice(0, 1).toUpperCase())}</span>
          <div>
            <strong style="display: block; font-size: 0.94rem">${escapeHtml(claimant.name || 'Student')}</strong>
            <small class="text-muted" style="font-size: 0.79rem">
              ${escapeHtml(claimant.studentId || '')}${claimant.email ? ` &middot; ${escapeHtml(claimant.email)}` : ''}
            </small>
          </div>
        </div>
        ${statusBadge(claim.status)}
      </div>

      <p style="font-size: 0.89rem; margin-bottom: 8px"><strong>Why it is theirs:</strong> ${escapeHtml(claim.explanation)}</p>
      <p style="font-size: 0.89rem; margin-bottom: 8px"><strong>Identifying details:</strong> ${escapeHtml(claim.identifyingDetails)}</p>
      ${claim.additionalInfo ? `<p style="font-size: 0.89rem; margin-bottom: 8px"><strong>Additional info:</strong> ${escapeHtml(claim.additionalInfo)}</p>` : ''}
      <p class="text-muted" style="font-size: 0.78rem; margin-bottom: 0">
        Submitted ${formatDate(claim.createdAt)}
        ${claim.reviewedBy ? ` &middot; reviewed by ${escapeHtml(claim.reviewedBy.name || 'admin')}` : ''}
        ${claim.reviewNote ? ` &middot; note: ${escapeHtml(claim.reviewNote)}` : ''}
      </p>

      ${
        canReview && pending
          ? `<div class="form-actions" style="margin-top: 14px">
               <button class="btn btn-success btn-sm" type="button" data-approve="${claim._id}">${icon('check')} Approve claim</button>
               <button class="btn btn-danger btn-sm" type="button" data-reject="${claim._id}">${icon('x')} Reject claim</button>
             </div>`
          : ''
      }
    </article>`;
}

export function openClaimsModal(item, { onChange } = {}) {
  const modal = openModal({
    title: `Claims for “${item.itemName}”`,
    subtitle: 'Verify the details, then approve the rightful owner. Approving marks the item as recovered.',
    wide: true,
    body: '<div class="loading-block"><span class="spinner spinner-dark"></span> Loading claims...</div>',
  });

  const review = async (claimId, status) => {
    const confirmed = await confirmDialog({
      title: status === 'approved' ? 'Approve this claim?' : 'Reject this claim?',
      message:
        status === 'approved'
          ? 'The item will be marked as recovered and every other pending claim will be rejected automatically.'
          : 'The claim will be rejected. The item stays available for other claims.',
      confirmText: status === 'approved' ? 'Approve claim' : 'Reject claim',
      danger: status === 'rejected',
    });

    if (!confirmed) return;

    try {
      const response = await api.patch(`/claims/${claimId}/status`, { status });
      toast(response.message, 'success', status === 'approved' ? 'Claim approved' : 'Claim rejected');
      if (onChange) onChange();
      load();
    } catch (error) {
      toast(error.message, 'error', 'Action failed');
    }
  };

  async function load() {
    try {
      const { data } = await api.get(`/claims/item/${item._id}`);

      if (!data.length) {
        modal.body.innerHTML = `
          <div class="empty-state" style="border: 0">
            <div class="empty-art">${icon('inbox')}</div>
            <h3>No claims yet</h3>
            <p>When another student claims this item, their request will appear here for you to review.</p>
          </div>`;
        return;
      }

      const canReview = data.some((claim) => claim.status === 'pending');
      modal.body.innerHTML = `
        <p class="text-muted" style="font-size: 0.86rem">${data.length} claim${data.length === 1 ? '' : 's'} submitted for this item.</p>
        ${data.map((claim) => claimCard(claim, { canReview })).join('')}`;

      qsa('[data-approve]', modal.body).forEach((button) =>
        button.addEventListener('click', () => review(button.dataset.approve, 'approved'))
      );
      qsa('[data-reject]', modal.body).forEach((button) =>
        button.addEventListener('click', () => review(button.dataset.reject, 'rejected'))
      );
    } catch (error) {
      modal.body.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
    }
  }

  load();
  return modal;
}
