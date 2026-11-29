/** Where a movable pen rail sits: docked at an edge (right is the default), or floating at a spot in its frame. */
export type RailPlace = "right" | "left" | "top" | "bottom" | { x: number; y: number };
/** A saved place is one of those, or it is ignored. */
export const isRailPlace = (v: unknown): v is RailPlace => v === "right" || v === "left" || v === "top" || v === "bottom" || (!!v && typeof v === "object" && typeof (v as { x: unknown }).x === "number" && typeof (v as { y: unknown }).y === "number");

/** Its outline this close to a side counts as touching it. */
const TOUCH = 2;
/**
 * Where a drag would leave the rail: docked at a side, or floating with its top-left at x, y in the frame. The outline
 * has the floating rail's shape and docks along a side as soon as it touches that side (Tim, 29 Nov 2026: the bottom
 * cue starts the moment the bottom of the pen tools touches the bottom). In a corner the side nearer the pointer wins.
 */
export function dropPlace(box: { x: number; y: number; w: number; h: number }, frame: { width: number; height: number }, pointer: { x: number; y: number }): RailPlace {
  const near: [RailPlace, number][] = [];
  const along = (edge: RailPlace, touching: boolean, distance: number) => { if (touching) near.push([edge, distance]); };
  along("left", box.x <= TOUCH, pointer.x);
  along("right", box.x + box.w >= frame.width - TOUCH, frame.width - pointer.x);
  along("top", box.y <= TOUCH, pointer.y);
  along("bottom", box.y + box.h >= frame.height - TOUCH, frame.height - pointer.y);
  return near.length ? near.sort((p, q) => p[1] - q[1])[0][0] : { x: box.x, y: box.y };
}
