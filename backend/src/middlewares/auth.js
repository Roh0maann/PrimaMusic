const jwt = require('jsonwebtoken');
const User = require('../models/User');

function extractBearerToken(req) {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return req.headers.authorization.slice(7).trim();
  }
  return null;
}

/**
 * Verify JWT and load active user from DB.
 * Returns null if no token is provided (when allowAnonymous is true).
 */
async function authenticateFromHeader(req, res, allowAnonymous) {
  const token = extractBearerToken(req);

  if (!token) {
    if (allowAnonymous) {
      req.user = null;
      return true;
    }
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return false;
  }

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      res.status(500).json({ success: false, message: 'Authentication configuration error.' });
      return false;
    }

    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      res.status(401).json({ success: false, message: 'User not found.' });
      return false;
    }

    if (user.status !== 'ACTIVE') {
      res.status(403).json({ success: false, message: 'Account is suspended.' });
      return false;
    }

    if (!['STUDENT', 'ADMIN'].includes(user.role)) {
      res.status(403).json({ success: false, message: 'Invalid user role.' });
      return false;
    }

    req.user = user;
    return true;
  } catch {
    res.status(401).json({ success: false, message: 'Token invalid or expired.' });
    return false;
  }
}

/**
 * Protect routes — requires valid JWT and active user.
 */
const protect = async (req, res, next) => {
  const ok = await authenticateFromHeader(req, res, false);
  if (ok) next();
};

/**
 * Optional auth — attaches req.user if valid JWT is present, otherwise proceeds as Guest.
 * Rejects malformed/expired Bearer tokens with 401.
 */
const optionalAuth = async (req, res, next) => {
  const ok = await authenticateFromHeader(req, res, true);
  if (ok) next();
};

/**
 * RBAC middleware — restrict access to allowed role(s) ('STUDENT' | 'ADMIN').
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: insufficient permissions.',
      });
    }
    next();
  };
};

module.exports = { protect, optionalAuth, authorize };
