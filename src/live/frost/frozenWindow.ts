/**
 * The Frozen Window (Tim, 17 December 2026): a Christmas tutor-time puzzle quiz for up to 12 teams on one touch board,
 * in the style of Lights Out (src/live/escape). Pip's enchanted snowball froze the great stained-glass window of
 * Santa's Grotto in puzzle frost; its light guides Santa's sleigh home on Christmas morning, and every solved puzzle
 * melts one pane in the team's colour.
 *
 * A class code makes every team's Team Pack, so the board and the printed packs always agree. Each round gives a
 * team twelve puzzles, different from every other team's while the bank lasts. Every answer is written in letter
 * boxes with one shaded box (never a word's first letter); the twelve shaded letters of a round are what the team
 * types on the board, so nobody can copy the board and nobody can guess a word from the letters around it.
 */
import { ANAGRAMS, CODE_WORDS, CRACKER_JOKES, EMOJI_SOUNDS, EMOJI_TITLES, SAY_WHAT, type Art, type Level } from "./puzzles";

export const TEAMS = [
  { name: "Holly", colour: "#e03a3e" }, { name: "Tinsel", colour: "#ffc233" }, { name: "Sprout", colour: "#3fbf6e" }, { name: "Pudding", colour: "#b0662f" },
  { name: "Cracker", colour: "#ff8a3d" }, { name: "Robin", colour: "#e0558a" }, { name: "Snowflake", colour: "#5cc8ff" }, { name: "Mistletoe", colour: "#c3e88d" },
  { name: "Bauble", colour: "#a66bff" }, { name: "Reindeer", colour: "#8c5a3c" }, { name: "Gingerbread", colour: "#d9a066" }, { name: "Icicle", colour: "#2f7bff" },
] as const;
export const MAX_TEAMS: number = TEAMS.length;
/** Puzzles each team gets in each round. */
export const PER_ROUND = 12;
export const DEFAULT_CODE = "FROST-2026";

export type RoundId = "emoji" | "see" | "anagram" | "joke" | "code" | "titles";
export type Round = { id: RoundId; name: string; panel: string; how: string };
export const ROUNDS: Round[] = [
  { id: "emoji", name: "Emoji Sound-Alikes", panel: "The Star", how: "Say the emoji out loud. Together they sound like the answer." },
  { id: "see", name: "Say What You See", panel: "The Tree", how: "Look at where and how the words sit. The picture says a phrase." },
  { id: "anagram", name: "Elf Anagrams", panel: "The Sleigh", how: "The elves muddled the letters of every answer. Use the clue to put them back in order." },
  { id: "titles", name: "Emoji Films and Songs", panel: "The Village", how: "Name the film, song, story or nursery rhyme." },
  { id: "code", name: "Pip’s Secret Code", panel: "The Snowman", how: "Pip moved every letter along the alphabet. Move each one back to read the word." },
];
/** Tim can swap Elf Anagrams for Cracker Jokes in set up (18 Dec 2026): same panel, same place. */
export const JOKE_ROUND: Round = { id: "joke", name: "Cracker Jokes", panel: "The Sleigh", how: "Pull the cracker! Write the punchline in the boxes." };
export const roundList = (jokes = false): Round[] => ROUNDS.map((r) => (jokes && r.id === "anagram" ? JOKE_ROUND : r));

/** One of a team's puzzles, as its Team Pack prints it and the board checks it. */
export type Made = {
  round: RoundId;
  answer: string;
  /** Where the shaded box is, counting letters only (spaces are not boxes). */
  shade: number;
  /** The letter in the shaded box: what the team types. */
  letter: string;
  hint: string;
  level: Level;
  emoji?: string;
  art?: Art;
  /** Elf Anagrams: the muddled letters, word by word as the answer's letter boxes are. */
  muddle?: string;
  /** Cracker Jokes: the joke; the punchline is the answer. */
  joke?: string;
  /** Pip's Secret Code: the coded word and how far Pip moved each letter. */
  coded?: string;
  shift?: number;
};

/** A small, fixed random number maker, so the same class code always makes the same Team Packs. */
export function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(xs: readonly T[], r: () => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const lettersOf = (answer: string) => answer.replace(/ /g, "");

/** The boxes a shade may go in: never the first letter of a word, so a guess at how a word starts gives nothing away. */
export function shadeable(answer: string): number[] {
  const out: number[] = [];
  let k = 0;
  for (const word of answer.split(" ")) {
    for (let i = 0; i < word.length; i++, k++) if (i > 0) out.push(k);
  }
  return out;
}

/** Muddles a word's letters so it never reads as itself (and keeps each word's length for the boxes). */
export function muddle(answer: string, r: () => number): string {
  const letters = lettersOf(answer).split("");
  let best = letters;
  for (let tries = 0; tries < 30; tries++) {
    const m = shuffle(letters, r);
    const same = m.filter((c, i) => c === letters[i]).length;
    best = m;
    if (m.join("") !== letters.join("") && same <= Math.max(1, Math.floor(letters.length / 4))) break;
  }
  return best.join("");
}

export function caesar(text: string, shift: number): string {
  return text.replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 65 + shift + 26) % 26) + 65));
}

