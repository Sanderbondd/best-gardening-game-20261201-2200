// A tiny seeded random number generator (mulberry32) so a fixed seed always grows
// the same garden: the same weather, the same pests, the same screenshot.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one item from `items` by its `weight` field, using `rng`. */
export function pickWeighted(rng, items) {
  let total = 0;
  for (const item of items) total += item.weight;
  let roll = rng() * total;
  for (const item of items) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return items[items.length - 1];
}

/** An integer in [min, max], inclusive. */
export function intBetween(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
