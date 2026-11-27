const jwt = require('jsonwebtoken');
const config = require('../config/config');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/** Read the token from the "Authorization: Bearer <token>" header. */
const extractToken = (req) => {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
};

const resolveUser = async (token) => {
  const decoded = jwt.verify(token, config.jwtSecret);
  const user = await User.findById(decoded.id);
  if (!user) throw new ApiError(401, 'Your session is no longer valid. Please log in again.');
  return user;
};

/**
 * Protect a route: the request must carry a valid JWT.
 * Used by every route that reads or writes private data.
 */
const protect = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) throw new ApiError(401, 'Not authorised - please log in to continue.');

  try {
    req.user = await resolveUser(token);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error.name === 'TokenExpiredError') throw new ApiError(401, 'Your session has expired. Please log in again.');
    throw new ApiError(401, 'Invalid authentication token.');
  }

  return next();
});

/**
 * Attach req.user when a token is present, but never block the request.
 * Used by public pages that show a little extra for logged-in users.
 */
const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) return next();

  try {
    req.user = await resolveUser(token);
  } catch (error) {
    req.user = undefined; // ignore a stale token on a public route
  }

  return next();
});

/** Role based authorisation - only administrators pass. */
const adminOnly = (req, _res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return next(new ApiError(403, 'Administrator access is required for this action.'));
  }
  return next();
};

module.exports = { protect, optionalAuth, adminOnly };
