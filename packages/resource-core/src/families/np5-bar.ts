/**
 * NP5 families with bar models (Year 7, Proportional reasoning, taught from 9 February 2027). School method (scheme
 * NP5.03, NP5.04): a bar model, one bar per share with equal boxes; work out one box first. Full help draws the bars
 * by the bar-model tool, every bar on one shared unit width and every box blank, so the pupil writes one part in each.
 *
 * - np5.03-share-bar (NP5.03): divide a quantity in two parts in a part : part ratio. A ratio 1 : n, then a : b
 *   (NOV 2017 1F Q18, MOCK SET 04 2F Q19 "Divide 7560 in the ratio 4 : 5"), then how much more one person gets.
 *   Sharing in three parts and from a difference given is np5.08-share-ratio (NP5.08).
 * - np5.04-ratio-one-value (NP5.04): a ratio and one known amount. The one-part amount of a 1 : n ratio, then either
 *   amount of a : b (MOCK SET 01 1F Q14: cakes : scones = 5 : 2, 80 scones), then the total (JUN 2023 3F Q15: red beads :
 *   green beads = 1 : 4, 35 red beads).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { checkTemplate, gcd, line, np5Card, PEOPLE, pounds, ratio, shareBars, sum, t, type Item } from "./np5-helpers";

const THINGS = ["sweets", "stickers", "marbles", "football cards", "beads"] as const;

/* ------------------------------------------------------------------------------------------------------------ */
/* np5.03-share-bar                                                                                             */
/* ------------------------------------------------------------------------------------------------------------ */

export type ShareBarValues = {
  level: number;
  /** The ratio's two parts, in the order the question names the people. */
  parts: number[];
  /** One part (pounds, or things). */
  k: number;
  /** -1 for money, otherwise a THINGS index. */
  thing: number;
  who: number[];
};
const amountText = (v: ShareBarValues, n: number) => (v.thing < 0 ? `£${n}` : String(n));
const totalOf = (v: ShareBarValues) => v.k * sum(v.parts);
function shareAnswer(v: ShareBarValues, shares: number[]): string {
  if (v.level < 3) return shares.map((s, i) => `${PEOPLE[v.who[i]][0]}: ${amountText(v, s)}`).join(", ");
  return amountText(v, Math.abs(shares[0] - shares[1]));
}

