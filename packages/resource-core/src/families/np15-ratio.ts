/**
 * NP15 families for ratio (Year 9, taught from 3 February 2027). Method: ratio tables (two headed columns, the
 * multiplier or divisor beside the arrow) for mixing; answer lines for combining ratios and for fractions.
 *
 * - np15.06-mixing (NP15.06): paint, drinks, mortar and plant food mixed in a ratio: the other amount from one part,
 *   one amount from the total, the greatest amount that can be made from two amounts (NOV 2018 1F Q15: 5 parts orange
 *   juice to 2 parts lemonade, 300 ml and 200 ml), and how much more of one to add to change the ratio (MOCK SET 06 1F
 *   Q18, NOV 2019 2F Q23 "changing a ratio").
 * - np15.07-combine-ratios (NP15.07): a : b and b : c into a : b : c (one ratio scaled, then both scaled to the
 *   lowest common multiple of b), then an amount (JUN 2018 1F Q20: houses : flats 7 : 4, flats : bungalows 8 : 5,
 *   50 bungalows; MOCK SET 08 3F Q19: cars : vans 7 : 4, vans : lorries 3 : 2, 205 in all) or a fraction of the whole
 *   (JUN 2017 1H Q14).
 * - np15.10-fraction-ratio (NP15.10): a ratio as a fraction of the whole and back (JUN 2018 1F Q17: 1/4 contain nuts,
 *   the ratio in the form 1 : n; JUN 2017 3F Q5), a fraction then the rest in a ratio, and linked shares as a fraction
 *   (NOV 2020 2F Q19: Linda gets three times as much as Rytis and half as much as Adam).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { add, compare, div, mul, sub, type Fraction } from "../engine/fraction";
import { cap, cell, checkTemplate, dec, F, gcd, h, isShort, lcm, line, np15Card, PEOPLE, ratio, ratioAnswer, stacked, step, sum, t, table } from "./np15-helpers";

/* ------------------------------------------------------------------------------------------------------------ */
/* np15.06-mixing                                                                                               */
/* ------------------------------------------------------------------------------------------------------------ */

// [what is made, first part, second part, table headings, unit, the ratio's parts: first from .. to, second from .. to]
type Mix = { made: string; a: string; b: string; ha: string; hb: string; unit: "ml" | "g" | "kg"; a1: number; a2: number; b1: number; b2: number; verb: string };
export const MIXES: readonly Mix[] = [
  { made: "green paint", a: "blue paint", b: "yellow paint", ha: "Blue", hb: "Yellow", unit: "ml", a1: 1, a2: 7, b1: 1, b2: 7, verb: "To make green paint, {n} mixes blue paint and yellow paint in the ratio {r}." },
  { made: "pink paint", a: "red paint", b: "white paint", ha: "Red", hb: "White", unit: "ml", a1: 1, a2: 4, b1: 2, b2: 9, verb: "To make pink paint, {n} mixes red paint and white paint in the ratio {r}." },
  { made: "orange drink", a: "orange squash", b: "water", ha: "Squash", hb: "Water", unit: "ml", a1: 1, a2: 2, b1: 3, b2: 9, verb: "{n} makes orange drink by mixing orange squash and water in the ratio {r}." },
  { made: "fizzy drink", a: "orange juice", b: "lemonade", ha: "Juice", hb: "Lemonade", unit: "ml", a1: 2, a2: 7, b1: 1, b2: 5, verb: "{n} makes a fizzy drink by mixing orange juice and lemonade in the ratio {r}." },
  { made: "mortar", a: "cement", b: "sand", ha: "Cement", hb: "Sand", unit: "kg", a1: 1, a2: 2, b1: 3, b2: 7, verb: "{n} makes mortar by mixing cement and sand in the ratio {r} by mass." },
  { made: "plant food", a: "liquid feed", b: "water", ha: "Feed", hb: "Water", unit: "ml", a1: 1, a2: 1, b1: 10, b2: 25, verb: "{n} makes plant food by mixing liquid feed and water in the ratio {r}." },
];
const MIX_MODES = ["part", "total", "most", "change"] as const;

