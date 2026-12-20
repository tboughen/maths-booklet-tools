/**
 * Question families for ELC Entry 1, ELC2 Adding and subtracting to 10 (spec 4.1, 4.2, 5.1, 7.1; lesson spines in
 * /mnt/project-files/a3-worksheets/ELC2/ELC2.0n/spine.md). They replace the booklet's hand cards (Your turns and hand
 * Model boards, 12 Dec 2026). Booklet profile "elc" (N48): short sentences, no letters for numbers, every number 0 to
 * 10, answers hidden on the pupil copy. Pictures come from the early number tool (objects, ten frames, part-whole
 * models, in colour, N44) and the number line tool (a 0 to 10 line, 8.5 cm, pupils draw the jumps).
 *
 * elc2.add           ELC2.01  Count them all (two colours) · count on from the bigger number · from the smaller · stories
 * elc2.bonds-to-10   ELC2.02  Ten frame bond · part-whole missing part · missing number in a bond
 * elc2.take-away     ELC2.03  Ring and count what is left · count back on a line · stories
 * elc2.fact-family   ELC2.04  Four facts from a part-whole model · use the add fact · missing part
 * elc2.how-many-more ELC2.05  Match two rows (more) · (fewer) · count on along a line · stories
 * elc2.add-or-take   ELC2.06  Picture stories · word stories · add, take away or compare: write the number sentence
 */
import type { Card } from "../schema";
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { starterOf } from "./a4-helpers";

type Item = Card["items"][number];
const NB = " ";
const MINUS = "−";
const tidy = (s: string) => s.replace(/ (\S+)$/, `${NB}$1`);
export const text = (t: string): Item => ({ type: "text", text: tidy(t) }) as Item;
export const line = (answer: string, prefix = ""): Item => ({ type: "answerLine", prefix, suffix: "", answer, inline: true }) as Item;
/** An answer frame: short blanks on one line with fixed text round them (booklib `frame`). */
const frame = (prefix: string, blanks: [string, string][], suffix = ""): Item =>
  ({ type: "answerLine", prefix, suffix, answer: "", inline: false, blanks: blanks.map(([before, answer]) => ({ before, answer })) }) as unknown as Item;
export const card = (items: Item[]): Card => ({ title: "", items }) as Card;
/** Early number pictures, in colour (N44). */
export const early = (items: unknown[], extra: Record<string, unknown> = {}): Item =>
  ({ type: "diagram", diagram: { tool: "early-number", spec: { items, letters: false, print: "colour", ...extra } } }) as unknown as Item;
/**
 * A blank 0 to 10 number line, 8.5 cm (the booklet's): pupils draw the jumps. A silent starter's form (template
 * `starter`) draws it 6.2 cm long (the narrowest whose labels 0 to 10 do not touch), as NP3's reading lines (13 Dec 2026): 10 intervals of about 5 mm, labels still 11 pt; pupils
 * count jumps along it, never measure.
 */
export const numberLine = (template?: Card): Item =>
  ({ type: "diagram", diagram: { tool: "number-line", spec: { axis: { minimum: "0", maximum: "10", step: "1", labelEvery: 1, variable: "" }, widthCm: starterOf(template) ? 6.2 : 8.5 } } }) as unknown as Item;
const bold = (s: string) => `**${s}**`;

export type ObjectName = "counter" | "cube" | "star" | "ball" | "pencil";
const OBJECTS: readonly ObjectName[] = ["counter", "cube", "star", "ball", "pencil"];
const PLURAL: Record<ObjectName, string> = { counter: "counters", cube: "cubes", star: "stars", ball: "balls", pencil: "pencils" };
/** Names from the ELC booklets (Sam, Ben, Jo, Mia ...), never a pronoun: the story repeats the name. */
export const NAMES = ["Sam", "Ben", "Jo", "Mia", "Lee", "Ava", "Kim"] as const;

/* ---------- Two ways of working an answer out ---------- */

