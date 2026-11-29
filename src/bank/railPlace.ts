/** Where a movable pen rail sits: docked at an edge (right is the default), or floating at a spot in its frame. */
export type RailPlace = "right" | "left" | "top" | "bottom" | { x: number; y: number };
/** A saved place is one of those, or it is ignored. */
export const isRailPlace = (v: unknown): v is RailPlace => v === "right" || v === "left" || v === "top" || v === "bottom" || (!!v && typeof v === "object" && typeof (v as { x: unknown }).x === "number" && typeof (v as { y: unknown }).y === "number");

/** Its outline this close to a side counts as touching it. */
const TOUCH = 2;
/** Less free room than this across the frame counts as crowded; then the pointer must be this close to a side. */
const ROOM = 80, POINTER = 48;
/**
 * Where a drag would leave the rail: docked at a side, or floating with its top-left at x, y in the frame. The outline
 * has the floating rail's shape and docks along a side as soon as it touches that side (Tim, 29 Nov 2026: the bottom
 * cue starts the moment the bottom of the pen tools touches the bottom). In a corner the side nearer the pointer wins.
 */
export function dropPlace(box: { x: number; y: number; w: number; h: number }, frame: { width: number; height: number }, pointer: { x: number; y: number }): RailPlace {
  const near: [RailPlace, number][] = [];
  // A rail nearly as tall as its frame (the Question Bank's, say) can't help touching the top or bottom, so there the
  // pointer itself must come close to that side; likewise for a bar nearly as wide as the frame.
  const tall = box.h >= frame.height - ROOM, wide = box.w >= frame.width - ROOM;
  const along = (edge: RailPlace, touching: boolean, distance: number, crowded: boolean) => { if (touching && (!crowded || distance <= POINTER)) near.push([edge, distance]); };
  along("left", box.x <= TOUCH, pointer.x, wide);
  along("right", box.x + box.w >= frame.width - TOUCH, frame.width - pointer.x, wide);
  along("top", box.y <= TOUCH, pointer.y, tall);
  along("bottom", box.y + box.h >= frame.height - TOUCH, frame.height - pointer.y, tall);
  return near.length ? near.sort((p, q) => p[1] - q[1])[0][0] : { x: box.x, y: box.y };
}
