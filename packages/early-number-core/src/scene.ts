/**
 * Position scenes (ELC5.04, Entry Level Certificate Entry 1, spec 13.1 position words; Tim's tooling map, 13 Dec 2026):
 * one simple object on, in, above, under, behind, in front of, next to or between a box, table, chair or shelf.
 * The position word is the answer, so it lives in the item's label: a pupil blank, a shown word or a hidden answer.
 * The picture never prints the word.
 *
 * Every scene is a clean line drawing in a slight oblique view, so depth reads: "behind" is partly hidden by the
 * box, "in front of" covers the bottom of the box and stands lower, "in" is drawn in an open box whose front is
 * see-through, "above" leaves a clear gap and "on" rests on the top.
 */
import { z } from "zod";

export const SCENE_OBJECTS = ["ball", "cup", "cat", "teddy", "book", "apple"] as const;
export type SceneObject = (typeof SCENE_OBJECTS)[number];
export const PLACES = ["box", "table", "chair", "shelf"] as const;
export type Place = (typeof PLACES)[number];
export const POSITIONS = ["on", "in", "above", "under", "behind", "in-front", "next-to", "between"] as const;
export type Position = (typeof POSITIONS)[number];

/** The word a pupil writes for each position, as the editor offers it for a hidden answer. */
export const POSITION_WORDS: Record<Position, string> = {
  on: "on",
  in: "in",
  above: "above",
  under: "under",
  behind: "behind",
  "in-front": "in front of",
  "next-to": "next to",
  between: "between",
};
/** Other words that mean the same position (a teacher note checks a typed answer against the picture). */
export const POSITION_SYNONYMS: Record<Position, string[]> = {
  on: ["on", "on top of", "on top"],
  in: ["in", "inside"],
  above: ["above", "over"],
  under: ["under", "below", "underneath", "beneath"],
  behind: ["behind"],
  "in-front": ["in front of", "in front"],
  "next-to": ["next to", "beside", "by"],
  between: ["between"],
};
/**
 * Where each place can hold an object so the picture reads one way only. "In" needs an open box; "behind" and
 * "in front of" need something solid to hide or be hidden by (a table or chair hides nothing behind it, and a pupil
 * would see the object between the legs); "under" needs room underneath; a wall shelf has no floor beside it.
 */
export const PLACE_POSITIONS: Record<Place, readonly Position[]> = {
  box: ["on", "in", "above", "behind", "in-front", "next-to", "between"],
  table: ["on", "above", "under", "next-to", "between"],
  chair: ["on", "above", "under", "next-to", "between"],
  shelf: ["on", "above", "under"],
};
/** Positions that can take a second object: between the place and it, or next to it (then the place is not drawn). */
export const SECOND_POSITIONS: readonly Position[] = ["between", "next-to"];

export const sceneFields = {
  type: z.literal("scene"),
  object: z.enum(SCENE_OBJECTS),
  place: z.enum(PLACES),
  position: z.enum(POSITIONS),
  /** Between: the object stands between the place and this one (two of the place when left out). Next to: the object stands next to this one. */
  second: z.enum(SCENE_OBJECTS).optional(),
};

/** Why a scene cannot be drawn, or null. */
export function sceneProblem(s: { place: Place; position: Position; second?: SceneObject }): string | null {
  if (!PLACE_POSITIONS[s.place].includes(s.position)) {
    const why: Partial<Record<Position, string>> = {
      in: "Only a box is drawn open, so put things in a box.",
      behind: "Only a box hides part of what is behind it (a pupil would see it between legs), so use a box for behind.",
      "in-front": "Use a box for in front of: it pairs with behind.",
      under: "A box sits on the floor: put things under a table, chair or shelf.",
      "next-to": "A wall shelf has no floor beside it: use a box, table or chair for next to.",
      between: "A wall shelf has no floor beside it: use a box, table or chair for between.",
    };
    return why[s.position] ?? `A ${s.place} can't show ${POSITION_WORDS[s.position]}.`;
  }
  if (s.second && !SECOND_POSITIONS.includes(s.position)) return "A second object is only for between and next to.";
  return null;
}

