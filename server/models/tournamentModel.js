import { requireSupabaseData, supabase } from "../config/supabase.js";
import { getAllAgeGroups } from "./ageGroupModel.js";
import { computeAgeGroup, reverseAwards } from "./athleteModel.js";
import { bracketSizeFor, getRoundName, seedAthletes } from "../utils/bracketMath.js";

export const getAllTournaments = async () => {
  return requireSupabaseData(
    await supabase.from("tournaments").select("*").order("date", { ascending: false })
  );
};

export const getTournament = async (tournamentId) => {
  const { data, error } = await supabase
    .from("tournaments")
    .select("*")
    .eq("id", tournamentId)
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const createTournament = async (data) => {
  const {
    name,
    location,
    date,
    description,
    first_place_points,
    second_place_points,
    third_place_points,
    participation_points,
    win_points_per_round,
    mats_count,
  } = data;

  const tournament = requireSupabaseData(
    await supabase
      .from("tournaments")
      .insert({
        name,
        location,
        date,
        description,
        first_place_points: first_place_points || 100,
        second_place_points: second_place_points || 60,
        third_place_points: third_place_points || 30,
        participation_points: participation_points || 10,
        win_points_per_round: win_points_per_round || 5,
        mats_count: mats_count || 1,
      })
      .select("id")
      .single()
  );

  return { insertId: tournament.id, affectedRows: 1 };
};

/**
 * Load the tournament and refuse to proceed if it's archived. Central guard for
 * every operation that mutates brackets/weigh-ins or awards points.
 */
const assertNotCompleted = async (tournamentId) => {
  const t = await getTournament(tournamentId);
  if (!t) {
    const err = new Error("Tournament not found");
    err.status = 404;
    throw err;
  }
  if (t.status === "completed") {
    const err = new Error("Tournament is archived — it can no longer be modified");
    err.status = 409;
    throw err;
  }
  return t;
};

/**
 * Permanently delete a tournament. Reverses any ranking points it awarded FIRST
 * (the FK cascades would otherwise delete the ledger and orphan the points),
 * then deletes the row — matches, participants, requests and ledger cascade away.
 */
export const deleteTournament = async (tournamentId) => {
  const t = await getTournament(tournamentId);
  if (!t) {
    const err = new Error("Tournament not found");
    err.status = 404;
    throw err;
  }
  await reverseAwards(tournamentId);
  const deleted = requireSupabaseData(
    await supabase.from("tournaments").delete().eq("id", tournamentId).select("id")
  );
  return { affectedRows: deleted.length };
};

export const updateTournament = async (tournamentId, data) => {
  const {
    name,
    location,
    date,
    description,
    first_place_points,
    second_place_points,
    third_place_points,
    participation_points,
    win_points_per_round,
    mats_count,
  } = data;

  const updated = requireSupabaseData(
    await supabase
      .from("tournaments")
      .update({
        name,
        location,
        date,
        description,
        first_place_points,
        second_place_points,
        third_place_points,
        participation_points,
        win_points_per_round,
        mats_count,
      })
      .eq("id", tournamentId)
      .select("id")
  );

  return { affectedRows: updated.length };
};

// Enter an athlete in ONE division. Called again with a different category to
// enter the same athlete in another division. Category defaults to the athlete's
// home weight; re-entering the same division is a no-op.
export const addAthleteToTournament = async (tournamentId, athleteId, competingWeightCategoryId = null) => {
  let categoryId = competingWeightCategoryId || null;
  if (!categoryId) {
    const { data: a } = await supabase.from("athletes").select("weight_category_id").eq("id", athleteId).maybeSingle();
    categoryId = a?.weight_category_id || null;
  }
  if (!categoryId) {
    const err = new Error("Pick a weight division — this athlete has no home weight category set");
    err.status = 400;
    throw err;
  }

  const { data, error } = await supabase
    .from("tournament_athletes")
    .upsert(
      { tournament_id: tournamentId, athlete_id: athleteId, competing_weight_category_id: categoryId },
      { onConflict: "tournament_id,athlete_id,competing_weight_category_id", ignoreDuplicates: true }
    )
    .select("id");
  if (error) throw error;
  return { insertId: data?.[0]?.id ?? null, affectedRows: data?.length ?? 0 };
};

// Remove a single entry (one athlete's division) by its entry id.
export const removeEntry = async (entryId) => {
  const deleted = requireSupabaseData(
    await supabase.from("tournament_athletes").delete().eq("id", entryId).select("id")
  );
  return { affectedRows: deleted.length };
};

export const getTournamentAthletes = async (tournamentId, filters = {}) => {
  let query = supabase
    .from("tournament_athletes")
    .select("id, weight_check_status, actual_weight, competing_weight_category_id, reclassification_fee_paid, athletes(*, clubs(name))")
    .eq("tournament_id", tournamentId);

  const rows = requireSupabaseData(await query);
  // One object per ENTRY: an athlete competing in several divisions appears once
  // per division. `entry_id` identifies the entry; `id` remains the athlete id.
  let athletes = rows.map((row) => ({
    ...row.athletes,
    entry_id: row.id,
    weight_check_status: row.weight_check_status,
    actual_weight: row.actual_weight,
    reclassification_fee_paid: row.reclassification_fee_paid,
    // The division this entry competes in (falls back to the athlete's home).
    weight_category_id: row.competing_weight_category_id || row.athletes?.weight_category_id,
  })).filter((a) => a.entry_id != null && a.id != null);

  // Client-side filtering for computed fields
  if (filters.gender) athletes = athletes.filter(a => a.gender === filters.gender);
  if (filters.weight_category_id) athletes = athletes.filter(a => String(a.weight_category_id) === filters.weight_category_id);
  if (filters.weight_check) athletes = athletes.filter(a => a.weight_check_status === filters.weight_check);

  return athletes;
};

/**
 * Attach each ENTRY's next undecided fight (lowest fight number where that athlete
 * is in a slot and no winner is set). Keyed by athlete + division, so an athlete
 * fighting in two divisions gets the right next fight in each of their rows.
 */
export const attachNextFights = async (tournamentId, entries) => {
  if (!entries?.length) return;
  const { data: ms, error } = await supabase
    .from("matches")
    .select("group_key, fight_number, athlete1_id, athlete2_id, weight_category_id")
    .eq("tournament_id", tournamentId)
    .is("winner_id", null)
    .limit(5000);
  if (error) { console.error("attachNextFights:", error.message); return; }

  const next = new Map(); // `${athleteId}:${categoryId}` -> earliest match
  for (const m of ms || []) {
    for (const aid of [m.athlete1_id, m.athlete2_id]) {
      if (!aid) continue;
      const key = `${aid}:${m.weight_category_id ?? ''}`;
      const cur = next.get(key);
      if (!cur || (m.fight_number ?? Infinity) < (cur.fight_number ?? Infinity)) {
        next.set(key, { fight_number: m.fight_number, group_key: m.group_key });
      }
    }
  }
  for (const e of entries) {
    // Prefer the match in this entry's own division; fall back to any match for
    // the athlete (covers brackets generated before weight_category_id existed).
    const nf = next.get(`${e.id}:${e.weight_category_id ?? ''}`)
      || [...next.entries()].find(([k]) => k.startsWith(`${e.id}:`))?.[1];
    e.next_fight_number = nf?.fight_number ?? null;
    e.next_fight_group = nf?.group_key ?? null;
  }
};

export const getTournamentBrackets = async (tournamentId) => {
  const rows = requireSupabaseData(
    await supabase
      .from("matches")
      .select("group_key, mat, athlete1_id, athlete2_id, weight_category_id")
      .eq("tournament_id", tournamentId)
      .not("group_key", "is", null)
  );

  // Category comes from the match itself — an athlete entered in several divisions
  // would otherwise resolve to whichever entry happened to be picked.
  const seen = new Map();
  for (const row of rows) {
    const athleteId = row.athlete1_id || row.athlete2_id;
    const existing = seen.get(row.group_key);
    if (!existing) {
      seen.set(row.group_key, { mat: row.mat, athleteId, catId: row.weight_category_id || null });
    } else {
      if (!existing.athleteId && athleteId) existing.athleteId = athleteId;
      if (!existing.catId && row.weight_category_id) existing.catId = row.weight_category_id;
    }
  }

  const athleteIds = [...new Set([...seen.values()].map(v => v.athleteId).filter(Boolean))];
  const genderById = new Map();
  if (athleteIds.length) {
    const { data: athletes } = await supabase.from("athletes").select("id, gender, weight_category_id").in("id", athleteIds);
    (athletes || []).forEach(a => genderById.set(a.id, a.gender));
    // brackets made before matches carried a category fall back to the athlete's own
    for (const v of seen.values()) {
      if (!v.catId && v.athleteId) v.catId = (athletes || []).find(a => a.id === v.athleteId)?.weight_category_id || null;
    }
  }

  const catById = new Map();
  const catIds = [...new Set([...seen.values()].map(v => v.catId).filter(Boolean))];
  if (catIds.length) {
    const { data: cats } = await supabase
      .from("weight_categories")
      .select("id, name, weight, age_groups(name)")
      .in("id", catIds);
    (cats || []).forEach(c => catById.set(c.id, c));
  }

  return [...seen.entries()].map(([group_key, { mat, athleteId, catId }]) => {
    const cat = catById.get(catId);
    const info = {
      gender: genderById.get(athleteId) || null,
      category: cat?.name || null,
      weight: cat?.weight || null,
      ageGroup: cat?.age_groups?.name || null,
    };
    // Parse group_key as fallback: "male--46kg" → gender=male, cat=-46kg
    const parts = (group_key || '').split('-');
    const parsedGender = parts[0] || '';
    const parsedCat = parts.slice(1).join('-').replace(/^null$|^-null$|^undefined$/, '') || null;
    return {
      group_key,
      gender: info.gender || parsedGender || null,
      weight_category: info.category || parsedCat || group_key,
      weight: info.weight || null,
      age_group: info.ageGroup || null,
      mat,
    };
  });
};

export const createTournamentBracket = async (tournamentId, data) => {
  const { gender, mat, weight_category } = data;

  const bracket = requireSupabaseData(
    await supabase
      .from("brackets")
      .insert({ tournament_id: tournamentId, gender, mat, weight_category })
      .select("id")
      .single()
  );

  return { insertId: bracket.id, affectedRows: 1 };
};

export const setWeightCheck = async (entryId, status, actualWeight) => {
  return requireSupabaseData(
    await supabase
      .from("tournament_athletes")
      .update({ weight_check_status: status, actual_weight: actualWeight || null })
      .eq("id", entryId)
      .select("*")
      .single()
  );
};

export const setCompetingCategory = async (entryId, weightCategoryId) => {
  if (!weightCategoryId) {
    const err = new Error("A weight category is required");
    err.status = 400;
    throw err;
  }
  // A failed weigh-in can only be changed through the paid reclassification flow —
  // block the free override here so the fee can't be bypassed.
  const { data: current } = await supabase
    .from("tournament_athletes")
    .select("weight_check_status")
    .eq("id", entryId)
    .maybeSingle();

  if (current?.weight_check_status === "failed") {
    const err = new Error(
      "This athlete failed weigh-in — use reclassification (fee required) to change their category"
    );
    err.status = 409;
    throw err;
  }

  return requireSupabaseData(
    await supabase
      .from("tournament_athletes")
      .update({ competing_weight_category_id: weightCategoryId })
      .eq("id", entryId)
      .select("*")
      .single()
  );
};

/**
 * Reclassify an athlete who FAILED weigh-in into a new weight category,
 * recording that the (manual/offline) reclassification fee was collected.
 * Enforces same gender + age group, and resets the weigh-in to pending so the
 * athlete must be re-weighed in the new category.
 */
export const reclassifyAfterFailedWeighIn = async (entryId, newCategoryId, staffId) => {
  const fail = (message, status) => {
    const err = new Error(message);
    err.status = status;
    return err;
  };

  if (!newCategoryId) throw fail("A new weight category is required", 400);

  const { data: ta, error: taErr } = await supabase
    .from("tournament_athletes")
    .select("athlete_id, weight_check_status")
    .eq("id", entryId)
    .maybeSingle();
  if (taErr) throw taErr;
  if (!ta) throw fail("Entry not found", 404);
  if (ta.weight_check_status !== "failed") {
    throw fail("Reclassification is only allowed after a failed weigh-in", 409);
  }

  const [{ data: athlete }, { data: cat }] = await Promise.all([
    supabase.from("athletes").select("gender, birthdate").eq("id", ta.athlete_id).maybeSingle(),
    supabase.from("weight_categories").select("id, gender, age_group_id").eq("id", newCategoryId).maybeSingle(),
  ]);
  if (!cat) throw fail("Weight category not found", 400);

  // Same gender
  if (athlete?.gender && cat.gender && athlete.gender !== cat.gender) {
    throw fail("New category must match the athlete's gender", 400);
  }
  // Same age group (categories with no age group set are treated as universal)
  const ageGroups = await getAllAgeGroups();
  const athleteAgeGroupId = computeAgeGroup(ageGroups, athlete?.birthdate);
  if (cat.age_group_id != null && athleteAgeGroupId != null && cat.age_group_id !== athleteAgeGroupId) {
    throw fail("New category must be in the athlete's age group", 400);
  }

  try {
    return requireSupabaseData(
      await supabase
        .from("tournament_athletes")
        .update({
          competing_weight_category_id: newCategoryId,
          weight_check_status: "pending",
          actual_weight: null,
          reclassification_fee_paid: true,
          reclassification_fee_paid_at: new Date().toISOString(),
          reclassification_fee_by: staffId || null,
        })
        .eq("id", entryId)
        .select("*")
        .single()
    );
  } catch (e) {
    // The uniqueness rule blocks reclassifying into a division the athlete is already in.
    if (String(e.message || "").includes("duplicate") || e.code === "23505") {
      throw fail("This athlete is already entered in that division", 409);
    }
    throw e;
  }
};

// Guards against concurrent generation for the same tournament, which would
// delete-then-insert in an interleaved order and duplicate the brackets.
const _bracketGenLocks = new Set();

const acquireGenLock = (tournamentId) => {
  const lockKey = String(tournamentId);
  if (_bracketGenLocks.has(lockKey)) {
    const err = new Error("Bracket generation is already running for this tournament — please wait");
    err.status = 409;
    throw err;
  }
  _bracketGenLocks.add(lockKey);
  return () => _bracketGenLocks.delete(lockKey);
};

/**
 * Group the tournament's PASSED athletes by gender + competing weight category
 * and sort each group best-first by per-category ranking points (the seed order).
 * Shared by full generation and single-bracket regeneration so both seed identically.
 */
const buildSeededGroups = async (tournamentId) => {
  const athletes = await getTournamentAthletes(tournamentId);
  const passed = athletes.filter(a => a.weight_check_status === 'passed');

  // Fetch weight category names for all passed athletes
  const catIds = [...new Set(passed.map(a => a.weight_category_id).filter(Boolean))];
  const catNameById = new Map();
  if (catIds.length) {
    const { data: cats } = await supabase.from("weight_categories").select("id, name").in("id", catIds);
    (cats || []).forEach(c => catNameById.set(c.id, c.name));
  }

  // Seeding points: an athlete's ranking points within the category they compete
  // in (WT seeds each division by world ranking; athlete_category_points is our analog).
  const pointsByAthleteCat = new Map();
  const passedIds = passed.map((a) => a.id);
  if (passedIds.length) {
    const { data: pts } = await supabase
      .from("athlete_category_points")
      .select("athlete_id, weight_category_id, points")
      .in("athlete_id", passedIds);
    for (const p of (pts || [])) {
      pointsByAthleteCat.set(`${p.athlete_id}:${p.weight_category_id}`, p.points);
    }
  }
  const seedPoints = (a) => pointsByAthleteCat.get(`${a.id}:${a.weight_category_id}`) ?? 0;

  const groups = {};
  passed.forEach((athlete) => {
    const catName = catNameById.get(athlete.weight_category_id) || 'unknown';
    const key = `${athlete.gender}-${catName}`;
    if (!groups[key]) groups[key] = [];
    // Dedup: same athlete can't be in same group twice
    if (!groups[key].some(a => a.id === athlete.id)) {
      groups[key].push(athlete);
    }
  });

  // Seed each group by ranking (highest first). Byes then fall to the top seeds,
  // and the standard seed template keeps the strongest apart as long as possible.
  for (const key of Object.keys(groups)) {
    groups[key].sort((a, b) =>
      (seedPoints(b) - seedPoints(a)) ||
      ((b.ranking_points || 0) - (a.ranking_points || 0)) ||
      (a.id - b.id)
    );
  }

  return groups;
};

export const generateBrackets = async (tournamentId) => {
  const release = acquireGenLock(tournamentId);
  try {
    const tournament = await assertNotCompleted(tournamentId);
    const matsCount = tournament?.mats_count || 1;
    const groups = await buildSeededGroups(tournamentId);

    // Full rebuild starts from a clean slate: reverse everything this tournament
    // has awarded so far (win/placement/participation) before erasing its matches.
    await reverseAwards(tournamentId);

    const del = await supabase.from("matches").delete().eq("tournament_id", tournamentId);
    if (del.error) throw del.error; // never insert on top of matches we failed to clear

    const groupKeys = Object.keys(groups);
    // Assign each group a mat (round-robin) and reserve its fight-number block
    // up front, so groups can then be generated in parallel without racing.
    const fightCounters = {};
    for (let m = 1; m <= matsCount; m++) fightCounters[m] = m * 100 + 1;
    const plans = groupKeys.map((key, i) => {
      const n = groups[key].length;
      const matchCount = n <= 1 ? 1 : Math.pow(2, Math.ceil(Math.log2(n))) - 1;
      const mat = (i % matsCount) + 1;
      const start = fightCounters[mat];
      fightCounters[mat] += matchCount;
      return { key, mat, start };
    });

    // Small concurrency pool — ~100 groups sequentially means thousands of
    // round-trips and a multi-minute request that dies if the server restarts.
    const queue = [...plans];
    const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
      while (queue.length) {
        const p = queue.shift();
        const catId = groups[p.key][0]?.weight_category_id || null; // all entries in a group share it
        await generateBracketForGroup(tournamentId, [...groups[p.key]], p.key, p.mat, p.start, catId);
      }
    });
    await Promise.all(workers);
  } finally {
    release();
  }
};

