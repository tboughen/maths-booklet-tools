/** Where a movable pen rail sits: docked at an edge (right is the default), or floating at a spot in its frame. */
export type RailPlace = "right" | "left" | "top" | "bottom" | { x: number; y: number };
/** A saved place is one of those, or it is ignored. */
export const isRailPlace = (v: unknown): v is RailPlace => v === "right" || v === "left" || v === "top" || v === "bottom" || (!!v && typeof v === "object" && typeof (v as { x: unknown }).x === "number" && typeof (v as { y: unknown }).y === "number");
