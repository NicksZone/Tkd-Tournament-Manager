import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { supabase } from "../config/supabase.js";
import { JWT_SECRET } from "../config/jwt.js";

// When the site and API are on different domains (e.g. app.vercel.app + api.onrender.com)
// the browser drops a SameSite=Lax cookie, so login "succeeds" then every request 401s.
// Set CROSS_SITE_COOKIES=true in that setup; SameSite=None also requires Secure.
const crossSite = process.env.CROSS_SITE_COOKIES === "true";
const isProd = process.env.NODE_ENV === "production";

const cookieAttrs = {
  httpOnly: true,
  sameSite: crossSite ? "none" : "lax",
  secure: crossSite || isProd,
  path: "/",
};

if (crossSite && !isProd) {
  console.warn("CROSS_SITE_COOKIES=true sets Secure; the cookie will not be stored over plain http://");
}

function setTokenCookie(res, token) {
  res.cookie("staffToken", token, { ...cookieAttrs, maxAge: 12 * 60 * 60 * 1000 });
}

// Must match the attributes used when setting, or the browser keeps the cookie.
function clearTokenCookie(res) {
  res.clearCookie("staffToken", cookieAttrs);
}

export const loginStaff = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required" });
    }

    const { data: staff, error } = await supabase
      .from("staff_users")
      .select("*")
      .eq("username", username)
      .maybeSingle();

    if (error) throw error;
    if (!staff) return res.status(401).json({ error: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, staff.password);
    if (!isMatch) return res.status(401).json({ error: "Invalid credentials" });

    const token = jwt.sign(
      { id: staff.id, username: staff.username, role: staff.role, club_id: staff.club_id },
      JWT_SECRET,
      { expiresIn: "12h" }
    );

    // Set HttpOnly cookie (primary + only auth mechanism)
    setTokenCookie(res, token);

    // Return user info only — the token stays in the HttpOnly cookie.
    res.json({
      user: { id: staff.id, username: staff.username, role: staff.role, club_id: staff.club_id },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// GET /api/auth/me — returns current user from cookie token
export const getMe = async (req, res) => {
  try {
    const token = req.cookies?.staffToken;
    if (!token) return res.status(401).json({ error: "Not authenticated" });

    const decoded = jwt.verify(token, JWT_SECRET);
    res.json({ user: { id: decoded.id, username: decoded.username, role: decoded.role, club_id: decoded.club_id } });
  } catch (err) {
    res.status(401).json({ error: "Invalid or expired token" });
  }
};

// POST /api/auth/logout — clears auth cookie
export const logoutStaff = (_req, res) => {
  clearTokenCookie(res);
  res.json({ message: "Logged out" });
};
