/**
 * "Type the maths" for Venn diagrams (campaign change 4, 22 Dec 2026): a teacher writes the sets as they would on the
 * board, "ξ = 1-20, A = multiples of 3, B = even", and the editor shows how it read each part as a chip. Reading
 * draws the structure only: the number of sets and the printed definitions. Placing the numbers in regions is a
 * separate, explicit teacher action (`sortIntoRegions`), never done on reading. Everything here runs in the browser,
 * with no AI and no network.
 */
import { activeMasks, changeSets, create, members as memberList, validate, type Envelope } from "./index";

export type ReadSet = {
  /** 0 is ξ; 1, 2, 3 are A, B, C. */
  index: number;
  /** What the teacher typed after "A =". */
  typed: string;
  /** The definition printed after "A =", without braces (the renderer adds them). */
  definition: string;
  /** How MathsDock read it, in teacher words: "multiples of 3", "whole numbers 1 to 20". */
  chip: string;
  /** For ξ: its whole numbers. For a set: a test on a whole number. Null when the rule is not one MathsDock knows. */
  test: ((n: number) => boolean) | null;
  /** For ξ only: the numbers it holds, when they can be listed. */
  numbers?: number[];
  /** For a set typed as a list: its members as typed ("2", "x", "1/2"). */
  list?: string[];
};
export type Reading = { universe: ReadSet | null; sets: ReadSet[]; unread: string[] };

