import { requireSupabaseData, supabase } from "../config/supabase.js";

// Shared select for athlete queries — includes club, weight category, and age group
const ATHLETE_SELECT = "*, clubs(name)";

export async function attachWeightCategories(athletes) {
  try {
    if (!athletes) return;
    const list = Array.isArray(athletes) ? athletes : [athletes];
    const wcIds = [...new Set(list.map(a => a.weight_category_id).filter(Boolean))];
    if (!wcIds.length) return;
    const { data: wcs } = await supabase.from("weight_categories").select("*, age_groups(name)").in("id", wcIds);
    const byId = new Map((wcs || []).map(w => [w.id, w]));
    for (const a of list) a.weight_categories = byId.get(a.weight_category_id) || null;
  } catch (e) { console.error("attachWeightCategories:", e.message); }
}

/**
 * Attach per-category points to a list of athletes.
 */
export async function attachCategoryPoints(athletes) {
  try {
    if (!athletes) return;
    const list = Array.isArray(athletes) ? athletes : [athletes];
    const ids = list.map(a => a.id).filter(Boolean);
    if (!ids.length) return;

    const { data: points, error } = await supabase
      .from("athlete_category_points")
      .select("*, weight_categories(name, weight, age_groups(name))")
      .in("athlete_id", ids);

    if (error) { console.error("attachCategoryPoints:", error.message); return; }

    const byAthlete = {};
    for (const p of (points || [])) {
      if (!byAthlete[p.athlete_id]) byAthlete[p.athlete_id] = [];
      byAthlete[p.athlete_id].push({
        weight_category_id: p.weight_category_id,
        points: p.points,
        category_name: p.weight_categories?.name || null,
        category_weight: p.weight_categories?.weight || null,
        age_group_name: p.weight_categories?.age_groups?.name || null,
      });
    }
    for (const a of list) {
      a.athlete_category_points = byAthlete[a.id] || [];
    }
  } catch (e) {
    console.error("attachCategoryPoints failed:", e.message);
  }
}

/**
 * Compute which age group an athlete currently belongs to based on birthdate.
 * Returns the age_group id, or null if none matches.
 */
export function computeAgeGroup(ageGroups, birthdate) {
  if (!birthdate || !ageGroups?.length) return null;

  const today = new Date();
  const birth = new Date(birthdate);
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }

  // Find the first age group whose range contains this age
  for (const group of ageGroups) {
    const min = group.min_age ?? 0;
    const max = group.max_age ?? 999;
    if (age >= min && age <= max) return group.id;
  }
  return null;
}

export const getAllAthletes = async (filters = {}) => {
  let query = supabase.from("athletes").select(ATHLETE_SELECT);

  if (filters.gender) query = query.eq("gender", filters.gender);
  if (filters.weight_category_id) {
    query = query.eq("weight_category_id", filters.weight_category_id);
  }
  if (filters.club_id) query = query.eq("club_id", filters.club_id);

  return requireSupabaseData(
    await query.order("ranking_points", { ascending: false })
  );
};

/**
 * Return a Map of athlete id → club_id for the given ids.
 * Used to verify a coach only acts on athletes from their own club.
 */
export const getAthletesClubMap = async (ids = []) => {
  const unique = [...new Set(ids)].filter((v) => v != null);
  if (!unique.length) return new Map();

  const { data, error } = await supabase
    .from("athletes")
    .select("id, club_id")
    .in("id", unique);

  if (error) throw error;
  return new Map((data || []).map((a) => [String(a.id), a.club_id]));
};

