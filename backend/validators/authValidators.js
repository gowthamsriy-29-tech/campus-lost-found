const { body } = require('express-validator');
const config = require('../config/config');

const passwordRule = body('password')
  .isString()
  .withMessage('Password is required')
  .isLength({ min: 8, max: 72 })
  .withMessage('Password must be between 8 and 72 characters');

const registerRules = [
  body('name').trim().notEmpty().withMessage('Full name is required').isLength({ min: 2, max: 60 }).withMessage('Name must be 2-60 characters'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email address')
    .custom((value) => {
      const email = String(value).toLowerCase();
      const allowed = config.universityDomains.some((domain) => email.endsWith(`@${domain}`));
      if (!allowed) throw new Error(`Use your university email (@${config.universityDomains.join(', @')})`);
      return true;
    }),
  body('studentId')
    .trim()
    .toUpperCase()
    .matches(/^[A-Z0-9-]{4,20}$/)
    .withMessage('Student ID must be 4-20 letters, numbers or hyphens'),
  passwordRule,
  body('confirmPassword')
    .custom((value, { req }) => {
      if (value !== req.body.password) throw new Error('Passwords do not match');
      return true;
    }),
];

const loginRules = [
  body('email').trim().isEmail().withMessage('Please enter a valid email address'),
  body('password').notEmpty().withMessage('Password is required'),
];

module.exports = { registerRules, loginRules };
