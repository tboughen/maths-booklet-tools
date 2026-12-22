/**
 * June 2024 1H Q16: a bag holds n items of one colour and exactly 1 of another; two are taken without replacement
 * (eaten). Show that P(both of the first colour) = (n − 1)/(n + 1).
 * Difficulty kept: always exactly 1 odd item, so the product n/(n + 1) × (n − 1)/n cancels n to (n − 1)/(n + 1) in one
 * step; the asked event is always "both of the many colour"; only the context (name, item, colours, letter) changes.
 * Colours (or kinds) are paired with each item so every context is believable. Names: any capitalised name is allowed
 * (the record's own values carry theirs); draws pick from the generic lists below.
 */
import { frac, mul, equals } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { name: string; she: boolean; item: string; many: string; one: string; letter: string };

const SHE = ["Amira", "Chloe", "Priya", "Grace", "Hannah", "Zara", "Lucy"];
const HE = ["Tom", "Omar", "Jack", "Ravi", "Leo", "Daniel", "Sam", "Ben"];
/** Each item with the colours (or kinds) that make a believable bag of it; the plural adds "s". */
const KINDS: Record<string, string[]> = {
  sweet: ["orange", "white", "red", "green", "yellow", "purple", "pink"],
  "jelly bean": ["red", "green", "yellow", "orange", "purple", "black"],
  mint: ["white", "green", "pink"],
  chocolate: ["milk", "dark", "white"],
};
const ITEMS = Object.keys(KINDS);
const LETTERS = ["n", "x", "m", "k", "t", "y"];

/** A linear expression a·L + b as text, with a true minus sign. */
const lin = (L: string, b: number) => (b === 0 ? L : `${L} ${b < 0 ? "−" : "+"} ${Math.abs(b)}`);
const stack = (top: string, bottom: string) => `{${top}/${bottom}}`;

/** First way: the two branch probabilities, then cancel the common factor L. */
function shown(L: string) {
  const first = stack(L, lin(L, 1));
  const second = stack(lin(L, -1), L);
  return `${first} × ${second} = ${stack(lin(L, -1), lin(L, 1))}`;
}

/**
 * Second way: multiply out as polynomials (coefficients of L², L, 1), divide both by L (both constants must be 0),
 * read off the result, and confirm with exact fractions for many whole values of L.
 */
function shownByAlgebra(L: string) {
  // Numerator L(L − 1) = L² − L; denominator (L + 1)L = L² + L.
  const num = [1, -1, 0], den = [1, 1, 0];
  if (num[2] !== 0 || den[2] !== 0) throw new Error("No common factor of the letter.");
  const top = { a: num[0], b: num[1] }, bottom = { a: den[0], b: den[1] };
  for (let n = 2; n <= 40; n++) {
    const product = mul(frac(n, n + 1), frac(n - 1, n));
    if (!equals(product, frac(top.a * n + top.b, bottom.a * n + bottom.b))) throw new Error(`Fails at ${n}.`);
  }
  const first = `{${L}/${lin(L, 1)}}`;
  const second = `{${lin(L, -1)}/${L}}`;
  return `${first} × ${second} = {${lin(L, top.b)}/${lin(L, bottom.b)}}`;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q16",
  version: 2,
  title: "Show an algebraic probability: two taken without replacement, one odd item",
  draw(r) {
    const she = r.chance(0.5);
    const item = r.pick(ITEMS);
    const [many, one] = r.shuffle(KINDS[item]);
    return { name: r.pick(she ? SHE : HE), she, item, many, one, letter: r.pick(LETTERS) };
  },
  problems: (v) => [
    ...(/^[A-Z][a-z]+$/.test(v.name) ? [] : ["The name is not a single capitalised name."]),
    ...(ITEMS.includes(v.item) ? [] : ["The item is not one of the list."]),
    ...(ITEMS.includes(v.item) && KINDS[v.item].includes(v.many) && KINDS[v.item].includes(v.one)
      ? []
      : ["A colour does not suit the item."]),
    ...(v.many !== v.one ? [] : ["The two colours are the same."]),
    ...(LETTERS.includes(v.letter) ? [] : ["The letter is not one of the list."]),
  ],
  answers: (v) => ({ "16": shown(v.letter) }),
  checks: (v) => ({ "16": shownByAlgebra(v.letter) }),
  key: (v) => `${v.name}|${v.item}|${v.many}|${v.one}|${v.letter}`,
  features: () => ({ oddItems: 1, draws: "2 without replacement", event: "both of the many colour", steps: "product then cancel" }),
  slots: (v) => {
    const L = v.letter;
    return {
      name: v.name,
      Pronoun: v.she ? "She" : "He",
      item: v.item,
      items: `${v.item}s`,
      many: v.many,
      one: v.one,
      L,
      target: stack(lin(L, -1), lin(L, 1)),
      p1: stack(L, lin(L, 1)),
      p2: stack(lin(L, -1), L),
      working: shown(L),
    };
  },
};
export default maker;