/** Walk along a 0 to 10 number line from `start`, `jumps` steps (back when negative), one at a time. */
export function walk(start: number, jumps: number): number {
  const track = Array.from({ length: 11 }, (_, i) => i);
  let at = track.indexOf(start);
  for (let k = 0; k < Math.abs(jumps); k++) at += jumps > 0 ? 1 : -1;
  return at >= 0 && at < track.length ? track[at] : NaN;
}
/** Count on from `from` to `to` on the line: the number of jumps. */
export function countOn(from: number, to: number): number {
  let jumps = 0;
  for (let at = from; at < to; at++) jumps++;
  return jumps;
}
const inTen = (n: number) => Number.isInteger(n) && n >= 0 && n <= 10;

/* ---------- Stories ---------- */

/** Things a person has (in words only, never drawn). */
const OWN = [
  ["sticker", "stickers"], ["shell", "shells"], ["sweet", "sweets"], ["book", "books"], ["apple", "apples"], ["card", "cards"], ["pen", "pens"], ["hat", "hats"],
] as const;
/** Things that come and go, with how one goes and how several go. */
const MOVE = [
  ["bird", "birds", "flies away", "fly away"], ["duck", "ducks", "swims away", "swim away"], ["ball", "balls", "rolls away", "roll away"],
  ["cup", "cups", "breaks", "break"], ["car", "cars", "drives away", "drive away"], ["frog", "frogs", "hops away", "hop away"],
] as const;
const count = (n: number, [one, many]: readonly [string, string, ...string[]]) => `${n} ${n === 1 ? one : many}`;

export type StoryKind = "join" | "go" | "more" | "fewer";
/** A story's values: its kind, its two numbers (a first, b second, as the story tells them), its form, names and thing. */
export type Story = { kind: StoryKind; a: number; b: number; form: number; who: number; other: number; thing: number };

