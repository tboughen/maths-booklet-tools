import type { CalculatorDocument, KeyId } from "../../packages/calculator-core/src";

/** What a key adds to the sum it types, for comparing keys with the input line (NUM-21). Nothing is worked out. */
const KEY_SUM: Partial<Record<KeyId, string>> = { "×10^x": "×10^", "(-)": "-", "x^2": "^2", "x^y": "^", "=": "" };
/**
 * True when the keys and the input line type different sums, so the teacher gets a quiet note. It compares the two
 * as written (3.2 ×10^x 5 types 3.2×10^5) and calculates nothing; keys such as Ans or DEL, or a fraction, skip it.
 */
export function keysDisagree(d: CalculatorDocument): boolean {
  const input = d.display?.input;
  if (!input?.text.trim() || !d.keys.length || /[{}]/.test(input.text)) return false;
  if (d.keys.some((k) => k.key === "" || k.key === "Ans" || k.key === "DEL" || k.key === "AC" || k.key === "S<>D")) return false;
  const typed = d.keys.map((k) => KEY_SUM[k.key as KeyId] ?? k.key).join("");
  const written = input.text.replace(/\s+/g, "").replace(/[*xX]/g, "×").replace(/\//g, "÷").replace(/−/g, "-").replace(/=$/, "");
  return typed !== written;
}
