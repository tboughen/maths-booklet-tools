/** Where a live tool's question is on its side, for the question card beside the tool (LiveOverlay.tsx). */
import type { LiveToolSpot } from "../../../packages/resource-core/src/booklet-launch";

const MM_PT = 72 / 25.4;
/** Where a chip opened the tool: its side and the chip's box, in PDF points. */
export type LiveOpen = { url: string; side: number; box: { x: number; y: number; w: number; h: number }; /** The chip's words, e.g. "Live tool y = 2x + 1". */ label?: string };

/** The board's heading: the section's title, or the chip's own words without "Live tool". */
export const liveTitle = (open: LiveOpen, spot?: LiveToolSpot) => spot?.title ?? (open.label?.replace(/^Live tool\s*/i, "").trim() || "Live tool");
export type Box = { x: number; y: number; w: number; h: number };

/**
 * The part of the side to show as the question: from the section's heading (where the chip prints) to the foot of its
 * cards on that side, from the lesson's own plan when Present has it; otherwise from the heading to the foot of the side.
 */
export function questionBox(open: LiveOpen, page: { width: number; height: number }, spot?: LiveToolSpot): Box {
  const top = Math.max(0, open.box.y - 4);
  if (spot) {
    const x = spot.x * MM_PT - 3, bottom = (spot.y + spot.h) * MM_PT + 3;
    if (bottom > top) return { x: Math.max(0, x), y: top, w: Math.min(page.width, spot.w * MM_PT + 6), h: bottom - top };
  }
  const margin = 26;
  return { x: margin, y: top, w: page.width - 2 * margin, h: Math.max(40, page.height - margin - top) };
}

