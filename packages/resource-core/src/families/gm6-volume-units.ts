/**
 * gm6.06-volume-units: GM6.06 Convert between units of volume (mm³, cm³, m³, litres) (Year 8, Calculating space).
 * Edexcel Higher: "Change 45 cm³ into mm³" (June 2026 3H Q6a: 9% in one Year 11 class's mock, most × 10).
 *
 * Levels: 1 cm³ to mm³ (× 1000) · 2 m³ to cm³ (× 1 000 000) · 3 Backwards: mm³ to cm³ or cm³ to m³ (divide).
 *
 * Exact numbers. Answer: the amount × or ÷ the cube of the length factor, as a fraction; check: the digits moved
 * 3 or 6 places (shiftDigits), never "the point moves" (rule N54).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { div, frac, mul } from "../engine/fraction";
import { dec, isShort } from "./np17-review-helpers";
import { checkA4Template, line, num, oneQuestion, shiftDigits } from "./retrieval-helpers";

export type VolumeUnitValues = { level: number; /** The amount in tenths. */ x: number; /** Level 3: "mm" (mm³ to cm³) or "m" (cm³ to m³). */ to: "" | "mm" | "m" };

const amount = (v: VolumeUnitValues) => frac(v.x, 10);
const from = (v: VolumeUnitValues) => (v.level === 1 ? "cm³" : v.level === 2 ? "m³" : v.to === "mm" ? "mm³" : "cm³");
const into = (v: VolumeUnitValues) => (v.level === 1 ? "mm³" : v.level === 2 ? "cm³" : v.to === "mm" ? "cm³" : "m³");
/** The factor: × 1000, × 1 000 000, ÷ 1000 or ÷ 1 000 000. */
const places = (v: VolumeUnitValues) => (v.level === 1 ? 3 : v.level === 2 ? 6 : v.to === "mm" ? -3 : -6);
const result = (v: VolumeUnitValues) => {
  const p = places(v);
  return p > 0 ? mul(amount(v), frac(10 ** p)) : div(amount(v), frac(10 ** -p));
};

export const volumeUnits: QuestionFamily<VolumeUnitValues> = {
  id: "gm6.06-volume-units",
  version: 1,
  objective: "GM6.06",
  title: "Convert units of volume",
  starterForm: true,
  levels: [
    { level: 1, name: "cm³ to mm³", adds: "1 cm³ is a cube 10 mm each way: 10 × 10 × 10 = 1000 mm³, never 10." },
    { level: 2, name: "m³ to cm³", adds: "1 m³ is 100 × 100 × 100 = 1 000 000 cm³." },
    { level: 3, name: "Backwards", adds: "Divide: mm³ to cm³ ÷ 1000, cm³ to m³ ÷ 1 000 000." },
  ],
  draw(r, level) {
    if (level === 1) return { level, x: r.chance(0.7) ? 10 * r.int(3, 250) : r.int(15, 999), to: "" };
    if (level === 2) return { level, x: r.chance(0.6) ? 10 * r.int(2, 30) : r.int(2, 99), to: "" };
    const to = r.chance(0.5) ? "mm" : "m";
    return { level, x: to === "mm" ? 10 * r.pick([500, 1200, 2500, 4000, 6500, 12000, 25000, 45000, 80000, 150000, 230000]) : 10 * 1000 * r.pick([5, 30, 120, 250, 500, 750, 1500, 2400, 3500]), to };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if ((level < 3) !== (v.to === "")) out.push("Only level 3 goes backwards.");
    if (v.x <= 0) out.push("The amount is positive.");
    if (!isShort(result(v), 3)) out.push("The answer has at most 3 decimal places.");
    return out;
  },
  answer: (v) => `${dec(result(v))} ${into(v)}`,
  check: (v) => `${shiftDigits(dec(amount(v)), places(v))} ${into(v)}`,
  key: (v) => `${v.level}|${v.x}|${v.to}`,
  features: (v): Features => ({ level: v.level, from: from(v), whole: v.x % 10 === 0 ? "whole" : "decimal" }),
  card(v, template) {
    const x = dec(amount(v));
    return oneQuestion(template, {
      ask: `Change ${x} ${from(v)} into ${into(v)}.`,
      part: `${x} ${from(v)} into ${into(v)}`,
      full: [line(Math.abs(places(v)) === 3 ? "1000" : num(1_000_000), v.level === 3 ? from(v) : into(v), `1 ${v.level === 3 ? into(v) : from(v)} =`)],
      answer: line(dec(result(v)), into(v)),
    });
  },
  checkTemplate: checkA4Template,
};

export const GM6_VOLUME = [volumeUnits] as unknown as QuestionFamily<never>[];
