import type { Card, Item, Leaf } from "../../packages/resource-core/src/index";

/**
 * Typing on the page (booklet edit view, Tim 29 Nov 2026). The page marks each card's title and items
 * (renderBooklet with `marks`); a click finds the item's path ("title", "2", or "1.0" inside part 1) and these
 * read and write the words there. Lists (bullets, steps) are edited a line each. Everything else stays in the column.
 */
export interface PageField {
  /** What the teacher is changing, in their words. */
  name: string;
  value: string;
  max: number;
  /** One entry a line (bullets, steps): Enter adds a line, and the box keeps the lines. */
  lines: boolean;
  /** Steps keep their number on the page, so each step's label and New tag stay with it (adding or removing one is in More). */
  count?: number;
}

function itemAt(card: Card, path: string): Item | Leaf | undefined {
  const [a, b] = path.split(".").map(Number);
  const top = card.items[a];
  if (b === undefined) return top;
  return top?.type === "part" ? top.items[b] : undefined;
}

export function readField(card: Card, path: string): PageField | null {
  if (path === "title") return { name: "Question title", value: card.title, max: 60, lines: false };
  const it = itemAt(card, path);
  if (!it) return null;
  switch (it.type) {
    case "text":
      return { name: "Words", value: it.text, max: 600, lines: false };
    case "info":
      return { name: "Key fact", value: it.text, max: 400, lines: false };
    case "claim":
      return { name: "Claim", value: it.text, max: 300, lines: false };
    case "part":
      return { name: "Question part", value: it.text, max: 400, lines: false };
    case "bullets":
      return { name: "Bullet points", value: it.items.join("\n"), max: 200, lines: true };
    case "steps":
      return { name: "Steps", value: it.steps.map((s) => s.text).join("\n"), max: 300, lines: true, count: it.steps.length };
    default:
      return null;
  }
}

/** Why typed words cannot go back as they are, in the teacher's words; "" when they can. */
export function fieldProblem(field: PageField, value: string): string {
  const lines = value.split("\n").map((l) => l.trim()).filter(Boolean);
  const longest = field.lines ? Math.max(0, ...lines.map((l) => l.length)) : value.trim().length;
  if (longest > field.max) return `${field.lines ? "A line" : "This"} is ${longest} characters; the most is ${field.max}. Shorten it, or press Esc to leave it as it was.`;
  if (field.count !== undefined && lines.length !== field.count) return `Keep ${field.count} lines, one for each step. To add or remove a step, use More in the column.`;
  return "";
}

/** Line breaks and other control characters become spaces where a field takes one line. */
// eslint-disable-next-line no-control-regex -- control characters are what this removes
const oneLine = (s: string) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/ {2,}/g, " ").trim();

/** The card with the words put back at `path`; null when nothing there takes words. Never touches answers or blanks. */
export function writeField(card: Card, path: string, value: string): Card | null {
  const next = structuredClone(card);
  if (path === "title") {
    next.title = oneLine(value);
    return next;
  }
  const it = itemAt(next, path);
  if (!it) return null;
  const lines = value
    .split("\n")
    .map(oneLine)
    .filter(Boolean);
  switch (it.type) {
    case "text":
    case "info":
    case "claim":
    case "part":
      it.text = oneLine(value);
      return next;
    case "bullets":
      it.items = lines.length ? lines : [""];
      return next;
    case "steps":
      // Each line keeps its step's label and New tag (fieldProblem keeps the count the same on the page).
      it.steps = (lines.length ? lines : [""]).map((text, i) => ({ ...(it.steps[i] ?? { label: "" }), text }));
      return next;
    default:
      return null;
  }
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The saved words as the box shows them: *x* in maths italics, one line a row. */
export function toHtml(value: string): string {
  return value
    .split("\n")
    .map((line) => escape(line).replace(/\*([^*]+)\*/g, '<i class="bk-m">$1</i>'))
    .join("<br>");
}

/** The box's contents back as saved words: italics become *x*, and each line or paragraph its own line. */
export function fromHtml(root: Node): string {
  let out = "";
  const walk = (node: Node, italic: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? "").replace(/\u00a0/g, " ");
      out += italic && text.trim() ? text.replace(/^(\s*)(.*?)(\s*)$/s, "$1*$2*$3") : text;
      return;
    }
    if (!(node instanceof Element)) return;
    const tag = node.tagName;
    if (tag === "BR") {
      out += "\n";
      return;
    }
    const block = (tag === "DIV" || tag === "P") && node !== root;
    if (block && out && !out.endsWith("\n")) out += "\n";
    const it = italic || tag === "I" || tag === "EM";
    node.childNodes.forEach((c) => walk(c, it));
  };
  root.childNodes.forEach((c) => walk(c, false));
  return out.replace(/\*\*/g, "").replace(/\n+$/, "");
}

/** A card's working and drawing spaces, with where each sits, for the column's plain "Space to write" choice. */
export function spacesOf(card: Card): { path: number[]; kind: "working" | "drawing"; heightMm: number }[] {
  const out: { path: number[]; kind: "working" | "drawing"; heightMm: number }[] = [];
  card.items.forEach((it, i) => {
    if (it.type === "space") out.push({ path: [i], kind: it.kind, heightMm: it.heightMm });
    if (it.type === "part") it.items.forEach((leaf, j) => leaf.type === "space" && out.push({ path: [i, j], kind: leaf.kind, heightMm: leaf.heightMm }));
  });
  return out;
}
/** The sizes a teacher picks from, in millimetres of printed height. */
export const SPACE_SIZES: [number, string][] = [
  [12, "Small (a line or two)"],
  [20, "Medium (about 3 lines)"],
  [35, "Large (about 5 lines)"],
  [60, "Very large (half a page column)"],
];
/** The first sentence of a check's message, for the one-line list (the whole message stays under All checks). */
export const firstSentence = (s: string) => {
  const m = /^(.+?[.!?])(\s|$)/.exec(s.trim());
  return m ? m[1] : s.trim();
};