export const OBJECT_NAMES: Record<SceneObject, string> = { ball: "ball", cup: "cup", cat: "cat", teddy: "teddy", book: "book", apple: "apple" };

/* ---------- Drawing ---------- */

/** Scene units to millimetres: the art is drawn in units and printed at this fixed size. */
export const SCENE_SCALE = 1.25;
const K = SCENE_SCALE;
const num = (v: number) => String(Math.round(v * 1000) / 1000);
/** Stroke widths in millimetres, written in scene units. */
const W = { place: 0.45 / K, object: 0.35 / K, fine: 0.22 / K };
type Tints = { top: string; front: string; side: string; inside: string };
/** Places are lightly tinted so a solid box reads as solid: grey in black and white, card brown and wood in colour. */
const TINTS: Record<"grey" | "colour", Tints> = {
  grey: { top: "#f2f2f2", front: "#e3e3e3", side: "#cfcfcf", inside: "#a8a8a8" },
  colour: { top: "#f3e3c6", front: "#e6c995", side: "#d2ad72", inside: "#9c7b4a" },
};
const poly = (pts: number[][], fill: string, w = W.place) =>
  `<path d="M${pts.map((p) => `${num(p[0])} ${num(p[1])}`).join("L")}Z" fill="${fill}" stroke="black" stroke-width="${num(w)}" stroke-linejoin="round"/>`;
const rect = (x: number, y: number, w: number, h: number, fill: string, sw = W.place) =>
  `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" fill="${fill}" stroke="black" stroke-width="${num(sw)}" stroke-linejoin="round"/>`;
const path = (d: string, fill = "white", sw = W.object, extra = "") => `<path d="${d}" fill="${fill}" stroke="black" stroke-width="${num(sw)}" stroke-linejoin="round" stroke-linecap="round"${extra}/>`;
const dot = (x: number, y: number, r = 0.42) => `<circle cx="${num(x)}" cy="${num(y)}" r="${num(r)}" fill="black"/>`;

