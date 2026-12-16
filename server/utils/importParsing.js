// Pure parsing/matching helpers for the Excel athlete import — no I/O, unit-tested.

export function parseBirthdate(val) {
  if (!val) return { birthdate: null, issues: ['Missing birthdate'] };
  const str = String(val).trim();
  // dd/mm/yyyy
  const dmyMatch = str.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (dmyMatch) {
    const d = parseInt(dmyMatch[1]), m = parseInt(dmyMatch[2]), y = parseInt(dmyMatch[3]);
    return { birthdate: `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`, issues: [] };
  }
  // yyyy only
  const yearMatch = str.match(/^(\d{4})$/);
  if (yearMatch) {
    return { birthdate: `${yearMatch[1]}-01-01`, issues: [] };
  }
  // Try parsing as date
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return { birthdate: parsed.toISOString().split('T')[0], issues: [] };
  }
  return { birthdate: null, issues: [`Invalid birthdate: "${str}"`] };
}

/** Compute age (in years) from a YYYY-MM-DD birthdate string, relative to `today` */
export function computeAge(birthdateStr, today = new Date()) {
  if (!birthdateStr) return null;
  const birth = new Date(birthdateStr);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

/** Find the age group that an age falls into */
export function findAgeGroup(age, ageGroups) {
  if (age == null) return null;
  return ageGroups.find(g => age >= g.min_age && age <= g.max_age) || null;
}

/** Match a weight category by numeric weight + gender + age_group_id.
 *  Weight categories have a "weight" field (e.g. "46") and name (e.g. "-46kg" or "+73kg").
 *  -46kg means ≤46, +73kg means >73. Categories are sorted by weight ascending. */
export function matchCategoryByWeight(actualWeight, gender, ageGroupId, cats) {
  if (actualWeight == null || isNaN(actualWeight)) return null;

  const relevant = cats
    .filter(c => c.gender === gender && c.age_group_id === ageGroupId)
    .map(c => ({ ...c, weightNum: parseFloat(c.weight) }))
    .sort((a, b) => a.weightNum - b.weightNum);

  if (!relevant.length) return null;

  for (const cat of relevant) {
    if (cat.name.startsWith('+')) {
      if (actualWeight > cat.weightNum) return cat;
    } else {
      if (actualWeight <= cat.weightNum) return cat;
    }
  }
  // Weight exceeds all categories — return null (issue will be reported)
  return null;
}
