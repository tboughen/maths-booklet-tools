/**
 * NP4.02, NP4.03, NP4.04 and NP4.07 (Year 7, engine-first NP4, 19 Dec 2026). Card form and number text:
 * ./np4-helpers.ts.
 *
 * np4.02-equivalent       Equivalent fractions by common multiples: a new denominator, a missing top or bottom, the
 *                         one that is not equivalent (June 2018 1F Q4, June 2025 3F Q4), two fractions over their
 *                         lowest common denominator.
 * np4.03-simplify         Simplest form by cancelling common factors: a small common factor, a large one (Nov 2019 1F
 *                         Q4 {28/70}), a fraction cancelled only part of the way (find the mistake).
 * np4.04-mixed-improper   Mixed numbers and improper fractions, both ways, and a missing number.
 * np4.07-fraction-of      One quantity as a fraction of another (Nov 2021 2F Q10 "Write 17 as a fraction of 30",
 *                         June 2026 3F Q10, June 2022 3F Q12 "Write 60 metres as a fraction of 1000 metres"):
 *                         numbers, simplest form, different units, the rest of a group.
 *
 * Each answer is worked out two ways: with the highest common factor, and a second way that never uses it (trying each
 * denominator in turn, repeated division by primes, counting multiples, or wholes and parts separately).
 */
