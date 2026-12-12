/**
 * The Model board (Tim, 6 December 2026; docs/tools/PRESENT-BOOKLETS.md "Model board"): in Present, the booklet's own
 * Worked example and Our turn open on the board with a "Model" button, and build up one step at a time, and the
 * question that starts the Your turn gives ten whiteboard questions like it (the launch's You do cards).
 *
 * Every frame is the booklet's own card drawn by the booklet's own renderer, always in the pupil copy, so the layout
 * never moves under the teacher's ink: a frame only adds marks to the one before it.
 * - A worked example opens BLANK (Tim): its points and dashed steps are taken off the graph, its ratio table cells
 *   are blank and its "Gradient = 3" reads "Gradient =" in its printed place. Each step puts one thing back.
 * - Our turn and the whiteboards open as printed (their blanks blank) and each step fills one row of hidden cells,
 *   then the answer, written in on the line.
 * The card keeps the booklet's own layout (Tim, 7 Dec 2026: it is condensed to fit, and pupils know where things are):
 * its numbered steps stay where they print and the board lights them in place as the frames go.
 * Lettered parts and written working (Tim, 8 Dec 2026) build up the same way, in print order: a worked example's
 * working lines and each part's working are left off its drawing until their step (`hide`); a question's answers are
 * written in, in the answer colour, part by part (`show`: the item drawn from the answers copy, which has the same
 * layout as the pupil copy, so nothing moves).
 */
import { diagramEnvelope, type Card } from "./schema";
import type { Envelope as ConstructionEnvelope } from "../../construction-core/src/index";
import { steppedParts, toolSteps, type ToolMove } from "../../construction-core/src/tool-moves";

/** What a frame adds, so the board can light the right step and colour it on screen (blue right, green up…). */
export type ModelStage = "start" | "points" | "right" | "up" | "segment" | "row" | "scale" | "line" | "reveal" | "answer" | "construct";
export type ModelFrame = { card: Card; stage: ModelStage; /** The card's step to light (0-based), or -1 for none. */ step: number;
  /** A worked example's scaling not yet shown: its arrows and operation slots are left off the drawing. */ quiet?: boolean;
  /** Items left off the drawing ("3", or "4.0" for a part's first item), as the renderer marks them. */ hide?: string[];
  /** Items drawn from the answers copy (their answers written in). */ show?: string[];
  /** A construction step (Tim, 12 Dec 2026): what the maths tools do to draw the parts this frame adds, on the item drawn
   *  at `item` (tool-moves.ts). */ moves?: { item: string; moves: ToolMove[] } };
export type ModelStep = { label: string; text: string };
export type ModelCard = { steps: ModelStep[]; frames: ModelFrame[] };

type Item = Card["items"][number];
type Json = Record<string, unknown>;

/**
 * The step each stage belongs to, for the gradient method's four steps (points, the dashed steps, read the first row,
 * scale): Our turn ticks off the first two and fills the table. A card with fewer steps lights them in the order its
 * stages come.
 */
const STEP_OF: Record<ModelStage, number> = { start: -1, points: 0, right: 1, up: 1, segment: 1, row: 2, scale: 3, line: -1, reveal: -1, answer: 3, construct: -1 };
const GROUP: Record<ModelStage, number> = { start: -1, points: 0, right: 1, up: 1, segment: 1, row: 2, scale: 3, line: 5, reveal: 5, answer: 4, construct: 5 };
/** Stages that write in or put back lines and parts: they leave the lit step as it is. */
const FREE = new Set<ModelStage>(["line", "reveal"]);

