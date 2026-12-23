import { partCount, type Item } from "../../packages/fraction-core/src";

/** A label typed as a fraction, such as 3/8, for the explicit "Shade 3 of 8" chip (change 5). */
const FRACTION_LABEL = /^\s*(\d+)\s*\/\s*(\d+)\s*$/;

/**
 * A label typed as a fraction whose shape has that many parts, shaded differently: the chip offers to shade the
 * first parts to match. It is only ever offered; the teacher presses it (change 5). Hidden labels are not read (the
 * page checks), so nothing the pupils must find is acted on. A shape with answer parts is a pupil shading task: the
 * chip is never offered there, so answer parts are never wiped.
 */
export function shadeOffer(item: Item): { n: number; of: number } | null {
  if (item.answer.length > 0) return null;
  const m = FRACTION_LABEL.exec(item.label.text);
  if (!m) return null;
  const n = Number(m[1]),
    of = Number(m[2]);
  if (of !== partCount(item) || n > of || item.shaded.length === n) return null;
  return { n, of };
}
