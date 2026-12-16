// Pure bracket math — no database access, so it can be unit-tested directly.

// Seed number belonging at each bracket position, matching the federation's
// official sheets (size 8 -> 1,8,5,4,3,6,7,2). Each doubling alternates block
// orientation: even blocks (s, N+1-s), odd blocks reversed.
export const standardSeedOrder = (size) => {
  let order = [1];
  while (order.length < size) {
    const N = order.length * 2;
    const next = [];
    order.forEach((s, i) => {
      if (i % 2 === 0) next.push(s, N + 1 - s);
      else next.push(N + 1 - s, s);
    });
    order = next;
  }
  return order;
};

// Rounds are numbered from the Final outwards: 1 = Final, 2 = Semifinal, ...
export const getRoundName = (round) => {
  const names = {
    1: "Final",
    2: "Semifinal",
    3: "Quarterfinal",
    4: "Round of 16",
    5: "Round of 32",
    6: "Round of 64",
  };

  return names[round] || `Round ${round}`;
};

// Smallest power of two that fits every entrant (byes fill the rest).
export const bracketSizeFor = (numAthletes) =>
  numAthletes <= 1 ? 1 : Math.pow(2, Math.ceil(Math.log2(numAthletes)));

// Places athletes (sorted best-first) into first-round slots. Slots whose seed
// number exceeds the entrant count are byes (null), so byes land on the top seeds.
export const seedAthletes = (athletes, bracketSize = bracketSizeFor(athletes.length)) =>
  standardSeedOrder(bracketSize).map((seedNumber) => athletes[seedNumber - 1] || null);
