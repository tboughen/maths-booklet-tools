/**
 * Question families for SP3.07 (Year 8): record outcomes in frequency trees and use them to find probabilities.
 * Probabilities are out of the WHOLE total (one picked from everyone): no conditional probability (SP9.08). Never
 * simplify (N15). No probability trees (SP7). Trees are drawn by the frequency-tree tool, two levels, two branches
 * each, as the SP3.07 booklet and Edexcel papers draw them; a tree card is one column wide (the tree is about 112 mm).
 *
 * - sp3.07-frequency-tree: complete a tree from some of its numbers, build one from words, then from a part total.
 * - sp3.07-tree-probability: a probability from a complete tree: one end, one first branch, then two ends added.
 */
import type { QuestionFamily } from "../engine/family";
import { add, frac } from "../engine/fraction";
import { answerLine, card, text, working } from "./gm8-helpers";
import { frequencyTree, keepTogether, list, over, overDenominator, type Tree, type TreePlace } from "./sp3-helpers";

const t = (s: string) => text(keepTogether(s));

type Context = {
  intro: (total: number) => string;
  first: (a: number) => string;
  /** The two first groups, in plural, as "12 of the boys …" says them. */
  nouns: readonly [string, string];
  /** "walk" in "12 of the boys walk." */
  xVerb: string;
  /** The sentence for the second split's other group. */
  rest: string;
  /** Level 2's second split in one sentence: "12 of the boys and 18 of the girls walk." (stems stay within 35 words) */
  both: (x: number, y: number) => string;
  /** Level 3's: one end and the part total. "12 of the boys walk. 30 pupils walk altogether." */
  part: (x: number, total: number) => string;
  names: readonly [string, string, string, string];
  /** "this pupil" */
  one: string;
  singles: readonly [string, string];
  rel: readonly [string, string];
  /** "walks", for "the probability that this pupil walks" and P(walks). */
  xEvent: string;
  yEvent: string;
  /** Short names for P( ) when the same second group is added across both branches: P(walks). */
  pLabels: readonly [string, string];
};

