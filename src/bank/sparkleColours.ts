/** The two sparkle pens: stroke colours `rainbow` and `galaxy`, drawn by `sparkle.tsx`. */
export const SPARKLES = { rainbow: "Rainbow sparkle", galaxy: "Galaxy sparkle" } as const;
export type Sparkle = keyof typeof SPARKLES;
export const isSparkle = (colour: string): colour is Sparkle => Object.hasOwn(SPARKLES, colour);
/** A plain colour standing in for a sparkle pen where a picture can't go (the pointer). */
export const sparkleSwatch: Record<Sparkle, string> = { rainbow: "#e8730c", galaxy: "#7b3fc4" };
/** Sparkle ink is wider than plain ink, so the glitter shows. */
export const sparkleWidth = (size: number) => Math.max(3.7, size * 1.6);
