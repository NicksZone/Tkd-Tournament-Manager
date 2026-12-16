import {
  getAllClubs,
  getClubById,
  getClubAthletes,
  getClubCoaches,
  createClub,
  updateClub,
  deleteClub,
  getFreeCoaches,
  assignCoachToClub,
  removeCoachFromClub,
} from "../models/clubModel.js";

export const listClubs = async (_req, res) => {
  try {
    const clubs = await getAllClubs();
    res.json(clubs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch clubs" });
  }
};

export const getClub = async (req, res) => {
  try {
    const club = await getClubById(req.params.id);
    if (!club) return res.status(404).json({ error: "Club not found" });

    const [athletes, coaches] = await Promise.all([
      getClubAthletes(req.params.id),
      getClubCoaches(req.params.id),
    ]);

    res.json({ ...club, athletes, coaches });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch club" });
  }
};

export const addClub = async (req, res) => {
  try {
    const result = await createClub(req.body);
    res.status(201).json({ id: result.insertId, ...req.body });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create club" });
  }
};

export const editClub = async (req, res) => {
  try {
    await updateClub(req.params.id, req.body);
    res.json({ message: "Club updated" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update club" });
  }
};

export const removeClub = async (req, res) => {
  try {
    await deleteClub(req.params.id);
    res.json({ message: "Club deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete club" });
  }
};

// ---- Coach management ----

export const listFreeCoaches = async (_req, res) => {
  try {
    const coaches = await getFreeCoaches();
    res.json(coaches);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch free coaches" });
  }
};

export const assignCoach = async (req, res) => {
  try {
    const { coach_id, club_id } = req.body;
    if (!coach_id || !club_id) {
      return res.status(400).json({ error: "coach_id and club_id are required" });
    }
    await assignCoachToClub(coach_id, club_id);
    res.json({ message: "Coach assigned to club" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to assign coach" });
  }
};

export const unassignCoach = async (req, res) => {
  try {
    const { coach_id } = req.body;
    if (!coach_id) return res.status(400).json({ error: "coach_id is required" });
    await removeCoachFromClub(coach_id);
    res.json({ message: "Coach removed from club" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to remove coach" });
  }
};