const KEY = /(?:^|[,;\n]|\band\b)\s*(ξ|xi|ε|E|U|S|A|B|C)\s*=/gi;
const isPrime = (n: number) => {
  if (n < 2 || !Number.isInteger(n)) return false;
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
  return true;
};
const isSquare = (n: number) => n >= 0 && Number.isInteger(Math.sqrt(n));
const isCube = (n: number) => Number.isInteger(Math.round(Math.cbrt(n))) && Math.round(Math.cbrt(n)) ** 3 === n;
const isTriangular = (n: number) => n >= 1 && isSquare(8 * n + 1);
const NUM = "(-?\\d+(?:\\.\\d+)?)";
const clean = (s: string) =>
  s
    .trim()
    .replace(/^[{(]\s*|\s*[})]$/g, "")
    .replace(/[,;.]\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();

/** A rule on whole numbers, in teacher words, or null. */
function readRule(text: string): { chip: string; test: (n: number) => boolean } | null {
  const t = text.toLowerCase().replace(/[–—−]/g, "-").replace(/\bnumbers?\b/g, "").replace(/\s+/g, " ").trim();
  let m: RegExpExecArray | null;
  if ((m = /^multiples? of (\d+)$/.exec(t))) {
    const k = Number(m[1]);
    return k > 0 ? { chip: `multiples of ${k}`, test: (n) => n % k === 0 } : null;
  }
  if ((m = /^factors? of (\d+)$/.exec(t))) {
    const k = Number(m[1]);
    return k > 0 ? { chip: `factors of ${k}`, test: (n) => n > 0 && k % n === 0 } : null;
  }
  if (/^even$/.test(t)) return { chip: "even numbers", test: (n) => n % 2 === 0 };
  if (/^odd$/.test(t)) return { chip: "odd numbers", test: (n) => Math.abs(n % 2) === 1 };
  if (/^primes?$/.test(t)) return { chip: "prime numbers", test: isPrime };
  if (/^(square|squares|square)$/.test(t)) return { chip: "square numbers", test: isSquare };
  if (/^(cube|cubes|cube)$/.test(t)) return { chip: "cube numbers", test: isCube };
  if (/^triangle|^triangular$/.test(t)) return { chip: "triangular numbers", test: isTriangular };
  if ((m = new RegExp(`^(?:less than|smaller than|under|below|<) ?${NUM}$`).exec(t))) {
    const k = Number(m[1]);
    return { chip: `less than ${k}`, test: (n) => n < k };
  }
  if ((m = new RegExp(`^(?:greater than|more than|bigger than|over|above|>) ?${NUM}$`).exec(t))) {
    const k = Number(m[1]);
    return { chip: `greater than ${k}`, test: (n) => n > k };
  }
  if ((m = new RegExp(`^(?:at most|up to|≤|<=) ?${NUM}$`).exec(t))) {
    const k = Number(m[1]);
    return { chip: `at most ${k}`, test: (n) => n <= k };
  }
  if ((m = new RegExp(`^(?:at least|≥|>=) ?${NUM}$`).exec(t))) {
    const k = Number(m[1]);
    return { chip: `at least ${k}`, test: (n) => n >= k };
  }
  if ((m = new RegExp(`^between ${NUM} and ${NUM}$`).exec(t))) {
    const [a, b] = [Number(m[1]), Number(m[2])].sort((x, y) => x - y);
    return { chip: `between ${a} and ${b}`, test: (n) => n > a && n < b };
  }
  return null;
}

/** "1-20", "1 to 20", "from 1 to 20", "1, 2, ..., 20", "less than 13" (from 1): a range of whole numbers. */
function readRange(text: string): { from: number; to: number; rest: string } | null {
  const t = text.toLowerCase().replace(/[–—−]/g, "-").replace(/…/g, "...").trim();
  let m: RegExpExecArray | null;
  if ((m = /^(.*?)\s*(?:from\s+)?(-?\d+)\s*(?:-|to)\s*(-?\d+)\s*(?:inclusive)?$/.exec(t)))
    return { from: Number(m[2]), to: Number(m[3]), rest: m[1] };
  if ((m = /^(-?\d+)\s*,\s*(-?\d+)\s*,?\s*(?:(-?\d+)\s*,\s*)?\.\.\.\s*,?\s*(-?\d+)$/.exec(t)) && Number(m[2]) - Number(m[1]) === 1)
    return { from: Number(m[1]), to: Number(m[4]), rest: "" };
  if ((m = /^(.*?)\s*(?:less than|under|below|<)\s*(\d+)$/.exec(t))) return { from: 1, to: Number(m[2]) - 1, rest: m[1] };
  if ((m = /^(.*?)\s*(?:up to|to|≤|<=)\s*(\d+)$/.exec(t))) return { from: 1, to: Number(m[2]), rest: m[1] };
  return null;
}
const LIST = /^-?[\w/.]+(\s*,\s*-?[\w/.]+)+$/;
const listText = (n: number[]) => (n.length > 6 && n.every((x, i) => i === 0 || x === n[i - 1] + 1) ? `${n[0]}, ${n[1]}, ${n[2]}, ..., ${n[n.length - 1]}` : n.join(", "));

function readUniverse(typed: string): ReadSet {
  const body = clean(typed);
  const range = readRange(body.replace(/^(?:the\s+)?(?:positive\s+)?(?:whole numbers|integers|numbers)\s*/i, ""));
  if (range && range.to >= range.from && range.to - range.from <= 400) {
    const filter = range.rest.trim() ? readRule(range.rest.replace(/^(?:positive\s+)?(?:whole\s+)?/i, "")) : null;
    if (!range.rest.trim() || filter) {
      const numbers = Array.from({ length: range.to - range.from + 1 }, (_, i) => range.from + i).filter((n) => !filter || filter.test(n));
      const words = filter ? `${filter.chip} from ${range.from} to ${range.to}` : `whole numbers ${range.from} to ${range.to}`;
      return {
        index: 0,
        typed,
        definition: filter ? words : listText(numbers),
        chip: words,
        test: (n) => numbers.includes(n),
        numbers,
      };
    }
  }
  if (LIST.test(body)) {
    const list = memberList(body);
    const numbers = list.every((x) => /^-?\d+$/.test(x)) ? list.map(Number) : undefined;
    return { index: 0, typed, definition: list.join(", "), chip: `${list.length} members listed`, test: numbers ? (n) => numbers.includes(n) : null, numbers, list };
  }
  return { index: 0, typed, definition: body, chip: `"${body}" as typed`, test: null };
}

function readSet(index: number, typed: string): ReadSet {
  const body = clean(typed);
  if (LIST.test(body) || /^-?\d+$/.test(body)) {
    const list = memberList(body);
    const numbers = list.every((x) => /^-?\d+$/.test(x)) ? list.map(Number) : null;
    return { index, typed, definition: list.join(", "), chip: `${list.length === 1 ? "1 member" : `${list.length} members`} listed`, test: numbers ? (n) => numbers.includes(n) : null, list };
  }
  const rule = readRule(body);
  if (rule) return { index, typed, definition: rule.chip.replace(/^(less|greater|at|between)/, "numbers $1"), chip: rule.chip, test: rule.test };
  return { index, typed, definition: body, chip: `"${body}" as typed`, test: null };
}

/** Reads "ξ = 1-20, A = multiples of 3, B = even" into a universal set and up to three sets. */
export function readStatement(text: string): Reading {
  const found: { key: string; start: number; end: number }[] = [];
  for (const m of text.matchAll(KEY)) found.push({ key: m[1], start: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
  const reading: Reading = { universe: null, sets: [], unread: [] };
  const before = text.slice(0, found[0]?.start ?? text.length).trim();
  if (before) reading.unread.push(before);
  found.forEach((f, i) => {
    const typed = text.slice(f.end, found[i + 1]?.start ?? text.length).trim();
    if (!typed) return;
    const key = f.key.toUpperCase();
    if (["Ξ", "XI", "Ε", "E", "U", "S"].includes(key)) reading.universe = readUniverse(typed);
    else {
      const index = "ABC".indexOf(key) + 1;
      reading.sets = reading.sets.filter((s) => s.index !== index);
      reading.sets.push(readSet(index, typed));
    }
  });
  reading.sets.sort((a, b) => a.index - b.index);
  return reading;
}

/** The number of sets a reading draws: the highest letter typed (A only is one set). */
export const readingSets = (r: Reading): 1 | 2 | 3 => (Math.max(1, ...r.sets.map((s) => s.index)) as 1 | 2 | 3);

/**
 * The structure a reading draws: the number of sets (kept when the reading names fewer), and the printed definitions,
 * shown. Labels, regions and print settings are kept. Nothing is placed in a region.
 */
export function drawStatement(e: Envelope, r: Reading): Envelope {
  const want = readingSets(r);
  // More sets than drawn adds them; fewer never removes one (no content is lost while a teacher is still typing).
  const n = structuredClone(want > e.document.sets ? changeSets(e, want) : e);
  if (r.universe) n.document.definitions[0] = r.universe.definition.slice(0, 120);
  for (const s of r.sets) if (s.index <= n.document.sets) n.document.definitions[s.index] = s.definition.slice(0, 120);
  n.document.showDefinitions = true;
  return validate(n);
}

/** Why the numbers cannot be sorted from this reading, in teacher words, or null when they can. */
export function sortProblem(e: Envelope, r: Reading): string | null {
  if (!r.universe) return "Type ξ = … first, for example ξ = 1-20.";
  if (!r.universe.numbers) return "MathsDock sorts whole numbers only. Type ξ as a range (1-20) or a list of whole numbers.";
  if (r.universe.numbers.length > 40) return `ξ has ${r.universe.numbers.length} numbers; a diagram holds at most 40. Use a smaller range.`;
  const unknown = r.sets.filter((s) => s.index <= e.document.sets && !s.test);
  if (unknown.length) return `MathsDock cannot test "${unknown[0].typed}". Use a rule such as multiples of 3, even, prime or less than 10, or list the members.`;
  const missing = [1, 2, 3].slice(0, e.document.sets).filter((i) => !r.sets.some((s) => s.index === i));
  if (missing.length) return `Type ${missing.map((i) => "ABC"[i - 1]).join(" and ")} = … too.`;
  return null;
}

/** Which region each number of ξ belongs in (by region mask), in order. */
export function sortedRegions(e: Envelope, r: Reading): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (const n of r.universe?.numbers ?? []) {
    let mask = 0;
    for (const s of r.sets) if (s.index <= e.document.sets && s.test?.(n)) mask |= 1 << (s.index - 1);
    out.set(mask, [...(out.get(mask) ?? []), n]);
  }
  return out;
}

/**
 * The teacher's explicit "Sort the numbers into regions": every region's member list is replaced by the numbers of ξ
 * that belong there (an empty region gets an empty list). Pupil spaces, shading and pictures are kept. Throws, in
 * teacher words, when the reading cannot be sorted or a region would hold too many numbers.
 */
export function sortIntoRegions(e: Envelope, r: Reading): Envelope {
  const problem = sortProblem(e, r);
  if (problem) throw Error(problem);
  const placed = sortedRegions(e, r);
  const n = structuredClone(e);
  for (const mask of activeMasks(n)) {
    if ((n.document.pictures ?? []).some((p) => p.mask === mask)) continue;
    const region = n.document.regions[mask];
    region.kind = "members";
    region.text = (placed.get(mask) ?? []).join(", ");
  }
  for (const list of placed.values())
    if (list.length > 20) throw Error(`${list.length} numbers belong in one region; a region holds at most 20. Use a smaller ξ.`);
  if ([...placed.keys()].some((m) => !activeMasks(n).includes(m)))
    throw Error("Some numbers belong in a region this layout does not have. Choose Overlap in Diagram tools.");
  return validate(n);
}

/** True when every region already holds exactly the numbers sorting would place (a teacher-only check). */
export function regionsMatch(e: Envelope, r: Reading): boolean {
  if (sortProblem(e, r)) return false;
  const placed = sortedRegions(e, r);
  return activeMasks(e).every((mask) => {
    const want = (placed.get(mask) ?? []).map(String).sort().join(","),
      have = (e.document.regions[mask].kind === "members" ? memberList(e.document.regions[mask].text) : []).sort().join(",");
    return want === have;
  });
}

/** The statement the editor opens on (STA-02): an exam-style two-set diagram with the numbers placed. */
export const STARTER_STATEMENT = "ξ = 1-12, A = multiples of 3, B = even";
/**
 * The finished diagram a new Venn opens on: ξ = {1, ..., 12}, A = multiples of 3, B = even numbers, the numbers in
 * their regions and the intersection a pupil space (its numbers kept as the hidden answer).
 */
export function starterVenn(): Envelope {
  const r = readStatement(STARTER_STATEMENT);
  const e = sortIntoRegions(drawStatement(create(2), r), r);
  e.document.regions[3].visibility = "hidden";
  return validate(e);
}
