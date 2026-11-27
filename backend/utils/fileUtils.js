const fs = require('fs');
const path = require('path');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');

/**
 * Delete an uploaded image from disk. Silently ignores anything that is not a
 * local /uploads/... file (for example the bundled sample SVGs).
 */
function removeUploadedFile(imagePath) {
  if (!imagePath || typeof imagePath !== 'string' || !imagePath.startsWith('/uploads/')) return;
  const absolute = path.join(UPLOAD_DIR, path.basename(imagePath));
  fs.promises.unlink(absolute).catch(() => {
    /* file already gone - nothing to do */
  });
}

/** Public URL path for a stored image. */
const imageUrl = (file) => (file ? `/uploads/${file.filename}` : null);

module.exports = { removeUploadedFile, imageUrl, UPLOAD_DIR };
