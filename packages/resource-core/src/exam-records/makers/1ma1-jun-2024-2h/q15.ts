/**
 * June 2024 2H Q15: given that a letter stands for a prime number, rationalise the denominator of 1 over (root of the
 * letter, plus or minus 1), answer in simplest form: (√x ∓ 1)/(x − 1).
 * Difficulty kept: numerator 1, a single letter under the root (stated prime, so x − 1 is never 0 and the root never
 * simplifies), a whole-number term of size 1, one conjugate step with the difference of two squares, and an answer
 * that is one algebraic fraction with nothing to cancel. Only the letter and the sign between root and 1 change
 * (√x − 1 takes the identical single conjugate step to the same denominator x − 1).
 */
import type { ExamMaker } from "../../maker";

type V = { letter: string; minus: boolean };

const LETTERS = ["a", "b", "c", "d", "k", "m", "n", "p", "q", "r", "t", "w", "x", "y"];
const MINUS = "−";

/** (√x − 1)/(x − 1) for + 1 below, (√x + 1)/(x − 1) for − 1 below, letters italic. */
const answerText = (letter: string, topSign: string) => `{√*${letter}* ${topSign} 1/*${letter}* ${MINUS} 1}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q15",
  version: 1,
  title: "Rationalise 1 over the root of a prime letter plus or minus 1",
  draw: (r) => ({ letter: r.pick(LETTERS), minus: r.pick([false, true]) }),
  problems: (v) => [
    ...(LETTERS.includes(v.letter) ? [] : ["The letter is not one of the list."]),
    ...(typeof v.minus === "boolean" ? [] : ["The sign is not + or −."]),
  ],
  // First way: multiply top and bottom by the conjugate; the bottom becomes (√x)² − 1² = x − 1.
  answers: (v) => ({ "15": answerText(v.letter, v.minus ? "+" : MINUS) }),
  // Second way: try each form (√x ± 1)/(x ± 1) numerically at several primes and keep the one equal to the question.
  checks: (v) => {
    const s = v.minus ? -1 : 1;
    for (const top of [1, -1]) {
      for (const bottom of [1, -1]) {
        const ok = [2, 3, 5, 7, 11, 13].every((p) => Math.abs((Math.sqrt(p) + top) / (p + bottom) - 1 / (Math.sqrt(p) + s)) < 1e-12);
        if (ok && bottom === -1) return { "15": answerText(v.letter, top === 1 ? "+" : MINUS) };
      }
    }
    return { "15": "?" };
  },
  key: (v) => `${v.letter}|${v.minus ? "-" : "+"}`,
  features: () => ({ numerator: "1", root: "one prime letter", term: "whole number 1", steps: "one conjugate", answer: "single fraction, nothing cancels" }),
  slots: (v) => ({
    L: `*${v.letter}*`,
    sign: v.minus ? MINUS : "+",
    conj: v.minus ? "+" : MINUS,
    ans: answerText(v.letter, v.minus ? "+" : MINUS),
    // The same answer written another way: (1 − √x)/(1 − x), or (1 + √x)/(x − 1).
    alt: v.minus ? `{1 + √*${v.letter}*/*${v.letter}* ${MINUS} 1}` : `{1 ${MINUS} √*${v.letter}*/1 ${MINUS} *${v.letter}*}`,
  }),
};
export default maker;
