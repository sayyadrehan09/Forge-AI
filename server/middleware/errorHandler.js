/**
 * Fallback 404 handler for unmatched API routes.
 */
export const notFoundHandler = (req, res) => {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

/**
 * Centralized Express error handler.
 */
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err.statusCode || 500;
  console.error(`[${req.method} ${req.originalUrl}]`, err.message);

  return res.status(statusCode).json({
    error: err.message || "Internal server error",
  });
};