/** The story's two sentences. join: a then b more; go: a then b go; more/fewer: who has a, other has b. */
export function storyLines(s: Story): [string, string] {
  const p = NAMES[s.who], q = NAMES[s.other];
  if (s.kind === "join") {
    if (s.form === 0) { const t = OWN[s.thing % OWN.length]; return [`${p} has ${count(s.a, t)}. ${p} gets ${s.b} more.`, `How many ${t[1]} now?`]; }
    if (s.form === 1) { const t = MOVE[s.thing % MOVE.length]; return [`There ${s.a === 1 ? "is" : "are"} ${count(s.a, t)}. ${s.b} more ${s.b === 1 ? "comes" : "come"}.`, `How many ${t[1]} now?`]; }
    const t = OWN[s.thing % OWN.length];
    return [`${p} has ${count(s.a, t)}. ${q} has ${count(s.b, t)}.`, `How many ${t[1]} in all?`];
  }
  if (s.kind === "go") {
    if (s.form === 0) { const t = MOVE[s.thing % MOVE.length]; return [`There are ${count(s.a, t)}. ${s.b} ${s.b === 1 ? t[2] : t[3]}.`, `How many ${t[1]} are left?`]; }
    const t = OWN[s.thing % OWN.length];
    return [`${p} has ${count(s.a, t)}. ${p} gives ${s.b} away.`, `How many ${t[1]} are left?`];
  }
  const t = OWN[s.thing % OWN.length];
  const ask = s.kind === "more" ? `How many more ${t[1]} has ${s.a > s.b ? p : q}?` : `How many fewer ${t[1]} has ${s.a < s.b ? p : q}?`;
  return [`${p} has ${count(s.a, t)}. ${q} has ${count(s.b, t)}.`, ask];
}
/** The number sentence a story asks for, worked out from its kind. */
export function storySentence(s: Story): string {
  if (s.kind === "join") return `${s.a} + ${s.b} = ${s.a + s.b}`;
  if (s.kind === "go") return `${s.a} ${MINUS} ${s.b} = ${s.a - s.b}`;
  const big = Math.max(s.a, s.b), small = Math.min(s.a, s.b);
  return `${big} ${MINUS} ${small} = ${big - small}`;
}
/** The same sentence worked out the other way: by counting along the line (on for join, back for go, between for compare). */
export function storySentenceByLine(s: Story): string {
  if (s.kind === "join") return `${s.a} + ${s.b} = ${walk(Math.max(s.a, s.b), Math.min(s.a, s.b))}`;
  if (s.kind === "go") return `${s.a} ${MINUS} ${s.b} = ${walk(s.a, -s.b)}`;
  const big = Math.max(s.a, s.b), small = Math.min(s.a, s.b);
  return `${big} ${MINUS} ${small} = ${countOn(small, big)}`;
}
function drawStory(r: Random, kind: StoryKind): Story {
  let a: number, b: number;
  // The answer is drawn first, evenly, so no answer turns up much more often than another.
  if (kind === "join") { const total = r.int(2, 10); a = r.int(1, total - 1); b = total - a; }
  else if (kind === "go") { const left = r.int(1, 8); b = r.int(1, 10 - left); a = left + b; }
  else { const gap = r.int(1, 7); const small = r.int(1, 10 - gap); [a, b] = r.chance(0.5) ? [small + gap, small] : [small, small + gap]; }
  const who = r.int(0, NAMES.length - 1);
  let other = r.int(0, NAMES.length - 2);
  if (other >= who) other++;
  const forms = kind === "join" ? 3 : kind === "go" ? 2 : 1;
  return { kind, a, b, form: r.int(0, forms - 1), who, other, thing: r.int(0, 7) };
}
function storyProblems(s: Story): string[] {
  const out: string[] = [];
  if (!inTen(s.a) || !inTen(s.b)) out.push("Every number is 0 to 10.");
  if (s.kind === "join" && (s.a < 1 || s.b < 1 || s.a + s.b > 10)) out.push("A join story adds two numbers of 1 or more to make at most 10.");
  if (s.kind === "go" && (s.b < 1 || s.b >= s.a)) out.push("A take away story leaves at least one: some go, not all.");
  if ((s.kind === "more" || s.kind === "fewer") && (s.a === s.b || s.a < 1 || s.b < 1)) out.push("A compare story has two different amounts.");
  if (s.who === s.other) out.push("Two different people.");
  if (s.kind === "go" && s.form === 0 && s.a === 1) out.push("There are, not there is: at least two.");
  return out;
}
const storyKey = (s: Story) => `${s.kind}|${s.a}|${s.b}|${s.form}|${s.thing % (s.kind === "join" && s.form === 1 || s.kind === "go" && s.form === 0 ? MOVE.length : OWN.length)}`;

/* ---------- elc2.add (ELC2.01) ---------- */

export type AddValues = { lv: number; a: number; b: number; object: ObjectName; story?: Story };

