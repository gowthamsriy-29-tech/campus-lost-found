const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Turns express-validator results into a single readable 400 response.
 * Example: { success: false, message: 'Validation failed', errors: [{ field, message }] }
 */
const validate = (req, _res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array().map((error) => ({
    field: error.path || error.param,
    message: error.msg,
  }));

  return next(new ApiError(400, errors[0].message, errors));
};

module.exports = validate;
