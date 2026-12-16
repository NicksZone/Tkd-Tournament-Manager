import { test } from "node:test";
import assert from "node:assert/strict";
import { standardSeedOrder, getRoundName, bracketSizeFor, seedAthletes } from "../utils/bracketMath.js";

test("standardSeedOrder matches the official 8-slot sheet", () => {
  assert.deepEqual(standardSeedOrder(8), [1, 8, 5, 4, 3, 6, 7, 2]);
});

test("standardSeedOrder handles the small sizes", () => {
  assert.deepEqual(standardSeedOrder(1), [1]);
  assert.deepEqual(standardSeedOrder(2), [1, 2]);
  assert.deepEqual(standardSeedOrder(4), [1, 4, 3, 2]);
});

for (const size of [2, 4, 8, 16, 32, 64]) {
  test(`standardSeedOrder(${size}) is a permutation of 1..${size}`, () => {
    const order = standardSeedOrder(size);
    assert.equal(order.length, size);
    assert.deepEqual([...order].sort((a, b) => a - b), Array.from({ length: size }, (_, i) => i + 1));
  });

  test(`standardSeedOrder(${size}) pairs every first-round match to sum to ${size + 1}`, () => {
    const order = standardSeedOrder(size);
    for (let i = 0; i < size; i += 2) assert.equal(order[i] + order[i + 1], size + 1);
  });
}

test("seeds 1 and 2 sit in opposite halves, so they can only meet in the Final", () => {
  for (const size of [4, 8, 16, 32]) {
    const order = standardSeedOrder(size);
    const half = size / 2;
    assert.ok(order.indexOf(1) < half, `seed 1 in top half for size ${size}`);
    assert.ok(order.indexOf(2) >= half, `seed 2 in bottom half for size ${size}`);
  }
});

test("bracketSizeFor rounds up to the next power of two", () => {
  assert.equal(bracketSizeFor(1), 1);
  assert.equal(bracketSizeFor(2), 2);
  assert.equal(bracketSizeFor(3), 4);
  assert.equal(bracketSizeFor(5), 8);
  assert.equal(bracketSizeFor(8), 8);
  assert.equal(bracketSizeFor(9), 16);
});

test("seedAthletes gives byes to the top seeds", () => {
  // 5 athletes in an 8 bracket -> 3 byes, which must go to seeds 1, 2 and 3.
  const athletes = ["A1", "A2", "A3", "A4", "A5"];
  const slots = seedAthletes(athletes);
  assert.equal(slots.length, 8);

  for (let i = 0; i < slots.length; i += 2) {
    const pair = [slots[i], slots[i + 1]];
    if (pair.includes(null)) {
      const opponent = pair.find(Boolean);
      assert.ok(["A1", "A2", "A3"].includes(opponent), `bye went to ${opponent}`);
    }
  }
  assert.equal(slots.filter((s) => s === null).length, 3);
});

test("seedAthletes with a full bracket has no byes", () => {
  const slots = seedAthletes(["A1", "A2", "A3", "A4"]);
  assert.deepEqual(slots, ["A1", "A4", "A3", "A2"]);
});

test("getRoundName names rounds from the Final outwards", () => {
  assert.equal(getRoundName(1), "Final");
  assert.equal(getRoundName(2), "Semifinal");
  assert.equal(getRoundName(3), "Quarterfinal");
  assert.equal(getRoundName(4), "Round of 16");
  assert.equal(getRoundName(7), "Round 7");
});
