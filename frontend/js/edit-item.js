/**
 * Shared "edit report" modal used by the dashboard and the item details page.
 * Sends a PUT request (multipart so the photo can be replaced).
 */
import { api } from './api.js';
import { openModal, qs, toast, setButtonLoading, escapeHtml, icon } from './ui.js';
import { CATEGORIES, CAMPUS_LOCATIONS } from './config.js';

export function openEditItemModal(item, { onSaved } = {}) {
  const modal = openModal({
    title: 'Edit report',
    subtitle: 'Update the details of your listing. Changes are saved to the database immediately.',
    wide: true,
    body: `
      <form id="editItemForm" novalidate>
        <div class="form-grid">
          <div class="field field-full">
            <label for="editItemName">Item name</label>
            <input class="input" id="editItemName" name="itemName" type="text" maxlength="80" value="${escapeHtml(item.itemName)}" required />
          </div>
          <div class="field">
            <label for="editCategory">Category</label>
            <select class="select" id="editCategory" name="category">
              ${CATEGORIES.map((category) => `<option value="${category}" ${category === item.category ? 'selected' : ''}>${category}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="editType">Listing type</label>
            <select class="select" id="editType" name="type">
              <option value="lost" ${item.type === 'lost' ? 'selected' : ''}>Lost</option>
              <option value="found" ${item.type === 'found' ? 'selected' : ''}>Found</option>
            </select>
          </div>
          <div class="field">
            <label for="editLocation">Location</label>
            <input class="input" id="editLocation" name="location" type="text" list="editLocations" maxlength="120" value="${escapeHtml(item.location)}" />
            <datalist id="editLocations">${CAMPUS_LOCATIONS.map((location) => `<option value="${location}"></option>`).join('')}</datalist>
          </div>
          <div class="field">
            <label for="editDate">Date</label>
            <input class="input" id="editDate" name="date" type="date" value="${new Date(item.date).toISOString().split('T')[0]}" />
          </div>
          <div class="field field-full">
            <label for="editDescription">Description</label>
            <textarea class="textarea" id="editDescription" name="description" maxlength="1000">${escapeHtml(item.description)}</textarea>
          </div>
          <div class="field field-full">
            <label for="editAdditional">Additional details</label>
            <textarea class="textarea" id="editAdditional" name="additionalDetails" maxlength="500" style="min-height: 80px">${escapeHtml(item.additionalDetails || '')}</textarea>
          </div>
          <div class="field">
            <label for="editStatus">Status</label>
            <select class="select" id="editStatus" name="status">
              <option value="active" ${item.status === 'active' ? 'selected' : ''}>Active - still open</option>
              <option value="claimed" ${item.status === 'claimed' ? 'selected' : ''}>Claimed - claim in progress</option>
              <option value="recovered" ${item.status === 'recovered' ? 'selected' : ''}>Recovered - returned to owner</option>
            </select>
          </div>
          <div class="field">
            <label for="editImage">Replace photo</label>
            <input class="input" id="editImage" name="image" type="file" accept="image/png,image/jpeg,image/webp,image/gif" style="padding: 9px 12px" />
          </div>
        </div>
      </form>`,
    footer: `
      <button class="btn btn-outline" type="button" data-action="cancel">Cancel</button>
      <button class="btn" type="button" data-action="save">${icon('check')} Save changes</button>`,
  });

  const form = qs('#editItemForm', modal.element);
  const saveButton = qs('[data-action="save"]', modal.element);

  qs('[data-action="cancel"]', modal.element).addEventListener('click', modal.close);

  saveButton.addEventListener('click', async () => {
    const formData = new FormData();
    formData.append('itemName', qs('#editItemName', form).value.trim());
    formData.append('category', qs('#editCategory', form).value);
    formData.append('type', qs('#editType', form).value);
    formData.append('location', qs('#editLocation', form).value.trim());
    formData.append('date', qs('#editDate', form).value);
    formData.append('description', qs('#editDescription', form).value.trim());
    formData.append('additionalDetails', qs('#editAdditional', form).value.trim());
    formData.append('status', qs('#editStatus', form).value);

    const file = qs('#editImage', form).files[0];
    if (file) formData.append('image', file);

    setButtonLoading(saveButton, true, 'Saving...');

    try {
      const response = await api.put(`/items/${item._id}`, formData);
      toast('Report updated successfully.', 'success', 'Saved');
      modal.close();
      if (onSaved) onSaved(response.data);
    } catch (error) {
      setButtonLoading(saveButton, false);
      toast(error.message, 'error', 'Could not save');
    }
  });

  return modal;
}
