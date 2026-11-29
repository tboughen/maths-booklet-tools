/**
 * Lets the maths tools steer the pen. The ruler and protractor are solid: while one is out, a pen point that lands
 * inside it is pushed out to its nearest edge, so drawing against an edge gives a clean line along it. The pen's
 * layers pass every pointer position (in client pixels) through `inkGuide.current` before turning it into ink.
 */
export const inkGuide: { current: ((x: number, y: number) => [number, number]) | null } = { current: null };

/** Ink the maths tools add to a page (a compasses arc), as client-pixel points, drawn with the chosen pen. */
export const INK_ADD = "qb-ink-add";
export interface InkAddDetail { points: [number, number][] }
