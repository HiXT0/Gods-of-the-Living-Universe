/**
 * Deterministic seeded PRNG (Mulberry32).
 * State is a plain uint32 number so the entire game state is JSON-serializable
 * and any season can be replayed identically from its seed.
 */
export interface RngState {
  seed: number;
  state: number;
}

export function createRng(seed: number): RngState {
  const s = (seed >>> 0) || 1;
  return { seed: s, state: s };
}

/** Returns a float in [0, 1) and the next RngState (pure). */
export function nextRandom(rng: RngState): { value: number; rng: RngState } {
  const nextState = (rng.state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(nextState ^ (nextState >>> 15), 1 | nextState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, rng: { seed: rng.seed, state: nextState } };
}

/** Returns an integer in [min, max] inclusive (pure). */
export function nextInt(rng: RngState, min: number, max: number): { value: number; rng: RngState } {
  const { value, rng: next } = nextRandom(rng);
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  return { value: lo + Math.floor(value * (hi - lo + 1)), rng: next };
}

/** Picks one element from a non-empty array (pure). */
export function pickOne<T>(rng: RngState, items: readonly T[]): { value: T; rng: RngState } {
  const { value: idx, rng: next } = nextInt(rng, 0, items.length - 1);
  return { value: items[idx], rng: next };
}
