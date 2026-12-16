import { requireSupabaseData, supabase } from "../config/supabase.js";
import { applyAward } from "./athleteModel.js";

export const updateMatch = async (matchId, data) => {
  const update = {};
  if (data.athlete1_id !== undefined) update.athlete1_id = data.athlete1_id || null;
  if (data.athlete2_id !== undefined) update.athlete2_id = data.athlete2_id || null;
  if (data.fight_number !== undefined) update.fight_number = data.fight_number;
  if (data.mat !== undefined) update.mat = data.mat;
  if (data.winner_id !== undefined) update.winner_id = data.winner_id || null;

  if (!Object.keys(update).length) return { affectedRows: 0 };

  const result = requireSupabaseData(
    await supabase.from("matches").update(update).eq("id", matchId).select("*, next_match_id").single()
  );

  // Cascade: if winner was cleared, also clear the athlete from the next match
  if (update.winner_id === null && result.next_match_id) {
    const next = requireSupabaseData(
      await supabase.from("matches").select("athlete1_id, athlete2_id").eq("id", result.next_match_id).single()
    );
    // Find which slot the old winner occupied and clear it
    // We need the old winner ID — get current match state before update
    const cleared = {};
    // Get the winner that was set (now cleared) by checking which athlete was the winner
    const oldMatch = requireSupabaseData(
      await supabase.from("matches").select("winner_id").eq("id", matchId).single()
    );
    // Actually we already cleared it... let's use a different approach
    // Just check the next match to see if it needs clearing
    // We can't know which slot the winner was in, so clear both if either matches
    const oldWinnerId = data._oldWinnerId; // passed from client
    if (oldWinnerId) {
      if (next.athlete1_id === oldWinnerId) cleared.athlete1_id = null;
      if (next.athlete2_id === oldWinnerId) cleared.athlete2_id = null;
      if (Object.keys(cleared).length) {
        await supabase.from("matches").update(cleared).eq("id", result.next_match_id);
      }
    }
  }

  return result;
};

/**
 * Which weight category do points for this result belong to?
 * The MATCH's own division is authoritative — an athlete may be entered in more
 * than one division, so their entry alone can't disambiguate. Falls back to the
 * athlete's entries (single-entry case) and finally their home category, which
 * keeps brackets generated before matches.weight_category_id existed working.
 */
async function getAthleteCat(athleteId, tournamentId, matchCategoryId = null) {
  if (!athleteId) return null;
  if (matchCategoryId) return matchCategoryId;

  if (tournamentId) {
    const { data: tas } = await supabase
      .from("tournament_athletes")
      .select("competing_weight_category_id")
      .eq("tournament_id", tournamentId)
      .eq("athlete_id", athleteId);
    // Only trust this when the athlete has exactly one entry in the tournament.
    if (tas?.length === 1 && tas[0].competing_weight_category_id) {
      return tas[0].competing_weight_category_id;
    }
  }

  const { data } = await supabase
    .from("athletes")
    .select("weight_category_id")
    .eq("id", athleteId)
    .maybeSingle();
  return data?.weight_category_id || null;
}

export const setMatchWinner = async (matchId, winnerId) => {
  // Read the current winner first so we can detect (and reverse) a change.
  const before = requireSupabaseData(
    await supabase.from("matches").select("winner_id").eq("id", matchId).single()
  );
  const oldWinner = before.winner_id;

  const match = requireSupabaseData(
    await supabase.from("matches").update({ winner_id: winnerId || null }).eq("id", matchId).select("*").single()
  );

  // Advance the winner into the next match.
  if (match.next_match_id) {
    const nextMatch = requireSupabaseData(
      await supabase.from("matches").select("*").eq("id", match.next_match_id).single()
    );
    let update = null;
    // If the winner changed and the old winner had already advanced, replace them.
    if (oldWinner && oldWinner !== winnerId) {
      if (nextMatch.athlete1_id === oldWinner) update = { athlete1_id: winnerId || null };
      else if (nextMatch.athlete2_id === oldWinner) update = { athlete2_id: winnerId || null };
    }
    // Otherwise fill the first empty slot.
    if (!update && winnerId) {
      if (!nextMatch.athlete1_id) update = { athlete1_id: winnerId };
      else if (!nextMatch.athlete2_id) update = { athlete2_id: winnerId };
    }
    if (update) {
      await supabase.from("matches").update(update).eq("id", match.next_match_id);
    }
  }

  const tournament = requireSupabaseData(
    await supabase.from("tournaments").select("win_points_per_round").eq("id", match.tournament_id).single()
  );

  // Idempotent + reversible win-point award, keyed by this match. Setting the same
  // winner twice is a no-op; changing/clearing the winner reverses the previous one.
  const cat = winnerId ? await getAthleteCat(winnerId, match.tournament_id, match.weight_category_id) : null;
  await applyAward({
    tournamentId: match.tournament_id,
    reason: "win",
    ref: `match:${matchId}`,
    athleteId: winnerId || null,
    weightCategoryId: cat,
    points: tournament?.win_points_per_round || 0,
  });
};

export const finalizeBracket = async (tournamentId, groupKey) => {
  const tournament = requireSupabaseData(
    await supabase.from("tournaments").select("*").eq("id", tournamentId).single()
  );

  // Archived tournaments must not award any more points.
  if (tournament.status === "completed") {
    const err = new Error("Tournament is archived — points can no longer be awarded");
    err.status = 409;
    throw err;
  }

  const matches = requireSupabaseData(
    await supabase
      .from("matches")
      .select("*")
      .eq("tournament_id", tournamentId)
      .eq("group_key", groupKey)
  );

  const final = matches.find(m => m.round === 'Final');
  if (!final?.winner_id) return { message: "Bracket not finished yet" };

  // Every match in a bracket belongs to the same division — award into it, so an
  // athlete competing in two divisions banks points in the correct one.
  const bracketCatId = matches.find(m => m.weight_category_id)?.weight_category_id || null;

  // Idempotent award helper: re-finalizing reassigns/no-ops instead of re-adding.
  const awardTo = async (reason, ref, athleteId, points) => {
    const cat = athleteId ? await getAthleteCat(athleteId, tournamentId, bracketCatId) : null;
    await applyAward({ tournamentId, reason, ref, athleteId: athleteId || null, weightCategoryId: cat, points });
  };

  // 1st place
  await awardTo('placement_1', groupKey, final.winner_id, tournament.first_place_points);

  // 2nd place
  const secondId = final.athlete1_id === final.winner_id ? final.athlete2_id : final.athlete1_id;
  await awardTo('placement_2', groupKey, secondId, tournament.second_place_points);

  // Two 3rd places (semifinal losers), keyed per-semifinal so a changed result reassigns.
  const semis = matches.filter(m => m.round === 'Semifinal' && m.athlete1_id && m.athlete2_id && m.winner_id);
  for (const semi of semis) {
    const loserId = semi.winner_id === semi.athlete1_id ? semi.athlete2_id : semi.athlete1_id;
    await awardTo('placement_3', `${groupKey}:sf:${semi.id}`, loserId, tournament.third_place_points);
  }

  // Participation points (stable key per athlete)
  const participantIds = new Set(matches.flatMap(m => [m.athlete1_id, m.athlete2_id]).filter(Boolean));
  for (const id of participantIds) {
    await awardTo('participation', `${groupKey}:athlete:${id}`, id, tournament.participation_points);
  }

  // Win points are awarded per match by setMatchWinner (also via the ledger).
  return { message: "Bracket finalized and points awarded" };
};
