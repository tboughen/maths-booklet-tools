/**
 * NP5 families for direct proportion (Year 7, Proportional reasoning, taught from 9 February 2027). School method: a
 * ratio table, two columns with headings (a unit and £, or the things made and a unit), each row scaled from another
 * with the multiplier or divisor beside the arrow. Prices are UK shop prices in late 2026.
 *
 * - np5.06-multiplier (NP5.06, NP5.05): set up a ratio table and find the multiplier. Multiply up, divide down, down
 *   then up through a common factor, and amounts in halves (JUN 2018 1F Q8: 3 kg of meat costs £54, 2 kg; JUN 2026 3F
 *   Q16: 5 identical pens for £3.40, 8 pens; NOV 2017 3F Q12: 2.5 kg of apples cost £3.60, 3.5 kg). Frame help (the
 *   headings only) and no help (blank paper) ask the pupil to set the table up (NP5.05).
 * - np5.11-recipe (NP5.11): a list of ingredients scaled for a different number (JUN 2023 1F Q16: 20 biscuits to 60;
 *   JUN 2022 1F Q18: 10 scones to 25; JUN 2024 3F Q17: every ingredient, 20 shortbread biscuits to 30; NOV 2025 1F Q18)
 *   and the greatest number one ingredient makes (JUN 2026 1F Q15: 2 pancakes use 50 ml of milk, Jamie has 160 ml).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { compare, div, mul, type Fraction } from "../engine/fraction";
import { cap, cell, checkTemplate, dec, F, gcd, givenTable, h, line, money, moneyTable, np5Card, PEOPLE, pounds, step, t, table, type Item } from "./np5-helpers";

/* ------------------------------------------------------------------------------------------------------------ */
/* np5.06-multiplier                                                                                            */
/* ------------------------------------------------------------------------------------------------------------ */

// [kind, what (plural or a food), heading, lowest and highest pence for one (item, kg, metre or litre)]
type Buy = { kind: "kg" | "item" | "m" | "litres"; what: string; head: string; lo: number; hi: number };
export const BUYS: readonly Buy[] = [
  { kind: "kg", what: "potatoes", head: "kg", lo: 70, hi: 130 },
  { kind: "kg", what: "apples", head: "kg", lo: 180, hi: 320 },
  { kind: "kg", what: "carrots", head: "kg", lo: 60, hi: 110 },
  { kind: "kg", what: "cheese", head: "kg", lo: 800, hi: 1300 },
  { kind: "kg", what: "beef mince", head: "kg", lo: 700, hi: 1100 },
  { kind: "kg", what: "grapes", head: "kg", lo: 300, hi: 500 },
  { kind: "item", what: "pens", head: "Pens", lo: 50, hi: 150 },
  { kind: "item", what: "notebooks", head: "Notebooks", lo: 120, hi: 300 },
  { kind: "item", what: "cans of drink", head: "Cans", lo: 60, hi: 130 },
  { kind: "item", what: "bread rolls", head: "Rolls", lo: 25, hi: 60 },
  { kind: "item", what: "cinema tickets", head: "Tickets", lo: 700, hi: 1200 },
  { kind: "m", what: "fabric", head: "m", lo: 400, hi: 1200 },
  { kind: "m", what: "ribbon", head: "m", lo: 60, hi: 200 },
  { kind: "litres", what: "petrol", head: "Litres", lo: 136, hi: 152 },
];
const MODES = ["up", "down", "through", "halves"] as const;

export type MultiplierValues = {
  mode: (typeof MODES)[number];
  buy: number; who: number;
  /** The amount priced and the amount asked for, in halves (2.5 kg is 5). */
  a2: number; b2: number;
  /** Pence for one (item, kg, metre, litre). */
  per: number;
};
const priceOf = (v: MultiplierValues, halves: number) => (v.per * halves) / 2; // pence
const amountText = (v: MultiplierValues, halves: number) => {
  const x = dec(F(halves, 2)), b = BUYS[v.buy];
  if (b.kind === "item") return `${x} ${b.what}`;
  if (b.kind === "litres") return `${x} litres of ${b.what}`;
  return `${x} ${b.kind} of ${b.what}`;
};
/** The row the table goes through: the common factor (in halves) of the two amounts, or none for one step. */
const middle = (v: MultiplierValues) => (v.mode === "through" || v.mode === "halves" ? gcd(v.a2, v.b2) : 0);

