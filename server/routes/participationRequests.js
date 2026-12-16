import express from "express";
import {
  submitParticipation,
  listPendingParticipation,
  approveParticipation,
  rejectParticipation,
} from "../controllers/participationController.js";
import { requireStaff, requireStaffOrCoach } from "../middleware/auth.js";

const router = express.Router();

// Coach or staff submits bulk participation requests
router.post("/", requireStaffOrCoach, submitParticipation);

// Staff: list pending
router.get("/pending", requireStaff, listPendingParticipation);

// Staff: approve / reject
router.post("/:id/approve", requireStaff, approveParticipation);
router.post("/:id/reject", requireStaff, rejectParticipation);

export default router;
