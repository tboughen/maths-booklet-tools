import { fillCells, validate, type Envelope, type Operation } from "../../packages/sample-space-core/src";

/**
 * "Work out every cell" (an explicit, undoable teacher action, never automatic): each cell gets the sum, product,
 * difference or pair of its outcomes, replacing what it held. Every cell keeps its What pupils see and its circle;
 * with `hidden`, a showing cell that the fill writes into (one that was empty or that it changes) becomes a pupil
 * space; a given cell the teacher showed, and the fill leaves as it was, stays shown. Returns how many cells change.
 */
export function fillEveryCell(e: Envelope, operation: Operation, hidden = false): { envelope: Envelope; changed: number } {
  const cleared = structuredClone(e);
  for (const r of cleared.document.rows)
    for (const c of r.cells) {
      c.text = "";
      c.show = "show";
      delete c.ring;
    }
  const filled = fillCells(cleared, operation).envelope;
  const n = structuredClone(e);
  let changed = 0;
  n.document.rows.forEach((r, i) =>
    r.cells.forEach((c, j) => {
      const text = filled.document.rows[i].cells[j].text;
      const written = c.text !== text;
      if (written) changed++;
      if (hidden && c.show === "show" && written && text) c.show = "hidden";
      c.text = text;
    }),
  );
  // As Fill empty cells does: an empty corner takes the operation's sign.
  if (!n.document.corner) n.document.corner = filled.document.corner;
  return { envelope: validate(n), changed };
}
