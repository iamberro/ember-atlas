// Ember Atlas — a small seeded random generator (mulberry32).
// The whole star system is built from one seed, so `?seed=7` always deals the
// same asteroids, anomalies and fuel cells, and screenshots are reproducible.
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

/** Integer in [min, max). */
export function int(rng, min, max) {
  return min + Math.floor(rng() * (max - min));
}

/** Float in [min, max). */
export function float(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one item from an array. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
