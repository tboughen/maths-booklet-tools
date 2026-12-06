/**
 * The Model board (Tim, 6 December 2026; docs/tools/PRESENT-BOOKLETS.md "Model board"): in Present, the booklet's own
 * Worked example and Our turn open on the board with a "Model" button, and build up one step at a time, and the
 * question that starts the Your turn gives ten whiteboard questions like it (the launch's You do cards).
 *
 * Every frame is the booklet's own card drawn by the booklet's own renderer, always in the pupil copy, so the layout
 * never moves under the teacher's ink: a frame only adds marks to the one before it.
 * - A worked example opens BLANK (Tim): its points and dashed steps are taken off the graph, its ratio table cells
 *   are blank and its "Gradient = 3" answer is an empty answer line. Each step puts one thing back.
 * - Our turn and the whiteboards open as printed (their blanks blank) and each step fills one row of hidden cells,
 *   then the answer, written in on the line.
 * The card's numbered steps are left out of the drawing and shown beside it on the board, lit as the frames go.
 */
import type { Card } from "./schema";

/** What a frame adds, so the board can light the right step and colour it on screen (blue right, green up…). */
export type ModelStage = "start" | "points" | "right" | "up" | "segment" | "row" | "scale" | "answer";
export type ModelFrame = { card: Card; stage: ModelStage; /** The card's step to light (0-based), or -1 for none. */ step: number;
  /** A worked example's scaling not yet shown: its arrows and operation slots are left off the drawing. */ quiet?: boolean };
export type ModelStep = { label: string; text: string };
export type ModelCard = { steps: ModelStep[]; frames: ModelFrame[] };

type Item = Card["items"][number];
type Json = Record<string, unknown>;

/**
 * The step each stage belongs to, for the gradient method's four steps (points, the dashed steps, read the first row,
 * scale): Our turn ticks off the first two and fills the table. A card with fewer steps lights them in the order its
 * stages come.
 */
const STEP_OF: Record<ModelStage, number> = { start: -1, points: 0, right: 1, up: 1, segment: 1, row: 2, scale: 3, answer: 3 };
const GROUP: Record<ModelStage, number> = { start: -1, points: 0, right: 1, up: 1, segment: 1, row: 2, scale: 3, answer: 4 };

const clone = <T>(x: T): T => structuredClone(x);
const graphDoc = (item: Item): Json | null => {
  const d = (item as { diagram?: { tool?: string; envelope?: { document?: Json } } }).diagram;
  return item.type === "diagram" && d?.tool === "graph" && d.envelope?.document ? d.envelope.document : null;
};
const tableDoc = (item: Item): Json | null => {
  const d = (item as { diagram?: { tool?: string; envelope?: { document?: Json } } }).diagram;
  return item.type === "diagram" && d?.tool === "ratio-table" && d.envelope?.document ? d.envelope.document : null;
};
type Cell = { kind: string; value?: string; line?: boolean };
type Row = { id: string; cells: Cell[] };
type Transition = { from: string; to: string; hidden?: boolean };
type GraphObject = { id: string; kind: string; display?: string; start?: { x: number; y: number }; end?: { x: number; y: number } };

/** "**Gradient = 3**" (a worked example's written answer, always bold) as its prefix and answer, or null. */
function writtenAnswer(text: string): { prefix: string; answer: string } | null {
  const m = /^\s*\*\*([^=*]{1,38}?)\s*=\s*([^=*]{1,30}?)\*\*\s*$/.exec(text);
  return m ? { prefix: `**${m[1]} =**`, answer: m[2].trim() } : null;
}

/**
 * The frames for one card. `blank` is true for a worked example (everything printed, so it opens blank) and false for a
 * question (Our turn, a whiteboard), which opens as the pupils see it.
 */
