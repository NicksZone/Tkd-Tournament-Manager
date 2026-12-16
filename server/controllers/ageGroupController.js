import { getAllAgeGroups } from "../models/ageGroupModel.js";

export const listAgeGroups = async (_req, res) => {
  try {
    const groups = await getAllAgeGroups();
    res.json(groups);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch age groups" });
  }
};
