import express from "express";
import { unifiedPending, pendingCounts } from "../controllers/participationController.js";
import { requireStaff } from "../middleware/auth.js";

const router = express.Router();

// Staff: get all pending items + counts
router.get("/pending", requireStaff, unifiedPending);
router.get("/counts", requireStaff, pendingCounts);

export default router;
