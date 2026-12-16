import express from "express";
import { listClubs, getClub, addClub, editClub, removeClub, listFreeCoaches, assignCoach, unassignCoach } from "../controllers/clubController.js";
import { requireStaff } from "../middleware/auth.js";

const router = express.Router();

// Public
router.get("/", listClubs);

// Coach management (staff only) — must be before /:id
router.get("/coaches/free", requireStaff, listFreeCoaches);
router.post("/coaches/assign", requireStaff, assignCoach);
router.post("/coaches/unassign", requireStaff, unassignCoach);

router.get("/:id", getClub);

// Staff only
router.post("/", requireStaff, addClub);
router.put("/:id", requireStaff, editClub);
router.delete("/:id", requireStaff, removeClub);

export default router;
