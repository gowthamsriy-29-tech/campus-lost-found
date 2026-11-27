/**
 * Renders the "Possible Match Found!" block used by the report forms and the
 * item details page. Matching itself happens on the server (utils/matching.js).
 */
import { icon } from './icons.js';
import { assetUrl } from './api.js';
import { escapeHtml, formatDate } from './ui.js';

export function matchCard(match) {
  const item = match.item;
  const thumb = item.image
    ? `<img src="${assetUrl(item.image)}" alt="${escapeHtml(item.itemName)}" loading="lazy" />`
    : icon('box');

  return `
    <article class="match-card">
      <div class="match-thumb">${thumb}</div>
      <div class="match-body">
        <span class="match-score">${icon('sparkles')}${match.matchScore}% match</span>
        <strong>${escapeHtml(item.itemName)}</strong>
        <small>${escapeHtml(item.category)} &middot; ${escapeHtml(item.location)} &middot; ${formatDate(item.date)}</small>
        <div class="match-reasons">
          ${(match.reasons || []).map((reason) => `<span>${escapeHtml(reason)}</span>`).join('')}
        </div>
        <a class="btn btn-outline btn-sm mt-1" href="item-details.html?id=${item._id}">
          View item ${icon('arrow-right')}
        </a>
      </div>
    </article>`;
}

/**
 * @param {Array} matches
 * @param {'lost'|'found'} type the report type that was submitted
 */
export function matchesBlock(matches = [], type = 'lost') {
  if (matches.length) {
    return `
      <div class="alert alert-success" style="margin-bottom: 20px">
        ${icon('sparkles')}
        <div>
          <strong>Possible match found! We found an item that may belong to you.</strong>
          <span>${matches.length} listing${matches.length === 1 ? '' : 's'} already on the portal look similar to your report. Open one to check the details and submit a claim.</span>
        </div>
      </div>
      <div class="match-grid">${matches.map(matchCard).join('')}</div>`;
  }

  return `
    <div class="alert alert-info" style="margin-bottom: 0">
      ${icon('info')}
      <div>
        <strong>No possible matches right now.</strong>
        <span>${
          type === 'lost'
            ? 'We checked every active found listing with your category, item name, location and description keywords. Your report is now live - check your dashboard for new matches as more items are reported.'
            : 'No lost report matches this item yet. It is now listed publicly, so the owner can find it and submit a claim.'
        }</span>
      </div>
    </div>`;
}
