import {
  createParticipationRequests,
  getPendingParticipationRequests,
  approveParticipationRequest,
  rejectParticipationRequest,
  getAllPendingCounts,
} from "../models/participationModel.js";
import { getPendingRegistrations } from "../models/registrationModel.js";
import { getAthletesClubMap } from "../models/athleteModel.js";

// Coach submits bulk tournament participation requests
export const submitParticipation = async (req, res) => {
  try {
    const { tournament_id } = req.body;
    const coachId = req.user.id;
    const clubId = req.user.club_id;

    // Accept the new format `athletes: [{ athlete_id, competing_weight_category_id }]`
    // and fall back to the legacy `athlete_ids: [id]` (competing category defaults to home).
    const items = Array.isArray(req.body.athletes)
      ? req.body.athletes
      : Array.isArray(req.body.athlete_ids)
        ? req.body.athlete_ids.map((id) => ({ athlete_id: id }))
        : [];
    const athleteIds = items.map((i) => i.athlete_id);

    if (!tournament_id || !athleteIds.length) {
      return res.status(400).json({ error: "tournament_id and athletes are required" });
    }
    if (!clubId) {
      return res.status(400).json({ error: "You must belong to a club" });
    }

    // Only allow submitting athletes that belong to the submitter's own club.
    // Also rejects unknown athlete ids (get() returns undefined for those).
    const clubByAthlete = await getAthletesClubMap(athleteIds);
    const invalid = athleteIds.filter(
      (id) => String(clubByAthlete.get(String(id))) !== String(clubId)
    );
    if (invalid.length) {
      return res.status(403).json({
        error: "You can only submit athletes that belong to your club",
      });
    }

    const rows = items.map((item) => ({
      tournament_id,
      athlete_id: item.athlete_id,
      competing_weight_category_id: item.competing_weight_category_id || null,
      club_id: clubId,
      status: "pending",
      submitted_by: coachId,
    }));

    await createParticipationRequests(rows);
    res.status(201).json({ message: `${rows.length} athlete(s) submitted for tournament` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to submit requests" });
  }
};

// Staff lists pending participation requests
export const listPendingParticipation = async (_req, res) => {
  try {
    const requests = await getPendingParticipationRequests();
    res.json(requests);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch requests" });
  }
};

// Staff approves one
export const approveParticipation = async (req, res) => {
  try {
    await approveParticipationRequest(req.params.id);
    res.json({ message: "Athlete added to tournament" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to approve" });
  }
};

// Staff rejects one
export const rejectParticipation = async (req, res) => {
  try {
    const { note } = req.body;
    await rejectParticipationRequest(req.params.id, note);
    res.json({ message: "Request rejected" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to reject" });
  }
};

// Unified pending counts
export const pendingCounts = async (_req, res) => {
  try {
    const counts = await getAllPendingCounts();
    res.json(counts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch counts" });
  }
};

// Unified pending items (both types)
export const unifiedPending = async (_req, res) => {
  try {
    const [registrations, participation] = await Promise.all([
      getPendingRegistrations(),
      getPendingParticipationRequests(),
    ]);

    const items = [
      ...registrations.map(r => ({ ...r, _type: "registration" })),
      ...participation.map(p => ({ ...p, _type: "participation" })),
    ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch pending items" });
  }
};
