import express from "express";
import { loginStaff, getMe, logoutStaff } from "../controllers/authController.js";

const router = express.Router();

// POST /api/auth/staff-login
router.post("/staff-login", loginStaff);

// GET /api/auth/me — check current session
router.get("/me", getMe);

// POST /api/auth/logout — clear cookie
router.post("/logout", logoutStaff);

export default router;
