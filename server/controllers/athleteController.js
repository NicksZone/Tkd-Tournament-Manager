import * as Athlete from "../models/athleteModel.js";
import { getAllAgeGroups } from "../models/ageGroupModel.js";
import { computeAgeGroup } from "../models/athleteModel.js";
import { previewExcelImport, confirmExcelImport } from "../utils/excelImporter.js";
import fs from "fs";

// Attach computed age group to each athlete
async function attachAgeGroups(athletes) {
  const ageGroups = await getAllAgeGroups();
  const list = Array.isArray(athletes) ? athletes : [athletes];
  for (const a of list) {
    a.computed_age_group_id = computeAgeGroup(ageGroups, a.birthdate);
    // Find the matching age group name
    const match = ageGroups.find(g => g.id === a.computed_age_group_id);
    a.computed_age_group_name = match?.name || null;
  }
  return athletes;
}

export const getAthletes = async (req, res) => {
  try {
    const filters = req.query;
    const athletes = await Athlete.getAllAthletes(filters);
    await attachAgeGroups(athletes);
    await Athlete.attachCategoryPoints(athletes);
    await Athlete.attachWeightCategories(athletes);
    res.json(athletes);
  } catch (err) {
    console.error(err);
      res.status(500).json({ error: "Database error" });
  }
};

export const getRankings = async (req, res) => {
  try {
    const athletes = await Athlete.getAllAthletes();
    await attachAgeGroups(athletes);
    await Athlete.attachCategoryPoints(athletes);
    await Athlete.attachWeightCategories(athletes);
    res.json(athletes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
};

export const getAthlete = async (req, res) => {
  const id = req.params.id;
  try {
    const athlete = await Athlete.getAthleteById(id);
    if (!athlete) return res.status(404).json({ error: "Athlete not found" });
    await attachAgeGroups(athlete);
    await Athlete.attachCategoryPoints(athlete);
    await Athlete.attachWeightCategories(athlete);
    res.json(athlete);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
};

export const addAthlete = async (req, res) => {
  try {
    const result = await Athlete.createAthlete(req.body);
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error('Error adding athlete:', err);
    res.status(500).json({ error: "Database error" });
  }
};

export const updateAthlete = async (req, res) => {
  const id = req.params.id;
  try {
    const result = await Athlete.updateAthlete(id, req.body);
    if (result.affectedRows === 0) return res.status(404).json({ error: "Athlete not found" });
    res.json({ message: "Athlete updated" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
};

export const deleteAthlete = async (req, res) => {
  const id = req.params.id;
  try {
    const result = await Athlete.deleteAthlete(id);
    if (result.affectedRows === 0) return res.status(404).json({ error: "Athlete not found" });
    res.json({ message: "Athlete deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
};

export const importExcel = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const filePath = req.file.path;
    // Accept column mapping from form body (sent as JSON string alongside file)
    let columnMapping = undefined;
    if (req.body.mapping) {
      try { columnMapping = JSON.parse(req.body.mapping); } catch { /* ignore */ }
    }
    const result = await previewExcelImport(filePath, columnMapping);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Import error" });
  } finally {
    // Always remove the temp upload, including when parsing fails
    if (req.file) fs.promises.unlink(req.file.path).catch(() => {});
  }
};

export const confirmImport = async (req, res) => {
  try {
    const { athletes } = req.body;
    if (!athletes?.length) return res.status(400).json({ error: "No athletes provided" });
    const result = await confirmExcelImport(athletes);
    res.json({ message: `Imported ${result.count} athletes` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Import error", detail: err.message });
  }
};