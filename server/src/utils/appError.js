/**
 * Operational application error with HTTP status code and optional machine-readable code.
 */
class AppError extends Error {
  constructor(statusCode, message, code = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

module.exports = AppError;