/**
 * Regenerate ONE bracket (group_key) without touching any other bracket:
 * reverses only the points this bracket awarded, deletes only its matches, and
 * rebuilds it from the category's current passed athletes — keeping its mat and
 * restarting at its previous first fight number.
 */
export const regenerateBracketForGroup = async (tournamentId, groupKey) => {
  const release = acquireGenLock(tournamentId);
  try {
    await assertNotCompleted(tournamentId);
    const { data: oldMatches, error: omErr } = await supabase
      .from("matches")
      .select("id, mat, fight_number")
      .eq("tournament_id", tournamentId)
      .eq("group_key", groupKey);
    if (omErr) throw omErr;

    const groups = await buildSeededGroups(tournamentId);
    const groupAthletes = groups[groupKey];

    if (!oldMatches?.length && !groupAthletes?.length) {
      const err = new Error(`No bracket or passed athletes found for "${groupKey}"`);
      err.status = 404;
      throw err;
    }

    // Reverse only this bracket's awards (wins on its matches + its placements/participation).
    await reverseAwards(tournamentId, { groupKey, matchIds: (oldMatches || []).map(m => m.id) });

    const del = await supabase
      .from("matches")
      .delete()
      .eq("tournament_id", tournamentId)
      .eq("group_key", groupKey);
    if (del.error) throw del.error;

    if (!groupAthletes?.length) {
      return { message: "Bracket removed — no passed athletes remain in this category" };
    }

    // Keep the bracket on its previous mat and reuse its fight-number block;
    // a brand-new group continues after the mat's current highest fight number.
    const mat = oldMatches?.[0]?.mat || 1;
    const oldNumbers = (oldMatches || []).map(m => m.fight_number).filter(n => n != null);
    let start = oldNumbers.length ? Math.min(...oldNumbers) : null;
    if (start == null) {
      const { data: maxRow } = await supabase
        .from("matches")
        .select("fight_number")
        .eq("tournament_id", tournamentId)
        .eq("mat", mat)
        .order("fight_number", { ascending: false })
        .limit(1);
      start = (maxRow?.[0]?.fight_number || mat * 100) + 1;
    }

    const catId = groupAthletes[0]?.weight_category_id || null;
    await generateBracketForGroup(tournamentId, [...groupAthletes], groupKey, mat, start, catId);
    return { message: `Bracket regenerated with ${groupAthletes.length} athlete(s)` };
  } finally {
    release();
  }
};

