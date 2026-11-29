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
      return { name: "Steps", value: it.steps.map((s) => s.text).join("\n"), max: 300, lines: true };
    default:
      return null;
  }
}

/** The card with the words put back at `path`; null when nothing there takes words. Never touches answers or blanks. */
export function writeField(card: Card, path: string, value: string): Card | null {
  const next = structuredClone(card);
  if (path === "title") {
    next.title = value.trim();
    return next;
  }
  const it = itemAt(next, path);
  if (!it) return null;
  const lines = value
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  switch (it.type) {
    case "text":
    case "info":
    case "claim":
    case "part":
      it.text = value.trim();
      return next;
    case "bullets":
      it.items = lines.length ? lines : [""];
      return next;
    case "steps":
      // Each line keeps its step's label and New tag; extra lines are new steps, and fewer lines drop the last steps.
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