const CONTEXTS: readonly Context[] = [
  { intro: (n) => `${n} pupils were asked if they walk to school.`, first: (a) => `${a} are boys; the rest are girls.`, nouns: ["boys", "girls"], xVerb: "walk", rest: "The rest do not walk.", both: (x, y) => `${x} of the boys and ${y} of the girls walk.`, part: (x, z) => `${x} of the boys walk. ${z} pupils walk altogether.`, names: ["Boys", "Girls", "Walk", "Not walk"], one: "pupil", singles: ["a boy", "a girl"], rel: ["who walks", "who does not walk"], xEvent: "walks", yEvent: "does not walk", pLabels: ["walks", "does not walk"] },
  { intro: (n) => `${n} people chose tea or coffee.`, first: (a) => `${a} are adults; the rest are children.`, nouns: ["adults", "children"], xVerb: "chose tea", rest: "The rest chose coffee.", both: (x, y) => `${x} of the adults and ${y} of the children chose tea.`, part: (x, z) => `${x} of the adults chose tea. ${z} people chose tea altogether.`, names: ["Adults", "Children", "Tea", "Coffee"], one: "person", singles: ["an adult", "a child"], rel: ["who chose tea", "who chose coffee"], xEvent: "chose tea", yEvent: "chose coffee", pLabels: ["tea", "coffee"] },
  { intro: (n) => `${n} people took a driving test.`, first: (a) => `${a} are women; the rest are men.`, nouns: ["women", "men"], xVerb: "passed", rest: "The rest failed.", both: (x, y) => `${x} of the women and ${y} of the men passed.`, part: (x, z) => `${x} of the women passed. ${z} people passed altogether.`, names: ["Women", "Men", "Pass", "Fail"], one: "person", singles: ["a woman", "a man"], rel: ["who passed", "who failed"], xEvent: "passed", yEvent: "failed", pLabels: ["pass", "fail"] },
  { intro: (n) => `${n} people went on a trip.`, first: (a) => `${a} went to the museum, the rest to the zoo.`, nouns: ["museum visitors", "zoo visitors"], xVerb: "are children", rest: "The rest are adults.", both: (x, y) => `${x} museum and ${y} zoo visitors are children.`, part: (x, z) => `${x} museum visitors are children. ${z} people are children altogether.`, names: ["Museum", "Zoo", "Child", "Adult"], one: "person", singles: ["a museum visitor", "a zoo visitor"], rel: ["who is a child", "who is an adult"], xEvent: "is a child", yEvent: "is an adult", pLabels: ["child", "adult"] },
  { intro: (n) => `${n} pupils chose football or netball.`, first: (a) => `${a} chose football; the rest chose netball.`, nouns: ["football players", "netball players"], xVerb: "are boys", rest: "The rest are girls.", both: (x, y) => `${x} football and ${y} netball players are boys.`, part: (x, z) => `${x} football players are boys. ${z} pupils are boys altogether.`, names: ["Football", "Netball", "Boys", "Girls"], one: "pupil", singles: ["a football player", "a netball player"], rel: ["who is a boy", "who is a girl"], xEvent: "is a boy", yEvent: "is a girl", pLabels: ["boy", "girl"] },
  { intro: (n) => `${n} gym members were asked if they swim.`, first: (a) => `${a} are men; the rest are women.`, nouns: ["men", "women"], xVerb: "swim", rest: "The rest do not swim.", both: (x, y) => `${x} of the men and ${y} of the women swim.`, part: (x, z) => `${x} of the men swim. ${z} members swim altogether.`, names: ["Men", "Women", "Swim", "Not swim"], one: "member", singles: ["a man", "a woman"], rel: ["who swims", "who does not swim"], xEvent: "swims", yEvent: "does not swim", pLabels: ["swims", "does not swim"] },
  { intro: (n) => `${n} people were asked if they cycle.`, first: (a) => `${a} live in a town; the rest in a village.`, nouns: ["town residents", "village residents"], xVerb: "cycle", rest: "The rest do not.", both: (x, y) => `${x} town and ${y} village residents cycle.`, part: (x, z) => `${x} town residents cycle. ${z} people cycle altogether.`, names: ["Town", "Village", "Cycle", "Not cycle"], one: "person", singles: ["a town resident", "a village resident"], rel: ["who cycles", "who does not cycle"], xEvent: "cycles", yEvent: "does not cycle", pLabels: ["cycles", "does not cycle"] },
];

/** A tree's numbers from a total, the first group and one end on each branch. */
function drawTree(r: { int(a: number, b: number): number }, ctx: number): Tree {
  const total = 5 * r.int(6, 30); // 30 to 150 in fives, as exam trees use round totals
  const a = r.int(Math.ceil(total * 0.3), Math.floor(total * 0.7)), b = total - a;
  const a1 = r.int(3, a - 3), b1 = r.int(3, b - 3);
  return { total, a, a1, a2: a - a1, b, b1, b2: b - b1, names: CONTEXTS[ctx].names };
}
const ORDER = ["total", "a", "a1", "a2", "b", "b1", "b2"] as const;
type Count = (typeof ORDER)[number];
const treeOk = (tr: Tree) => [tr.a1, tr.a2, tr.b1, tr.b2].every((x) => x >= 3) && tr.a1 + tr.a2 === tr.a && tr.b1 + tr.b2 === tr.b && tr.a + tr.b === tr.total;

/* ------------------------------------------------------------------------------------------------------------ */

export type TreeValues = {
  ctx: number;
  tree: Tree;
  /** "gaps" (level 1), "words" (level 2) or "part" (level 3, from the second group's total). */
  mode: "gaps" | "words" | "part";
  /** Level 1: the numbers printed in the tree besides the total. */
  shown: Count[];
};
const MODES = ["gaps", "words", "part"] as const;
const hiddenOf = (v: TreeValues): Count[] => ORDER.filter((p) => !v.shown.includes(p));

