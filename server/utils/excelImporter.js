import { readFile } from "node:fs/promises";
import xlsx from "xlsx";
import { supabase } from "../config/supabase.js";
import { parseBirthdate, computeAge, findAgeGroup, matchCategoryByWeight } from "./importParsing.js";

const DEFAULT_MAPPING = {
  first_name: 1,
  last_name: 2,
  birthdate: 3,
  weight: 4,
  club_name: 5,
  gender: 6,
};

export const previewExcelImport = async (filePath, columnMapping) => {
  const mapping = { ...DEFAULT_MAPPING, ...columnMapping };

  // Parse from a buffer: the SheetJS ESM build has no filesystem access of its own.
  const workbook = xlsx.read(await readFile(filePath), { type: "buffer" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = xlsx.utils.sheet_to_json(sheet, { header: 1 });

  // Pre-fetch lookup data
  const [{ data: cats }, { data: clubs }, { data: ageGroups }] = await Promise.all([
    supabase.from("weight_categories").select("id, name, gender, weight, age_group_id"),
    supabase.from("clubs").select("id, name").order("name"),
    supabase.from("age_groups").select("id, name, min_age, max_age").order("sort_order"),
  ]);
  const catsArr = cats || [];
  const clubsArr = clubs || [];
  const ageGroupsArr = ageGroups || [];
  const clubByName = new Map(clubsArr.map(c => [c.name.toLowerCase(), c]));

  const athletes = [];
  const allIssues = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every(cell => !cell)) continue;

    const issues = [];
    const first_name = String(row[mapping.first_name] || '').trim();
    const last_name = String(row[mapping.last_name] || '').trim();
    const { birthdate, issues: bIssues } = parseBirthdate(row[mapping.birthdate]);
    issues.push(...bIssues);
    const weightRaw = parseFloat(String(row[mapping.weight] || '').replace(',', '.').trim());
    const actual_weight = isNaN(weightRaw) ? null : weightRaw;
    const clubName = String(row[mapping.club_name] || '').trim();
    const genderRaw = String(row[mapping.gender] || '').trim().toLowerCase();
    const gender = ['male','female'].includes(genderRaw) ? genderRaw
      : (genderRaw === 'm' ? 'male' : genderRaw === 'f' ? 'female' : genderRaw);

    if (!first_name && !last_name) { issues.push('Missing name'); }
    if (actual_weight == null) issues.push('Missing weight');
    if (!gender || !['male','female'].includes(gender)) {
      issues.push(gender ? `Unknown gender: "${genderRaw}"` : 'Missing gender');
    }

    // Compute age + age group from birthdate
    const age = computeAge(birthdate);
    const ageGroup = findAgeGroup(age, ageGroupsArr);
    if (birthdate && !ageGroup) {
      issues.push(`No age group for age ${age} (birthdate ${birthdate})`);
    }

    // Derive weight category from actual weight + gender + age group
    let weight_category_id = null;
    let weight_category_name = null;
    if (actual_weight != null && gender && ageGroup) {
      const cat = matchCategoryByWeight(actual_weight, gender, ageGroup.id, catsArr);
      if (cat) {
        weight_category_id = cat.id;
        weight_category_name = cat.name;
      } else {
        const maxCat = catsArr
          .filter(c => c.gender === gender && c.age_group_id === ageGroup.id)
          .sort((a, b) => parseFloat(b.weight) - parseFloat(a.weight))[0];
        issues.push(`Weight ${actual_weight}kg exceeds max for ${gender} ${ageGroup.name}${maxCat ? ` (max: ${maxCat.name})` : ''}`);
      }
    }

    // Look up club
    let club_id = null;
    let club_display = clubName;
    if (clubName) {
      const club = clubByName.get(clubName.toLowerCase());
      if (club) {
        club_id = club.id;
        club_display = club.name;
      } else {
        issues.push(`Club not found: "${clubName}"`);
      }
    }

    const athlete = {
      _row: i,
      first_name,
      last_name,
      birthdate,
      actual_weight,
      age,
      age_group_name: ageGroup?.name || null,
      age_group_id: ageGroup?.id || null,
      weight_category_id,
      weight_category_name,
      club_id,
      club_name: club_display,
      gender,
      country: '',
      national_id: null,
      issues,
    };
    athletes.push(athlete);
    if (issues.length) allIssues.push(...issues.map(iss => `Row ${i}: ${iss}`));
  }

  return {
    athletes,
    issueCount: allIssues.length,
    issues: allIssues,
    // Lookup lists for client-side dropdowns
    categories: catsArr.map(c => ({ id: c.id, name: c.name, gender: c.gender, weight: c.weight, age_group_id: c.age_group_id })),
    clubs: clubsArr.map(c => ({ id: c.id, name: c.name })),
  };
};

export const confirmExcelImport = async (athletes) => {
  const toInsert = athletes.map(a => ({
    first_name: a.first_name,
    last_name: a.last_name,
    gender: a.gender,
    weight_category_id: a.weight_category_id || null,
    club_id: a.club_id || null,
    birthdate: a.birthdate || null,
    country: a.country || '',
    national_id: a.national_id || null,
    ranking_points: 0,
  }));

  const { error } = await supabase.from("athletes").insert(toInsert);
  if (error) throw error;
  return { count: toInsert.length };
};
