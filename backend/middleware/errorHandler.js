const multer = require('multer');
const config = require('../config/config');

/** 404 handler for unknown API routes. */
const notFound = (req, _res, next) => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

/**
 * Single place where every error becomes a clean JSON response.
 * Mongoose / JWT / Multer errors are translated into readable messages so the
 * browser never sees a stack trace or a database internal.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Something went wrong. Please try again.';
  let errors = err.errors;

  // Mongoose schema validation
  if (err.name === 'ValidationError') {
    statusCode = 400;
    errors = Object.values(err.errors).map((item) => ({ field: item.path, message: item.message }));
    message = errors[0]?.message || 'Validation failed';
  }

  // Invalid ObjectId (for example /api/items/abc)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // Duplicate key (unique email / student id / duplicate claim)
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    const friendly = {
      email: 'An account with this university email already exists.',
      studentId: 'An account with this student ID already exists.',
      'item_1_claimant_1': 'You have already submitted a claim for this item.',
    };
    message = friendly[field] || `Duplicate value for ${field}.`;
  }

  // Multer (file upload) errors
  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') message = `Image is too large. Maximum size is ${config.maxUploadMb} MB.`;
    else if (err.code === 'LIMIT_UNEXPECTED_FILE') message = err.field && err.field.length > 40 ? err.field : 'Only one image (JPG, PNG, WEBP, GIF) can be uploaded.';
    else message = 'Image upload failed. Please try another file.';
  }

  // JSON body parse errors
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON in the request body.';
  }

  if (statusCode >= 500) {
    console.error('[error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
    ...(config.env === 'development' && statusCode >= 500 ? { stack: err.stack } : {}),
  });
};

module.exports = { notFound, errorHandler };
