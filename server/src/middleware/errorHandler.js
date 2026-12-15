const AppError = require('../utils/appError');

function notFoundHandler(_req, res) {
  res.status(404).json({ success: false, message: 'Route not found.' });
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    const payload = { success: false, message: err.message };
    if (err.code) payload.code = err.code;
    return res.status(err.statusCode).json(payload);
  }

  console.error('[GlobalError]', err);
  return res.status(500).json({ success: false, message: 'Internal server error.' });
}

module.exports = { notFoundHandler, errorHandler };
