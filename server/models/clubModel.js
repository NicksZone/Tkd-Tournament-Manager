import { requireSupabaseData, supabase } from "../config/supabase.js";

const CLUB_COLUMNS = "id, name, description, location, logo_url, created_at";

export const getAllClubs = async () => {
  return requireSupabaseData(
    await supabase.from("clubs").select(CLUB_COLUMNS).order("name")
  );
};

export const getClubById = async (id) => {
  const { data, error } = await supabase
    .from("clubs")
    .select(CLUB_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const getClubAthletes = async (clubId) => {
  return requireSupabaseData(
    await supabase
      .from("athletes")
      .select("id, first_name, last_name, gender, weight_category, weight_category_id, birthdate, country, ranking_points")
      .eq("club_id", clubId)
      .order("ranking_points", { ascending: false })
  );
};

export const getClubCoaches = async (clubId) => {
  return requireSupabaseData(
    await supabase
      .from("staff_users")
      .select("id, username, role")
      .eq("club_id", clubId)
      .order("username")
  );
};

export const createClub = async (data) => {
  const { name, description, location, logo_url } = data;

  const club = requireSupabaseData(
    await supabase
      .from("clubs")
      .insert({ name, description, location, logo_url })
      .select("id")
      .single()
  );

  return { insertId: club.id };
};

export const updateClub = async (id, data) => {
  const { name, description, location, logo_url } = data;

  return requireSupabaseData(
    await supabase
      .from("clubs")
      .update({ name, description, location, logo_url })
      .eq("id", id)
      .select("id")
      .single()
  );
};

export const deleteClub = async (id) => {
  return requireSupabaseData(
    await supabase.from("clubs").delete().eq("id", id)
  );
};

// ---- Coach management ----

export const getFreeCoaches = async () => {
  return requireSupabaseData(
    await supabase
      .from("staff_users")
      .select("id, username, role")
      .eq("role", "coach")
      .is("club_id", null)
      .order("username")
  );
};

export const assignCoachToClub = async (coachId, clubId) => {
  return requireSupabaseData(
    await supabase
      .from("staff_users")
      .update({ club_id: clubId })
      .eq("id", coachId)
      .select("id")
      .single()
  );
};

export const removeCoachFromClub = async (coachId) => {
  return requireSupabaseData(
    await supabase
      .from("staff_users")
      .update({ club_id: null })
      .eq("id", coachId)
      .select("id")
      .single()
  );
};
