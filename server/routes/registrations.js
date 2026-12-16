import express from "express";
import {
  submitRegistration,
  listPending,
  approve,
  reject,
} from "../controllers/registrationController.js";
import { requireStaff, requireStaffOrCoach } from "../middleware/auth.js";

const router = express.Router();

// Coach or staff can submit a registration
router.post("/", requireStaffOrCoach, submitRegistration);

// Staff only: list pending
router.get("/pending", requireStaff, listPending);

// Staff only: approve
router.post("/:id/approve", requireStaff, approve);

// Staff only: reject
router.post("/:id/reject", requireStaff, reject);

export default router;