export const multiplier: QuestionFamily<MultiplierValues> = {
  id: "np5.06-multiplier",
  version: 1,
  objective: "NP5.06",
  title: "Find the multiplier",
  starterForm: true,
  levels: [
    { level: 1, name: "Multiply up", adds: "Ratio table: the amount asked is a whole number of times the amount priced (× 4)." },
    { level: 2, name: "Divide down", adds: "The amount asked goes into the amount priced (÷ 3)." },
    { level: 3, name: "Down, then up", adds: "Neither amount goes into the other: divide to a common factor (or 1), then multiply up." },
    { level: 4, name: "Amounts in halves", adds: "2.5 kg to 3.5 kg: divide to 0.5 kg first, then multiply up." },
  ],

  draw(r, level) {
    const mode = MODES[level - 1];
    const options = BUYS.map((b, i) => [b, i] as const).filter(([b]) => (mode === "halves" ? b.kind === "kg" || b.kind === "m" : true));
    const [b, buy] = r.pick(options);
    const per = mode === "halves" ? 2 * r.int(Math.ceil(b.lo / 2), Math.floor(b.hi / 2)) : r.int(b.lo, b.hi);
    const base = { mode, buy, who: r.int(0, PEOPLE.length - 1), per };
    if (mode === "up") { const a = r.int(2, 6); return { ...base, a2: 2 * a, b2: 2 * a * r.int(2, 6) }; }
    if (mode === "down") { const bb = r.int(1, 5); return { ...base, a2: 2 * bb * r.int(2, 6), b2: 2 * bb }; }
    if (mode === "through") return { ...base, a2: 2 * r.int(2, 12), b2: 2 * r.int(2, 12) };
    return { ...base, a2: 2 * r.int(1, 4) + 1, b2: 2 * r.int(1, 5) + 1 };
  },

  problems(v, level) {
    const out: string[] = [];
    const b = BUYS[v.buy];
    if (v.mode !== MODES[level - 1]) out.push("The question type belongs to another level.");
    if (v.a2 === v.b2) out.push("The amount asked differs from the amount priced.");
    if (v.per < b.lo || v.per > b.hi) out.push("The price is believable.");
    if (v.mode === "up" && v.b2 % v.a2) out.push("Level 1 multiplies by a whole number.");
    if (v.mode === "down" && v.a2 % v.b2) out.push("Level 2 divides by a whole number.");
    if (v.mode === "through" && (v.a2 % v.b2 === 0 || v.b2 % v.a2 === 0)) out.push("Level 3: neither amount goes into the other.");
    if (v.mode === "halves" && (v.a2 % 2 === 0 || v.b2 % 2 === 0 || b.kind === "item" || b.kind === "litres")) out.push("Level 4 amounts end in .5 (kg or metres: never items or petrol).");
    if (v.mode !== "halves" && (v.a2 % 2 || v.b2 % 2)) out.push("Levels 1 to 3 have whole amounts.");
    if (b.kind === "item" && v.b2 / 2 > 30) out.push("At most 30 items.");
    if (b.kind === "kg" && Math.max(v.a2, v.b2) > 24) out.push("At most 12 kg.");
    const m = middle(v);
    for (const x of [v.a2, v.b2, ...(m ? [m] : [])]) if (!Number.isInteger(priceOf(v, x))) out.push("Every price in the table is whole pence.");
    if (priceOf(v, v.b2) < 100 || priceOf(v, v.a2) < 100) out.push("Both prices are at least £1.");
    if (priceOf(v, v.b2) > 10000) out.push("At most £100.");
    return out;
  },

  answer: (v) => money(priceOf(v, v.b2)),
  // A second way: the price for one (item, kg, metre or litre) from the price given, then times the amount asked.
  check(v) {
    const forOne = div(F(priceOf(v, v.a2)), F(v.a2, 2));
    const p = mul(forOne, F(v.b2, 2));
    return p.d === 1 ? money(p.n) : "not whole pence";
  },

  key: (v) => `${v.mode}|${v.a2}|${v.b2}|${v.per}`,
  features: (v): Features => ({ kind: BUYS[v.buy].kind, through: middle(v) === 2 ? "1" : middle(v) === 1 ? "0.5" : middle(v) ? "a factor" : "one step" }),

  card(v, template) {
    const b = BUYS[v.buy], name = PEOPLE[v.who][0];
    const pa = priceOf(v, v.a2), pb = priceOf(v, v.b2), m = middle(v);
    const given = b.kind === "item"
      ? `${name} buys ${amountText(v, v.a2)} for ${money(pa)}. Work out the cost of ${v.b2 / 2} of these ${b.what}.`
      : `${cap(amountText(v, v.a2))} cost ${money(pa)}. ${name} buys ${amountText(v, v.b2)}. Work out how much ${name} pays.`;
    const A = F(v.a2, 2), B = F(v.b2, 2), M = F(m, 2);
    const p = (pence: number) => cell(F(pence, 100));
    const rows = m && m !== v.a2 && m !== v.b2
      ? [[cell(A), p(pa)], [h(cell(M)), h(p(priceOf(v, m)))], [cell(B), h(p(pb))]]
      : [[cell(A), p(pa)], [cell(B), h(p(pb))]];
    const steps = rows.length === 3 ? [h(step(A, M)), h(step(M, B))] : [h(step(A, B))];
    return np5Card(template, {
      ask: [t(given)],
      table: moneyTable([b.head, "£"], rows, steps),
      answers: [line(pounds(pb), "", "£")],
    });
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np5.11-recipe                                                                                                */
/* ------------------------------------------------------------------------------------------------------------ */

// An ingredient: [name, unit ("" for a count), lowest, highest, step] for the recipe's own number.
type Ingredient = readonly [string, "g" | "ml" | "", number, number, number];
type Recipe = { what: string; head: string; base: number; ingredients: readonly Ingredient[] };
export const RECIPES: readonly Recipe[] = [
  { what: "flapjacks", head: "Flapjacks", base: 12, ingredients: [["oats", "g", 200, 300, 10], ["butter", "g", 100, 150, 10], ["sugar", "g", 80, 120, 10], ["golden syrup", "g", 40, 80, 10]] },
  { what: "shortbread biscuits", head: "Biscuits", base: 20, ingredients: [["butter", "g", 100, 160, 10], ["flour", "g", 180, 240, 10], ["sugar", "g", 50, 80, 10]] },
  { what: "scones", head: "Scones", base: 10, ingredients: [["butter", "g", 50, 80, 5], ["self-raising flour", "g", 300, 400, 25], ["sugar", "g", 30, 50, 5], ["milk", "ml", 120, 180, 10]] },
  { what: "pancakes", head: "Pancakes", base: 8, ingredients: [["flour", "g", 100, 160, 10], ["milk", "ml", 200, 300, 10], ["eggs", "", 2, 3, 1]] },
  { what: "cookies", head: "Cookies", base: 24, ingredients: [["butter", "g", 100, 150, 10], ["sugar", "g", 150, 200, 10], ["flour", "g", 200, 260, 10], ["chocolate chips", "g", 100, 150, 10]] },
  { what: "pizzas", head: "Pizzas", base: 4, ingredients: [["strong flour", "g", 400, 500, 25], ["water", "ml", 260, 320, 10], ["olive oil", "ml", 20, 40, 5]] },
  { what: "smoothies", head: "Smoothies", base: 4, ingredients: [["bananas", "", 2, 4, 1], ["strawberries", "g", 150, 250, 10], ["yoghurt", "g", 200, 300, 10], ["milk", "ml", 200, 300, 10]] },
];
/** "how much flour", "how many eggs"; a plural weighed ingredient asks for its unit: "how many grams of strawberries" (round 2 review). */
const UNIT_WORD: Record<string, string> = { g: "grams", ml: "millilitres" };
const askWord = (ingredient: string, unit: string, name: string) =>
  !unit ? `Work out how many ${ingredient} ${name} needs.`
    : ingredient.endsWith("s") ? `Work out how many ${UNIT_WORD[unit] ?? unit} of ${ingredient} ${name} needs.`
    : `Work out how much ${ingredient} ${name} needs.`;

const RECIPE_MODES = ["times", "scale", "all", "most"] as const;
/**
 * Level 4's amount for one (sign-off round 1, 19 Dec 2026): the pupil divides what there is by it without a calculator
 * (JUN 2026 1F Q15: 25 ml a pancake, 160 ml). A whole number up to 12 or a multiple of 5, or 2.5 or 12.5 (4 or 8 of
 * them make a whole number); never 106.25 or 17.5.
 */
const easyPer = (per: Fraction) => (per.d === 1 ? per.n <= 12 || per.n % 5 === 0 : per.d === 2 && (per.n === 5 || per.n === 25));

export type RecipeValues = {
  mode: (typeof RECIPE_MODES)[number];
  recipe: number; who: number;
  amounts: number[];
  /** The number to make (levels 1 to 3). */
  n: number;
  /** The ingredient asked about (levels 1, 2 and 4). */
  ask: number;
  /** Level 4: how much of that ingredient there is. */
  have: number;
};
const needed = (v: RecipeValues, i: number) => mul(F(v.amounts[i], RECIPES[v.recipe].base), F(v.n));
const unitOf = (ing: Ingredient) => (ing[1] ? ` ${ing[1]}` : "");
const mostOf = (v: RecipeValues) => Math.floor((v.have * RECIPES[v.recipe].base) / v.amounts[v.ask]);
function recipeAnswer(v: RecipeValues, amounts: (i: number) => string): string {
  const ings = RECIPES[v.recipe].ingredients;
  if (v.mode === "most") return String(mostOf(v));
  if (v.mode === "all") return ings.map((ing, i) => `${ing[0]}: ${amounts(i)}${unitOf(ing)}`).join(", ");
  return `${amounts(v.ask)}${unitOf(ings[v.ask])}`;
}

export const recipe: QuestionFamily<RecipeValues> = {
  id: "np5.11-recipe",
  version: 1,
  objective: "NP5.11",
  title: "Recipes",
  // No starter form (19 Dec 2026): the recipe box alone is taller than a Year 7 four-question starter slot.
  levels: [
    { level: 1, name: "Times as many", adds: "Ratio table: make a whole number of times as many, so multiply the amount by it." },
    { level: 2, name: "Not a whole number of times", adds: "10 scones to 25: multiply by 2.5 (or halve, then multiply by 5); fewer than the recipe divides." },
    { level: 3, name: "Every ingredient", adds: "Every amount in the list is scaled by the same multiplier." },
    { level: 4, name: "The greatest number", adds: "Only one ingredient runs short: scale it to 1, then how many its amount makes (round down)." },
  ],

  draw(r, level) {
    const mode = RECIPE_MODES[level - 1];
    const ri = r.int(0, RECIPES.length - 1), rc = RECIPES[ri];
    const amounts = rc.ingredients.map(([, , lo, hi, st]) => st * r.int(Math.ceil(lo / st), Math.floor(hi / st)));
    const base = { mode, recipe: ri, who: r.int(0, PEOPLE.length - 1), amounts, n: 0, ask: r.int(0, rc.ingredients.length - 1), have: 0 };
    if (mode === "times") return { ...base, n: rc.base * r.int(2, 5) };
    if (mode === "scale" || mode === "all") return { ...base, n: r.int(2, 60) };
    // Level 4: an ingredient measured in g or ml; between 1.3 and 4 times the recipe's amount, in shop-like steps.
    const ing = rc.ingredients[base.ask];
    if (!ing[1]) return null;
    const st = ing[2] >= 100 ? 50 : 10;
    return { ...base, have: st * r.int(Math.ceil((1.3 * amounts[base.ask]) / st), Math.floor((4 * amounts[base.ask]) / st)) };
  },

  problems(v, level) {
    const out: string[] = [];
    const rc = RECIPES[v.recipe];
    if (v.mode !== RECIPE_MODES[level - 1]) out.push("The question type belongs to another level.");
    rc.ingredients.forEach(([, , lo, hi, st], i) => { if (v.amounts[i] < lo || v.amounts[i] > hi || v.amounts[i] % st) out.push("Every amount is believable for the recipe."); });
    if (v.mode === "times" && (v.n % rc.base || v.n === rc.base)) out.push("Level 1 makes a whole number of times as many.");
    if (v.mode === "scale" || v.mode === "all") {
      if (v.n % rc.base === 0) out.push("Levels 2 and 3 are not a whole number of times as many.");
      if (v.n > 60 || v.n < 2 || v.n > 3 * rc.base) out.push("Make 2 to 60, at most 3 times the recipe (a kitchen's amounts).");
      // Multipliers as Edexcel's recipes use them (10 scones to 25, 20 biscuits to 30): halves (× 1.5, × 2.5), ÷ a whole
      // number or ÷ 1.5. Never × 2.25 or × 2.7.
      if ((2 * v.n) % rc.base !== 0 && (2 * rc.base) % v.n !== 0) out.push("The multiplier is in halves, or ÷ a whole number or 1.5.");
      const which = v.mode === "all" ? rc.ingredients.map((_, i) => i) : [v.ask];
      for (const i of which) {
        const x = needed(v, i);
        if (x.d !== 1) out.push("Every amount asked for is a whole number.");
        if (!rc.ingredients[i][1] && compare(x, F(2)) < 0) out.push("At least 2 of a counted ingredient.");
      }
      if (v.mode === "all" && v.n < rc.base) out.push("Level 3 makes more than the recipe.");
    }
    if (v.mode === "most") {
      const per = F(v.amounts[v.ask], rc.base);
      if (!easyPer(per)) out.push("The amount for one divides easily without a calculator: a whole number up to 12 or a multiple of 5, or 2.5 or 12.5.");
      if ((v.have * rc.base) % v.amounts[v.ask] === 0) out.push("The amount is not used up exactly, so the answer rounds down.");
      if (mostOf(v) <= rc.base) out.push("There is enough for more than the recipe makes.");
      if (!rc.ingredients[v.ask][1]) out.push("The ingredient is measured, not counted.");
    }
    return out;
  },

  answer: (v) => recipeAnswer(v, (i) => dec(needed(v, i))),
  // A second way: the amount for one, then times the number to make; level 4 counts up one at a time while there is
  // enough of the ingredient.
  check(v) {
    const rc = RECIPES[v.recipe];
    if (v.mode === "most") {
      let made = 0;
      while ((made + 1) * v.amounts[v.ask] <= v.have * rc.base) made++;
      return String(made);
    }
    return recipeAnswer(v, (i) => dec(mul(div(F(v.amounts[i]), F(rc.base)), F(v.n))));
  },

  key: (v) => `${v.mode}|${v.recipe}|${v.amounts.join(",")}|${v.n}|${v.mode === "all" ? "" : v.ask}|${v.have}`,
  features: (v): Features => ({ recipe: RECIPES[v.recipe].what, ...(v.mode === "times" || v.mode === "most" ? {} : { more: v.n > RECIPES[v.recipe].base ? "more" : "fewer" }) }),

  card(v, given) {
    // No starter form: a starter template's other options still apply, its `starter` does not.
    const template = given && ({ ...given, starter: undefined } as typeof given);
    const rc = RECIPES[v.recipe], name = PEOPLE[v.who][0];
    // The recipe box as a two-column table (a booklet table has at least two columns): the amount, then the ingredient.
    const box = givenTable(["Amount", "Ingredient"], rc.ingredients.map((ing, i) => [ing[1] ? `${v.amounts[i]} ${ing[1]}` : String(v.amounts[i]), ing[0]]));
    const intro = t(`Here is a list of ingredients for making ${rc.base} ${rc.what}.`);
    const ing = rc.ingredients[v.ask];
    if (v.mode === "most") {
      const per = F(v.amounts[v.ask], rc.base);
      return np5Card(template, {
        ask: [intro, box, t(`${name} has ${v.have} ${ing[1]} of ${ing[0]}. ${name} has plenty of the other ingredients.`), t(`Work out the greatest number of ${rc.what} ${name} can make.`)],
        table: table([rc.head, ing[1]], [[String(rc.base), String(v.amounts[v.ask])], ["1", h(cell(per))]], [h(step(F(rc.base), F(1)))]),
        answers: [line(String(mostOf(v)), ` ${rc.what}`)],
      });
    }
    const make = t(`${name} wants to make ${v.n} ${rc.what}.`);
    const stepText = step(F(rc.base), F(v.n));
    if (v.mode === "all") {
      const lines: Item[] = [line(stepText, "", `From ${rc.base} to ${v.n} ${rc.what}:`)];
      return np5Card(template, {
        ask: [intro, box, make, t("Work out how much of each ingredient is needed.")],
        lines,
        frame: [t("Find the multiplier from the recipe's number to the number to make.")],
        answers: rc.ingredients.map((g, i) => line(dec(needed(v, i)), g[1] ? ` ${g[1]}` : "", g[0])),
      });
    }
    const x = needed(v, v.ask);
    return np5Card(template, {
      ask: [intro, box, make, t(askWord(ing[0], ing[1], name))],
      table: table([rc.head, ing[1] || cap(ing[0])], [[String(rc.base), String(v.amounts[v.ask])], [String(v.n), h(cell(x))]], [h(stepText)]),
      answers: [line(dec(x), unitOf(ing))],
    });
  },
  checkTemplate,
};

export const NP5_PROPORTION = [multiplier, recipe] as unknown as QuestionFamily<never>[];
