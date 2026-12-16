import express from "express";
import {
  getTournaments,
  getTournament,
  createTournament,
  updateTournament,
  addAthleteToTournament,
  removeEntry,
  generateBrackets,
  getTournamentMatches,
  setMatchWinner,
  updateMatch,
  deleteTournament,
  getParticipants,
  getBrackets,
  createBracket,
  setWeightCheck,
  getResults,
  finalizeBracket,
  archiveTournament,
  setCompetingCategory,
  reclassifyParticipant,
  regenerateBracket,
  passAllWeightChecks,
  exportBracketsExcel
} from "../controllers/tournamentController.js";
import { requireStaff } from "../middleware/auth.js";

const router = express.Router();

router.get("/", getTournaments);
router.get("/:id", getTournament);
router.get("/:id/brackets", getBrackets)
router.get("/:id/brackets/export", exportBracketsExcel)

// Put requests
router.put("/:id", requireStaff, updateTournament);

// Post requests
router.post("/", requireStaff, createTournament);
router.post("/:id/create-bracket", requireStaff, createBracket)
router.post("/:id/add-athlete", requireStaff, addAthleteToTournament);
router.delete("/:id/entries/:entryId", requireStaff, removeEntry);
router.post("/:id/generate-brackets", requireStaff, generateBrackets);
router.post("/:id/regenerate-bracket", requireStaff, regenerateBracket);
router.put("/:id/weight-check/pass-all", requireStaff, passAllWeightChecks);
router.get("/:id/matches", getTournamentMatches);
router.post("/matches/:matchId/set-winner", requireStaff, setMatchWinner);
router.put("/matches/:matchId", requireStaff, updateMatch);
router.delete("/:id", requireStaff, deleteTournament);
router.get("/:id/participants", getParticipants);
router.get("/:id/results", getResults);
router.post("/:id/finalize-bracket", requireStaff, finalizeBracket);
router.post("/:id/archive", requireStaff, archiveTournament);
// Participant actions target an ENTRY (athlete + division), not just an athlete,
// since one athlete can hold several entries in the same tournament.
router.put("/:id/entries/:entryId/weight-check", requireStaff, setWeightCheck);
router.put("/:id/entries/:entryId/competing-category", requireStaff, setCompetingCategory);
router.post("/:id/entries/:entryId/reclassify", requireStaff, reclassifyParticipant);

export default router;