const clone = <T>(x: T): T => structuredClone(x);
const graphDoc = (item: Item): Json | null => {
  const d = (item as { diagram?: { tool?: string; envelope?: { document?: Json } } }).diagram;
  return item.type === "diagram" && d?.tool === "graph" && d.envelope?.document ? d.envelope.document : null;
};
/** A construction drawing's envelope (from its spec), or null. */
const constructionOf = (item: Item): ConstructionEnvelope | null => {
  const d = (item as { diagram?: { tool?: string; envelope?: unknown; spec?: unknown } }).diagram;
  if (item.type !== "diagram" || d?.tool !== "construction") return null;
  try { return diagramEnvelope(d as Parameters<typeof diagramEnvelope>[0]) as ConstructionEnvelope; } catch { return null; }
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
  delete (base as { newStep?: true }).newStep;
  // The card keeps the booklet's own layout (Tim, 7 Dec 2026): its steps stay where they print, lit on the board.
  for (const item of base.items) if (item.type === "steps") for (const s of (item as { steps: ModelStep[] }).steps) steps.push({ label: s.label, text: s.text });
  // Every change a frame can make, in order, each as an edit of a card.
  type Change = { stage: ModelStage; apply: (c: Card) => void; /** Hidden items it puts back. */ back?: string[]; show?: string[];
    moves?: ModelFrame["moves"]; /** A construction's step number (0-based), to light the card's own steps in turn. */ build?: number };
  const changes: Change[] = [];
  const blanks: ((c: Card) => void)[] = [];
  const hidden = new Set<string>();
  const nothing = () => {};
  // A worked example's question is its opening text; the text after it is working, put back a line at a time.
  // Its opening texts up to the one that asks ("…?", "Draw the graph."), or just the first.
  const lead = base.items.findIndex((it) => it.type !== "text");
  const asks = base.items.slice(0, lead < 0 ? base.items.length : lead).findIndex((it) => /\?|\b(Draw|Find|Work out|Write|Plot|Show|How)\b/.test((it as { text?: string }).text ?? ""));
  const question = asks < 0 ? 0 : asks;
  const answerOf = (it: Item) => {
    const l = it as { type: string; answer?: string; given?: boolean; blanks?: { answer?: string }[] };
    if (l.type === "answerLine") return !l.given && (!!l.answer || !!l.blanks?.some((b) => b.answer));
    if (l.type === "space") return !!(it as { answer?: string }).answer?.trim();
    if (l.type === "choice") return (it as { answer?: number | null }).answer != null;
    return false;
  };
  base.items.forEach((item, i) => {
    // A construction is drawn part by part, as a pupil draws it (Tim, 12 Dec 2026): a worked example's whole
    // construction, a question's answers. Its parts stay on the drawing, left off (`hide` "item#part") until their step.
    const cons = constructionOf(item);
    if (cons) {
      const parts = blank ? new Set([...steppedParts(cons, true), ...steppedParts(cons, false)]) : steppedParts(cons, false);
      const built = toolSteps(cons, parts);
      if (built.length) {
        const answers = [...cons.document.points, ...cons.document.objects].some((x) => parts.has(x.id) && x.role === "answer");
        for (const s of built) for (const p of s.parts) hidden.add(`${i}#${p}`);
        built.forEach((s, k) => changes.push({
          stage: "construct", apply: nothing, back: s.parts.map((p) => `${i}#${p}`),
          // Answers are drawn only on the answers copy: from the first step the item is drawn from it, its parts still to come left off.
          ...(answers && k === 0 ? { show: [`${i}`] } : {}),
          moves: { item: `${i}`, moves: s.moves }, build: k,
        }));
        return;
      }
    }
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
      if (!reveal.some((r) => r.some(Boolean)) && !ops.some(Boolean)) {
        // A table drawn only on the answers copy is written in whole.
        if (!blank && JSON.stringify(item).includes('"answerOnly":true')) changes.push({ stage: "reveal", apply: nothing, show: [`${i}`] });
        return;
      }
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
    if (item.type === "part") {
      const inner = (item as { items: Item[] }).items;
      const work = blank ? inner.flatMap((it, j) => (it.type === "text" || it.type === "bullets" || it.type === "info" ? [`${i}.${j}`] : [])) : [];
      const answers = inner.flatMap((it, j) => (answerOf(it) ? [`${i}.${j}`] : []));
      work.forEach((k) => hidden.add(k));
      if (work.length) changes.push({ stage: "line", apply: nothing, back: work });
      if (answers.length) changes.push({ stage: "reveal", apply: nothing, show: answers });
      return;
    }
    if (item.type === "text" && blank) {
      const found = writtenAnswer((item as { text: string }).text);
      if (!found) {
        if (i > question) { hidden.add(`${i}`); changes.push({ stage: "line", apply: nothing, back: [`${i}`] }); }
        return;
      }
      // In its printed place: only the answer is left off ("Gradient =") until the last step.
      const before = clone(item);
      blanks.push((c) => { (c.items[i] as { text: string }).text = found.prefix; });
      changes.push({ stage: "answer", apply: (c) => { c.items[i] = clone(before); } });
      return;
    }
    if (item.type === "answerLine" && (item as { answer?: string }).answer && !(item as { given?: boolean }).given) {
      changes.push({ stage: "answer", apply: (c) => { (c.items[i] as { given?: boolean }).given = true; } });
      return;
    }
    if (answerOf(item) || (!blank && item.type === "diagram" && JSON.stringify(item).includes('"answerOnly":true'))) changes.push({ stage: "reveal", apply: nothing, show: [`${i}`] });
  });
  // One written-in answer goes last, whatever order the items print in; several fill in in print order.
  const answers = changes.filter((c) => c.stage === "answer");
  const ordered = answers.length === 1 ? [...changes.filter((c) => c !== answers[0]), answers[0]] : changes;
  // The last working line of a worked example with no other answer is its answer.
  const lastLine = ordered[ordered.length - 1];
  if (!answers.length && lastLine?.stage === "line" && blank) ordered[ordered.length - 1] = { ...lastLine, stage: "answer" };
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
  const off = new Set(hidden), on = new Set<string>();
  const sets = () => ({ ...(off.size ? { hide: [...off] } : {}), ...(on.size ? { show: [...on] } : {}) });
  const frames: ModelFrame[] = [{ card: start, stage: "start", step: -1, quiet: quiet(start), ...sets() }];
  let card2 = start;
  let lit = -1;
  const groups = [...new Set(ordered.map((c) => GROUP[c.stage]).filter((g) => g < 4))];
  // The gradient method's four steps only where its graph is built up; any other card lights its steps in stage order.
  const gradient = steps.length >= 4 && ordered.some((c) => ["points", "right", "up", "segment"].includes(c.stage));
  const stepOf = (stage: ModelStage) => (gradient ? STEP_OF[stage] : stage === "answer" ? (groups.length ? steps.length - 1 : -1) : groups.indexOf(GROUP[stage]));
  // A construction lights the card's steps one a step; a first step that only sets the compasses ("Compasses: more than
  // half of AB") is lit with the first arcs, which open them.
  const builds = ordered.filter((c) => c.build !== undefined).length;
  const opener = builds > 0 && steps.length > builds && /compass|radius|width/i.test(steps[0]?.text ?? "") ? 1 : 0;
  for (const change of ordered) {
    card2 = clone(card2);
    change.apply(card2);
    change.back?.forEach((k) => off.delete(k));
    change.show?.forEach((k) => on.add(k));
    if (change.build !== undefined) lit = Math.max(lit, Math.min(change.build + opener, steps.length - 1));
    else if (!FREE.has(change.stage)) lit = Math.max(lit, Math.min(stepOf(change.stage), steps.length - 1));
    frames.push({ card: card2, stage: change.stage, step: steps.length ? lit : -1, quiet: quiet(card2), ...sets(), ...(change.moves ? { moves: change.moves } : {}) });
  }
  return { steps, frames };
}

