const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

/**
 * Generate a signed JWT for the given user.
 * @param {string} id - MongoDB ObjectId of the user
 * @param {string} [role] - User role ('STUDENT' | 'ADMIN')
 * @returns {string} signed JWT token
 */
const generateToken = (id, role) => {
  const secret = env.jwtSecret;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }

  return jwt.sign({ id, role }, secret, {
    expiresIn: env.jwtExpiresIn,
  });
};

module.exports = generateToken;
