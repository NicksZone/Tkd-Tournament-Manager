// middleware/auth.js
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config/jwt.js";

/**
 * Extract JWT from cookies first, then fall back to Authorization header.
 */
function extractToken(req) {
  // 1) HttpOnly cookie (primary)
  if (req.cookies?.staffToken) return req.cookies.staffToken;

  // 2) Authorization: Bearer <token> (backward compatibility)
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) return authHeader.split(" ")[1];

  return null;
}

/**
 * requireRole(...roles)
 * Pass one or more allowed roles. e.g.:
 *   requireRole("staff")           — staff only
 *   requireRole("coach")           — coaches only
 *   requireRole("staff", "coach")  — either role
 */
export const requireRole = (...roles) => (req, res, next) => {
  const token = extractToken(req);
  if (!token) return res.status(401).json({ error: "Authentication required" });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (!roles.includes(decoded.role)) {
      return res.status(403).json({ error: `Access restricted to: ${roles.join(", ")}` });
    }
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: "Invalid or expired token" });
  }
};

// Convenience shorthands
export const requireStaff = requireRole("staff");
export const requireCoach = requireRole("coach");
export const requireStaffOrCoach = requireRole("staff", "coach");
