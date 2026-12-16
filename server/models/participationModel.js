import { requireSupabaseData, supabase } from "../config/supabase.js";

const REQ_SELECT = `
  *,
  athletes(first_name, last_name, gender, clubs(name)),
  tournaments(name),
  clubs(name),
  submitted_by_user:staff_users!tournament_participation_requests_submitted_by_fkey(username),
  reviewed_by_user:staff_users!tournament_participation_requests_reviewed_by_fkey(username)
`;

export const createParticipationRequests = async (rows) => {
  const results = requireSupabaseData(
    await supabase.from("tournament_participation_requests").insert(rows).select("id")
  );
  return results;
};

export const getPendingParticipationRequests = async () => {
  return requireSupabaseData(
    await supabase
      .from("tournament_participation_requests")
      .select(REQ_SELECT)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
  );
};

export const approveParticipationRequest = async (id) => {
  const req = requireSupabaseData(
    await supabase
      .from("tournament_participation_requests")
      .select("*")
      .eq("id", id)
      .single()
  );

  // Upsert into tournament_athletes (safe if already exists), carrying the
  // competing category the coach picked at request time (null => athlete's home).
  await supabase.from("tournament_athletes").upsert({
    tournament_id: req.tournament_id,
    athlete_id: req.athlete_id,
    competing_weight_category_id: req.competing_weight_category_id || null,
  }, { onConflict: "tournament_id,athlete_id" });

  // Mark as approved
  return requireSupabaseData(
    await supabase
      .from("tournament_participation_requests")
      .update({ status: "approved" })
      .eq("id", id)
      .select("id")
      .single()
  );
};

export const rejectParticipationRequest = async (id, note) => {
  return requireSupabaseData(
    await supabase
      .from("tournament_participation_requests")
      .update({ status: "rejected", review_note: note || null })
      .eq("id", id)
      .select("id")
      .single()
  );
};

// ---- Unified notifications ----

export const getAllPendingCounts = async () => {
  const [{ count: regCount }, { count: partCount }] = await Promise.all([
    supabase.from("athlete_registrations").select("*", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("tournament_participation_requests").select("*", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  return { registrations: regCount, participation: partCount };
};
