import { isLeaf, isPrime, numberOf, setNode, type Envelope, type FactorDocument } from "../../packages/factor-tree-core/src";

/**
 * Read a typed split for a factor tree (campaign change 4): "6 x 10", "6 × 10", "6*10", "6, 10", "6 10" or
 * "60 = 6 x 10". Structure only: it reads the numbers the teacher typed and works nothing out. A factor left out
 * ("6 x" or "x 10") is a blank for pupils. Returns a teacher-worded reason when the text cannot be read.
 */
export function parseSplit(typed: string): { number: string | null; factors: [string, string] } | string {
  const text = typed.trim();
  if (!text) return "Type the two factors, such as 6 x 10.";
  const [left, right] = text.includes("=") ? text.split("=", 2) : [null, text];
  const number = left === null ? null : left.trim();
  if (number !== null && !/^\d+$/.test(number)) return `"${number}" is not a whole number. Type it as 60 = 6 x 10.`;
  if (text.split("=").length > 2) return "Type one split, such as 60 = 6 x 10.";
  const body = right.trim();
  const sign = /\s*[×xX*,]\s*/;
  let parts: string[];
  if (sign.test(body)) parts = body.split(sign);
  else parts = body.split(/\s+/);
  if (parts.length === 1) return `Type two factors with x between them, such as ${body || "6"} x 10.`;
  if (parts.length > 2) return "A number splits into two factors. Type two, such as 6 x 10.";
  const factors = parts.map((p) => p.trim()) as [string, string];
  for (const f of factors) if (f && !/^\d+$/.test(f)) return `"${f}" is not a whole number. Type factors such as 6 x 10.`;
  if (!factors[0] && !factors[1]) return "Type at least one factor, such as 6 x 10.";
  return { number, factors };
}

/**
 * End numbers the "Circle the end numbers" chip may circle (change 5): typed end numbers the core calls prime that are
 * not circled yet. 6 and 10 after 60 = 6 × 10 are not offered. A pupil space (or a left-out number) is circled only
 * on the answers copy ("hidden"), so a visible circle never marks a space pupils fill.
 */
export function uncircledPrimeEnds(d: FactorDocument): { tree: string; node: string; circled: true | "hidden" }[] {
  return d.trees.flatMap((t) =>
    t.nodes
      .filter((x) => {
        const v = numberOf(x.value);
        return x.parent && isLeaf(t, x.id) && v !== null && isPrime(v) && !x.circled;
      })
      .map((x) => ({ tree: t.id, node: x.id, circled: x.value.show === "show" ? (true as const) : ("hidden" as const) })),
  );
}
/** Circles those end numbers, as one change. */
export const circlePrimeEnds = (e: Envelope) => uncircledPrimeEnds(e.document).reduce((acc, a) => setNode(acc, a.tree, a.node, { circled: a.circled }), e);
