import { RENDERER_VERSION, forView, keysFromSequence, part, validate, WIDTH_MM, type Display, type Envelope, type Key, type Result } from "./index";

const env = (display: Display | null, keys: Key[] = []): Envelope => validate({ kind: "calculator-display", schemaVersion: 1, rendererVersion: RENDERER_VERSION, document: { display, keys } });
const finish = (e: Envelope, worked: boolean) => (worked ? forView(e, "answer") : e);
const disp = (input: string | null, result: Result | null, extra: Partial<Display> = {}): Display => ({
  input: input === null ? null : part(input),
  result,
  indicators: false,
  widthMm: WIDTH_MM.default,
  ...extra,
});
const sf = (m: string, p: string, ms: "shown" | "hidden" = "shown", ps: "shown" | "hidden" = "shown"): Result => ({ format: "standard", mantissa: part(m, ms), exponent: part(p, ps) });
const hide = (keys: Key[], at: number[]) => keys.map((k, j) => (at.includes(j) ? { ...k, state: "hidden" as const } : k));

/**
 * Editable starting points. Edexcel asks pupils to work out standard form on a calculator and give the answer in
 * standard form (June 2017 2F Q15 (b), June 2018 3F Q18, Nov 2025 3F Q21 (a), June 2018 3H Q9 (a) to 3 significant
 * figures); a display and key strip teach how. Pupil blanks stay blank; the worked copy prints them.
 */
export const examples: { id: string; title: string; note: string; source?: string; make: (worked: boolean) => Envelope }[] = [
  {
    id: "standard-form-display",
    title: "Read a standard form display",
    note: "(2.4 × 10³) × (9.5 × 10⁵) typed with the ×10ˣ key; the display shows 2.28 × 10⁹ (June 2017 2F Q15 (b) form).",
    source: "1MA1_JUN_2017_2F_Q15",
    make: (w) => finish(env(disp("(2.4×10^3)×(9.5×10^5)", sf("2.28", "9"))), w),
  },
  {
    id: "fraction-display",
    title: "A fraction on the input line",
    note: "8.4 × 10⁴ over 3.2 × 10⁵, as Nov 2025 3F Q21 (a) prints it; pupils write what the display shows.",
    source: "1MA1_NOV_2025_3F_Q21",
    make: (w) => finish(env(disp("{8.4×10^4/3.2×10^5}", sf("2.625", "-1", "hidden", "hidden"))), w),
  },
  {
    id: "e-notation",
    title: "E notation: what does it mean?",
    note: "An older display shows 4.7E6. Pupils write it in standard form (4.7 × 10⁶), not 4.7⁶.",
    make: (w) => finish(env(disp("4.7×10^6", { format: "e", mantissa: part("4.7"), exponent: part("6"), pad: false })), w),
  },
  {
    id: "e-notation-padded",
    title: "E notation with two-digit powers",
    note: "3.2E−05: the 0 in the power changes nothing; it is 3.2 × 10⁻⁵.",
    make: (w) => finish(env(disp(null, { format: "e", mantissa: part("3.2"), exponent: part("-5"), pad: true }, { indicators: true })), w),
  },
  {
    id: "ordinary-number-display",
    title: "An ordinary-number display",
    note: "(8.4 × 10⁷) ÷ (2.1 × 10²) shows 400000; pupils write it as 4 × 10⁵ (June 2018 3F Q18 form).",
    source: "1MA1_JUN_2018_3F_Q18",
    make: (w) => finish(env(disp("(8.4×10^7)÷(2.1×10^2)", { format: "decimal", value: part("400000") })), w),
  },
  {
    id: "round-the-display",
    title: "A long display to round",
    note: "21612903.23 to write in standard form correct to 3 significant figures (June 2018 3H Q9 (a) form).",
    source: "1MA1_JUN_2018_3H_Q9",
    make: (w) => finish(env(disp("6.7×10^5÷3.1×10^-2", { format: "decimal", value: part("21612903.23") })), w),
  },
  {
    id: "power-to-fill",
    title: "Fill in the power",
    note: "The display shows 3.5 × 10 to a power pupils fill in: a negative power from a small answer.",
    make: (w) => finish(env(disp("0.00035", sf("3.5", "-4", "shown", "hidden"))), w),
  },
  {
    id: "key-sequence",
    title: "Key sequence for a division",
    note: "6.3 ×10ˣ 8 ÷ 1.4 ×10ˣ (−) 3 =, with the display 4.5 × 10¹¹; the ×10ˣ and (−) keys are for pupils to fill.",
    make: (w) => finish(env(disp("6.3×10^8÷1.4×10^-3", sf("4.5", "11")), hide(keysFromSequence("6.3 ×10^x 8 ÷ 1.4 ×10^x (-) 3 ="), [3, 9, 10])), w),
  },
  {
    id: "type-a-number",
    title: "Type a number in standard form",
    note: "The keys to type 2.5 × 10⁻⁴: pupils fill every key after 2.5.",
    make: (w) => finish(env(null, hide(keysFromSequence("2.5 ×10^x (-) 4 ="), [3, 4, 5, 6])), w),
  },
];

export const plainSets: { id: string; title: string; note: string; make: () => Envelope }[] = [
  { id: "display", title: "Display", note: "An input line and a standard form result; change either, or leave parts for pupils.", make: () => examples[0].make(false) },
  { id: "display-and-keys", title: "Display and keys", note: "The keys that type 2.5 × 10⁻⁴, and the display they make.", make: () => env(disp("2.5×10^-4", { format: "decimal", value: part("0.00025") }), keysFromSequence("2.5 ×10^x (-) 4 =")) },
];