/** Each object stands on (0, 0), drawn upwards; `box` is its extent left, right and top in scene units. */
const OBJECT_ART: Record<SceneObject, { l: number; r: number; t: number; svg: string }> = {
  ball: {
    l: -5,
    r: 5,
    t: -10,
    svg: `<circle cx="0" cy="-5" r="5" fill="white" stroke="black" stroke-width="${num(W.object)}"/>${path("M0 -10C-2.7 -7.6 -2.7 -2.4 0 0M0 -10C2.7 -7.6 2.7 -2.4 0 0M-4.7 -6.6C-1.6 -5.2 1.6 -5.2 4.7 -6.6", "none", W.fine)}`,
  },
  apple: {
    l: -5.2,
    r: 5.2,
    t: -11.6,
    svg:
      path("M0 -8.2C-1.6 -9.7-5.2 -9.6-5.2 -5.6C-5.2 -2.4-3.1 0-1.7 0C-0.9 0-0.6 -0.45 0 -0.45C0.6 -0.45 0.9 0 1.7 0C3.1 0 5.2 -2.4 5.2 -5.6C5.2 -9.6 1.6 -9.7 0 -8.2Z") +
      path("M0 -8.2Q0.1 -9.9 0.9 -11", "none") +
      path("M0.7 -9.9Q2.6 -11.9 4.3 -10.4Q2.5 -9 0.7 -9.9Z"),
  },
  cup: {
    l: -4.9,
    r: 4.9,
    t: -10,
    svg:
      path("M2.1 -7.6C5.7 -7.9 5.9 -2.6 1.9 -2.6L1.9 -3.9C4.3 -3.9 4.3 -6.6 2.1 -6.4Z") +
      path("M-4.9 -9.1L2.3 -9.1L1.7 -0.6Q1.65 0 1.05 0L-3.65 0Q-4.25 0-4.3 -0.6Z") +
      `<ellipse cx="-1.3" cy="-9.1" rx="3.6" ry="0.85" fill="white" stroke="black" stroke-width="${num(W.object)}"/>`,
  },
  book: {
    l: -6.6,
    r: 6.6,
    t: -8.9,
    svg:
      path("M-6.6 -7.6L-6.6 -0.4C-4.4 -1.2-1.6 -1 0 0C1.6 -1 4.4 -1.2 6.6 -0.4L6.6 -7.6Z") +
      path("M0 -1.2C-1.7 -2.3-4.2 -2.4-6 -1.6L-6 -8.1C-4.2 -8.9-1.7 -8.8 0 -7.6Z") +
      path("M0 -1.2C1.7 -2.3 4.2 -2.4 6 -1.6L6 -8.1C4.2 -8.9 1.7 -8.8 0 -7.6Z") +
      path("M-1.2 -6.6C-2.3 -7.1-3.6 -7.2-4.8 -6.8M-1.2 -5C-2.3 -5.5-3.6 -5.6-4.8 -5.2M-1.2 -3.4C-2.3 -3.9-3.6 -4-4.8 -3.6M1.2 -6.6C2.3 -7.1 3.6 -7.2 4.8 -6.8M1.2 -5C2.3 -5.5 3.6 -5.6 4.8 -5.2M1.2 -3.4C2.3 -3.9 3.6 -4 4.8 -3.6", "none", W.fine),
  },
  cat: {
    l: -5.1,
    r: 6.6,
    t: -12.4,
    svg:
      path("M2.6 -0.6C5.4 -0.4 6.4 -2.6 5.6 -4.8C5.3 -5.6 5.6 -6.3 6.3 -6.4", "none", 0.6 / K) +
      path("M-3.4 0C-4.3 -2.6-3.8 -5.6-2 -6.9L2 -6.9C3.8 -5.6 4.3 -2.6 3.4 0Z") +
      path("M-1.3 0L-1.3 -2.3M1.3 0L1.3 -2.3", "none", W.fine) +
      path("M-3.2 -8.7C-3.2 -9.7-3 -10.3-2.8 -10.6L-2.6 -12.4L-0.9 -11.3C-0.3 -11.45 0.3 -11.45 0.9 -11.3L2.6 -12.4L2.8 -10.6C3 -10.3 3.2 -9.7 3.2 -8.7C3.2 -7 1.8 -5.9 0 -5.9C-1.8 -5.9-3.2 -7-3.2 -8.7Z") +
      dot(-1.15, -9) +
      dot(1.15, -9) +
      path("M-0.45 -8.05L0.45 -8.05L0 -7.55Z", "black", W.fine) +
      path("M-0.8 -7.6L-3.4 -7.9M-0.8 -7.3L-3.3 -6.9M0.8 -7.6L3.4 -7.9M0.8 -7.3L3.3 -6.9", "none", 0.15 / K),
  },
  teddy: {
    l: -4.7,
    r: 4.7,
    t: -12.7,
    svg:
      `<circle cx="-2.45" cy="-11.4" r="1.3" fill="white" stroke="black" stroke-width="${num(W.object)}"/><circle cx="2.45" cy="-11.4" r="1.3" fill="white" stroke="black" stroke-width="${num(W.object)}"/>` +
      `<ellipse cx="-3.4" cy="-4.9" rx="1.15" ry="1.9" transform="rotate(25 -3.4 -4.9)" fill="white" stroke="black" stroke-width="${num(W.object)}"/><ellipse cx="3.4" cy="-4.9" rx="1.15" ry="1.9" transform="rotate(-25 3.4 -4.9)" fill="white" stroke="black" stroke-width="${num(W.object)}"/>` +
      `<ellipse cx="0" cy="-3.8" rx="3.2" ry="3.5" fill="white" stroke="black" stroke-width="${num(W.object)}"/>` +
      `<ellipse cx="-2.3" cy="-1.1" rx="1.6" ry="1.1" fill="white" stroke="black" stroke-width="${num(W.object)}"/><ellipse cx="2.3" cy="-1.1" rx="1.6" ry="1.1" fill="white" stroke="black" stroke-width="${num(W.object)}"/>` +
      `<ellipse cx="0" cy="-3.6" rx="1.6" ry="1.9" fill="none" stroke="black" stroke-width="${num(W.fine)}"/>` +
      `<circle cx="0" cy="-9.3" r="3.1" fill="white" stroke="black" stroke-width="${num(W.object)}"/>` +
      `<ellipse cx="0" cy="-8.4" rx="1.25" ry="0.9" fill="white" stroke="black" stroke-width="${num(W.fine)}"/>` +
      dot(-1.1, -10) +
      dot(1.1, -10) +
      dot(0, -8.7, 0.35),
  },
};
const objectAt = (o: SceneObject, x: number, y: number) => `<g transform="translate(${num(x)} ${num(y)})">${OBJECT_ART[o].svg}</g>`;
const halfWidth = (o: SceneObject) => Math.max(-OBJECT_ART[o].l, OBJECT_ART[o].r);

