import jwt from "jsonwebtoken";

const getJwtSecret = () => process.env.JWT_SECRET || "forgeai-dev-secret";

/**
 * Sign a JWT for an authenticated user.
 */
export const signAuthToken = (user) =>
  jwt.sign(
    {
      id: String(user._id),
      email: user.email,
      name: user.name,
    },
    getJwtSecret(),
    { expiresIn: "7d" }
  );

/**
 * Verify Bearer JWT and attach req.user.
 */
export const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

  if (!token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = {
      id: decoded.id,
      email: decoded.email,
      name: decoded.name,
    };
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};