/**
 * Where the Model board starts for a launch: the worked section of the launched question's stage. That is the question's
 * own section when it is a worked one (its question is the Our turn), otherwise the nearest worked section before it,
 * passing over the stage's other questions (First steps, Your turn, multiple choice, a mistake) and notes. A stage's
 * end banner, a start banner on a section that is not worked, or any other kind of section (a Check in, a Challenge)
 * ends the search: a question is never modelled with another stage's method.
 */
const PASS: ReadonlySet<string> = new Set(["practice", "diagnostic", "mistake", "notes"]);
export function modelSection(sections: { kind: string; startBanner?: string; endBanner?: string }[], launchSection: number): number | null {
  if (sections[launchSection]?.kind === "worked") return launchSection;
  if (sections[launchSection]?.startBanner) return null;
  for (let s = launchSection - 1; s >= 0; s--) {
    if (sections[s].kind === "worked") return s;
    if (!PASS.has(sections[s].kind) || sections[s].endBanner || sections[s].startBanner) return null;
  }
  return null;
}

/** Leaves a ratio table's arrows and hidden operation slots off a drawn card (a worked example before its scaling step). */
export const quietScaling = (svg: string): string =>
  svg.replace(/<g class="ratio-scaling-arrow">(?:(?!<\/g>)[\s\S])*<\/g>/g, "").replace(/<g class="ratio-operation" data-hidden="true">(?:(?!<\/g>)[\s\S])*<\/g>/g, "");
