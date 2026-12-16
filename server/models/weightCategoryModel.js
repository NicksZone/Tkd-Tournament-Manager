import { requireSupabaseData, supabase } from "../config/supabase.js";

export const addWeightCategory = async (data) => {
  const { name, gender, weight, age_group_id } = data;

  const category = requireSupabaseData(
    await supabase
      .from("weight_categories")
      .insert({ gender, weight, name, age_group_id: age_group_id || null })
      .select("id")
      .single()
  );

  return { insertId: category.id, affectedRows: 1 };
};

export const getAllWeightCategories = async () => {
  return requireSupabaseData(
    await supabase
      .from("weight_categories")
      .select("*, age_groups(name)")
      .order("gender", { ascending: true })
      .order("weight", { ascending: true })
  );
};

export const updateWeightCategory = async (id, data) => {
  return requireSupabaseData(
    await supabase
      .from("weight_categories")
      .update({ name: data.name, gender: data.gender, weight: data.weight, age_group_id: data.age_group_id || null })
      .eq("id", id)
      .select("id")
      .single()
  );
};

export const deleteWeightCategory = async (id) => {
  return requireSupabaseData(
    await supabase.from("weight_categories").delete().eq("id", id)
  );
};
