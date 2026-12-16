import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import athleteRoutes from "./routes/athletes.js";
import tournamentRoutes from "./routes/tournamentRoutes.js";
import authRoutes from "./routes/auth.js";
import weightRoutes from "./routes/weightCategories.js"
import clubRoutes from "./routes/clubs.js"
import ageGroupRoutes from "./routes/ageGroups.js"
import registrationRoutes from "./routes/registrations.js"
import participationRequestRoutes from "./routes/participationRequests.js"
import notificationRoutes from "./routes/notifications.js"

dotenv.config();

const app = express();

// CORS — any localhost origin in dev; in production only the configured site(s).
// CLIENT_URL accepts a comma-separated list. Credentials mode forbids "*", so the
// origin must be explicit; refuse to boot in production without it rather than
// silently falling back to localhost.
const isProduction = process.env.NODE_ENV === "production";
const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",").map(s => s.trim()).filter(Boolean);

if (isProduction && allowedOrigins.length === 0) {
  throw new Error("CLIENT_URL is not set. Set it to your site's origin(s), e.g. https://tournaments.example.com");
}

app.use(cors({
  origin: allowedOrigins.length ? allowedOrigins : [/^http:\/\/localhost:\d+$/],
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

// Trust the first proxy hop (Render/Heroku-style) so rate limiting keys off the
// real client IP rather than the proxy. Harmless locally (no proxy => socket IP).
app.set("trust proxy", 1);

// Rate limiting is a production concern — skip it in dev so HMR reloads,
// React StrictMode double-fires, and Promise.all page loads aren't throttled.
// General rate limit for all traffic
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 2000,                 // generous per-IP cap for a normal SPA session
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => !isProduction,
});

// Stricter limit for auth endpoints to slow brute-force attempts
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,                   // 20 attempts per window per IP
  message: { error: "Too many login attempts. Please try again in 15 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => !isProduction,
});

app.use(globalLimiter);

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/athletes", athleteRoutes);
app.use("/api/weight-categories", weightRoutes)
app.use("/api/clubs", clubRoutes)
app.use("/api/age-groups", ageGroupRoutes)
app.use("/api/athletes/registrations", registrationRoutes)
app.use("/api/tournaments/participation-requests", participationRequestRoutes)
app.use("/api/notifications", notificationRoutes)

app.use("/api/tournaments", tournamentRoutes);

// Global error handler — catches errors forwarded by asyncHandler.
// Client errors (4xx) keep their message; server errors stay generic so
// database/internal details never reach the browser.
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error('Unhandled error:', err);
  res.status(status).json({
    error: status < 500 && err.message ? err.message : 'Internal server error',
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});