/**
 * Pen latency probe (Tim, 8 Dec 2026; docs/tools/PEN-LATENCY.md). Only the pen lab sets it: the ink layer reports each
 * pen movement it draws and the moment the drawing reaches the page, and the lab works out how long ink takes to
 * appear, how many frames are dropped and how good the browser's prediction is. Unset, it costs one check per event.
 */
export interface PenProbe {
  /** A pen movement the layer is drawing: its readings since the last event, and the browser's guesses ahead. */
  moved(event: PointerEvent, readings: readonly PointerEvent[], predicted: readonly PointerEvent[]): void;
  /** The live stroke's drawing has just been put on the page (React commit or canvas draw). */
  drawn(): void;
  /** The pen lifted, or its stroke was dropped. */
  lifted(): void;
}

let probe: PenProbe | undefined;
export const penProbe = () => probe;
export function setPenProbe(next: PenProbe | undefined) { probe = next; }