export const frequencyTreeFamily: QuestionFamily<TreeValues> = {
  id: "sp3.07-frequency-tree",
  version: 2, // 10 Dec: level 2 and 3 stems shortened to at most 35 words
  objective: "SP3.07",
  title: "Complete a frequency tree",
  columns: 1,
  levels: [
    { level: 1, name: "Fill the gaps", adds: "The total, one first group and one end on each branch are in the tree: subtract to find the rest." },
    { level: 2, name: "From the words", adds: "Build the whole tree from a description: the total, the first split, then each branch's split." },
    { level: 3, name: "From a part total", adds: "One end and the total of a second group across both branches: subtract that end first." },
  ],

  draw(r, level) {
    const ctx = r.int(0, CONTEXTS.length - 1);
    const tree = drawTree(r, ctx);
    const mode = MODES[level - 1];
    if (mode !== "gaps") return { ctx, tree, mode, shown: [] };
    const first = r.pick(["a", "b"] as const);
    return { ctx, tree, mode, shown: ["total", first, r.pick(["a1", "a2"] as const), r.pick(["b1", "b2"] as const)] };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== MODES[level - 1]) out.push("The question type belongs to another level.");
    if (!treeOk(v.tree)) out.push("Each pair of branches adds up to the number before it, and every end is at least 3.");
    if (v.tree.a === v.tree.b) out.push("The two first groups differ, so the tree is not symmetrical by chance.");
    if (v.mode === "part" && v.tree.a1 + v.tree.b1 >= v.tree.total - 2) out.push("The part total leaves room for the other group.");
    return out;
  },

  // The counts pupils write, in reading order (total, A, A's ends, B, B's ends), straight from the tree.
  answer: (v) => list(hiddenOf(v).map((p) => v.tree[p])),

  // A second way: only from what the question gives, by subtracting as pupils do.
  check(v) {
    const tr = v.tree;
    const known = new Map<Count, number>();
    if (v.mode === "gaps") for (const p of v.shown) known.set(p, tr[p]);
    else {
      known.set("total", tr.total).set("a", tr.a).set("a1", tr.a1);
      if (v.mode === "words") known.set("b1", tr.b1);
      else known.set("b1", tr.a1 + tr.b1 - tr.a1); // from "x altogether": the part total take away A's end
    }
    const T = known.get("total")!;
    if (!known.has("a")) known.set("a", T - known.get("b")!);
    if (!known.has("b")) known.set("b", T - known.get("a")!);
    for (const [first, x, y] of [["a", "a1", "a2"], ["b", "b1", "b2"]] as const) {
      if (!known.has(x)) known.set(x, known.get(first)! - known.get(y)!);
      else known.set(y, known.get(first)! - known.get(x)!);
    }
    return list(hiddenOf(v).map((p) => known.get(p)!));
  },

  key: (v) => `${ORDER.map((p) => v.tree[p]).join(",")}|${v.mode}|${v.shown.join("")}`, // the numbers only, never the context
  features: (v) => ({ mode: v.mode, first: v.shown.includes("a") ? "a" : v.shown.includes("b") ? "b" : "words", ends: v.shown.filter((p) => p.length === 2).join("") || "words", context: v.ctx }),

  card(v) {
    const c = CONTEXTS[v.ctx], tr = v.tree;
    if (v.mode === "gaps") {
      const hide = new Set<TreePlace>(hiddenOf(v));
      return card([t(`${c.intro(tr.total)} Complete the frequency tree.`), frequencyTree(tr, hide), working(10)]);
    }
    const all = new Set<TreePlace>([...ORDER, "names"]);
    const second = v.mode === "words" ? `${c.both(tr.a1, tr.b1)} ${c.rest}` : `${c.part(tr.a1, tr.a1 + tr.b1)} ${c.rest}`;
    return card([t(`${c.intro(tr.total)} ${c.first(tr.a)} ${second} Complete the frequency tree.`), frequencyTree(tr, all), working(12)]);
  },
};

/* ------------------------------------------------------------------------------------------------------------ */

