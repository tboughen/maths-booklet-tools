import { setTiles, type Envelope } from "../../packages/algebra-tile-core/src";
import { matchPrior } from "../editor-kit/matchPrior";

const key = (t: { count: number; long: number; short: number }) => `${t.count}|${t.long}|${t.short}`;

/**
 * Tiles for typed text, keeping what pupils see from `before` (the tiles when typing began): a term keeps its state
 * by what it is first, so 3x left as a pupil space stays one wherever it lands, then by its place.
 */
export function retypeTiles(current: Envelope, text: string, before: Envelope = current): Envelope {
  const n = structuredClone(setTiles(current, text));
  const was = matchPrior(before.document.terms, n.document.terms.map(key), key);
  n.document.terms.forEach((t, i) => {
    if (was[i]) t.show = was[i].show;
  });
  return n;
}
