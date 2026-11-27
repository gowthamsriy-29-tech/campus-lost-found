const jwt = require('jsonwebtoken');
const config = require('../config/config');

/**
 * Sign a JWT that stores only the user id and role.
 * The secret is read from the environment, never sent to the browser.
 */
const generateToken = (user) =>
  jwt.sign({ id: user._id.toString(), role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });

module.exports = generateToken;