export const addTo10: QuestionFamily<AddValues> = {
  id: "elc2.add",
  starterForm: true,
  version: 1,
  objective: "ELC2.01",
  title: "Add two groups to make a total up to 10",
  levels: [
    { level: 1, name: "Count them all", adds: "Two groups of objects in two colours: count them all." },
    { level: 2, name: "Count on, bigger first", adds: "No picture: start at the first (bigger) number on a 0 to 10 line and jump on." },
    { level: 3, name: "Count on, smaller first", adds: "The smaller number comes first: pupils start at the bigger number." },
    { level: 4, name: "Stories", adds: "A story in words (more come, gets more, in all) with a number line." },
  ],
  draw(r, level) {
    // The total first, evenly from 2 to 10, then how it splits.
    const total = r.int(2, 10);
    let a = r.int(1, total - 1), b = total - a;
    if (level === 2 && a < b) [a, b] = [b, a];
    if (level === 3 && a > b) [a, b] = [b, a];
    const object = r.pick(OBJECTS);
    if (level === 4) { const story = drawStory(r, "join"); return { lv: level, a: story.a, b: story.b, object, story }; }
    return { lv: level, a, b, object };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.a < 1 || v.b < 1 || v.a + v.b > 10) out.push("Two numbers of 1 or more that make at most 10.");
    if (v.lv !== level) out.push("The values are for another level.");
    if (level === 2 && v.a < v.b) out.push("Level 2 puts the bigger number first.");
    if (level === 3 && v.a >= v.b) out.push("Level 3 puts the smaller number first.");
    if ((level === 4) !== !!v.story) out.push("Only level 4 is a story.");
    if (v.story) { out.push(...storyProblems(v.story)); if (v.story.kind !== "join" || v.story.a !== v.a || v.story.b !== v.b) out.push("The story adds a and b."); }
    return out;
  },
  answer: (v) => String(v.a + v.b),
  // A second way: start at the bigger number and jump on the smaller, one jump at a time.
  check: (v) => String(walk(Math.max(v.a, v.b), Math.min(v.a, v.b))),
  key: (v) => (v.story ? `story|${storyKey(v.story)}` : `${v.lv}|${v.a}|${v.b}`),
  features: (v) => ({ total: v.a + v.b, order: v.a >= v.b ? "bigger first" : "smaller first", ...(v.story ? { form: v.story.form } : {}) }),
  card(v, template) {
    const sum = bold(`${v.a} + ${v.b} = ___`);
    if (v.story) return card([...storyLines(v.story).map(text), numberLine(template), line(String(v.a + v.b))]);
    if (v.lv === 1)
      return card([text("How many in all?"), early([{ type: "objects", object: v.object, count: v.a + v.b, second: v.b, arrange: "row" }]), text(sum), line(String(v.a + v.b))]);
    // A starter's form puts the sum on the answer line (one line shorter).
    if (starterOf(template)) return card([text("Draw the jumps on the line."), numberLine(template), line(String(v.a + v.b), `${v.a} + ${v.b} =`)]);
    return card([text("Draw the jumps on the line."), text(sum), numberLine(template), line(String(v.a + v.b))]);
  },
};

/* ---------- elc2.bonds-to-10 (ELC2.02) ---------- */

export type BondValues = { lv: number; a: number; gap: 0 | 1 };

export const bondsTo10: QuestionFamily<BondValues> = {
  id: "elc2.bonds-to-10",
  version: 1,
  objective: "ELC2.02",
  title: "Number bonds to 10",
  levels: [
    { level: 1, name: "Ten frame", adds: "Counters on a ten frame: counters and empty squares make 10. Write the bond." },
    { level: 2, name: "Part-whole model", adds: "A part-whole model with the whole 10 and one part: fill the empty circle." },
    { level: 3, name: "Missing number", adds: "No picture: a bond to 10 with one number missing." },
  ],
  draw: (r, level) => ({ lv: level, a: level === 1 ? r.int(0, 10) : r.int(1, 9), gap: level === 1 ? 1 : r.pick([0, 1] as const) }),
  problems(v, level) {
    const out: string[] = [];
    if (v.lv !== level) out.push("The values are for another level.");
    if (!inTen(v.a)) out.push("A part is 0 to 10.");
    if (level > 1 && (v.a < 1 || v.a > 9)) out.push("A missing part is 1 to 9.");
    return out;
  },
  answer: (v) => (v.lv === 1 ? `${v.a} + ${10 - v.a} = 10` : String(v.gap === 1 ? 10 - v.a : v.a)),
  // A second way: count the ten frame's empty squares (the cells the card draws after the counters).
  // (levels 2 and 3: count on from the part shown to 10).
  check(v) {
    const cells = "a".repeat(v.a) + ".".repeat(10 - v.a);
    if (v.lv === 1) return `${cells.split("").filter((c) => c === "a").length} + ${cells.split("").filter((c) => c === ".").length} = ${cells.length}`;
    return String(countOn(v.gap === 1 ? v.a : 10 - v.a, 10));
  },
  key: (v) => `${v.lv}|${v.a}|${v.gap}`,
  features: (v) => ({ a: v.a, gap: v.gap }),
  card(v) {
    const b = 10 - v.a;
    const lv = v.lv;
    if (lv === 1)
      return card([text("Counters and empty squares make 10."), early([{ type: "frame", size: 10, cells: "a".repeat(v.a) + ".".repeat(b) }]), frame("", [["", String(v.a)], ["+", String(b)]], "= 10")]);
    const shown = v.gap === 1 ? v.a : b, hidden = v.gap === 1 ? b : v.a;
    if (lv === 2) {
      const parts = v.gap === 1 ? [String(shown), { text: String(hidden), hidden: true }] : [{ text: String(hidden), hidden: true }, String(shown)];
      return card([text("Fill the empty circle."), early([{ type: "part-whole", whole: "10", parts }])]);
    }
    const sum = v.gap === 1 ? `${v.a} + ___ = 10` : `___ + ${b} = 10`;
    return card([text(bold(sum)), text("What is missing?"), line(String(hidden))]);
  },
};

