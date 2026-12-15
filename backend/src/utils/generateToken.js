const jwt = require('jsonwebtoken');

/**
 * Generate a signed JWT for the given user.
 * @param {string} id - MongoDB ObjectId of the user
 * @param {string} [role] - User role ('STUDENT' | 'ADMIN')
 * @returns {string} signed JWT token
 */
const generateToken = (id, role) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }

  return jwt.sign({ id, role }, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

module.exports = generateToken;
