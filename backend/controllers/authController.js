const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const generateToken = require('../utils/generateToken');
const config = require('../config/config');

/** true when the email ends with one of the configured university domains. */
const isUniversityEmail = (email) => {
  const value = String(email || '').toLowerCase().trim();
  return config.universityDomains.some((domain) => value.endsWith(`@${domain}`));
};

/**
 * POST /api/auth/register
 * Create a student account. The password is hashed by the User model's pre-save hook.
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, studentId, password } = req.body;

  if (!isUniversityEmail(email)) {
    throw new ApiError(
      400,
      `Registration is limited to university email addresses (@${config.universityDomains.join(', @')}).`
    );
  }

  const existing = await User.findOne({ $or: [{ email: email.toLowerCase() }, { studentId: studentId.toUpperCase() }] });
  if (existing) {
    throw new ApiError(
      409,
      existing.email === email.toLowerCase()
        ? 'An account with this university email already exists.'
        : 'An account with this student ID already exists.'
    );
  }

  const user = await User.create({ name, email, studentId, password });

  res.status(201).json({
    success: true,
    message: 'Registration successful. Welcome to Campus Lost & Found!',
    token: generateToken(user),
    data: user.toSafeObject(),
  });
});

/**
 * POST /api/auth/login
 * Returns a JWT plus the public profile of the user.
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // "password" is select:false on the schema, so ask for it explicitly.
  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
  if (!user) throw new ApiError(401, 'Invalid email or password.');

  const passwordMatches = await user.matchPassword(password);
  if (!passwordMatches) throw new ApiError(401, 'Invalid email or password.');

  res.json({
    success: true,
    message: `Welcome back, ${user.name.split(' ')[0]}!`,
    token: generateToken(user),
    data: user.toSafeObject(),
  });
});

/**
 * GET /api/auth/me  (protected)
 * Used by the frontend to restore a session from a stored token.
 */
const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user.toSafeObject() });
});

module.exports = { register, login, getMe, isUniversityEmail };