export const getAthleteById = async (id) => {
  const { data, error } = await supabase
    .from("athletes")
    .select(ATHLETE_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const createAthlete = async (data) => {
  const {
    first_name,
    last_name,
    gender,
    weight_category_id,
    club_id,
    birthdate,
    country,
    national_id,
  } = data;

  const athlete = requireSupabaseData(
    await supabase
      .from("athletes")
      .insert({
        first_name,
        last_name,
        gender,
        weight_category_id: weight_category_id || null,
        club_id: club_id || null,
        birthdate,
        country,
        national_id: national_id || null,
        ranking_points: 0,
      })
      .select("id")
      .single()
  );

  return { insertId: athlete.id, affectedRows: 1 };
};

export const createAthletes = async (athletes) => {
  if (athletes.length === 0) return { affectedRows: 0 };

  const rows = athletes.map((athlete) => ({
    ...athlete,
    ranking_points: athlete.ranking_points ?? 0,
  }));

  const inserted = requireSupabaseData(
    await supabase.from("athletes").insert(rows).select("id")
  );

  return { affectedRows: inserted.length };
};

export const updateAthlete = async (id, data) => {
  const {
    first_name,
    last_name,
    gender,
    weight_category_id,
    club_id,
    birthdate,
    country,
    national_id,
  } = data;

  const updated = requireSupabaseData(
    await supabase
      .from("athletes")
      .update({
        first_name,
        last_name,
        gender,
        weight_category_id: weight_category_id || null,
        club_id: club_id || null,
        birthdate,
        country,
        national_id: national_id || null,
      })
      .eq("id", id)
      .select("id")
  );

  return { affectedRows: updated.length };
};

export const deleteAthlete = async (id) => {
  const deleted = requireSupabaseData(
    await supabase.from("athletes").delete().eq("id", id).select("id")
  );

  return { affectedRows: deleted.length };
};

export const updateRankingPoints = async (athleteId, points, weightCategoryId) => {
  if (!athleteId || !weightCategoryId) return { affectedRows: 0 };

  const { data: current } = await supabase
    .from("athlete_category_points")
    .select("points")
    .eq("athlete_id", athleteId)
    .eq("weight_category_id", weightCategoryId)
    .maybeSingle();

  const currentPoints = current?.points || 0;

  return requireSupabaseData(
    await supabase
      .from("athlete_category_points")
      .upsert({
        athlete_id: athleteId,
        weight_category_id: weightCategoryId,
        points: Math.max(0, currentPoints + Number(points || 0)),
      }, { onConflict: "athlete_id,weight_category_id" })
      .select("*")
      .single()
  );
};

/**
 * Reverse ledger awards (subtract the points and remove the ledger rows).
 * With no filter: everything the tournament awarded. With { groupKey, matchIds }:
 * only awards belonging to that bracket — win awards for its matches plus
 * placement/participation awards keyed by its group_key.
 * No-ops silently if the ledger table isn't migrated yet.
 */
export const reverseAwards = async (tournamentId, filter = {}) => {
  const res = await supabase
    .from("tournament_point_awards")
    .select("*")
    .eq("tournament_id", tournamentId);
  if (res.error) return; // ledger not migrated — nothing recorded, nothing to reverse

  let rows = res.data || [];
  if (filter.groupKey) {
    const gk = filter.groupKey;
    const matchIds = new Set((filter.matchIds || []).map(String));
    rows = rows.filter((r) =>
      r.reason === "win"
        ? matchIds.has(String(r.ref).replace("match:", ""))
        : r.ref === gk || String(r.ref).startsWith(gk + ":")
    );
  }

  for (const r of rows) {
    if (r.athlete_id && r.weight_category_id && r.points) {
      await updateRankingPoints(r.athlete_id, -r.points, r.weight_category_id);
    }
  }
  if (rows.length) {
    await supabase.from("tournament_point_awards").delete().in("id", rows.map((r) => r.id));
  }
};

/**
 * Idempotent, reversible ranking-point award backed by the tournament_point_awards
 * ledger. Keyed by (tournament, reason, ref):
 *  - re-applying the same holder + points is a no-op (delta 0),
 *  - a changed holder reverses the previous holder in full,
 *  - a null athlete clears the award (used when a winner is undone).
 * Falls back to a plain additive award if the ledger table isn't migrated yet,
 * so winner-setting / finalizing never breaks pre-migration.
 */
export const applyAward = async ({ tournamentId, reason, ref, athleteId = null, weightCategoryId = null, points = 0 }) => {
  const refKey = String(ref);

  const res = await supabase
    .from("tournament_point_awards")
    .select("athlete_id, weight_category_id, points")
    .eq("tournament_id", tournamentId)
    .eq("reason", reason)
    .eq("ref", refKey)
    .maybeSingle();

  if (res.error) {
    // Ledger not migrated yet — degrade to a plain add so the app keeps working.
    if (athleteId && weightCategoryId && points) {
      await updateRankingPoints(athleteId, points, weightCategoryId);
    }
    return;
  }

  const existing = res.data;
  const holderChanged = existing &&
    (existing.athlete_id !== athleteId || existing.weight_category_id !== weightCategoryId);

  // Reverse the previous holder when it changes or the award is being cleared.
  if (holderChanged) {
    if (existing.athlete_id && existing.weight_category_id && existing.points) {
      await updateRankingPoints(existing.athlete_id, -existing.points, existing.weight_category_id);
    }
    await supabase
      .from("tournament_point_awards")
      .delete()
      .eq("tournament_id", tournamentId)
      .eq("reason", reason)
      .eq("ref", refKey);
  }

  if (!athleteId || !weightCategoryId) return; // cleared — nothing to award

  const sameHolder = existing && !holderChanged;
  const oldPoints = sameHolder ? (existing.points || 0) : 0;
  const delta = Number(points || 0) - oldPoints;
  if (delta !== 0) await updateRankingPoints(athleteId, delta, weightCategoryId);

  await supabase
    .from("tournament_point_awards")
    .upsert({
      tournament_id: tournamentId,
      reason,
      ref: refKey,
      athlete_id: athleteId,
      weight_category_id: weightCategoryId,
      points: Number(points || 0),
    }, { onConflict: "tournament_id,reason,ref" });
};