export type MixValues = {
  mode: (typeof MIX_MODES)[number];
  mix: number; who: number;
  /** the ratio first : second */
  ra: number; rb: number;
  /** part: the amount given, of the first (askB) or the second; total: the total; most: amounts of the first and second */
  x: number; y: number;
  askB: boolean;
  /** change: the new ratio first : second (one part changes) */
  na: number; nb: number;
};
const mixUnit = (m: Mix) => m.unit;
/** The greatest amount from x of the first and y of the second, by how many lots of the ratio each allows. */
const most = (v: MixValues) => {
  const lots = compare(F(v.x, v.ra), F(v.y, v.rb)) < 0 ? F(v.x, v.ra) : F(v.y, v.rb);
  return mul(lots, F(v.ra + v.rb));
};
/** Change: how much of the first (or second) to add so the amounts are in the new ratio. */
const toAdd = (v: MixValues): { which: "a" | "b"; amount: Fraction } => {
  // The amounts now are x and y (in the ratio ra : rb). One of them stays.
  const keepB = F(v.y * v.na, v.nb), keepA = F(v.x * v.nb, v.na);
  if (compare(keepB, F(v.x)) > 0) return { which: "a", amount: sub(keepB, F(v.x)) };
  return { which: "b", amount: sub(keepA, F(v.y)) };
};