export function modelCard(card: Card, blank: boolean): ModelCard {
  const steps: ModelStep[] = [];
  const base = clone(card);
  base.title = "";
  // No New step strip (N38): the board's card heading says what it is, and the strip would be cut by the crop.
  if ("newStep" in base) (base as { newStep?: boolean }).newStep = false;
  base.items = base.items.filter((item) => {
    if (item.type !== "steps") return true;
    for (const s of (item as { steps: ModelStep[] }).steps) steps.push({ label: s.label, text: s.text });
    return false;
  });
  // A drawing that sat beside the steps now starts the card.
  if (base.items[0] && "beside" in base.items[0]) delete (base.items[0] as { beside?: true }).beside;
  // Every change a frame can make, in order, each as an edit of a card.
  type Change = { stage: ModelStage; apply: (c: Card) => void };
  const changes: Change[] = [];
  const blanks: ((c: Card) => void)[] = [];
  base.items.forEach((item, i) => {
    const graph = graphDoc(item);
    if (graph && blank) {
      const objects = graph.objects as GraphObject[];
      const points = objects.filter((o) => o.kind === "point").map((o) => o.id);
      const segments = objects.filter((o) => o.kind === "straight" && o.display === "segment");
      const working = new Set([...points, ...segments.map((o) => o.id)]);
      if (!working.size) return;
      const keep = (c: Card, shown: Set<string>) => {
        const doc = graphDoc(c.items[i])!;
        doc.objects = objects.filter((o) => !working.has(o.id) || shown.has(o.id)).map(clone);
      };
      const shown = new Set<string>();
      blanks.push((c) => keep(c, new Set()));
      const add = (ids: string[], stage: ModelStage) => {
        ids.forEach((id) => shown.add(id));
        const now = new Set(shown);
        changes.push({ stage, apply: (c) => keep(c, now) });
      };
      if (points.length) add(points, "points");
      for (const s of segments) {
        const flat = s.start && s.end && s.start.y === s.end.y, upright = s.start && s.end && s.start.x === s.end.x;
        add([s.id], flat ? "right" : upright ? "up" : "segment");
      }
      return;
    }
    const table = tableDoc(item);
    if (table) {
      const rows = table.rows as Row[];
      const transitions = (table.transitions ?? []) as Transition[];
      // Which cells and operations each row reveals: in a worked example every number; in a question its hidden ones.
      const reveal = rows.map((r) => r.cells.map((cell) => (blank ? cell.kind === "number" : cell.kind === "hidden")));
      const ops = transitions.map((t) => (blank ? !t.hidden : !!t.hidden));
      if (!reveal.some((r) => r.some(Boolean)) && !ops.some(Boolean)) return;
      const set = (c: Card, upTo: number) => {
        const doc = tableDoc(c.items[i])!;
        doc.rows = rows.map((r, ri) => ({
          ...r,
          cells: r.cells.map((cell, ci) => {
            if (!reveal[ri][ci] || !cell.value) return { ...cell };
            return ri <= upTo ? { kind: "number", value: cell.value } : { kind: "hidden", value: cell.value, ...(cell.line ? { line: true } : {}) };
          }),
        }));
        if (transitions.length)
          doc.transitions = transitions.map((t, ti) => {
            if (!ops[ti]) return { ...t };
            const to = rows.findIndex((r) => r.id === t.to);
            const rest = { ...t };
            delete rest.hidden;
            return to <= upTo ? rest : { ...rest, hidden: true };
          });
      };
      if (blank) blanks.push((c) => set(c, -1));
      rows.forEach((r, ri) => {
        const opHere = transitions.some((t, ti) => ops[ti] && t.to === r.id);
        if (!reveal[ri].some(Boolean) && !opHere) return;
        changes.push({ stage: ri === 0 ? "row" : "scale", apply: (c) => set(c, ri) });
      });
      return;
    }
    if (item.type === "text" && blank) {
      const found = writtenAnswer((item as { text: string }).text);
      if (!found) return;
      // On a row of its own: a line squeezed beside a table is too short to write on.
      const line = { type: "answerLine", prefix: found.prefix, suffix: "", answer: found.answer, inline: true };
      blanks.push((c) => { c.items[i] = clone(line) as Item; });
      changes.push({ stage: "answer", apply: (c) => { c.items[i] = { ...clone(line), given: true } as Item; } });
      return;
    }
    if (item.type === "answerLine" && (item as { answer?: string }).answer && !(item as { given?: boolean }).given) {
      changes.push({ stage: "answer", apply: (c) => { (c.items[i] as { given?: boolean }).given = true; } });
    }
  });
  // The answer always comes last, whatever order the items print in.
  const ordered = [...changes.filter((c) => c.stage !== "answer"), ...changes.filter((c) => c.stage === "answer")];
  const start = clone(base);
  blanks.forEach((b) => b(start));
  // In a worked example the table's arrows wait for its first scaling step (removing them would move the table).
  // Only while every scaling the frames reveal is still hidden; later ones show their slot until their step.
  const quiet = (c: Card) => blank && c.items.some((item, i) => {
    const before = ((tableDoc(base.items[i]) ?? { transitions: [] }).transitions ?? []) as Transition[];
    const now = ((tableDoc(item)?.transitions ?? []) as Transition[]);
    const ours = now.filter((_, ti) => !before[ti]?.hidden);
    return ours.length > 0 && ours.every((t) => t.hidden);
  });
  const frames: ModelFrame[] = [{ card: start, stage: "start", step: -1, quiet: quiet(start) }];
  let card2 = start;
  let lit = -1;
  const groups = [...new Set(ordered.map((c) => GROUP[c.stage]).filter((g) => g < 4))];
  const stepOf = (stage: ModelStage) => (steps.length >= 4 ? STEP_OF[stage] : stage === "answer" ? steps.length - 1 : groups.indexOf(GROUP[stage]));
  for (const change of ordered) {
    card2 = clone(card2);
    change.apply(card2);
    lit = Math.max(lit, Math.min(stepOf(change.stage), steps.length - 1));
    frames.push({ card: card2, stage: change.stage, step: steps.length ? lit : -1, quiet: quiet(card2) });
  }
  return { steps, frames };
}

/**
 * Where the Model board starts for a launch: the worked section just before the launched question's section (notes may
 * sit between), or the launched question's own section when it is a worked one (its question is the Our turn).
 */
export function modelSection(sections: { kind: string }[], launchSection: number): number | null {
  if (sections[launchSection]?.kind === "worked") return launchSection;
  for (let s = launchSection - 1; s >= 0; s--) {
    if (sections[s].kind === "worked") return s;
    if (sections[s].kind === "practice") return null;
  }
  return null;
}

/** Leaves a ratio table's arrows and hidden operation slots off a drawn card (a worked example before its scaling step). */
export const quietScaling = (svg: string): string =>
  svg.replace(/<g class="ratio-scaling-arrow">(?:(?!<\/g>)[\s\S])*<\/g>/g, "").replace(/<g class="ratio-operation" data-hidden="true">(?:(?!<\/g>)[\s\S])*<\/g>/g, "");
