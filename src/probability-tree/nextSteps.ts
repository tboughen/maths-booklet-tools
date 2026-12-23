import { childrenOf, depthOf, formatFraction, isFractionText, readProbability, siblingIndex, validate, type Envelope, type TreeDocument } from "../../packages/probability-tree-core/src";

/**
 * The offers behind the tree's next-step chips (campaign change 5). Each only works out what a chip would do; nothing
 * changes until the teacher presses the chip, and then it is one undo step.
 */

/**
 * 1 − p in the form the teacher typed p: 3/8 gives 5/8 and 6/20 gives 14/20 (the denominator is kept, never
 * simplified), 0.3 gives 0.7 and 30% gives 70%. Null when p is not a number from 0 to 1.
 */
export function complementOf(text: string): string | null {
  const t = text.trim().replaceAll("−", "-").replaceAll(" ", "");
  const p = readProbability(t);
  if (!p || p.n < 0n || p.n > p.d) return null;
  if (isFractionText(t)) {
    const [a, b] = t.split("/").map((x) => BigInt(x));
    return `${(b - a).toString()}/${b.toString()}`;
  }
  if (t.endsWith("%")) {
    const percent = readProbability(t.slice(0, -1));
    return percent ? `${formatFraction({ n: percent.d * 100n - percent.n, d: percent.d }, "decimal")}%` : null;
  }
  return formatFraction({ n: p.d - p.n, d: p.d }, "decimal");
}

/** The other branch of a two-branch group whose probability is not yet 1 minus this one's, with that value. */
export function complementOffer(d: TreeDocument, id: string | null): { id: string; text: string } | null {
  const b = id ? d.branches.find((x) => x.id === id) : undefined;
  if (!b) return null;
  const group = childrenOf(d, b.parent);
  if (group.length !== 2) return null;
  const other = group.find((x) => x.id !== b.id)!;
  const text = complementOf(b.probability.text);
  if (!text || other.probability.text.trim() === text) return null;
  return { id: other.id, text };
}

/** True when the branch's probability is an empty space pupils write in: a chip filling it saves a pupil-space answer. */
export function isPupilBlank(d: TreeDocument, id: string): boolean {
  const b = d.branches.find((x) => x.id === id);
  return !!b && !b.probability.text.trim() && b.probability.show === "show";
}

/**
 * Puts a probability into one branch, keeping what pupils see of it. A branch that was an empty space for pupils
 * becomes a pupil space holding the answer (the answers copy shows it; pupils still see a space), never a printed
 * value, as the frequency tree's chip does with counts.
 */
export function setProbability(e: Envelope, id: string, text: string): Envelope {
  const n = structuredClone(e);
  const b = n.document.branches.find((x) => x.id === id);
  if (b) {
    if (isPupilBlank(n.document, id) && text.trim()) b.probability.show = "hidden";
    b.probability.text = text;
  }
  return validate(n);
}

/**
 * Renames that did not reach the later stages (STA-16): the first stage now says Green where the later stages, at
 * the same place in each group, still say Red, and Red is no longer a first-stage outcome.
 */
export function renameOffers(d: TreeDocument): { from: string; to: string }[] {
  const first = childrenOf(d, null);
  const firstNames = new Set(first.map((b) => b.outcome.text.trim()));
  const offers = new Map<string, string>();
  for (const b of d.branches) {
    if (depthOf(d, b.id) < 2) continue;
    const to = first[siblingIndex(d, b)]?.outcome.text.trim();
    const from = b.outcome.text.trim();
    if (!to || !from || from === to || firstNames.has(from)) continue;
    offers.set(from, offers.has(from) && offers.get(from) !== to ? "" : to);
  }
  return [...offers].filter(([, to]) => to).map(([from, to]) => ({ from, to }));
}

/** Renames every later-stage outcome called `from` to `to`, keeping what pupils see of each. */
export function applyRename(e: Envelope, from: string, to: string): Envelope {
  const n = structuredClone(e);
  for (const b of n.document.branches) if (depthOf(n.document, b.id) >= 2 && b.outcome.text.trim() === from) b.outcome.text = to;
  return validate(n);
}
