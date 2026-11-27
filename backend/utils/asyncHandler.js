/**
 * Wraps an async controller so rejected promises reach the global error handler
 * instead of crashing the process. Removes the need for try/catch in every route.
 */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;