/**
 * Testing/setup shortcut: mark every PENDING participant as passed (no weight recorded).
 * Failed/disqualified athletes are left alone.
 */
export const passAllPendingWeightChecks = async (tournamentId) => {
  await assertNotCompleted(tournamentId);
  const { data, error } = await supabase
    .from("tournament_athletes")
    .update({ weight_check_status: "passed" })
    .eq("tournament_id", tournamentId)
    .eq("weight_check_status", "pending")
    .select("athlete_id");
  if (error) throw error;
  return { passed: (data || []).length };
};

// Builds one group's bracket starting at fight number `fightStart`.
// Inserts round-by-round (Final first) so every row carries its next_match_id and
// the first round carries its athletes — a handful of round-trips per group
// instead of one per match, which is what made 100-group generation take minutes.
const generateBracketForGroup = async (tournamentId, athletes, groupKey, mat, fightStart, weightCategoryId) => {
  const numAthletes = athletes.length;
  if (numAthletes < 1) return;

  const must = (res) => { if (res.error) throw res.error; return res; };

  // A lone entrant is the walkover champion of their category (a single decided Final).
  if (numAthletes === 1) {
    must(await supabase.from("matches").insert({
      tournament_id: tournamentId,
      round: "Final",
      group_key: groupKey,
      mat,
      weight_category_id: weightCategoryId || null,
      fight_number: fightStart,
      athlete1_id: athletes[0].id,
      winner_id: athletes[0].id,
    }));
    return;
  }

  const bracketSize = bracketSizeFor(numAthletes);
  const rounds = Math.log2(bracketSize);

  // `athletes` arrives sorted best-first, so athletes[seedNumber - 1] is that seed.
  // Seed numbers beyond the entrant count are byes (null) — which lands the byes
  // on the top seeds, exactly as in the WT draw.
  const seeded = seedAthletes(athletes, bracketSize);

  // Fight numbers run outermost round first (same convention as before).
  const fightBase = {};
  let counter = fightStart;
  for (let r = rounds; r >= 1; r--) { fightBase[r] = counter; counter += Math.pow(2, r - 1); }

  // Insert per round, Final first, so children can reference their parent match.
  const byRound = {};
  for (let r = 1; r <= rounds; r++) {
    const count = Math.pow(2, r - 1);
    const rows = [];
    for (let i = 0; i < count; i++) {
      rows.push({
        tournament_id: tournamentId,
        round: getRoundName(r),
        group_key: groupKey,
        mat,
        weight_category_id: weightCategoryId || null,
        fight_number: fightBase[r] + i,
        next_match_id: r === 1 ? null : byRound[r - 1][Math.floor(i / 2)].id,
        athlete1_id: r === rounds ? (seeded[i * 2]?.id || null) : null,
        athlete2_id: r === rounds ? (seeded[i * 2 + 1]?.id || null) : null,
      });
    }
    byRound[r] = requireSupabaseData(
      await supabase.from("matches").insert(rows).select("id").order("id")
    );
  }

  // Auto-advance byes: a first-round match with exactly one athlete is a walkover.
  // The athlete advances into the parent's fixed slot (even child -> slot 1, odd -> slot 2).
  // No win points — the bout wasn't contested.
  const first = byRound[rounds];
  for (let i = 0; i < first.length; i++) {
    const a1 = seeded[i * 2], a2 = seeded[i * 2 + 1];
    const present = a1 && !a2 ? a1 : (!a1 && a2 ? a2 : null);
    if (!present) continue;
    must(await supabase.from("matches").update({ winner_id: present.id }).eq("id", first[i].id));
    if (rounds > 1) {
      const parent = byRound[rounds - 1][Math.floor(i / 2)];
      const slot = i % 2 === 0 ? "athlete1_id" : "athlete2_id";
      must(await supabase.from("matches").update({ [slot]: present.id }).eq("id", parent.id));
    }
  }
};