export type TreeProbValues = {
  ctx: number;
  tree: Tree;
  /** "end" (one end), "branch" (one first group) or "ends" (the same second group on both branches, added). */
  kind: "end" | "branch" | "ends";
  /** Which first group (0 = A, 1 = B). */
  first: 0 | 1;
  /** Which second group (0 = X, 1 = Y). */
  second: 0 | 1;
};
const KINDS = ["end", "branch", "ends"] as const;
const strip = (s: string) => s.replace(/^(a|an) /, "");

/** The count on top of the fraction, straight from the tree. */
function top(v: TreeProbValues): number {
  const tr = v.tree;
  if (v.kind === "branch") return v.first ? tr.b : tr.a;
  if (v.kind === "end") return [[tr.a1, tr.a2], [tr.b1, tr.b2]][v.first][v.second];
  return v.second ? tr.a2 + tr.b2 : tr.a1 + tr.b1;
}
function event(v: TreeProbValues): { words: string; label: string } {
  const c = CONTEXTS[v.ctx];
  if (v.kind === "branch") return { words: `is ${c.singles[v.first]}`, label: strip(c.singles[v.first]) };
  if (v.kind === "end") return { words: `is ${c.singles[v.first]} ${c.rel[v.second]}`, label: `${strip(c.singles[v.first])} ${c.rel[v.second]}` };
  return { words: v.second ? c.yEvent : c.xEvent, label: c.pLabels[v.second] };
}

export const treeProbability: QuestionFamily<TreeProbValues> = {
  id: "sp3.07-tree-probability",
  version: 2, // 10 Dec: shorter openings; the trip splits by child and adult, pets replaced by cycling
  objective: "SP3.07",
  title: "Probabilities from a frequency tree",
  columns: 1,
  levels: [
    { level: 1, name: "One end", adds: "The count at one end over the WHOLE total on the left, never a branch total." },
    { level: 2, name: "One first group", adds: "A first branch's count over the whole total." },
    { level: 3, name: "Two ends added", adds: "Add the same group's ends on both branches, then divide by the whole total." },
  ],

  draw(r, level) {
    const ctx = r.int(0, CONTEXTS.length - 1);
    return { ctx, tree: drawTree(r, ctx), kind: KINDS[level - 1], first: r.int(0, 1) as 0 | 1, second: r.int(0, 1) as 0 | 1 };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.kind !== KINDS[level - 1]) out.push("The question type belongs to another level.");
    if (!treeOk(v.tree)) out.push("Each pair of branches adds up to the number before it, and every end is at least 3.");
    if (v.tree.a === v.tree.b) out.push("The two first groups differ.");
    return out;
  },

  answer: (v) => over(top(v), v.tree.total),

  // A second way: the whole total as the sum of the four ends, the top as the total take away every other end, in
  // exact fractions written back over the whole total (never simplified).
  check(v) {
    const tr = v.tree;
    const ends = [[tr.a1, tr.a2], [tr.b1, tr.b2]];
    const total = ends.flat().reduce((x, y) => x + y, 0);
    const counted = ends.flatMap((row, i) => row.map((n, j) => ({ n, i, j })));
    const inside = (i: number, j: number) => (v.kind === "end" ? i === v.first && j === v.second : v.kind === "branch" ? i === v.first : j === v.second);
    const others = counted.filter((e) => !inside(e.i, e.j)).reduce((x, e) => x + e.n, 0);
    return overDenominator(add(frac(total - others, total), frac(0)), total);
  },

  key: (v) => `${ORDER.map((p) => v.tree[p]).join(",")}|${v.kind}|${v.first}${v.second}`, // the numbers only
  features: (v) => ({ kind: v.kind, first: v.kind === "ends" ? "both" : v.first, second: v.kind === "branch" ? "both" : v.second, context: v.ctx }),

  card(v) {
    const c = CONTEXTS[v.ctx], tr = v.tree;
    const e = event(v);
    return card([
      t(`${c.intro(tr.total)} One of them is picked at random. Work out the probability that this ${c.one} ${e.words}.`),
      frequencyTree(tr),
      working(10),
      answerLine(over(top(v), tr.total), "", keepTogether(`P(${e.label}) =`)),
    ]);
  },
};
