import { requireSupabaseData, supabase } from "../config/supabase.js";

export const getAllAgeGroups = async () => {
  return requireSupabaseData(
    await supabase
      .from("age_groups")
      .select("*")
      .order("sort_order")
  );
};
