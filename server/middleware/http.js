'use strict';

// Wrap an async route so thrown errors are forwarded to Express error handlers.
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// Standard error -> JSON response. Avoids leaking stack traces or secrets.
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status = err.status || 400;
  const message = err.expose ? err.message : (status >= 500 ? 'Internal server error.' : err.message);
  // Log server errors server-side only (no customer data / secrets in response).
  if (status >= 500) {
    // eslint-disable-next-line no-console
    console.error('[API ERROR]', err.message, err.stack);
  }
  res.status(status).json({ error: message });
}

module.exports = { asyncHandler, errorHandler };
