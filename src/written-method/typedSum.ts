import { METHOD_NAMES, type Method } from "../../packages/written-method-core/src";

export type TypedSum = { method: Method; numbers: string[]; reading: string };

const NUMBER = /^\d+(\.\d+)?$/;
const SIGN_OF: Record<string, "+" | "−" | "×" | "÷"> = { "+": "+", "-": "−", "−": "−", "–": "−", x: "×", X: "×", "*": "×", "×": "×", "÷": "÷", "/": "÷" };

/**
 * Read a typed sum for a written method (campaign change 4): "346 x 27", "4758 + 2696", "6003 - 2478", "936 ÷ 4" or
 * "846 / 15". It picks the method and the numbers only: it never works anything out. Division is short division by
 * a divisor up to 12 and long division otherwise; "long" or "short" in the text chooses. Returns a teacher-worded
 * reason when the text cannot be read.
 */
export function parseSum(typed: string): TypedSum | string {
  let text = typed.trim();
  if (!text) return "Type a sum, such as 346 x 27 or 936 ÷ 4.";
  let wants: "long" | "short" | null = null;
  text = text.replace(/\b(long|short)(\s+division)?\b/gi, (_, w: string) => {
    wants = w.toLowerCase() as "long" | "short";
    return " ";
  });
  text = text.replace(/=\s*\??\s*$/, "").trim();
  const tokens = text.match(/\d+(?:\.\d+)?|[+\-−–xX*×÷/]|\S/g) ?? [];
  const numbers: string[] = [];
  const signs: string[] = [];
  tokens.forEach((t, i) => {
    if (i % 2 === 0) numbers.push(t);
    else signs.push(SIGN_OF[t] ?? t);
  });
  if (numbers.length < 2 || signs.length !== numbers.length - 1) return "Type two numbers with a sign between them, such as 346 x 27.";
  const bad = numbers.find((n) => !NUMBER.test(n));
  if (bad) return `"${bad}" is not a number. Type a sum such as 346 x 27.`;
  const sign = signs[0];
  if (!["+", "−", "×", "÷"].includes(sign)) return `"${sign}" is not a sign. Use +, −, x or ÷.`;
  if (signs.some((s) => s !== sign)) return "Use one kind of sign, such as 365 + 278 + 104.";
  if (sign !== "+" && numbers.length > 2) return `${sign === "×" ? "Long multiplication" : sign === "÷" ? "Division" : "Column subtraction"} takes two numbers.`;
  if (numbers.length > 4) return "Column addition takes at most four numbers.";
  let method: Method;
  if (sign === "+") method = "add";
  else if (sign === "−") method = "subtract";
  else if (sign === "×") method = "multiply";
  else {
    const divisor = Number(numbers[1]);
    method = wants === "long" ? "long-division" : wants === "short" ? "short-division" : Number.isInteger(divisor) && divisor <= 12 ? "short-division" : "long-division";
  }
  return { method, numbers, reading: `${METHOD_NAMES[method]}: ${numbers.join(` ${sign} `)}` };
}
