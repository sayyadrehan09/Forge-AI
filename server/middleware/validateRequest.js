/**
 * Validate that required non-empty fields are present on req.body.
 * @param {string[]} fields
 */
export const requireBodyFields = (fields) => (req, res, next) => {
  const missing = fields.filter((field) => {
    const value = req.body?.[field];
    if (typeof value === "string") {
      return !value.trim();
    }
    return value === undefined || value === null;
  });

  if (missing.length > 0) {
    return res.status(400).json({
      error: `Missing required field(s): ${missing.join(", ")}`,
    });
  }

  return next();
};