export const getTournamentMatches = async (tournamentId) => {
  const matches = requireSupabaseData(
    await supabase
      .from("matches")
      .select("*")
      .eq("tournament_id", tournamentId)
      .order("fight_number", { ascending: true })
  );

  const athleteIds = [
    ...new Set(
      matches
        .flatMap((match) => [match.athlete1_id, match.athlete2_id, match.winner_id])
        .filter(Boolean)
    ),
  ];

  if (athleteIds.length === 0) return { matches: [], groupLabels: {} };

  const athletes = requireSupabaseData(
    await supabase
      .from("athletes")
      .select("id, first_name, last_name, ranking_points, weight_category_id, gender, country, clubs(name)")
      .in("id", athleteIds)
  );
  const athletesById = new Map(athletes.map((athlete) => [athlete.id, athlete]));

  // The division comes from the MATCH, not the athlete: an athlete entered in
  // several divisions has several entries, so keying by athlete id picks the wrong one.
  const catOfGroup = new Map();
  for (const m of matches) {
    if (m.weight_category_id && !catOfGroup.has(m.group_key)) catOfGroup.set(m.group_key, m.weight_category_id);
  }
  // Fallback for brackets generated before matches carried their category.
  const { data: taRows } = await supabase
    .from("tournament_athletes")
    .select("athlete_id, competing_weight_category_id")
    .eq("tournament_id", tournamentId)
    .in("athlete_id", athleteIds);
  const anyEntryCat = new Map();
  for (const r of taRows || []) if (!anyEntryCat.has(r.athlete_id)) anyEntryCat.set(r.athlete_id, r.competing_weight_category_id);
  const catOfMatch = (m) =>
    m.weight_category_id
    || catOfGroup.get(m.group_key)
    || anyEntryCat.get(m.athlete1_id) || anyEntryCat.get(m.athlete2_id)
    || athletesById.get(m.athlete1_id)?.weight_category_id
    || null;

  const { data: acpRows } = await supabase
    .from("athlete_category_points")
    .select("athlete_id, weight_category_id, points")
    .in("athlete_id", athleteIds);
  const pointsByAthleteCat = new Map((acpRows || []).map(r => [`${r.athlete_id}:${r.weight_category_id}`, r.points]));
  const pointsIn = (athleteId, catId) => pointsByAthleteCat.get(`${athleteId}:${catId}`) ?? 0;

  // Seed number per athlete within each bracket: rank by category points, then
  // career points, then id — the same order bracket generation seeds by.
  const seedByGroupAthlete = new Map();
  {
    const perGroup = new Map();
    for (const m of matches) {
      if (!perGroup.has(m.group_key)) perGroup.set(m.group_key, new Set());
      const s = perGroup.get(m.group_key);
      if (m.athlete1_id) s.add(m.athlete1_id);
      if (m.athlete2_id) s.add(m.athlete2_id);
    }
    for (const [gk, ids] of perGroup) {
      const catId = catOfGroup.get(gk) ?? null;
      [...ids]
        .sort((a, b) =>
          (pointsIn(b, catId) - pointsIn(a, catId)) ||
          ((athletesById.get(b)?.ranking_points || 0) - (athletesById.get(a)?.ranking_points || 0)) ||
          (a - b))
        .forEach((id, i) => seedByGroupAthlete.set(`${gk}:${id}`, i + 1));
    }
  }

  const groupLabels = {};
  const catIds = [...new Set([...catOfGroup.values()])].filter(Boolean);
  if (catIds.length) {
    const { data: cats } = await supabase
      .from("weight_categories")
      .select("id, name, weight, age_group_id, age_groups(name)")
      .in("id", catIds);
    const catById = new Map((cats || []).map(c => [c.id, c]));
    const seen = new Set();
    for (const m of matches) {
      if (seen.has(m.group_key)) continue;
      seen.add(m.group_key);
      const athlete = athletesById.get(m.athlete1_id) || athletesById.get(m.athlete2_id);
      const cat = catById.get(catOfMatch(m));
      if (cat) {
        groupLabels[m.group_key] = {
          category: cat.name,
          weight: cat.weight,
          ageGroup: cat.age_groups?.name || null,
          gender: athlete?.gender || null,
        };
      }
    }
    // Fallback: parse group_key for any we missed
    for (const m of matches) {
      if (!groupLabels[m.group_key]) {
        const [gender, ...parts] = (m.group_key || '').split('-');
        groupLabels[m.group_key] = { category: parts.join('-') || m.group_key, weight: null, ageGroup: null, gender };
      }
    }
  }

  const matchList = matches.map((match) => {
    const athlete1 = athletesById.get(match.athlete1_id);
    const athlete2 = athletesById.get(match.athlete2_id);
    const winner = athletesById.get(match.winner_id);
    const catId = catOfMatch(match);
    const seed = (a) => (a ? seedByGroupAthlete.get(`${match.group_key}:${a.id}`) ?? null : null);

    return {
      ...match,
      athlete1_first_name: athlete1?.first_name || null,
      athlete1_last_name: athlete1?.last_name || null,
      athlete1_ranking: athlete1 ? pointsIn(athlete1.id, catId) : null,
      athlete1_seed: seed(athlete1),
      athlete1_club: athlete1?.clubs?.name || athlete1?.country || null,
      athlete2_first_name: athlete2?.first_name || null,
      athlete2_last_name: athlete2?.last_name || null,
      athlete2_ranking: athlete2 ? pointsIn(athlete2.id, catId) : null,
      athlete2_seed: seed(athlete2),
      athlete2_club: athlete2?.clubs?.name || athlete2?.country || null,
      winner_first_name: winner?.first_name || null,
      winner_last_name: winner?.last_name || null,
    };
  });

  return { matches: matchList, groupLabels };
};