export const shareBar: QuestionFamily<ShareBarValues> = {
  id: "np5.03-share-bar",
  version: 1,
  objective: "NP5.03",
  title: "Share in a ratio with a bar model",
  starterForm: true,
  levels: [
    { level: 1, name: "A ratio 1 : n", adds: "One person has 1 box and the other n boxes: total ÷ (n + 1) is one box." },
    { level: 2, name: "A ratio a : b", adds: "Both people have more than one box: total ÷ (a + b) is one box, then times each part." },
    { level: 3, name: "How much more?", adds: "Share the total, then the difference between the two shares (the boxes one has more)." },
  ],

  draw(r, level) {
    const n = r.int(2, 9);
    const parts = level === 1 ? (r.chance(0.5) ? [1, n] : [n, 1]) : [r.int(2, 9), r.int(2, 9)];
    const thing = r.chance(0.55) ? -1 : r.int(0, THINGS.length - 1);
    return { level, parts, k: r.int(2, thing < 0 ? 30 : 15), thing, who: r.shuffle(PEOPLE.map((_, i) => i)).slice(0, 2) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const [a, b] = v.parts;
    if (gcd(a, b) !== 1 || a === b) out.push("The ratio is in its simplest form with different parts.");
    if (level === 1 && Math.min(a, b) !== 1) out.push("Level 1 is a ratio 1 : n.");
    if (level > 1 && Math.min(a, b) < 2) out.push("Levels 2 and 3 have no part of 1.");
    if (a + b > 13) out.push("At most 13 boxes in all.");
    const total = totalOf(v);
    if (total > (v.thing < 0 ? 300 : 150) || total < 12) out.push("Totals are 12 to £300 (or 150 things).");
    return out;
  },

  answer: (v) => shareAnswer(v, v.parts.map((p) => (totalOf(v) / sum(v.parts)) * p)),
  // A second way: fill the boxes one round at a time (one more in every box) until the total is used up.
  check(v) {
    const total = totalOf(v), boxes = sum(v.parts);
    let box = 0;
    for (let used = 0; used < total; used += boxes) box++;
    return shareAnswer(v, v.parts.map((p) => p * box));
  },

  key: (v) => `${v.level}|${v.parts.join(":")}|${v.k}|${v.thing < 0 ? "£" : "n"}`,
  features: (v): Features => ({ context: v.thing < 0 ? "money" : "things", boxes: sum(v.parts), bigger: v.parts[0] > v.parts[1] ? "first" : "second" }),

  card(v, template) {
    const names = v.who.map((i) => PEOPLE[i][0]);
    const total = totalOf(v), shares = v.parts.map((p) => p * v.k);
    const r = ratio(v.parts);
    const thing = v.thing < 0 ? "" : THINGS[v.thing];
    let ask: string;
    if (v.level < 3) ask = v.thing < 0 ? `Share £${total} between ${names[0]} and ${names[1]} in the ratio ${r}.` : `${names[0]} and ${names[1]} share ${total} ${thing} in the ratio ${r}. How many ${thing} does each of them get?`;
    else {
      const [big, small] = v.parts[0] > v.parts[1] ? names : [names[1], names[0]];
      ask = v.thing < 0 ? `${names[0]} and ${names[1]} share £${total} in the ratio ${r}. How much more money does ${big} get than ${small}?` : `${names[0]} and ${names[1]} share ${total} ${thing} in the ratio ${r}. How many more ${thing} does ${big} get than ${small}?`;
    }
    const money = v.thing < 0;
    const answers: Item[] = v.level < 3
      ? names.map((n, i) => line(money ? pounds(shares[i] * 100) : String(shares[i]), "", money ? `${n}: £` : `${n}:`))
      : [line(money ? pounds(Math.abs(shares[0] - shares[1]) * 100) : String(Math.abs(shares[0] - shares[1])), "", money ? "£" : "")];
    // The hidden answers carry the £ in the line's prefix, so a hidden answer is the number alone.
    return np5Card(template, {
      ask: [t(ask)],
      bar: shareBars(names, v.parts, [], `Total: ${amountText(v, total)}`),
      lines: [line(String(sum(v.parts)), "", "Number of boxes:"), line(money ? pounds(v.k * 100) : String(v.k), "", money ? "One box: £" : "One box:")],
      frame: [t(`Draw a bar for ${names[0]} and a bar for ${names[1]}, with as many equal boxes as their parts of the ratio.`)],
      answers,
    });
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np5.04-ratio-one-value                                                                                       */
/* ------------------------------------------------------------------------------------------------------------ */

// [opening (with {r} for the ratio), bar names, the amount given ({n}), ask for the other ({o}), ask for the total, units]
type OneCtx = { open: string; names: [string, string]; given: [string, string]; other: [string, string]; total: string; most: number };
export const ONE_CTX: readonly OneCtx[] = [
  { open: "There are only red beads and green beads in a bag. The ratio of the number of red beads to the number of green beads is {r}.", names: ["Red", "Green"], given: ["There are {n} red beads in the bag.", "There are {n} green beads in the bag."], other: ["How many red beads are in the bag?", "How many green beads are in the bag?"], total: "Work out the total number of beads in the bag.", most: 300 },
  { open: "A café sells cakes and scones. On Tuesday, the ratio of the number of cakes sold to the number of scones sold was {r}.", names: ["Cakes", "Scones"], given: ["On Tuesday, the café sold {n} cakes.", "On Tuesday, the café sold {n} scones."], other: ["How many cakes were sold on Tuesday?", "How many scones were sold on Tuesday?"], total: "How many cakes and scones were sold altogether on Tuesday?", most: 200 },
  { open: "In a club, the ratio of the number of boys to the number of girls is {r}.", names: ["Boys", "Girls"], given: ["There are {n} boys in the club.", "There are {n} girls in the club."], other: ["How many boys are in the club?", "How many girls are in the club?"], total: "How many children are in the club?", most: 60 },
  { open: "In a car park, the ratio of the number of cars to the number of vans is {r}.", names: ["Cars", "Vans"], given: ["There are {n} cars in the car park.", "There are {n} vans in the car park."], other: ["How many cars are in the car park?", "How many vans are in the car park?"], total: "How many cars and vans are in the car park altogether?", most: 300 },
  { open: "At an animal rescue centre, the ratio of the number of cats to the number of dogs is {r}.", names: ["Cats", "Dogs"], given: ["There are {n} cats at the centre.", "There are {n} dogs at the centre."], other: ["How many cats are at the centre?", "How many dogs are at the centre?"], total: "How many cats and dogs are at the centre altogether?", most: 80 },
];
/** ctx -1: two people share some money (names from PEOPLE). */
export type OneValues = { level: number; ctx: number; who: number[]; parts: number[]; k: number; given: number };
const oneAnswer = (v: OneValues, other: number, total: number) => {
  const n = v.level < 3 ? other : total;
  return v.ctx < 0 ? `£${n}` : String(n);
};

export const ratioOneValue: QuestionFamily<OneValues> = {
  id: "np5.04-ratio-one-value",
  version: 1,
  objective: "NP5.04",
  title: "A ratio and one amount",
  starterForm: true,
  levels: [
    { level: 1, name: "From one part", adds: "A ratio 1 : n and the 1-part amount: the other amount is n times it." },
    { level: 2, name: "Find the other amount", adds: "A ratio a : b and one amount: that amount ÷ its boxes is one box, then times the other part." },
    { level: 3, name: "Find the total", adds: "A ratio and one amount: one box, then times all the boxes." },
  ],

  draw(r, level) {
    const n = r.int(2, 9);
    const parts = level === 1 ? (r.chance(0.5) ? [1, n] : [n, 1]) : level === 2 ? [r.int(2, 9), r.int(2, 9)] : r.chance(0.3) ? (r.chance(0.5) ? [1, n] : [n, 1]) : [r.int(2, 9), r.int(2, 9)];
    const ctx = r.chance(0.2) ? -1 : r.int(0, ONE_CTX.length - 1);
    // Level 1 gives the 1-part amount; the others give either amount.
    const given = level === 1 ? (parts[0] === 1 ? 0 : 1) : r.int(0, 1);
    return { level, ctx, who: r.shuffle(PEOPLE.map((_, i) => i)).slice(0, 2), parts, k: r.int(2, 30), given };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const [a, b] = v.parts;
    if (gcd(a, b) !== 1 || a === b) out.push("The ratio is in its simplest form with different parts.");
    if (level === 1 && v.parts[v.given] !== 1) out.push("Level 1 gives the amount for the 1 part.");
    if (level === 2 && Math.min(a, b) < 2) out.push("Level 2 has no part of 1.");
    const total = v.k * (a + b), most = v.ctx < 0 ? 300 : ONE_CTX[v.ctx].most;
    if (total > most) out.push("The amounts are believable for the context.");
    if (v.k * v.parts[v.given] < 4) out.push("The amount given is at least 4.");
    return out;
  },

  answer(v) {
    const given = v.k * v.parts[v.given], one = given / v.parts[v.given];
    return oneAnswer(v, one * v.parts[1 - v.given], one * sum(v.parts));
  },
  // A second way: count up the given amount in steps of its parts, adding the other parts each time.
  check(v) {
    const given = v.k * v.parts[v.given];
    let mine = 0, other = 0;
    while (mine < given) { mine += v.parts[v.given]; other += v.parts[1 - v.given]; }
    return oneAnswer(v, other, mine + other);
  },

  key: (v) => `${v.level}|${v.parts.join(":")}|${v.k}|${v.given}|${v.ctx < 0 ? "£" : "n"}`,
  features: (v): Features => ({ context: v.ctx < 0 ? "money" : ONE_CTX[v.ctx].names[0], given: v.given === 0 ? "first" : "second" }),

  card(v, template) {
    const [a, b] = v.parts, given = v.k * v.parts[v.given], money = v.ctx < 0;
    const other = 1 - v.given;
    let ask: string[], names: [string, string];
    if (money) {
      names = [PEOPLE[v.who[0]][0], PEOPLE[v.who[1]][0]];
      const want = v.level < 3 ? `How much money does ${names[other]} get?` : "How much money do they share altogether?";
      ask = [`${names[0]} and ${names[1]} share some money in the ratio ${ratio([a, b])}.`, `${names[v.given]} gets £${given}.`, want];
    } else {
      const c = ONE_CTX[v.ctx];
      names = c.names;
      ask = [c.open.replace("{r}", ratio([a, b])), c.given[v.given].replace("{n}", String(given)), v.level < 3 ? c.other[other] : c.total];
    }
    const ans = ratioOneValue.answer(v);
    const above: (string | null)[] = [null, null];
    above[v.given] = money ? `£${given}` : String(given);
    above[other] = v.level < 3 ? "?" : null;
    return np5Card(template, {
      ask: ask.map((s) => t(s)),
      bar: shareBars(names, v.parts, above, v.level < 3 ? undefined : "Total: ?"),
      lines: [line(String(v.k), "", money ? "One box: £" : "One box:")],
      frame: [t(`Draw a bar of ${a} ${a === 1 ? "box" : "boxes"} for ${money ? names[0] : names[0].toLowerCase()} and ${b} ${b === 1 ? "box" : "boxes"} for ${money ? names[1] : names[1].toLowerCase()}.`)],
      answers: [line(money ? ans.slice(1) : ans, "", money ? "£" : "")],
    });
  },
  checkTemplate,
};

export const NP5_BAR = [shareBar, ratioOneValue] as unknown as QuestionFamily<never>[];
