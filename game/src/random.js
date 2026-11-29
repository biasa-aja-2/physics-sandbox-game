// A tiny seeded RNG (mulberry32) so the screenshot scenes are reproducible: the
// same seed always spawns the same jitter, and the same fixed steps always land the
// same frame.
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

/** A float in [min, max) from the seeded stream. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}