/* ---------- elc2.take-away (ELC2.03) ---------- */

export type TakeValues = { lv: number; a: number; b: number; object: ObjectName; story?: Story };

export const takeAway: QuestionFamily<TakeValues> = {
  id: "elc2.take-away",
  starterForm: true,
  version: 1,
  objective: "ELC2.03",
  title: "Take away from a number up to 10",
  levels: [
    { level: 1, name: "Ring and count", adds: "A row of objects: ring the ones that go, count the ones left." },
    { level: 2, name: "Count back", adds: "No picture: start at the first number on a 0 to 10 line and jump back." },
    { level: 3, name: "Stories", adds: "A story in words (fly away, break, give away) with a number line." },
  ],
  draw(r, level) {
    const object = r.pick(OBJECTS);
    if (level === 3) { const story = drawStory(r, "go"); return { lv: level, a: story.a, b: story.b, object, story }; }
    // What is left first, evenly from 1 to 8; all of them go about one time in twelve (6 − 6 = 0, as the booklet asks once).
    const left = r.chance(1 / 12) ? 0 : r.int(1, 8);
    const b = r.int(left === 0 ? 2 : 1, 10 - left), a = left + b;
    return { lv: level, a, b, object };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.lv !== level) out.push("The values are for another level.");
    if (!inTen(v.a) || v.a < 2 || v.b < 1 || v.b > v.a) out.push("Start with 2 to 10 and take 1 or more, never more than there are.");
    if ((level === 3) !== !!v.story) out.push("Only level 3 is a story.");
    if (v.story) { out.push(...storyProblems(v.story)); if (v.story.kind !== "go" || v.story.a !== v.a || v.story.b !== v.b) out.push("The story takes b from a."); }
    return out;
  },
  answer: (v) => String(v.a - v.b),
  // A second way: start at the first number and jump back, one jump at a time.
  check: (v) => String(walk(v.a, -v.b)),
  key: (v) => (v.story ? `story|${storyKey(v.story)}` : `${v.lv}|${v.a}|${v.b}`),
  features: (v) => ({ left: v.a - v.b, a: v.a, ...(v.story ? { form: v.story.form } : {}) }),
  card(v, template) {
    const sum = bold(`${v.a} ${MINUS} ${v.b} = ___`);
    if (v.story) return card([...storyLines(v.story).map(text), numberLine(template), line(String(v.a - v.b))]);
    if (v.lv === 1)
      return card([text(`Ring ${v.b}. How many are left?`), early([{ type: "objects", object: v.object, count: v.a, arrange: "row" }]), text(sum), line(String(v.a - v.b))]);
    if (starterOf(template)) return card([text("Draw the jumps back on the line."), numberLine(template), line(String(v.a - v.b), `${v.a} ${MINUS} ${v.b} =`)]);
    return card([text("Draw the jumps back on the line."), text(sum), numberLine(template), line(String(v.a - v.b))]);
  },
};

/* ---------- elc2.fact-family (ELC2.04) ---------- */

export type FactValues = { lv: number; a: number; b: number; way: "take" | "add"; gap: 0 | 1 };