type Box = { x0: number; y0: number; x1: number; y1: number };
type Art = { back: string; front: string; box: Box };
type Spot = { x: number; y: number };

/* Each place stands with the front of its feet on y = 0 (a wall shelf: the top of its plank on y = 0), starting at x. */
const DEPTH = { box: [6, 4], table: [6, 4], chair: [5, 3.5], shelf: [5, 3.5] } as const;

function box(x: number, t: Tints, open: boolean): Art {
  const w = 22,
    h = 15,
    [dx, dy] = DEPTH.box,
    top = [
      [x, -h],
      [x + w, -h],
      [x + w + dx, -h - dy],
      [x + dx, -h - dy],
    ],
    side = poly(
      [
        [x + w, -h],
        [x + w + dx, -h - dy],
        [x + w + dx, -dy],
        [x + w, 0],
      ],
      t.side,
    );
  if (!open) return { back: "", front: side + rect(x, -h, w, h, t.front) + poly(top, t.top), box: { x0: x, y0: -h - dy, x1: x + w + dx, y1: 0 } };
  // An open box: its inside shows at the top, two flaps fold out, and its front is drawn as an outline so what is in it shows.
  const flapL = poly([[x, -h], [x + dx, -h - dy], [x + dx - 5, -h - dy - 3], [x - 5, -h - 3]], t.top),
    flapB = poly([[x + dx, -h - dy], [x + w + dx, -h - dy], [x + w + dx - 2, -h - dy - 5], [x + dx - 2, -h - dy - 5]], t.top),
    back = poly([[x + dx, -h - dy], [x + w + dx, -h - dy], [x + w + dx, -dy], [x + dx, -dy]], t.top, W.fine);
  return {
    back: flapB + flapL + back + side + poly(top, t.inside),
    front: rect(x, -h, w, h, "none"),
    box: { x0: x - 5, y0: -h - dy - 5, x1: x + w + dx, y1: 0 },
  };
}
function table(x: number, t: Tints): Art {
  const w = 30,
    h = 18,
    slab = 2,
    leg = 1.8,
    [dx, dy] = DEPTH.table;
  const backLegs = rect(x + dx + 1, -h - dy + slab, leg, h - slab, t.side) + rect(x + w + dx - 1 - leg, -h - dy + slab, leg, h - slab, t.side);
  const front =
    poly([[x + w, -h], [x + w + dx, -h - dy], [x + w + dx, -h - dy + slab], [x + w, -h + slab]], t.side) +
    rect(x, -h, w, slab, t.front) +
    poly([[x, -h], [x + w, -h], [x + w + dx, -h - dy], [x + dx, -h - dy]], t.top) +
    rect(x + 1, -h + slab, leg, h - slab, t.front) +
    rect(x + w - 1 - leg, -h + slab, leg, h - slab, t.front);
  return { back: backLegs, front, box: { x0: x, y0: -h - dy, x1: x + w + dx, y1: 0 } };
}
function chair(x: number, t: Tints): Art {
  const w = 18,
    h = 17,
    slab = 1.5,
    leg = 1.5,
    rest = 13,
    [dx, dy] = DEPTH.chair;
  const back =
    rect(x + dx + 0.5, -h - dy + slab, leg, h - slab, t.side) +
    rect(x + w + dx - 0.5 - leg, -h - dy + slab, leg, h - slab, t.side) +
    rect(x + dx, -h - dy - rest, w, rest, t.front) +
    rect(x + dx + 2.2, -h - dy - rest + 2.2, w - 4.4, rest - 5.2, "none", W.fine);
  const front =
    poly([[x + w, -h], [x + w + dx, -h - dy], [x + w + dx, -h - dy + slab], [x + w, -h + slab]], t.side) +
    rect(x, -h, w, slab, t.front) +
    poly([[x, -h], [x + w, -h], [x + w + dx, -h - dy], [x + dx, -h - dy]], t.top) +
    rect(x + 0.5, -h + slab, leg, h - slab, t.front) +
    rect(x + w - 0.5 - leg, -h + slab, leg, h - slab, t.front);
  return { back, front, box: { x0: x, y0: -h - dy - rest, x1: x + w + dx, y1: 0 } };
}
function shelf(x: number, t: Tints): Art {
  const w = 32,
    slab = 2,
    [dx, dy] = DEPTH.shelf;
  const bracket = (bx: number) => poly([[bx, slab], [bx + dx, slab - dy], [bx + dx, slab - dy + 7]], t.side);
  return {
    back: bracket(x + 4) + bracket(x + w - 9),
    front:
      poly([[x + w, 0], [x + w + dx, -dy], [x + w + dx, -dy + slab], [x + w, slab]], t.side) +
      rect(x, 0, w, slab, t.front) +
      poly([[x, 0], [x + w, 0], [x + w + dx, -dy], [x + dx, -dy]], t.top),
    box: { x0: x, y0: -dy, x1: x + w + dx, y1: slab - dy + 7 },
  };
}
const PLACE_WIDTH: Record<Place, number> = { box: 28, table: 36, chair: 23, shelf: 37 };
function placeArt(p: Place, x: number, t: Tints, open = false): Art {
  return p === "box" ? box(x, t, open) : p === "table" ? table(x, t) : p === "chair" ? chair(x, t) : shelf(x, t);
}
/** The object's foot for each position on one place drawn at x = 0. Behind and in front of are for a box only. */
function spot(p: Place, position: Position, o: SceneObject): Spot {
  const a = OBJECT_ART[o],
    hw = halfWidth(o);
  const gap = 6;
  if (p === "box")
    return {
      on: { x: 14, y: -17 },
      in: { x: 14, y: -2 },
      above: { x: 14, y: -19 - gap },
      // Behind: further back (higher on the page), half hidden by the side of the box.
      behind: { x: 28 + 0.7 * (a.r - a.l) - a.r, y: -5 },
      // In front of: nearer (lower on the page), covering the bottom of the box.
      "in-front": { x: 9, y: 3 },
      "next-to": { x: 30 + hw, y: 0 },
      under: { x: 0, y: 0 },
      between: { x: 0, y: 0 },
    }[position];
  if (p === "table") return { on: { x: 18, y: -20 }, above: { x: 18, y: -22 - gap - 1 }, under: { x: 17, y: -2 }, "next-to": { x: 38 + hw, y: 0 } }[position as "on"] ?? { x: 0, y: 0 };
  if (p === "chair") return { on: { x: 11.5, y: -18.75 }, above: { x: 11.5, y: -33.5 - gap }, under: { x: 10.5, y: -1.75 }, "next-to": { x: 25 + hw, y: 0 } }[position as "on"] ?? { x: 0, y: 0 };
  return { on: { x: 18.5, y: -1.75 }, above: { x: 18.5, y: -3.5 - gap }, under: { x: 18.5, y: 5.5 + 3 - a.t } }[position as "on"] ?? { x: 0, y: 0 };
}

