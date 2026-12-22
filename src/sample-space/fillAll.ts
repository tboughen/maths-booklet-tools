import { fillCells, validate, type Envelope, type Operation } from "../../packages/sample-space-core/src";

/**
 * "Work out every cell" (an explicit, undoable teacher action, never automatic): each cell gets the sum, product,
 * difference or pair of its outcomes, replacing what it held. Every cell keeps its What pupils see and its circle;
 * with `hidden`, a cell that was showing becomes a pupil space. Returns how many cells change.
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
      if (c.text !== text) changed++;
      c.text = text;
      if (hidden && c.show === "show") c.show = "hidden";
    }),
  );
  // As Fill empty cells does: an empty corner takes the operation's sign.
  if (!n.document.corner) n.document.corner = filled.document.corner;
  return { envelope: validate(n), changed };
}