export const factFamily: QuestionFamily<FactValues> = {
  id: "elc2.fact-family",
  version: 1,
  objective: "ELC2.04",
  title: "Fact families: adding and taking away are linked",
  levels: [
    { level: 1, name: "Four facts", adds: "A part-whole model: write the two add facts and the two take away facts." },
    { level: 2, name: "Use the add fact", adds: "An add fact is given: use it to take away (or a take away to add)." },
    { level: 3, name: "Missing part", adds: "A missing part in an add fact: find it by taking away." },
  ],
  draw(r, level) {
    // Levels 2 and 3 ask for one number: draw it first, evenly, so small answers do not crowd in.
    const asked = r.int(1, 8), other = r.int(1, 10 - asked);
    const swap = level !== 2 && r.chance(0.5);
    const [a, b] = swap ? [other, asked] : [asked, other];
    return { lv: level, a, b, way: level === 2 && r.chance(0.25) ? "add" : "take", gap: level === 3 && swap ? 1 : 0 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.lv !== level) out.push("The values are for another level.");
    if (v.a < 1 || v.b < 1 || v.a + v.b > 10) out.push("Two parts of 1 or more, the whole at most 10.");
    if (level === 1 && v.a === v.b) out.push("Four different facts need two different parts.");
    return out;
  },
  answer(v) {
    const w = v.a + v.b;
    if (v.lv === 2) return String(v.way === "take" ? w - v.b : v.a + v.b);
    if (v.lv === 3) return String(v.gap === 0 ? w - v.b : w - v.a);
    return [`${v.a} + ${v.b} = ${w}`, `${v.b} + ${v.a} = ${w}`, `${w} ${MINUS} ${v.a} = ${v.b}`, `${w} ${MINUS} ${v.b} = ${v.a}`].join(", ");
  },
  // A second way: count on from each part to the whole, and back from the whole.
  check(v) {
    const w = walk(v.a, v.b);
    if (v.lv === 2) return String(v.way === "take" ? walk(w, -v.b) : walk(Math.max(v.a, v.b), Math.min(v.a, v.b)));
    if (v.lv === 3) return String(v.gap === 0 ? countOn(v.b, w) : countOn(v.a, w));
    return [`${v.a} + ${countOn(v.a, w)} = ${w}`, `${countOn(v.a, w)} + ${v.a} = ${walk(v.b, v.a)}`, `${w} ${MINUS} ${v.a} = ${walk(w, -v.a)}`, `${w} ${MINUS} ${countOn(v.a, w)} = ${walk(w, -v.b)}`].join(", ");
  },
  key: (v) => `${v.lv}|${v.a}|${v.b}|${v.way}|${v.gap}`,
  features: (v) => ({ whole: v.a + v.b, way: v.way, gap: v.gap }),
  card(v) {
    const w = v.a + v.b, lv = v.lv;
    if (lv === 1)
      return card([
        text("Write the fact family."),
        early([{ type: "part-whole", whole: String(w), parts: [String(v.a), String(v.b)] }]),
        frame("", [["", String(v.a)], ["+", String(v.b)]], `= ${w}`),
        frame("", [["", String(v.b)], ["+", String(v.a)]], `= ${w}`),
        frame(`${w} ${MINUS}`, [["", String(v.a)], ["=", String(v.b)]]),
        frame(`${w} ${MINUS}`, [["", String(v.b)], ["=", String(v.a)]]),
      ]);
    if (lv === 2)
      return v.way === "take"
        ? card([text(bold(`${v.a} + ${v.b} = ${w}.`)), text(`So ${bold(`${w} ${MINUS} ${v.b} = ___`)}`), line(String(v.a))])
        : card([text(bold(`${w} ${MINUS} ${v.b} = ${v.a}.`)), text(`So ${bold(`${v.a} + ${v.b} = ___`)}`), line(String(w))]);
    const sum = v.gap === 0 ? `___ + ${v.b} = ${w}` : `${v.a} + ___ = ${w}`;
    return card([text(bold(sum)), text(`Use a take away: ${w} ${MINUS} ${v.gap === 0 ? v.b : v.a}.`), line(String(v.gap === 0 ? v.a : v.b))]);
  },
};
/* ---------- elc2.how-many-more (ELC2.05) ---------- */