export const getTournamentResults = async (tournamentId) => {
  const tournament = await getTournament(tournamentId);
  const { matches } = await getTournamentMatches(tournamentId);

  if (!matches.length) return [];

  // Group matches by group_key
  const groups = {};
  for (const m of matches) {
    const key = m.group_key || 'unknown';
    if (!groups[key]) groups[key] = [];
    groups[key].push(m);
  }

  return Object.entries(groups).map(([groupKey, ms]) => {
    const fullName = (m, field) => {
      const fn = m?.[`${field}_first_name`];
      const ln = m?.[`${field}_last_name`];
      return [fn, ln].filter(Boolean).join(' ') || null;
    };
    const final = ms.find(m => m.round === 'Final');
    const champ = final?.winner_id ? fullName(final, 'winner') : null;
    const second = final
      ? (final.winner_id === final.athlete1_id ? fullName(final, 'athlete2') : fullName(final, 'athlete1'))
      : null;

    // Find semifinal losers (two third places)
    const semifinals = ms.filter(m => m.round === 'Semifinal');
    const thirdPlaces = semifinals.flatMap(sf => {
      if (!sf.winner_id || !sf.athlete1_id || !sf.athlete2_id) return [];
      const isAth1Winner = sf.winner_id === sf.athlete1_id;
      const loserName = isAth1Winner ? fullName(sf, 'athlete2') : fullName(sf, 'athlete1');
      return loserName ? [loserName] : [];
    });

    // All other losers (not in final or semis)
    const participantIds = new Set(ms.flatMap(m => [m.athlete1_id, m.athlete2_id]).filter(Boolean));
    const winners = new Set(ms.filter(m => m.winner_id).map(m => m.winner_id));
    const finalAndSemiIds = new Set([
      ...(final ? [final.athlete1_id, final.athlete2_id].filter(Boolean) : []),
      ...semifinals.flatMap(sf => [sf.athlete1_id, sf.athlete2_id].filter(Boolean))
    ]);
    const losers = [...participantIds]
      .filter(id => !winners.has(id) && !finalAndSemiIds.has(id))
      .map(id => {
        const m = ms.find(x => x.athlete1_id === id || x.athlete2_id === id);
        if (!m) return null;
        return m.athlete1_id === id ? fullName(m, 'athlete1') : fullName(m, 'athlete2');
      }).filter(Boolean);

    // Points calculation
    const pointsMap = {};
    for (const m of ms) {
      if (m.winner_id) {
        const name = fullName(m, 'winner');
        if (name) pointsMap[name] = (pointsMap[name] || 0) + (tournament?.win_points_per_round || 0);
      }
    }
    if (champ) pointsMap[champ] = (pointsMap[champ] || 0) + (tournament?.first_place_points || 100);
    if (second) pointsMap[second] = (pointsMap[second] || 0) + (tournament?.second_place_points || 60);
    for (const tp of thirdPlaces) pointsMap[tp] = (pointsMap[tp] || 0) + (tournament?.third_place_points || 30);

    return {
      group_key: groupKey,
      mat: ms[0]?.mat || null,
      champion: champ,
      second_place: second,
      third_places: thirdPlaces,
      losers,
      points: pointsMap,
    };
  });
};

export const archiveTournament = async (tournamentId) => {
  return requireSupabaseData(
    await supabase
      .from("tournaments")
      .update({ status: "completed" })
      .eq("id", tournamentId)
      .select("id")
      .single()
  );
};
