/**
 * Seeded random numbers for the question engine (docs/content/QUESTION-ENGINE.md). The same seed always gives the
 * same numbers, on every device, so a question saved as a family, version, level and seed can always be made again
 * exactly. Never use Math.random for a question's values.
 */

/** A seeded source of random numbers. */
export type Random = {
  /** The next number, at least 0 and below 1. */
  next(): number;
  /** A whole number from `min` to `max`, both included. */
  int(min: number, max: number): number;
  /** One item of a list. */
  pick<T>(list: readonly T[]): T;
  /** A new list in a random order. */
  shuffle<T>(list: readonly T[]): T[];
  /** True with chance `p`. */
  chance(p: number): boolean;
};

/** Four 32-bit hashes of a text (cyrb128), to start the generator from any seed text. */
function hash128(text: string): [number, number, number, number] {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4; h2 ^= h1; h3 ^= h1; h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/** A seeded generator (sfc32) started from any text. */
export function seededRandom(seed: string): Random {
  let [a, b, c, d] = hash128(seed);
  const next = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  // Throw away the first few numbers, which follow the seed's hash closely.
  for (let i = 0; i < 12; i++) next();
  const int = (min: number, max: number) => {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) throw new Error(`No whole numbers from ${min} to ${max}.`);
    return min + Math.floor(next() * (max - min + 1));
  };
  return {
    next,
    int,
    pick: (list) => {
      if (!list.length) throw new Error("Cannot pick from an empty list.");
      return list[int(0, list.length - 1)];
    },
    shuffle: (list) => {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(0, i);
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    chance: (p) => next() < p,
  };
}

/** Letters for seed codes: no 0/O or 1/I/L, so a code read off a board or a sheet is never mistyped. */
const SEED_LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** A new short seed code such as "K7QP3M", for a question made on the spot. */
export function newSeed(length = 6, random: () => number = Math.random): string {
  let out = "";
  for (let i = 0; i < length; i++) out += SEED_LETTERS[Math.floor(random() * SEED_LETTERS.length)];
  return out;
}