import type { Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { NAMES, ask, byHelp, card, checkA4Template, formOf, starterOf, frame, ft, gcd, helpOf, lcm, line, mixedText, SPACED, text, working } from "./np4-helpers";

/** The smallest-denominator fraction equal to top/bottom, found by trying each denominator in turn (no HCF). */
function bySearch(top: number, bottom: number): string {
  for (let d = 1; d <= bottom; d++) if ((top * d) % bottom === 0) return ft((top * d) / bottom, d);
  return ft(top, bottom);
}
/** Cancelling by primes, one at a time, as a pupil cancels in steps (the second way). */
function byPrimes(top: number, bottom: number): string {
  for (let p = 2; p <= Math.min(top, bottom); ) {
    if (top % p === 0 && bottom % p === 0) { top /= p; bottom /= p; } else p++;
  }
  return ft(top, bottom);
}
/** A proper fraction in its simplest form with a bottom from dMin to dMax, each such fraction as likely (so {1/2}
 * is not drawn every time the bottom is 2). */
function proper(r: Random, dMin: number, dMax: number): [number, number] {
  const all: [number, number][] = [];
  for (let d = dMin; d <= dMax; d++) for (let n = 1; n < d; n++) if (gcd(n, d) === 1) all.push([n, d]);
  return r.pick(all);
}

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.02-equivalent                                                                                            */

/**
 * a/b in its simplest form scaled by m. Level 1 asks for the top over b·m; level 2 gives a missing top or bottom;
 * level 3 lists equivalent fractions and one that is not (`wrong`); level 4 two fractions a/b and c/e over their
 * lowest common denominator.
 */
export type EquivV = { level: number; a: number; b: number; m: number; missing: "top" | "bottom"; list: [number, number][]; wrong: number; c: number; e: number };

/** The fraction a pupil who adds the same number to top and bottom thinks is equivalent (1/4 -> 3/6). */
function addedFraction(r: Random, a: number, b: number): [number, number] {
  const k = r.int(1, 4);
  return [a + k, b + k];
}

export const equivalent: QuestionFamily<EquivV> = {
  id: "np4.02-equivalent",
  version: 1,
  objective: "NP4.02",
  title: "Equivalent fractions",
  starterForm: true,
  levels: [
    { level: 1, name: "A new denominator", adds: "Write {2/3} with denominator 12: multiply the top and the bottom by the same number." },
    { level: 2, name: "A missing top or bottom", adds: "{3/5} = {12/?}: find the multiplier from the numbers given, top or bottom." },
    { level: 3, name: "The one that is not equivalent", adds: "Four or five fractions, all but one equivalent to {1/4}; the odd one out adds the same number to top and bottom." },
    { level: 4, name: "A common denominator", adds: "Write {2/3} and {3/4} with the same denominator: the lowest common multiple of 3 and 4." },
  ],
  draw(r, level) {
    const base = { list: [] as [number, number][], wrong: -1, c: 0, e: 0, missing: "top" as const };
    if (level === 4) {
      const [a, b] = proper(r, 2, 10), [c, e] = proper(r, 2, 10);
      return { ...base, level, a, b, m: 1, c, e };
    }
    const [a, b] = proper(r, 2, level === 3 ? 6 : 10);
    if (level === 3) {
      const count = r.pick([4, 5]);
      const ms = r.shuffle([2, 3, 4, 5, 6, 7, 8, 10]).slice(0, count - 1);
      const list: [number, number][] = ms.map((m) => [a * m, b * m]);
      const wrong = r.int(0, count - 1);
      list.splice(wrong, 0, addedFraction(r, a, b));
      return { ...base, level, a, b, m: 1, list, wrong };
    }
    return { ...base, level, a, b, m: r.int(2, level === 1 ? 6 : 9), missing: level === 2 && r.chance(0.5) ? "bottom" : "top" };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.a < 1 || v.a >= v.b || gcd(v.a, v.b) !== 1) out.push("A proper fraction in its simplest form.");
    if (level <= 2 && v.b * v.m > 60) out.push("The new denominator is at most 60.");
    if (level === 3) {
      const [x, y] = v.list[v.wrong] ?? [0, 0];
      if (x * v.b === y * v.a) out.push("The odd one out is not equivalent.");
      if (new Set(v.list.map(([p, q]) => `${p}/${q}`)).size !== v.list.length) out.push("Different fractions.");
      if (v.list.some(([p, q]) => q > 60 || p >= q)) out.push("Proper fractions with bottoms up to 60.");
    }
    if (level === 4) {
      if (gcd(v.c, v.e) !== 1 || v.c >= v.e) out.push("A proper fraction in its simplest form.");
      if (v.b === v.e) out.push("Different denominators.");
      if (v.b % v.e === 0 || v.e % v.b === 0) out.push("Neither denominator is a multiple of the other (a multiple is level 1's skill).");
      if (lcm(v.b, v.e) > 40) out.push("The lowest common multiple is at most 40.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 1) return ft(v.a * v.m, v.b * v.m);
    if (v.level === 2) return String(v.missing === "top" ? v.a * v.m : v.b * v.m);
    if (v.level === 3) return ft(...v.list[v.wrong]);
    const L = lcm(v.b, v.e);
    return `${ft((v.a * L) / v.b, L)} and ${ft((v.c * L) / v.e, L)}`;
  },
  // Second way: cross-multiplying to test equivalence, and counting up the multiples for a common denominator.
  check(v) {
    if (v.level === 1 || v.level === 2) {
      const bottom = v.b * v.m;
      // The top that makes top × b = a × bottom (cross-multiplying), found by trying each top.
      let top = 0;
      while (top * v.b !== v.a * bottom && top <= bottom) top++;
      return v.level === 1 ? ft(top, bottom) : String(v.missing === "top" ? top : bottom);
    }
    if (v.level === 3) {
      const odd = v.list.filter(([p, q]) => p * v.b !== q * v.a);
      return odd.length === 1 ? ft(...odd[0]) : "none";
    }
    let L = v.b;
    while (L % v.e !== 0) L += v.b;
    const t1 = (v.a * L) / v.b, t2 = (v.c * L) / v.e;
    return `${ft(t1, L)} and ${ft(t2, L)}`;
  },
  key: (v) => (v.level === 3 ? `3|${v.a}/${v.b}|${v.list.map(([p, q]) => `${p}/${q}`).join(",")}` : v.level === 4 ? `4|${v.a}/${v.b}|${v.c}/${v.e}` : `${v.level}|${v.a}/${v.b}|${v.m}|${v.missing}`),
  features: (v): Features =>
    v.level === 4 ? { lcd: lcm(v.b, v.e) === v.b * v.e ? "product" : "smaller" } : v.level === 3 ? { count: v.list.length } : v.level === 2 ? { missing: v.missing } : { multiplier: v.m },
  card(v, template) {
    const help = helpOf(template);
    const f = ft(v.a, v.b);
    if (v.level === 1) {
      const B = v.b * v.m;
      return card([
        ...(formOf(template) === "part" ? [text(`${f} with denominator ${B}`)] : [text(`Write ${f} as a fraction with denominator ${B}.`)]),
        ...byHelp(help, [line(String(v.m), `${B} ÷ ${v.b} =`), text("Multiply the top and the bottom by this number.")], [text("Multiply the top and the bottom by the same number.")]),
        line(this.answer(v)),
      ]);
    }
    if (v.level === 2) {
      const top = v.a * v.m, bottom = v.b * v.m;
      const sum = v.missing === "top" ? `${f} = {?/${bottom}}` : `${f} = {${top}/?}`;
      return card([
        ...ask(template, "Find the missing number."),
        text(sum),
        ...byHelp(help, [line(String(v.m), v.missing === "top" ? `${bottom} ÷ ${v.b} =` : `${top} ÷ ${v.a} =`)], [text("Find what the top or the bottom was multiplied by.")]),
        line(this.answer(v)),
      ]);
    }
    if (v.level === 3) {
      return card([
        ...(starterOf(template) ? [] : [text("Here are some fractions.")]),
        text(v.list.map(([p, q]) => ft(p, q)).join(SPACED)),
        text(`Which one of these fractions is **not** equivalent to ${f}?`),
        ...byHelp(help, [text(`Multiply the top and the bottom of ${f} by 2, by 3, by 4 ... Which fraction do you never make?`)], [text("Multiply or divide the top and the bottom by the same number.")]),
        line(this.answer(v)),
      ]);
    }
    const g = ft(v.c, v.e), L = lcm(v.b, v.e);
    const starter = starterOf(template);
    return card([
      text(starter ? `Write ${f} and ${g} with their lowest common denominator.` : `Write ${f} and ${g} as fractions with the same denominator. Use the lowest denominator you can.`),
      ...byHelp(help, [text(`Find the lowest common multiple of ${v.b} and ${v.e}.`), line(String(L), "LCM =")], [text(`List the multiples of ${v.b} and of ${v.e}.`)]),
      ...(starter ? [] : [working(10)]),
      frame("", [{ answer: ft((v.a * L) / v.b, L) }, { before: "and", answer: ft((v.c * L) / v.e, L) }]),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.03-simplify                                                                                              */

/** top/bottom = (a·h)/(b·h); level 3: a pupil cancelled by `part` only (a factor of h). */
export type SimplifyV = { level: number; a: number; b: number; h: number; part: number; who: number };
export const simplify: QuestionFamily<SimplifyV> = {
  id: "np4.03-simplify",
  version: 1,
  objective: "NP4.03",
  title: "Simplify a fraction",
  levels: [
    { level: 1, name: "One small common factor", adds: "Top and bottom share 2, 3 or 5 once: {6/15} = {2/5}." },
    { level: 2, name: "A large common factor", adds: "The highest common factor is 6 to 25: {28/70} = {2/5}, in one step or several." },
    { level: 3, name: "Not fully simplified", adds: "A pupil cancelled only part of the way ({12/18} = {6/9}): finish it." },
  ],
  draw(r, level) {
    const [a, b] = proper(r, 2, level === 1 ? 9 : 12);
    const who = r.int(0, NAMES.length - 1);
    if (level === 1) return { level, a, b, h: r.pick([2, 3, 5]), part: 1, who };
    if (level === 2) return { level, a, b, h: r.int(6, 25), part: 1, who };
    const h = r.pick([4, 6, 8, 9, 10, 12, 15, 18, 20]);
    const parts = [2, 3, 4, 5, 6].filter((p) => h % p === 0 && p !== h);
    return { level, a, b, h, part: r.pick(parts), who };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.a < 1 || v.a >= v.b || gcd(v.a, v.b) !== 1) out.push("Its simplest form is a proper fraction.");
    if (v.b * v.h > 100) out.push("The bottom is at most 100.");
    if (level === 3 && (v.h % v.part !== 0 || v.part === v.h || v.part < 2)) out.push("The pupil cancelled by a factor of the HCF only.");
    return out;
  },
  answer: (v) => { const t = v.a * v.h, b = v.b * v.h, g = gcd(t, b); return ft(t / g, b / g); },
  check: (v) => byPrimes(v.a * v.h, v.b * v.h),
  key: (v) => `${v.level}|${v.a * v.h}/${v.b * v.h}|${v.part}`,
  features: (v): Features => ({ hcf: v.h <= 5 ? "small" : v.h <= 12 ? "medium" : "large", ...(v.level === 3 ? { name: NAMES[v.who] } : {}) }),
  card(v, template) {
    const help = helpOf(template);
    const f = ft(v.a * v.h, v.b * v.h);
    const full = [line(String(v.h), `HCF of ${v.a * v.h} and ${v.b * v.h}:`), text("Divide the top and the bottom by it.")];
    const frameHelp = [text("Divide the top and the bottom by a common factor until no factor is left.")];
    if (v.level === 3) {
      const name = NAMES[v.who];
      const half = ft((v.a * v.h) / v.part, (v.b * v.h) / v.part);
      return card([
        text(`${name} says that ${f} in its simplest form is ${half}.`),
        text(`${name} is wrong. Write ${f} in its simplest form.`),
        ...byHelp(help, [line(String(v.h / v.part), `${half}: a common factor left is`)], frameHelp),
        line(this.answer(v)),
      ]);
    }
    return card([
      ...(formOf(template) === "part" ? [text(f)] : [text(`Write the fraction ${f} in its simplest form.`)]),
      ...byHelp(help, full, frameHelp),
      line(this.answer(v)),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.04-mixed-improper                                                                                        */

/** The mixed number w n/d (n/d in its simplest form). Level 4 hides `hide` of w, n or the improper top. */
export type MixedV = { level: number; w: number; n: number; d: number; hide: "whole" | "top" | "improper" };
const improperTop = (v: MixedV) => v.w * v.d + v.n;

export const mixedImproper: QuestionFamily<MixedV> = {
  id: "np4.04-mixed-improper",
  version: 1,
  objective: "NP4.04",
  title: "Mixed numbers and improper fractions",
  levels: [
    { level: 1, name: "Mixed to improper", adds: "Write 2{3/4} as an improper fraction: wholes times the bottom, add the top." },
    { level: 2, name: "Improper to mixed", adds: "Write {17/5} as a mixed number: how many whole ones, and what is left." },
    { level: 3, name: "Bigger numbers", adds: "Both ways with whole parts up to 12 and bottoms up to 12." },
    { level: 4, name: "A missing number", adds: "3{?/4} = {15/4}, ?{2/5} = {17/5} or 4{1/3} = {?/3}: work out the one number missing." },
  ],
  draw(r, level) {
    const d = r.int(2, level >= 3 ? 12 : 8);
    const w = r.int(1, level === 3 ? 12 : level === 4 ? 9 : 5);
    const n = r.int(1, d - 1);
    const hide = level === 3 ? (r.chance(0.5) ? "improper" : "whole") : level === 4 ? r.pick(["whole", "top", "improper", "improper"] as const) : level === 1 ? "improper" : "whole";
    return { level, w, n, d, hide };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.n < 1 || v.n >= v.d || gcd(v.n, v.d) !== 1) out.push("The fraction part is proper and in its simplest form.");
    if (level === 3 && v.w * v.d < 30) out.push("Bigger numbers at level 3: the improper top is at least 30.");
    if (improperTop(v) > 150) out.push("The improper top is at most 150.");
    return out;
  },
  answer(v) {
    if (v.level === 4) return String(v.hide === "whole" ? v.w : v.hide === "top" ? v.n : improperTop(v));
    return v.hide === "improper" ? ft(improperTop(v), v.d) : mixedText(improperTop(v), v.d);
  },
  // Second way: count in the bottom's steps (one whole is d parts), never multiplying, and for a mixed number take
  // away whole ones one at a time.
  check(v) {
    let top = v.n;
    for (let i = 0; i < v.w; i++) top += v.d;
    let w = 0, left = top;
    while (left >= v.d) { left -= v.d; w++; }
    if (v.level === 4) return String(v.hide === "whole" ? w : v.hide === "top" ? left : top);
    return v.hide === "improper" ? `{${top}/${v.d}}` : `${w}{${left}/${v.d}}`;
  },
  key: (v) => `${v.level}|${v.w} ${v.n}/${v.d}|${v.hide}`,
  features: (v): Features => ({ way: v.hide === "improper" ? "to improper" : v.hide === "whole" ? "to mixed" : "top", bottom: v.d <= 5 ? "up to 5" : "6 to 12" }),
  card(v, template) {
    const help = helpOf(template);
    const mixed = `${v.w}{${v.n}/${v.d}}`, imp = ft(improperTop(v), v.d);
    if (v.level === 4) {
      const sum = v.hide === "whole" ? `?{${v.n}/${v.d}} = ${imp}` : v.hide === "top" ? `${v.w}{?/${v.d}} = ${imp}` : `${mixed} = {?/${v.d}}`;
      return card([
        ...ask(template, "Find the missing number."),
        text(sum),
        ...byHelp(help, [text(`One whole is {${v.d}/${v.d}}.`)], [text("Wholes times the bottom, add the top.")]),
        line(this.answer(v)),
      ]);
    }
    if (v.hide === "improper") {
      return card([
        ...(formOf(template) === "part" ? [text(mixed)] : [text(`Write ${mixed} as an improper fraction.`)]),
        ...byHelp(help, [line(String(v.w * v.d), `${v.w} × ${v.d} =`), text(`Add the top, ${v.n}, and keep the bottom.`)], [text("Wholes times the bottom, add the top.")]),
        line(this.answer(v)),
      ]);
    }
    return card([
      ...(formOf(template) === "part" ? [text(imp)] : [text(`Write ${imp} as a mixed number.`)]),
      ...byHelp(help, [frame(`${improperTop(v)} ÷ ${v.d} =`, [{ answer: String(v.w) }, { before: "remainder", answer: String(v.n) }])], [text(`How many ${v.d}s go into ${improperTop(v)}? The remainder is the top.`)]),
      line(this.answer(v)),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np4.07-fraction-of                                                                                           */

/** Level 3 units: the part's unit, the whole's unit and how many of the part's unit make one of the whole's. */
const UNITS = [
  { part: "minutes", whole: "hour", wholes: "hours", per: 60 },
  { part: "cm", whole: "metre", wholes: "metres", per: 100 },
  { part: "pence", whole: "pound", wholes: "pounds", per: 100 },
  { part: "grams", whole: "kilogram", wholes: "kilograms", per: 1000 },
  { part: "mm", whole: "centimetre", wholes: "centimetres", per: 10 },
  { part: "hours", whole: "day", wholes: "days", per: 24 },
] as const;
/** Level 2's same units (June 2022 3F Q12). */
const SAME = ["metres", "grams", "litres", "minutes", "pupils", "cm"] as const;
/**
 * Level 4: a group of `min` to `max`, `part` of them one kind (a share from `lo` to `hi` of the group, so the numbers are
 * believable: a class of 20 to 32 with roughly a third to two thirds boys (0.3 to 0.7); boxes of chocolates in the sizes shops sell; sign-off
 * review 19 Dec 2026); the question asks for the rest.
 */
const GROUPS = [
  { intro: (t: number) => `There are ${t} pupils in a class.`, part: (p: number) => `${p} of the pupils are boys.`, ask: "What fraction of the pupils are girls?", min: 20, max: 32, lo: 0.3, hi: 0.7 },
  { intro: (t: number) => `There are ${t} cars in a car park.`, part: (p: number) => `${p} of the cars are red.`, ask: "What fraction of the cars are not red?", min: 20, max: 60, lo: 0.1, hi: 0.4 },
  { intro: (t: number) => `A bag holds ${t} counters.`, part: (p: number) => `${p} of the counters are blue.`, ask: "What fraction of the counters are not blue?", min: 12, max: 40, lo: 0.2, hi: 0.8 },
  { intro: (t: number) => `A box holds ${t} chocolates.`, part: (p: number) => `${p} of the chocolates have been eaten.`, ask: "What fraction of the chocolates are left?", min: 12, max: 36, lo: 0.2, hi: 0.8, sizes: [12, 15, 16, 18, 20, 24, 30, 36] },
  { intro: (t: number) => `A team played ${t} matches.`, part: (p: number) => `They won ${p} of the matches.`, ask: "What fraction of the matches did they not win?", min: 12, max: 40, lo: 0.25, hi: 0.75 },
] as const;
const partRange = (ctx: number, q: number): [number, number] => [Math.ceil(GROUPS[ctx].lo * q), Math.floor(GROUPS[ctx].hi * q)];

/** p as a fraction of q (level 3: q in the whole's unit, `wholes` of them; level 4: the rest of a group). */
export type FractionOfV = { level: number; p: number; q: number; ctx: number; wholes: number };
/** The fraction's top and bottom in the same unit, before cancelling. */
const parts = (v: FractionOfV): [number, number] =>
  v.level === 3 ? [v.p, v.wholes * UNITS[v.ctx].per] : v.level === 4 ? [v.q - v.p, v.q] : [v.p, v.q];

export const fractionOf: QuestionFamily<FractionOfV> = {
  id: "np4.07-fraction-of",
  version: 1,
  objective: "NP4.07",
  title: "One quantity as a fraction of another",
  starterForm: true,
  levels: [
    { level: 1, name: "Numbers", adds: "Write 17 as a fraction of 30 (totals 10 to 60): the first number on top, nothing cancels." },
    { level: 2, name: "In its simplest form", adds: "Write 60 metres as a fraction of 1000 metres, then cancel." },
    { level: 3, name: "Different units", adds: "Write 45 minutes as a fraction of 2 hours: change to the same unit first." },
    { level: 4, name: "The rest of a group", adds: "30 pupils, 12 boys: what fraction are girls? Work out the part first, then simplify." },
  ],
  draw(r, level) {
    if (level === 1) { const q = r.int(10, 60); return { level, p: r.int(2, q - 1), q, ctx: 0, wholes: 1 }; }
    if (level === 2) {
      const ctx = r.int(0, SAME.length - 1);
      const q = r.pick([12, 15, 18, 20, 24, 30, 36, 40, 45, 48, 50, 60, 80, 100, 120, 200, 250, 300, 400, 500, 1000]);
      return { level, p: r.int(1, q - 1), q, ctx, wholes: 1 };
    }
    if (level === 3) {
      const ctx = r.int(0, UNITS.length - 1), u = UNITS[ctx];
      const wholes = r.chance(0.6) ? 1 : r.int(2, 3);
      const step = u.per === 1000 ? 50 : u.per === 100 ? 5 : u.per === 60 ? 5 : 1;
      return { level, p: step * r.int(1, (wholes * u.per) / step - 1), q: 0, ctx, wholes };
    }
    const ctx = r.int(0, GROUPS.length - 1);
    const g = GROUPS[ctx] as { min: number; max: number; sizes?: readonly number[] };
    const q = g.sizes ? r.pick(g.sizes) : r.int(g.min, g.max), [lo, hi] = partRange(ctx, q);
    return { level, p: r.int(lo, hi), q, ctx, wholes: 1 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const [t, b] = parts(v);
    if (t < 1 || t >= b) out.push("A part of the whole.");
    if (level === 1 && gcd(t, b) !== 1) out.push("Level 1 fractions need no cancelling.");
    if (level >= 2 && gcd(t, b) === 1) out.push("The fraction cancels.");
    if (level >= 2 && b / gcd(t, b) > 50) out.push("The simplest form's bottom is at most 50.");
    if (level === 2 && SAME[v.ctx] === "pupils" && v.q > 60) out.push("A class or year group of at most 60 pupils.");
    if (level === 4 && v.p * 2 === v.q) out.push("Not exactly half: the rest equals the part.");
    if (level === 4) {
      const g = GROUPS[v.ctx], [lo, hi] = partRange(v.ctx, v.q);
      const sizes = (g as { sizes?: readonly number[] }).sizes;
      if (v.q < g.min || v.q > g.max || (sizes && !sizes.includes(v.q)) || v.p < lo || v.p > hi) out.push("A believable group: its size and the part's share in the context's range.");
    }
    return out;
  },
  answer: (v) => { const [t, b] = parts(v); return ft(t / gcd(t, b), b / gcd(t, b)); },
  check: (v) => { const [t, b] = parts(v); return bySearch(t, b); },
  key: (v) => `${v.level}|${v.p}|${v.q}|${v.ctx}|${v.wholes}`,
  features: (v): Features =>
    v.level === 3 ? { unit: UNITS[v.ctx].part, wholes: v.wholes === 1 ? "one" : "more" } : v.level === 4 ? { context: v.ctx } : v.level === 2 ? { unit: SAME[v.ctx] } : { size: v.q <= 20 ? "small" : "large" },
  card(v, template) {
    const help = helpOf(template);
    const [t, b] = parts(v);
    const simplestLine = text("Give your answer in its simplest form.");
    const fullTop = (top: string, bottom: string) => line(ft(t, b), `${top} out of ${bottom}:`);
    if (v.level === 1) {
      return card([text(`Write ${v.p} as a fraction of ${v.q}.`), ...byHelp(help, [text("The first number goes on top.")], []), line(this.answer(v))]);
    }
    if (v.level === 2) {
      const u = SAME[v.ctx];
      return card([
        text(u === "pupils" ? `Write ${v.p} pupils as a fraction of ${v.q} pupils.` : `Write ${v.p} ${u} as a fraction of ${v.q} ${u}.`),
        simplestLine,
        ...byHelp(help, [fullTop(String(v.p), String(v.q)), text("Divide the top and the bottom by a common factor.")], [text("Write the fraction, then cancel common factors.")]),
        line(this.answer(v)),
      ]);
    }
    if (v.level === 3) {
      const u = UNITS[v.ctx];
      const whole = v.wholes === 1 ? `1 ${u.whole}` : `${v.wholes} ${u.wholes}`;
      return card([
        text(`Write ${v.p} ${u.part} as a fraction of ${whole}.`),
        simplestLine,
        ...byHelp(help, [line(String(b), `${whole} =`, u.part), text("Write the fraction, then cancel.")], [text(`Change ${whole} into ${u.part} first.`)]),
        line(this.answer(v)),
      ]);
    }
    const g = GROUPS[v.ctx];
    const starter = starterOf(template);
    return card([
      text(`${g.intro(v.q)} ${g.part(v.p)}`),
      text(starter ? `${g.ask} Give it in its simplest form.` : g.ask),
      ...(starter ? [] : [simplestLine]),
      ...byHelp(help, [line(String(v.q - v.p), `${v.q} − ${v.p} =`), text("Write the fraction, then cancel.")], [text("Work out how many first.")]),
      ...(starter ? [] : [working(8)]),
      line(this.answer(v)),
    ]);
  },
  checkTemplate: checkA4Template,
};

export const NP4_FRACTIONS = [equivalent, simplify, mixedImproper, fractionOf] as unknown as QuestionFamily<never>[];