export type MoreValues = { lv: number; big: number; small: number; object: ObjectName; who: number; other: number; bigFirst: boolean; story?: Story };

export const howManyMore: QuestionFamily<MoreValues> = {
  id: "elc2.how-many-more",
  starterForm: true,
  version: 1,
  objective: "ELC2.05",
  title: "How many more? How many fewer?",
  levels: [
    { level: 1, name: "Match the rows: more", adds: "Two rows lined up: match them and count the ones with no match." },
    { level: 2, name: "Match the rows: fewer", adds: "The same rows, asked as how many fewer." },
    { level: 3, name: "Count on along a line", adds: "No picture: count on from the smaller number to the bigger on a 0 to 10 line." },
    { level: 4, name: "Stories", adds: "Two people's amounts in words: how many more or how many fewer, with a number line." },
  ],
  draw(r, level) {
    const gap = r.int(1, 7), small = r.int(1, 10 - gap), big = small + gap;
    const who = r.int(0, NAMES.length - 1);
    let other = r.int(0, NAMES.length - 2);
    if (other >= who) other++;
    const v: MoreValues = { lv: level, big, small, object: r.pick(OBJECTS), who, other, bigFirst: r.chance(0.5) };
    if (level === 4) {
      const story = drawStory(r, r.pick(["more", "fewer"] as const));
      return { ...v, big: Math.max(story.a, story.b), small: Math.min(story.a, story.b), who: story.who, other: story.other, bigFirst: story.a > story.b, story };
    }
    return v;
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.lv !== level) out.push("The values are for another level.");
    if (!inTen(v.big) || v.small < 1 || v.small >= v.big) out.push("Two different amounts of 1 to 10.");
    if (v.who === v.other) out.push("Two different people.");
    if ((level === 4) !== !!v.story) out.push("Only level 4 is a story.");
    if (v.story) out.push(...storyProblems(v.story));
    return out;
  },
  answer: (v) => String(v.big - v.small),
  // A second way: match the rows one to one and count the ones with no match.
  check(v) {
    let t = v.big, u = v.small;
    while (t > 0 && u > 0) { t--; u--; }
    return String(t + u);
  },
  key: (v) => (v.story ? `story|${storyKey(v.story)}` : `${v.lv}|${v.big}|${v.small}|${v.bigFirst}`),
  features: (v) => ({ gap: v.big - v.small, bigFirst: v.bigFirst ? "bigger first" : "smaller first", ...(v.story ? { ask: v.story.kind } : {}) }),
  card(v, template) {
    const ans = String(v.big - v.small), lv = v.lv;
    if (v.story) return card([...storyLines(v.story).map(text), numberLine(template), line(ans)]);
    if (lv === 3) {
      const [x, y] = v.bigFirst ? [v.big, v.small] : [v.small, v.big];
      const ask = v.bigFirst ? `How many more is ${bold(String(x))} than ${bold(String(y))}?` : `How many fewer is ${bold(String(x))} than ${bold(String(y))}?`;
      return card([text(ask), numberLine(template), ...(starterOf(template) ? [] : [text("Draw the jumps.")]), line(ans)]);
    }
    const p = NAMES[v.who], q = NAMES[v.other];
    // p has the bigger amount; the first row is p's when bigFirst.
    const rows = [{ name: p, n: v.big }, { name: q, n: v.small }];
    if (!v.bigFirst) rows.reverse();
    const ask = lv === 1 ? `How many more has ${p} than ${q}?` : `How many fewer has ${q} than ${p}?`;
    return card([
      early(rows.map((row) => ({ type: "objects", object: v.object, count: row.n, arrange: "row", label: row.name })), { perRow: 1, align: "left" }),
      text(ask),
      line(ans),
    ]);
  },
};