export const mixing: QuestionFamily<MixValues> = {
  id: "np15.06-mixing",
  version: 1,
  objective: "NP15.06",
  title: "Mixing in a ratio",
  starterForm: true,
  levels: [
    { level: 1, name: "One amount given", adds: "Ratio table: the ratio is the first row, then scale to the amount given to find the other amount." },
    { level: 2, name: "The total given", adds: "The parts add to the total: scale the total to 1 part, then to the amount asked." },
    { level: 3, name: "The greatest amount", adds: "Two amounts: which runs out first? Scale from that one, then add both amounts." },
    { level: 4, name: "Change the mix", adds: "The ratio changes: keep the amount that stays, scale it to the new ratio, then take away what is there already." },
  ],

  draw(r, level) {
    const mode = MIX_MODES[level - 1];
    const mix = r.int(0, MIXES.length - 1), m = MIXES[mix];
    const ra = r.int(m.a1, m.a2), rb = r.int(m.b1, m.b2);
    const base = { mode, mix, who: r.int(0, PEOPLE.length - 1), ra, rb, askB: r.chance(0.5), na: 0, nb: 0 };
    const unit = m.unit === "kg" ? 1 : r.pick([5, 10, 25, 50]);
    if (mode === "part") return { ...base, x: (base.askB ? ra : rb) * unit * r.int(2, 30), y: 0 };
    if (mode === "total") return { ...base, x: (ra + rb) * unit * r.int(2, 30), y: 0 };
    if (mode === "most") {
      // Believable amounts, roughly in the ratio: a full mix needs ra × c and rb × c; the scarce one is ra × w (or
      // rb × w), w from half to nine tenths of c; the other is enough for the full mix, sometimes a little more.
      const big = Math.max(ra, rb), most2 = m.unit === "kg" ? 60 : 3000, stepC = m.unit === "kg" ? 1 : 10, stepW = m.unit === "kg" ? 1 : 5;
      const cHi = Math.floor(most2 / big / stepC), cLo = Math.min(cHi, Math.ceil((m.unit === "kg" ? 3 : 20) / stepC));
      const c = stepC * r.int(cLo, cHi);
      const wLo = Math.ceil((0.5 * c) / stepW), wHi = Math.floor((0.9 * c) / stepW);
      if (wHi < wLo) return null;
      const w = stepW * r.int(wLo, wHi), extra = m.unit === "kg" ? r.pick([0, 0, 1, 2]) : r.pick([0, 0, 10, 20, 50]);
      return r.chance(0.5) ? { ...base, x: ra * w, y: rb * c + extra } : { ...base, x: ra * c + extra, y: rb * w };
    }
    const k = unit * r.int(2, 20);
    const strongerA = r.chance(0.5);
    return { ...base, x: ra * k, y: rb * k, na: strongerA ? ra + r.int(1, 2) : ra, nb: strongerA ? rb : rb + r.int(1, 3) };
  },

  problems(v, level) {
    const out: string[] = [];
    const m = MIXES[v.mix];
    if (v.mode !== MIX_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (v.ra < m.a1 || v.ra > m.a2 || v.rb < m.b1 || v.rb > m.b2) out.push("The ratio is believable for the mixture.");
    if (gcd(v.ra, v.rb) !== 1) out.push("The ratio is in its simplest form.");
    if (v.ra === v.rb) out.push("The two parts differ.");
    const most2 = m.unit === "kg" ? 60 : 3000;
    if (v.mode === "part") {
      const ans = mul(F(v.x), v.askB ? F(v.rb, v.ra) : F(v.ra, v.rb));
      if (ans.d !== 1) out.push("The amount asked is whole.");
      if (v.x > most2 || compare(ans, F(most2)) > 0) out.push("Amounts are believable (3 litres or 60 kg at most).");
      if (v.x === (v.askB ? v.ra : v.rb)) out.push("The amount given is not the ratio itself.");
    }
    if (v.mode === "total") {
      if (v.x > most2 * 1.5 || v.x < 2 * (v.ra + v.rb)) out.push("The total is believable.");
      if ((v.x / (v.ra + v.rb)) % 1) out.push("One part is whole.");
    }
    if (v.mode === "most") {
      const g = most(v);
      if (!isShort(g, 0)) out.push("The greatest amount is whole.");
      if (v.x === v.y) out.push("The two amounts differ.");
      // Not just the amounts added: one of them must be left over, and not the ratio's own numbers.
      if (compare(F(v.x, v.ra), F(v.y, v.rb)) === 0) out.push("One ingredient runs out first.");
      if (v.x > most2 || v.y > most2) out.push("Amounts are believable.");
      const usedOther = compare(F(v.x, v.ra), F(v.y, v.rb)) < 0 ? F(v.x * v.rb, v.ra) : F(v.y * v.ra, v.rb);
      if (usedOther.d !== 1) out.push("The amount used of the other is whole.");
      // The common wrong answer (adding both amounts) must differ clearly.
      if (compare(g, F(0.9 * (v.x + v.y))) > 0) out.push("Adding both amounts is clearly wrong.");
      // Believable (sign-off round 1): the amounts are roughly in the ratio, never 185 ml of feed with 15 ml of water.
      const lotsA = v.x / v.ra, lotsB = v.y / v.rb;
      if (Math.min(lotsA, lotsB) < 0.5 * Math.max(lotsA, lotsB)) out.push("The scarce amount is at least half of what the other needs.");
      if ((v.ra < v.rb && v.x >= v.y) || (v.ra > v.rb && v.x <= v.y)) out.push("There is more of the ingredient with more parts in the ratio (never more concentrate than water).");
      const least = m.unit === "kg" ? 2 : 20;
      if (Math.min(v.x, v.y) < least || compare(g, F(m.unit === "kg" ? 8 : 200)) < 0) out.push("Amounts are sensible quantities (at least 20 ml or 2 kg, at least 200 ml or 8 kg made).");
      if (m.unit !== "kg" && (v.x % 5 || v.y % 5)) out.push("Amounts in ml are multiples of 5.");
    }
    if (v.mode === "change") {
      if (gcd(v.na, v.nb) !== 1) out.push("The new ratio is in its simplest form.");
      if (v.na * v.rb === v.nb * v.ra) out.push("The ratio changes.");
      const { amount } = toAdd(v);
      if (amount.d !== 1 || amount.n <= 0) out.push("The amount to add is whole.");
      if (v.x + v.y > most2) out.push("Amounts are believable.");
    }
    return out;
  },

  answer(v) {
    const u = mixUnit(MIXES[v.mix]);
    if (v.mode === "part") return `${dec(mul(F(v.x), v.askB ? F(v.rb, v.ra) : F(v.ra, v.rb)))} ${u}`;
    if (v.mode === "total") return `${dec(mul(F(v.x), F(v.askB ? v.rb : v.ra, v.ra + v.rb)))} ${u}`;
    if (v.mode === "most") return `${dec(most(v))} ${u}`;
    const a = toAdd(v);
    return `${dec(a.amount)} ${u} of ${a.which === "a" ? MIXES[v.mix].a : MIXES[v.mix].b}`;
  },

  // A second way: through 1 part (amount ÷ its parts, × the other's parts); most by trying each ingredient as the one
  // used up; change by the fraction the kept amount must be of the new mixture.
  check(v) {
    const u = mixUnit(MIXES[v.mix]);
    if (v.mode === "part") { const one = div(F(v.x), F(v.askB ? v.ra : v.rb)); return `${dec(mul(one, F(v.askB ? v.rb : v.ra)))} ${u}`; }
    if (v.mode === "total") { const one = div(F(v.x), F(v.ra + v.rb)); return `${dec(mul(one, F(v.askB ? v.rb : v.ra)))} ${u}`; }
    if (v.mode === "most") {
      const fromA = { a: F(v.x), b: F(v.x * v.rb, v.ra) }, fromB = { a: F(v.y * v.ra, v.rb), b: F(v.y) };
      const ok = compare(fromA.b, F(v.y)) <= 0 ? fromA : fromB;
      return `${dec(add(ok.a, ok.b))} ${u}`;
    }
    // The kept amount is nb / (na + nb) (or na / ...) of the new whole.
    const newWholeFromB = div(F(v.y), F(v.nb, v.na + v.nb)), newWholeFromA = div(F(v.x), F(v.na, v.na + v.nb));
    const whole = compare(newWholeFromB, newWholeFromA) > 0 ? newWholeFromB : newWholeFromA;
    const extra = sub(whole, F(v.x + v.y));
    const which = compare(newWholeFromB, newWholeFromA) > 0 ? MIXES[v.mix].a : MIXES[v.mix].b;
    return `${dec(extra)} ${u} of ${which}`;
  },

  key: (v) => `${v.mode}|${v.ra}:${v.rb}|${v.x}|${v.y}|${v.askB}|${v.na}:${v.nb}|${MIXES[v.mix].unit}`,
  features: (v): Features => ({ mix: MIXES[v.mix].made, ...(v.mode === "part" || v.mode === "total" ? { ask: v.askB ? "second" : "first" } : v.mode === "change" ? { add: toAdd(v).which === "a" ? "first" : "second" } : {}) }),

  card(v, template) {
    const m = MIXES[v.mix], u = m.unit, n = PEOPLE[v.who][0];
    const intro = m.verb.replace("{n}", n).replace("{r}", ratio([v.ra, v.rb]));
    const amt = (x: Fraction | number) => `${dec(typeof x === "number" ? F(x) : x)} ${u}`;
    if (v.mode === "part") {
      const ans = mul(F(v.x), v.askB ? F(v.rb, v.ra) : F(v.ra, v.rb));
      const [given, want] = v.askB ? [m.a, m.b] : [m.b, m.a];
      const rows = v.askB ? [[String(v.ra), String(v.rb)], [String(v.x), h(cell(ans))]] : [[String(v.ra), String(v.rb)], [h(cell(ans)), String(v.x)]];
      return np15Card(template, {
        ask: [t(`${intro} ${n} uses ${amt(v.x)} of ${given}. How much ${want} does ${n} need?`)],
        table: table([m.ha, m.hb], rows, [h(step(F(v.askB ? v.ra : v.rb), F(v.x)))]),
        answers: [line(dec(ans), ` ${u}`)],
      });
    }
    if (v.mode === "total") {
      const parts = v.ra + v.rb, one = v.x / parts, k = v.askB ? v.rb : v.ra;
      return np15Card(template, {
        ask: [t(`${intro} ${n} makes ${amt(v.x)} of ${m.made}. How much ${v.askB ? m.b : m.a} does ${n} use?`)],
        table: k === 1
          ? table(["Parts", u], [[String(parts), String(v.x)], ["1", h(String(one))]], [h(step(F(parts), F(1)))])
          : table(["Parts", u], [[String(parts), String(v.x)], ["1", h(String(one))], [String(k), h(String(one * k))]], [h(step(F(parts), F(1))), h(step(F(1), F(k)))]),
        answers: [line(String(one * k), ` ${u}`)],
      });
    }
    if (v.mode === "most") {
      const aFirst = compare(F(v.x, v.ra), F(v.y, v.rb)) < 0;
      const needB = F(v.x * v.rb, v.ra);
      return np15Card(template, {
        ask: [t(`${intro} ${n} has ${amt(v.x)} of ${m.a} and ${amt(v.y)} of ${m.b}. What is the greatest amount of ${m.made} ${n} can make?`)],
        lines: [t(`${cap(m.b)} needed for all the ${m.a}:`), line(dec(needB), ` ${u}`), line(aFirst ? m.a : m.b, "", "Runs out first:")],
        frame: [t(`Work out which runs out first.`)],
        answers: [line(dec(most(v)), ` ${u}`)],
      });
    }
    const a = toAdd(v);
    const now = `A container holds ${amt(v.x)} of ${m.a} and ${amt(v.y)} of ${m.b}, mixed in the ratio ${ratio([v.ra, v.rb])}.`;
    const keepAmt = a.which === "a" ? v.y : v.x;
    const newOther = a.which === "a" ? F(v.y * v.na, v.nb) : F(v.x * v.nb, v.na);
    return np15Card(template, {
      ask: [t(`${now} ${n} wants the ratio to be ${ratio([v.na, v.nb])}. How much more ${a.which === "a" ? m.a : m.b} must ${n} add?`)],
      table: table([m.ha, m.hb], a.which === "a" ? [[String(v.na), String(v.nb)], [h(cell(newOther)), String(keepAmt)]] : [[String(v.na), String(v.nb)], [String(keepAmt), h(cell(newOther))]], [h(step(F(a.which === "a" ? v.nb : v.na), F(keepAmt)))]),
      answers: [line(dec(a.amount), ` ${u}`)],
    });
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np15.07-combine-ratios                                                                                       */
/* ------------------------------------------------------------------------------------------------------------ */

// [where, first, second, third, all of them]
export const TRIOS = [
  ["In a car park", "cars", "vans", "lorries", "vehicles"],
  ["In a village", "houses", "flats", "bungalows", "homes"],
  ["In a bag", "red counters", "blue counters", "green counters", "counters"],
  ["At a concert", "adults", "teenagers", "children", "people"],
  ["At an animal rescue centre", "dogs", "cats", "rabbits", "animals"],
  ["In a box of fruit", "apples", "oranges", "pears", "pieces of fruit"],
  ["In a school orchestra", "violins", "cellos", "flutes", "instruments"],
] as const;
const COMBINE_MODES = ["scale-one", "scale-both", "amount", "fraction"] as const;

export type CombineValues = {
  mode: (typeof COMBINE_MODES)[number];
  trio: number;
  /** a : b and b : c, each in its simplest form */
  p: number; q: number; r: number; s: number;
  /** amount: which is given (0, 1, 2 or 3 for the total), which is asked, and how many one part is */
  given: number; asked: number; k: number;
};
/** a : b : c in its simplest form, by scaling both ratios to the lowest common multiple of b. */
function combined(v: CombineValues): number[] {
  const m = lcm(v.q, v.r);
  const xs = [v.p * (m / v.q), m, v.s * (m / v.r)];
  const g = xs.reduce(gcd);
  return xs.map((x) => x / g);
}

export const combineRatios: QuestionFamily<CombineValues> = {
  id: "np15.07-combine-ratios",
  version: 1,
  objective: "NP15.07",
  title: "Combine two ratios",
  starterForm: true,
  levels: [
    { level: 1, name: "Scale one ratio", adds: "The middle numbers differ, and one is a multiple of the other: scale one ratio so they match." },
    { level: 2, name: "Scale both ratios", adds: "Neither middle number divides the other: scale both to their lowest common multiple." },
    { level: 3, name: "Then an amount", adds: "Combine, then use one amount (or the total) to find another: 1 part first." },
    { level: 4, name: "As a fraction", adds: "Combine, then one group as a fraction of the whole: its parts over all the parts." },
  ],

  draw(r, level) {
    const mode = COMBINE_MODES[level - 1];
    const base = { mode, trio: r.int(0, TRIOS.length - 1), given: 0, asked: 0, k: 0 };
    const q = r.int(2, 9), rr = r.int(2, 9);
    const v = { ...base, p: r.int(1, 9), q, r: rr, s: r.int(1, 9) };
    if (mode === "amount") {
      const given = r.int(0, 3);
      const asked = r.pick([0, 1, 2].filter((i) => i !== given));
      return { ...v, given, asked, k: r.int(2, 15) };
    }
    if (mode === "fraction") return { ...v, asked: r.int(0, 2) };
    return v;
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== COMBINE_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (gcd(v.p, v.q) !== 1 || gcd(v.r, v.s) !== 1) out.push("Each ratio is in its simplest form.");
    if (v.p === v.q || v.r === v.s) out.push("Each ratio compares different numbers.");
    if (v.q === v.r) out.push("The middle numbers differ, so one ratio has to be scaled.");
    const oneScales = v.q % v.r === 0 || v.r % v.q === 0;
    if (v.mode === "scale-one" && !oneScales) out.push("At level 1 one middle number is a multiple of the other.");
    if (v.mode === "scale-both" && oneScales) out.push("At level 2 neither middle number divides the other.");
    const c = combined(v);
    if (sum(c) > 40) out.push("At most 40 parts in all.");
    if (lcm(v.q, v.r) > 24) out.push("The common middle number is at most 24.");
    if (v.mode === "amount") {
      const total = sum(c) * v.k;
      if (total > 300) out.push("At most 300 in all.");
      if (v.given === v.asked) out.push("The amount asked is not the one given.");
      if (v.given < 3 && c[v.given] === 1) out.push("The amount given is more than 1 part.");
    }
    return out;
  },

  answer(v) {
    const c = combined(v);
    if (v.mode === "scale-one" || v.mode === "scale-both") return ratioAnswer(c);
    if (v.mode === "fraction") return stacked(F(c[v.asked], sum(c)));
    return String(c[v.asked] * v.k);
  },

  // A second way: build a : b : c by listing multiples of b's two numbers until they meet (the first common one),
  // then cancel by trying every divisor; amounts through the fraction of the whole (or of the given group).
  check(v) {
    let m = v.q;
    while (m % v.r) m += v.q;
    let xs = [(v.p * m) / v.q, m, (v.s * m) / v.r];
    for (let d = Math.max(...xs); d > 1; d--) if (xs.every((x) => x % d === 0)) { xs = xs.map((x) => x / d); break; }
    if (v.mode === "scale-one" || v.mode === "scale-both") return ratioAnswer(xs);
    if (v.mode === "fraction") return stacked(F(xs[v.asked], sum(xs)));
    const givenAmount = (v.given === 3 ? sum(xs) : xs[v.given]) * v.k;
    return dec(mul(F(givenAmount), F(xs[v.asked], v.given === 3 ? sum(xs) : xs[v.given])));
  },

  key: (v) => `${v.mode}|${v.p}:${v.q}|${v.r}:${v.s}|${v.given}|${v.asked}|${v.k}`,
  features: (v): Features => ({ trio: TRIOS[v.trio][4], ...(v.mode === "amount" ? { given: v.given === 3 ? "total" : "one group" } : {}) }),

  card(v, template) {
    const [where, a, b, c, all] = TRIOS[v.trio];
    const names = [a, b, c];
    const intro = [t(`${where}, the number of ${a} and the number of ${b} are in the ratio ${ratio([v.p, v.q])}, and the number of ${b} and the number of ${c} are in the ratio ${ratio([v.r, v.s])}.`)];
    const cm = combined(v);
    const m = lcm(v.q, v.r);
    const lines = [line(ratioAnswer([v.p * (m / v.q), m]), "", `${a} : ${b} =`), line(ratioAnswer([m, v.s * (m / v.r)]), "", `${b} : ${c} =`)];
    const frame = [t(`Make the number of ${b} the same in both ratios.`)];
    if (v.mode === "scale-one" || v.mode === "scale-both")
      return np15Card(template, { ask: [...intro, t(`Write the ratio ${a} : ${b} : ${c} in its simplest form.`)], lines, frame, answers: [line(ratioAnswer(cm))] });
    if (v.mode === "fraction")
      return np15Card(template, { ask: [...intro, t(`What fraction of the ${all} are ${names[v.asked]}?`)], lines, frame, answers: [line(stacked(F(cm[v.asked], sum(cm))))] });
    const given = v.given === 3 ? `There are ${sum(cm) * v.k} ${all} in total.` : `There are ${cm[v.given] * v.k} ${names[v.given]}.`;
    return np15Card(template, {
      ask: [...intro, t(`${given} How many ${names[v.asked]} are there?`)],
      lines: [line(ratioAnswer(cm), "", "All three:"), line(String(v.k), "", "One part is")],
      frame,
      answers: [line(String(cm[v.asked] * v.k))],
    });
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np15.10-fraction-ratio                                                                                       */
/* ------------------------------------------------------------------------------------------------------------ */

// [where (a sentence's start), all of them, first group, second group (the rest), third group (level 3)]
export const GROUPS = [
  ["In a club", "children", "boys", "girls", ""],
  ["In a box of chocolates", "chocolates", "milk chocolates", "dark chocolates", "white chocolates"],
  ["In a bag", "counters", "red counters", "blue counters", "green counters"],
  ["On a wall", "tiles", "grey tiles", "white tiles", "blue tiles"],
  ["In a car park", "cars", "silver cars", "black cars", "red cars"],
  ["In a jar", "sweets", "lemon sweets", "orange sweets", "lime sweets"],
  ["In a garden centre", "plants", "roses", "tulips", "lilies"],
] as const;
const FR_MODES = ["to-fraction", "to-ratio", "rest", "linked"] as const;
const TIMES = ["", "", "twice", "three times", "four times", "five times"];
const PART_OF = ["", "", "half", "a third", "a quarter", "a fifth"];

export type FractionRatioValues = {
  mode: (typeof FR_MODES)[number];
  ctx: number; who: number[];
  /** to-fraction: the ratio a : b and which group; to-ratio: the fraction a/b of the first group, and 1 : n form;
   *  rest: the fraction a/b of the first group, the rest in the ratio p : q, which of the two; linked: the multipliers */
  a: number; b: number; p: number; q: number; ask: number; form: boolean;
};
const restFraction = (v: FractionRatioValues) => mul(sub(F(1), F(v.a, v.b)), F(v.ask === 1 ? v.p : v.q, v.p + v.q));
/** Linked shares: the middle person gets `a` times the last, and 1/b of the first: first : middle : last = ab : a : 1. */
const linkedParts = (v: FractionRatioValues) => [v.a * v.b, v.a, 1];

export const fractionRatio: QuestionFamily<FractionRatioValues> = {
  id: "np15.10-fraction-ratio",
  version: 1,
  objective: "NP15.10",
  title: "Fractions and ratio",
  starterForm: true,
  levels: [
    { level: 1, name: "Ratio to fraction", adds: "A ratio a : b: the group's parts over all the parts (a + b)." },
    { level: 2, name: "Fraction to ratio", adds: "A fraction of the whole: the rest is the denominator take away the numerator, so the ratio is a : (b − a)." },
    { level: 3, name: "A fraction, then a ratio", adds: "A fraction is one group; the rest is shared in a ratio: the group as a fraction of the whole." },
    { level: 4, name: "Linked shares", adds: "“Three times as much as” and “half as much as”: write a ratio of the three shares, then the fraction." },
  ],

  draw(r, level) {
    const mode = FR_MODES[level - 1];
    const ctx = r.int(0, GROUPS.length - 1);
    const who = r.shuffle(PEOPLE.map((_, i) => i)).slice(0, 3);
    const base = { mode, ctx, who, p: 0, q: 0, ask: 0, form: false };
    if (mode === "to-fraction") return { ...base, a: r.int(1, 9), b: r.int(1, 9), ask: r.int(0, 1) };
    if (mode === "to-ratio") { const b = r.int(3, 12); return { ...base, a: r.chance(0.4) ? 1 : r.int(2, b - 1), b, ask: r.int(0, 1), form: false }; }
    if (mode === "rest") { const b = r.pick([3, 4, 5, 6, 8, 10]); return { ...base, a: r.int(1, b - 1), b, p: r.int(1, 5), q: r.int(1, 5), ask: r.int(1, 2) }; }
    return { ...base, a: r.int(2, 5), b: r.int(2, 5), ask: r.int(0, 2) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== FR_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (v.mode === "to-fraction") {
      if (gcd(v.a, v.b) !== 1 || v.a === v.b) out.push("The ratio is in its simplest form, with different parts.");
    }
    if (v.mode === "to-ratio") {
      if (gcd(v.a, v.b) !== 1 || v.a >= v.b) out.push("The fraction is a proper fraction in its simplest form.");
      if (v.a * 2 === v.b) out.push("Not a half (the ratio would be 1 : 1).");
    }
    if (v.mode === "rest") {
      if (gcd(v.a, v.b) !== 1 || gcd(v.p, v.q) !== 1 || v.p === v.q) out.push("The fraction and the ratio are in their simplest forms, with different parts.");
      if (!GROUPS[v.ctx][4]) out.push("The context has three groups.");
      if (restFraction(v).d === v.b && restFraction(v).n === v.a) out.push("The answer is not the fraction given.");
      if (restFraction(v).d > 60) out.push("The answer's denominator is at most 60.");
    }
    if (v.mode === "linked" && v.a === v.b && v.ask === 1) out.push("Not every share works out the same way.");
    return out;
  },

  answer(v) {
    if (v.mode === "to-fraction") return stacked(F(v.ask === 0 ? v.a : v.b, v.a + v.b));
    if (v.mode === "to-ratio") return ratioAnswer(v.ask ? [v.b - v.a, v.a] : [v.a, v.b - v.a]);
    if (v.mode === "rest") return stacked(restFraction(v));
    const parts = linkedParts(v);
    return stacked(F(parts[v.ask], sum(parts)));
  },

  // A second way: count a whole of a + b (or b) things, or 60 things for level 3, or give the last person £1 for level 4.
  check(v) {
    if (v.mode === "to-fraction") { const whole = 10 * (v.a + v.b); return stacked(F((v.ask === 0 ? v.a : v.b) * 10, whole)); }
    if (v.mode === "to-ratio") { const whole = 12 * v.b, first = 12 * v.a, rest = whole - first, g = gcd(first, rest); return ratioAnswer(v.ask ? [rest / g, first / g] : [first / g, rest / g]); }
    if (v.mode === "rest") {
      const whole = F(120 * v.b * (v.p + v.q)), first = mul(whole, F(v.a, v.b)), rest = sub(whole, first);
      const group = mul(rest, F(v.ask === 1 ? v.p : v.q, v.p + v.q));
      return stacked(div(group, whole));
    }
    const last = F(1), middle = mul(last, F(v.a)), first = mul(middle, F(v.b));
    const shares = [first, middle, last];
    return stacked(div(shares[v.ask], add(add(first, middle), last)));
  },

  key: (v) => `${v.mode}|${v.a}|${v.b}|${v.p}|${v.q}|${v.ask}`,
  features: (v): Features => ({ mode: v.mode, ...(v.mode === "linked" ? { ask: ["first", "middle", "last"][v.ask] } : { context: GROUPS[v.ctx][1] }) }),

  card(v, template) {
    const [where, all, g1, g2, g3] = GROUPS[v.ctx];
    const place = where[0].toLowerCase() + where.slice(1);
    if (v.mode === "to-fraction") {
      return np15Card(template, {
        ask: [t(`${where} there are only ${g1} and ${g2}. The ratio of the number of ${g1} to the number of ${g2} is ${ratio([v.a, v.b])}. What fraction of the ${all} are ${v.ask === 0 ? g1 : g2}?`)],
        lines: [line(String(v.a + v.b), "", "Parts in all:")],
        frame: [t("How many parts are there in all?")],
        answers: [line(fractionRatio.answer(v))],
      });
    }
    if (v.mode === "to-ratio") {
      const form = v.a === 1 && !v.ask;
      const [x1, x2] = v.ask ? [g2, g1] : [g1, g2];
      return np15Card(template, {
        ask: [t(`${where} there are only ${g1} and ${g2}. {${v.a}/${v.b}} of the ${all} are ${g1}. Write down the ratio of the number of ${x1} to the number of ${x2}.${form ? " Give your answer in the form 1 : *n*." : ""}`)],
        lines: [line(`{${v.b - v.a}/${v.b}}`, "", "The rest:")],
        frame: [t(`What fraction are ${g2}?`)],
        answers: [line(fractionRatio.answer(v))],
      });
    }
    if (v.mode === "rest") {
      const rest = sub(F(1), F(v.a, v.b));
      return np15Card(template, {
        ask: [t(`{${v.a}/${v.b}} of the ${all} ${place} are ${g1}. The rest are ${g2} and ${g3} in the ratio ${ratio([v.p, v.q])}. What fraction of the ${all} are ${v.ask === 1 ? g2 : g3}?`)],
        lines: [line(stacked(rest), "", "Fraction that are the rest:")],
        frame: [t("What fraction are not " + g1 + "?")],
        answers: [line(fractionRatio.answer(v))],
      });
    }
    const [f, m, l] = v.who.map((i) => PEOPLE[i][0]);
    const asked = [f, m, l][v.ask];
    return np15Card(template, {
      ask: [t(`${f}, ${m} and ${l} share some money. ${m} gets ${TIMES[v.a]} as much money as ${l} gets. ${m} gets ${PART_OF[v.b]} as much money as ${f} gets. What fraction of the money does ${asked} get?`)],
      lines: [line(ratioAnswer(linkedParts(v)), "", `${f} : ${m} : ${l} =`)],
      frame: [t(`Give ${l} 1 part.`)],
      answers: [line(fractionRatio.answer(v))],
    });
  },
  checkTemplate,
};

export const NP15_RATIO = [mixing, combineRatios, fractionRatio] as unknown as QuestionFamily<never>[];
