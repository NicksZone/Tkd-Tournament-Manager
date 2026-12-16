import {
  createRegistration,
  getPendingRegistrations,
  approveRegistration,
  rejectRegistration,
} from "../models/registrationModel.js";

// Coach submits a new athlete registration (auto-assigns coach's club)
export const submitRegistration = async (req, res) => {
  try {
    const coachId = req.user.id;
    const clubId = req.user.club_id;

    if (!clubId) {
      return res.status(400).json({ error: "You must belong to a club to register athletes" });
    }

    const {
      first_name,
      last_name,
      gender,
      weight_category_id,
      birthdate,
      country,
    } = req.body;

    if (!first_name || !last_name) {
      return res.status(400).json({ error: "First name and last name are required" });
    }

    const result = await createRegistration({
      first_name,
      last_name,
      gender: gender || null,
      weight_category_id: weight_category_id || null,
      club_id: clubId,
      birthdate: birthdate || null,
      country: country || null,
      status: "pending",
      submitted_by: coachId,
    });

    res.status(201).json({ id: result.insertId, message: "Registration submitted for review" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to submit registration" });
  }
};

// Staff lists all pending registrations
export const listPending = async (_req, res) => {
  try {
    const registrations = await getPendingRegistrations();
    res.json(registrations);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch registrations" });
  }
};

// Staff approves a registration → creates athlete
export const approve = async (req, res) => {
  try {
    const result = await approveRegistration(req.params.id, req.user.id);
    res.json({ message: "Athlete approved and added", athleteId: result.athleteId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to approve registration" });
  }
};

// Staff rejects a registration
export const reject = async (req, res) => {
  try {
    const { note } = req.body;
    await rejectRegistration(req.params.id, req.user.id, note);
    res.json({ message: "Registration rejected" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to reject registration" });
  }
};
