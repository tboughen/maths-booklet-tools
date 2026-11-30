/**
 * Lets the maths tools steer the pen. The ruler and protractor are solid: while one is out, a pen point that lands
 * inside it is pushed out to an edge, so drawing against an edge gives a clean line along it. Each set of tools
 * registers a guide for its own frame (`.qb-stage-frame`), so the Question Bank and Present never steer each other's pen.
 * A stroke keeps one memo, so once it meets an edge it stays on that edge and never jumps across the tool.
 */
export interface GuideMemo { edges: Record<string, number> }
export type InkGuide = (x: number, y: number, memo: GuideMemo) => [number, number];
const guides = new WeakMap<Element, InkGuide>();
export const setInkGuide = (frame: Element, guide: InkGuide | undefined) => { if (guide) guides.set(frame, guide); else guides.delete(frame); };
/** The guide of the tools over this element's frame, if any are out. */
export const guideFor = (el: Element): InkGuide | undefined => { const frame = el.closest(".qb-stage-frame"); return frame ? guides.get(frame) : undefined; };

/**
 * Ink the maths tools add to a page, as client-pixel points: a compasses arc (`points`, drawn with the chosen pen), or
 * the tracing paper's ink put onto the page (`strokes`, each in its own pen, `size` in view units), as one undo step.
 */
export const INK_ADD = "qb-ink-add";

/**
 * The tracing paper's undo and redo, so the rail's Undo and Redo buttons (not only Ctrl+Z) reach ink on the paper
 * (Tim, 30 Nov 2026). `wantsUndo` is true when the paper changed after the pages last did; `wantsRedo` when the paper
 * was undone after the pages last changed.
 */
export interface PaperHistory { canUndo: () => boolean; canRedo: () => boolean; undo: () => void; redo: () => void }
/** The undo order's name for the tracing paper, beside the page views' keys. */
export const PAPER_KEY = "\u0000tracing-paper";
/**
 * The tracing paper's undo steps (`current`, while it is open) and the pen's undo order (`changed`): false when the
 * paper makes a change, true when a new paper opens or the paper closes and its old steps are gone.
 */
export const paperHistory: { current?: PaperHistory; changed?: (gone: boolean) => void } = {};
export interface InkAddDetail { points?: [number, number][]; strokes?: { kind: "pen" | "highlighter"; colour: string; size: number; points: [number, number][] }[] }