export type SceneInput = { object: SceneObject; place: Place; position: Position; second?: SceneObject };
/** The scene's artwork in millimetres, drawn from its top left corner, and its size. */
export function sceneArt(s: SceneInput, print: "grey" | "colour"): { svg: string; w: number; h: number } {
  const t = TINTS[print],
    layers: string[] = [],
    boxes: Box[] = [];
  const obj = (o: SceneObject, x: number, y: number) => {
    const a = OBJECT_ART[o];
    boxes.push({ x0: x + a.l, y0: y + a.t, x1: x + a.r, y1: y });
    return objectAt(o, x, y);
  };
  const place = (x: number, open = false) => {
    const art = placeArt(s.place, x, t, open);
    boxes.push(art.box);
    return art;
  };
  if (s.position === "next-to" && s.second) {
    // Two objects side by side on the floor: the place is not drawn.
    const a = halfWidth(s.object),
      b = halfWidth(s.second);
    layers.push(obj(s.object, a, 0), obj(s.second, 2 * a + 3 + b, 0));
  } else if (s.position === "between") {
    const pw = PLACE_WIDTH[s.place],
      left = place(0),
      hw = halfWidth(s.object),
      mid = pw + 2.5 + hw;
    layers.push(left.back, left.front, obj(s.object, mid, 0));
    if (s.second) layers.push(obj(s.second, mid + hw + 2.5 + halfWidth(s.second), 0));
    else {
      const right = place(mid + hw + 2.5);
      layers.push(right.back, right.front);
    }
  } else {
    const at = spot(s.place, s.position, s.object),
      art = place(0, s.position === "in"),
      thing = obj(s.object, at.x, at.y);
    // Behind: the object first, so the box hides part of it. Under: between the back and front legs. In: inside the open box.
    if (s.position === "behind") layers.push(thing, art.back, art.front);
    else if (s.position === "under" || s.position === "in") layers.push(art.back, thing, art.front);
    else layers.push(art.back, art.front, thing);
  }
  const pad = 0.6,
    x0 = Math.min(...boxes.map((b) => b.x0)) - pad,
    y0 = Math.min(...boxes.map((b) => b.y0)) - pad,
    x1 = Math.max(...boxes.map((b) => b.x1)) + pad,
    y1 = Math.max(...boxes.map((b) => b.y1)) + pad;
  return {
    svg: `<g transform="scale(${K}) translate(${num(-x0)} ${num(-y0)})">${layers.join("")}</g>`,
    w: Math.round((x1 - x0) * K * 1000) / 1000,
    h: Math.round((y1 - y0) * K * 1000) / 1000,
  };
}
/** Words for the picture that never give the answer away: "a ball and a box". */
export function sceneWords(s: SceneInput): string {
  const things = [OBJECT_NAMES[s.object], ...(s.second ? [OBJECT_NAMES[s.second]] : [])];
  const placeWords = s.position === "next-to" && s.second ? [] : s.position === "between" && !s.second ? [`two ${s.place === "box" ? "boxes" : s.place + "s"}`] : [`a ${s.place}`];
  const all = [...things.map((x) => `a${/^[aeiou]/.test(x) ? "n" : ""} ${x}`), ...placeWords];
  return `a picture of ${all.length > 1 ? all.slice(0, -1).join(", ") + " and " + all.at(-1) : all[0]}`;
}
/** The position a typed answer names, or null when it is not one of the position words. */
export function positionOfWord(text: string): Position | null {
  const t = text.trim().toLowerCase().replace(/\s+/g, " ");
  for (const p of POSITIONS) if (POSITION_SYNONYMS[p].includes(t)) return p;
  return null;
}