type Source = { answer: string; hint: string; level: Level; emoji?: string; art?: Art; joke?: string };
const firstWord = (answer: string) => (answer.includes(" ") ? `First word: ${answer.split(" ")[0]}` : `Starts with ${answer[0]}`);
function bank(id: RoundId): Source[] {
  if (id === "emoji") return EMOJI_SOUNDS;
  if (id === "titles") return EMOJI_TITLES;
  if (id === "see") return SAY_WHAT;
  if (id === "joke") return CRACKER_JOKES.map((w) => ({ answer: w.answer, hint: firstWord(w.answer), level: w.level, joke: w.clue }));
  if (id === "anagram") return ANAGRAMS.map((w) => ({ answer: w.answer, hint: w.clue, level: w.level }));
  return CODE_WORDS.map((w) => ({ answer: w.answer, hint: w.clue, level: w.level }));
}
export const bankSize = (id: RoundId) => bank(id).length;

/** Rows of letter boxes an answer needs on a Team Pack card (8 mm boxes, words never split). */
export function boxLines(answer: string): number {
  const width = 82, box = 7.3, gap = 2.6;
  let lines = 1, x = 0;
  for (const w of answer.split(" ")) {
    const ww = w.length * box;
    if (ww > width) { lines += (x > 0 ? 1 : 0) + Math.ceil(ww / width) - 1; x = ww % width; continue; }
    if (x > 0 && x + gap + ww > width) { lines++; x = ww; } else x += (x > 0 ? gap : 0) + ww;
  }
  return lines;
}

/** Spaces the long answers evenly through a shuffled deck, so no team's page gets a pile of three-line answers. */
function spreadLong<T extends { answer: string }>(deck: T[]): T[] {
  const long = deck.filter((p) => boxLines(p.answer) >= 3), rest = deck.filter((p) => boxLines(p.answer) < 3);
  const at = new Set(long.map((_, j) => Math.floor(((j + 0.5) * deck.length) / long.length)));
  let l = 0, o = 0;
  return deck.map((_, i) => (at.has(i) ? long[l++] : rest[o++]));
}

/**
 * Every team's twelve puzzles for one round. The bank is shuffled by the class code and dealt out in turn, so no two
 * teams share a puzzle until the bank runs out (then a repeat has its shade in a different box). Each team's twelve
 * run from short answers to long ones (then warm-up to stretch), so cards with similar room share a row of the page.
 */
export function dealRound(code: string, id: RoundId, teams = MAX_TEAMS): Made[][] {
  const r = seeded(`${code}|${id}`);
  const deck = spreadLong(shuffle(bank(id), r));
  return Array.from({ length: teams }, (_, t) => {
    const mine = Array.from({ length: PER_ROUND }, (_, k) => deck[(t * PER_ROUND + k) % deck.length]);
    const lap = Math.floor((t * PER_ROUND) / deck.length);
    const shift = 1 + ((t * 2 + ROUNDS.findIndex((x) => x.id === id)) % 4);
    return mine
      .map((p, k) => ({ p, k }))
      .sort((a, b) => boxLines(a.p.answer) - boxLines(b.p.answer) || a.p.level - b.p.level || a.k - b.k)
      .map(({ p }) => {
        const spots = shadeable(p.answer);
        const shade = spots[Math.floor(r() * spots.length + lap) % spots.length];
        const made: Made = { round: id, answer: p.answer, shade, letter: lettersOf(p.answer)[shade], hint: p.hint, level: p.level, emoji: p.emoji, art: p.art, joke: p.joke };
        if (id === "anagram") made.muddle = muddle(p.answer, r);
        if (id === "code") Object.assign(made, { coded: caesar(p.answer, shift), shift });
        return made;
      });
  });
}

/** The whole class: [round][team][puzzle]. */
export function buildClass(code: string, rounds: Round[], teams = MAX_TEAMS): Made[][][] {
  return rounds.map((r) => dealRound(code, r.id, teams));
}

/** What a team types for a round: its twelve shaded letters in order. */
export const roundLetters = (made: Made[]) => made.map((m) => m.letter).join("");

/** Which typed letters are correct: true, false, or null where the slot was left empty. */
export function checkLetters(made: Made[], typed: (string | null)[]): (boolean | null)[] {
  return made.map((m, k) => (typed[k] ? typed[k]!.toUpperCase() === m.letter : null));
}

/** Answer words as letter-box groups, with the shaded box marked. */
export function boxes(m: Made): { ch: string; shaded: boolean }[][] {
  let k = 0;
  return m.answer.split(" ").map((w) => w.split("").map((ch) => ({ ch, shaded: k++ === m.shade })));
}

/** Short quips for the board: light, kind, Christmassy. */
export const CHEERS = [
  "Drip, drip, drip… the frost is melting!",
  "Sunlight is sneaking through!",
  "Santa can almost see the way home!",
  "Pip is hiding behind the curtains.",
  "That pane is glowing like a bauble!",
  "Percy the penguin is doing a happy dance.",
  "The reindeer just looked up!",
  "Toasty! The frost didn’t stand a chance.",
];
export const OOPS = [
  "Brrr. That one’s still frozen.",
  "Pip giggles from behind the tree.",
  "The frost crackles back over that pane.",
  "Not quite: Pip’s frost is tricky.",
];
