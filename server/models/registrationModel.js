import { requireSupabaseData, supabase } from "../config/supabase.js";

const REG_SELECT = `
  *,
  clubs(name),
  weight_categories(name, weight, age_groups(name)),
  submitted_by_user:staff_users!athlete_registrations_submitted_by_fkey(username),
  reviewed_by_user:staff_users!athlete_registrations_reviewed_by_fkey(username)
`;

export const createRegistration = async (data) => {
  const reg = requireSupabaseData(
    await supabase
      .from("athlete_registrations")
      .insert(data)
      .select("id")
      .single()
  );
  return { insertId: reg.id };
};

export const getPendingRegistrations = async () => {
  return requireSupabaseData(
    await supabase
      .from("athlete_registrations")
      .select(REG_SELECT)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
  );
};

export const getRegistrationById = async (id) => {
  const { data, error } = await supabase
    .from("athlete_registrations")
    .select(REG_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
};

export const approveRegistration = async (id, reviewerId) => {
  const reg = await getRegistrationById(id);
  if (!reg) throw new Error("Registration not found");

  // Insert into athletes table
  const athlete = requireSupabaseData(
    await supabase
      .from("athletes")
      .insert({
        first_name: reg.first_name,
        last_name: reg.last_name,
        gender: reg.gender,
        weight_category_id: reg.weight_category_id,
        club_id: reg.club_id,
        birthdate: reg.birthdate,
        country: reg.country,
        ranking_points: 0,
      })
      .select("id")
      .single()
  );

  // Mark registration as approved
  await supabase
    .from("athlete_registrations")
    .update({ status: "approved", reviewed_by: reviewerId })
    .eq("id", id);

  return { athleteId: athlete.id };
};

export const rejectRegistration = async (id, reviewerId, note) => {
  return requireSupabaseData(
    await supabase
      .from("athlete_registrations")
      .update({ status: "rejected", reviewed_by: reviewerId, review_note: note || null })
      .eq("id", id)
      .select("id")
      .single()
  );
};
