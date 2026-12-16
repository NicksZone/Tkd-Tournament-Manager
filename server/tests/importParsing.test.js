import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBirthdate, computeAge, findAgeGroup, matchCategoryByWeight } from "../utils/importParsing.js";

test("parseBirthdate reads dd/mm/yyyy with any common separator", () => {
  assert.deepEqual(parseBirthdate("5/3/2010"), { birthdate: "2010-03-05", issues: [] });
  assert.deepEqual(parseBirthdate("05-03-2010"), { birthdate: "2010-03-05", issues: [] });
  assert.deepEqual(parseBirthdate("05.03.2010"), { birthdate: "2010-03-05", issues: [] });
});

test("parseBirthdate treats a bare year as 1 January", () => {
  assert.deepEqual(parseBirthdate("2011"), { birthdate: "2011-01-01", issues: [] });
});

test("parseBirthdate reports missing and invalid values", () => {
  assert.deepEqual(parseBirthdate(""), { birthdate: null, issues: ["Missing birthdate"] });
  assert.deepEqual(parseBirthdate(null), { birthdate: null, issues: ["Missing birthdate"] });
  const bad = parseBirthdate("not a date");
  assert.equal(bad.birthdate, null);
  assert.match(bad.issues[0], /Invalid birthdate/);
});

test("computeAge counts whole years and respects the birthday", () => {
  const today = new Date(2026, 5, 15); // 15 June 2026
  assert.equal(computeAge("2010-01-10", today), 16);
  assert.equal(computeAge("2010-06-10", today), 16); // birthday already passed
  assert.equal(computeAge("2010-06-20", today), 15); // birthday still to come
  assert.equal(computeAge(null, today), null);
});

const ageGroups = [
  { id: 1, name: "Cadet", min_age: 12, max_age: 14 },
  { id: 2, name: "Junior", min_age: 15, max_age: 17 },
];

test("findAgeGroup picks the group whose range contains the age", () => {
  assert.equal(findAgeGroup(12, ageGroups).name, "Cadet");
  assert.equal(findAgeGroup(14, ageGroups).name, "Cadet");
  assert.equal(findAgeGroup(15, ageGroups).name, "Junior");
  assert.equal(findAgeGroup(30, ageGroups), null);
  assert.equal(findAgeGroup(null, ageGroups), null);
});

const cats = [
  { id: 10, name: "-55kg", weight: "55", gender: "male", age_group_id: 2 },
  { id: 11, name: "-45kg", weight: "45", gender: "male", age_group_id: 2 },
  { id: 12, name: "+73kg", weight: "73", gender: "male", age_group_id: 2 },
  { id: 13, name: "-73kg", weight: "73", gender: "male", age_group_id: 2 },
  { id: 20, name: "-44kg", weight: "44", gender: "female", age_group_id: 2 },
];

test("matchCategoryByWeight picks the lightest category the athlete makes", () => {
  assert.equal(matchCategoryByWeight(44, "male", 2, cats).id, 11);
  assert.equal(matchCategoryByWeight(45, "male", 2, cats).id, 11); // limit is inclusive
  assert.equal(matchCategoryByWeight(45.1, "male", 2, cats).id, 10);
  assert.equal(matchCategoryByWeight(73, "male", 2, cats).name, "-73kg");
});

test("matchCategoryByWeight puts anyone over the top limit in the + category", () => {
  assert.equal(matchCategoryByWeight(80, "male", 2, cats).name, "+73kg");
});

test("matchCategoryByWeight filters by gender and age group", () => {
  assert.equal(matchCategoryByWeight(40, "female", 2, cats).id, 20);
  assert.equal(matchCategoryByWeight(50, "female", 2, cats), null); // over every female limit
  assert.equal(matchCategoryByWeight(40, "male", 1, cats), null);   // no Cadet categories
  assert.equal(matchCategoryByWeight(NaN, "male", 2, cats), null);
});