/* ---------- elc2.add-or-take (ELC2.06) ---------- */

export type WordValues = { lv: number; story: Story; object: ObjectName };

const PICTURE_GO: Record<ObjectName, [string, string]> = {
  counter: ["is taken away", "are taken away"], cube: ["falls off the table", "fall off the table"], star: ["falls off", "fall off"],
  ball: ["rolls away", "roll away"], pencil: ["is lost", "are lost"],
};
/** A picture story's sentences: the things drawn are the early number tool's objects. */
function pictureLines(v: WordValues): [string, string] {
  const s = v.story, p = NAMES[s.who], q = NAMES[s.other], o = v.object, many = PLURAL[o];
  const n = (k: number) => `${k} ${k === 1 ? o : many}`;
  if (s.kind === "join")
    return s.form === 2 ? [`${p} has ${n(s.a)}. ${q} has ${s.b}.`, "How many in all?"] : [`${p} has ${n(s.a)}. ${p} gets ${s.b} more.`, `How many ${many} now?`];
  return [`There are ${n(s.a)}. ${s.b} ${PICTURE_GO[o][s.b === 1 ? 0 : 1]}.`, "How many are left?"];
}

export const addOrTake: QuestionFamily<WordValues> = {
  id: "elc2.add-or-take",
  starterForm: true,
  version: 1,
  objective: "ELC2.06",
  title: "Word problems to 10: add or take away?",
  levels: [
    { level: 1, name: "Picture stories", adds: "A story with its picture (two colours to join, a ring round the ones that go): write the number sentence." },
    { level: 2, name: "Word stories", adds: "No picture: join or take away in words, with a number line." },
    { level: 3, name: "Add, take away or compare", adds: "Stories that join, take away or ask how many more or fewer." },
  ],
  draw(r, level) {
    const kind = level === 3 ? r.pick(["join", "go", "more", "fewer"] as const) : r.pick(["join", "go"] as const);
    const story = drawStory(r, kind);
    if (level === 1 && kind === "join") story.form = r.pick([0, 2]);
    if (level === 1 && kind === "go") {
      // A ringed row of 10 is wider than a booklet column: picture stories that take away start at 9 or fewer.
      story.form = 0;
      const left = r.int(1, 8);
      story.b = r.int(1, 9 - left);
      story.a = left + story.b;
    }
    return { lv: level, story, object: r.pick(OBJECTS) };
  },
  problems(v, level) {
    const out = storyProblems(v.story);
    if (v.lv !== level) out.push("The values are for another level.");
    if (level < 3 && (v.story.kind === "more" || v.story.kind === "fewer")) out.push("Levels 1 and 2 join or take away.");
    if (level === 1 && v.story.kind === "join" && v.story.form === 1) out.push("A picture story joins two people's things.");
    if (level === 1 && v.story.kind === "go" && v.story.a > 9) out.push("A ringed row holds at most 9 (10 is wider than a column).");
    return out;
  },
  answer: (v) => storySentence(v.story),
  check: (v) => storySentenceByLine(v.story),
  key: (v) => `${v.lv}|${storyKey(v.story)}${v.lv === 1 ? `|${v.object}` : ""}`,
  features: (v) => ({ kind: v.story.kind, form: v.story.form }),
  card(v, template) {
    const s = v.story, ans = storySentence(s);
    if (v.lv === 1) {
      const pic = s.kind === "join" ? { type: "objects", object: v.object, count: s.a + s.b, second: s.b, arrange: "row" } : { type: "objects", object: v.object, count: s.a, ring: s.b, arrange: "row" };
      return card([early([pic]), ...pictureLines(v).map(text), text("Write the number sentence."), line(ans)]);
    }
    return card([...storyLines(s).map(text), numberLine(template), text("Write the number sentence."), line(ans)]);
  },
};

export const ELC2_FAMILIES = [addTo10, bondsTo10, takeAway, factFamily, howManyMore, addOrTake] as unknown as QuestionFamily<never>[];
