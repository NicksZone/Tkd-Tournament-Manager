import * as Tournament from "../models/tournamentModel.js";
import * as Match from "../models/matchModel.js";
import { attachWeightCategories } from "../models/athleteModel.js";
import { buildBracketWorkbook } from "../utils/bracketExcel.js";

export const getTournaments = async (req, res) => {
  try {
    const tournaments = await Tournament.getAllTournaments();
    res.json(tournaments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
};

export const getTournament = async (req, res) => {
  const { id: tournament_id } = req.params;
  try {
    const tournament = await Tournament.getTournament(tournament_id);
    if (!tournament) return res.status(404).json({ error: "Tournament not found" });
    res.json(tournament);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
};

export const getBrackets = async(req, res) => {
  const { id: tournament_id } = req.params;
  try {
    const brackets = await Tournament.getTournamentBrackets(tournament_id);
    res.json(brackets);
  } catch(err) {
    console.error(err);
    res.status(500).json({ error: "Database error"});
  }
}

export const createBracket = async(req, res) => {
  const { id : tournament_id } = req.params 
  try {
    const result = await Tournament.createTournamentBracket(tournament_id, req.body);
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error "});
  }
}

export const updateTournament = async (req, res) => {
  const { id: tournament_id } = req.params;
  try {
    const result = await Tournament.updateTournament(tournament_id, req.body);
    if (result.affectedRows === 0) return res.status(404).json({ error: "Tournament not found" });
    res.json({ message: "Tournament updated successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
};

export const createTournament = async (req, res) => {
  try {
    const result = await Tournament.createTournament(req.body);
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
};

export const addAthleteToTournament = async (req, res) => {
  const { id: tournamentId } = req.params;
  const { athleteId, weightCategoryId } = req.body;
  if (!athleteId) return res.status(400).json({ error: "Athlete id is required" });
  try {
    const r = await Tournament.addAthleteToTournament(tournamentId, athleteId, weightCategoryId || null);
    res.status(201).json({
      message: r.affectedRows ? "Athlete entered in division" : "Athlete is already entered in that division",
      entryId: r.insertId,
    });
  } catch (err) {
    console.error('Error adding athlete:', err);
    res.status(err.status || 500).json({ error: err.status ? err.message : "Database error" });
  }
};

// Remove a single entry (one athlete's division) by entry id.
export const removeEntry = async (req, res) => {
  const { entryId } = req.params;
  try {
    const result = await Tournament.removeEntry(entryId);
    if (result.affectedRows === 0) return res.status(404).json({ error: "Entry not found" });
    res.json({ message: "Entry removed from tournament" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
};

export const generateBrackets = async (req, res) => {
  const { id: tournamentId } = req.params;
  try {
    await Tournament.generateBrackets(tournamentId);
    res.json({ message: "Brackets generated successfully" });
  } catch (err) {
    console.error(err);
    res.status(err.status || 500).json({ error: err.status ? err.message : "Failed to generate brackets" });
  }
};

export const exportBracketsExcel = async (req, res) => {
  const { id: tournamentId } = req.params;
  try {
    const wb = await buildBracketWorkbook(tournamentId);
    const t = await Tournament.getTournament(tournamentId);
    const file = `${(t?.name || "brackets").replace(/[^\w\-. ]+/g, "_")} - brackets.xlsx`;
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(file)}"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error(err);
    if (res.headersSent) return res.end();
    res.status(err.status || 500).json({ error: err.status ? err.message : "Failed to export brackets" });
  }
};

export const regenerateBracket = async (req, res) => {
  const { id: tournamentId } = req.params;
  const { group_key } = req.body;
  if (!group_key) return res.status(400).json({ error: "group_key is required" });
  try {
    const result = await Tournament.regenerateBracketForGroup(tournamentId, group_key);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(err.status || 500).json({ error: err.status ? err.message : "Failed to regenerate bracket" });
  }
};

export const passAllWeightChecks = async (req, res) => {
  const { id: tournamentId } = req.params;
  try {
    const result = await Tournament.passAllPendingWeightChecks(tournamentId);
    res.json({ message: `${result.passed} athlete(s) marked as passed`, passed: result.passed });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update weight checks" });
  }
};

export const getTournamentMatches = async (req, res) => {
  const { id: tournamentId } = req.params;
  try {
    const { matches, groupLabels } = await Tournament.getTournamentMatches(tournamentId);
    res.json({ matches, groupLabels });
  } catch (err) {
    console.error('Error getting matches:', err);
    res.status(500).json({ error: "Database error" });
  }
};

export const setMatchWinner = async (req, res) => {
  const { matchId } = req.params;
  const { winnerId } = req.body;
  try {
    await Match.setMatchWinner(matchId, winnerId);
    res.json({ message: "Winner set and advanced" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to set winner" });
  }
};
export const updateMatch = async (req, res) => {
  const { matchId } = req.params;
  try {
    await Match.updateMatch(matchId, req.body);
    res.json({ message: "Match updated" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update match" });
  }
};
export const getParticipants = async (req, res) => {
  const { id: tournamentId } = req.params;
  try {
    const athletes = await Tournament.getTournamentAthletes(tournamentId, req.query);
    await attachWeightCategories(athletes);
    await Tournament.attachNextFights(tournamentId, athletes);
    res.json(athletes);
  } catch (err) {
    console.error(err);
      res.status(500).json({ error: "Database error" });
  }
};

export const setWeightCheck = async (req, res) => {
  const { entryId } = req.params;
  const { status, actual_weight } = req.body;
  if (!status || !['passed','failed','disqualified'].includes(status)) {
    return res.status(400).json({ error: "status must be 'passed', 'failed', or 'disqualified'" });
  }
  try {
    await Tournament.setWeightCheck(entryId, status, actual_weight);
    res.json({ message: `Weight check ${status}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update weight check" });
  }
};

export const setCompetingCategory = async (req, res) => {
  const { entryId } = req.params;
  const { weight_category_id } = req.body;
  try {
    await Tournament.setCompetingCategory(entryId, weight_category_id || null);
    res.json({ message: "Competing category updated" });
  } catch (err) {
    console.error(err);
    res.status(err.status || 500).json({ error: err.status ? err.message : "Failed to update category" });
  }
};

export const reclassifyParticipant = async (req, res) => {
  const { entryId } = req.params;
  const { weight_category_id } = req.body;
  try {
    await Tournament.reclassifyAfterFailedWeighIn(entryId, weight_category_id, req.user?.id);
    res.json({ message: "Athlete reclassified — fee recorded and weigh-in reset to pending" });
  } catch (err) {
    console.error(err);
    res.status(err.status || 500).json({ error: err.status ? err.message : "Failed to reclassify athlete" });
  }
};

export const deleteTournament = async (req, res) => {
  const { id: tournamentId } = req.params;
  try {
    await Tournament.deleteTournament(tournamentId);
    res.json({ message: "Tournament deleted" });
  } catch (err) {
    console.error(err);
    res.status(err.status || 500).json({ error: err.status ? err.message : "Failed to delete tournament" });
  }
};

export const getResults = async (req, res) => {
  const { id: tournamentId } = req.params;
  try {
    const results = await Tournament.getTournamentResults(tournamentId);
    res.json(results);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch results" });
  }
};

export const finalizeBracket = async (req, res) => {
  const { id: tournamentId } = req.params;
  const { group_key } = req.body;
  if (!group_key) return res.status(400).json({ error: "group_key is required" });
  try {
    const result = await Match.finalizeBracket(tournamentId, group_key);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to finalize bracket" });
  }
};

export const archiveTournament = async (req, res) => {
  const { id: tournamentId } = req.params;
  try {
    await Tournament.archiveTournament(tournamentId);
    res.json({ message: "Tournament archived" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to archive tournament" });
  }
};
