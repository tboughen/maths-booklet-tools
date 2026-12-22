/**
 * Teacher words for 3D solids (audit GEO-12, 22 Dec 2026): a solid is a "Triangular prism" or a "Square-based pyramid",
 * a corner is "front corner 2" or its printed name, and a cross-section is chosen from pictures with typed sizes, never
 * as coordinates. Internal ids (p1, pb2) stay in the saved file only.
 */
import { solidPointIds, type SolidsDocument } from "./index";

type Solid = SolidsDocument["solids"][number];
type P = { x: number; y: number };

const POLYGON: Record<number, string> = { 3: "Triangular", 4: "Quadrilateral", 5: "Pentagonal", 6: "Hexagonal", 7: "Heptagonal", 8: "Octagonal" };
const close = (a: number, b: number) => Math.abs(a - b) < 0.01;
const isRectangle = (c: P[]) =>
  c.length === 4 && c.every((q, i) => {
    const a = c[(i + 3) % 4],
      b = c[(i + 1) % 4];
    return close((a.x - q.x) * (b.x - q.x) + (a.y - q.y) * (b.y - q.y), 0);
  });
const isSquare = (c: P[]) => isRectangle(c) && close(Math.hypot(c[1].x - c[0].x, c[1].y - c[0].y), Math.hypot(c[2].x - c[1].x, c[2].y - c[1].y));

/** What a teacher calls the solid: "Cuboid", "Triangular prism", "Square-based pyramid", "Cone". */
export function solidWords(s: Solid): string {
  switch (s.type) {
    case "prism": {
      const kind = sectionKind(s.section);
      if (kind === "rectangle") return "Cuboid";
      if (kind) return SECTION_NAMES[kind].prism;
      return `${POLYGON[s.section.length] ?? `${s.section.length}-sided`} prism`;
    }
    case "pyramid": {
      const base = isSquare(s.base) ? "Square" : isRectangle(s.base) ? "Rectangle" : s.base.length === 3 ? "Triangle" : (POLYGON[s.base.length] ?? `${s.base.length}-sided`);
      return s.top > 0 ? `Frustum of a ${base.toLowerCase()}-based pyramid` : `${base}-based pyramid`;
    }
    case "cylinder":
      return "Cylinder";
    case "cone":
      return s.top > 0 ? "Frustum of a cone" : "Cone";
    case "sphere":
      return "Sphere";
    case "hemisphere":
      return "Hemisphere";
  }
}

/** A corner or centre in words: its printed name if it has one, else where it is ("front corner 2", "apex"). */
export function pointWords(d: SolidsDocument, pid: string): string {
  const named = d.names.find((x) => x.id === pid)?.text.trim();
  if (named) return named;
  const extra = d.points.findIndex((p) => p.id === pid);
  if (extra >= 0) return `point ${extra + 1}`;
  const s = d.solids.find((x) => solidPointIds(x).includes(pid));
  if (!s) return "a point";
  const which = d.solids.length > 1 ? ` of the ${solidWords(s).toLowerCase()}` : "";
  const rest = pid.slice(s.id.length);
  if (s.type === "prism") {
    const back = rest.startsWith("b"),
      k = rest.replace(/^b/, "");
    const ends = s.axis === "z" ? ["front", "back"] : s.axis === "x" ? ["left end", "right end"] : ["bottom", "top"];
    return `${ends[back ? 1 : 0]} corner ${k}${which}`;
  }
  if (s.type === "pyramid") {
    if (rest === "t") return `apex${which}`;
    return `${rest.startsWith("b") ? "top" : "base"} corner ${rest.replace(/^b/, "")}${which}`;
  }
  if (rest === "o") return s.type === "sphere" ? `centre${which}` : s.type === "hemisphere" ? `centre of the flat face${which}` : `centre of the base${which}`;
  return s.type === "cone" && s.top === 0 ? `apex${which}` : `centre of the top${which}`;
}

/* ---------- Cross-sections from pictures ---------- */

export const SECTION_KINDS = ["rectangle", "triangle", "right-triangle", "trapezium", "l-shape", "hexagon"] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];
export const SECTION_NAMES: Record<SectionKind, { shape: string; prism: string }> = {
  rectangle: { shape: "Rectangle (cuboid)", prism: "Cuboid" },
  triangle: { shape: "Triangle", prism: "Triangular prism" },
  "right-triangle": { shape: "Right-angled triangle", prism: "Triangular prism" },
  trapezium: { shape: "Trapezium", prism: "Trapezoidal prism" },
  "l-shape": { shape: "L shape", prism: "L-shaped prism" },
  hexagon: { shape: "Regular hexagon", prism: "Hexagonal prism" },
};
const round = (v: number) => Math.round(v * 100) / 100;

/** The cross-section (anticlockwise mm, from the origin) of a shape `width` across and `height` up. */
export function sectionOf(kind: SectionKind, width: number, height: number): P[] {
  const w = width,
    h = height;
  const pts = (...xy: number[]) => Array.from({ length: xy.length / 2 }, (_, i) => ({ x: round(xy[2 * i]), y: round(xy[2 * i + 1]) }));
  switch (kind) {
    case "rectangle":
      return pts(0, 0, w, 0, w, h, 0, h);
    case "triangle":
      return pts(0, 0, w, 0, w / 2, h);
    case "right-triangle":
      return pts(0, 0, w, 0, 0, h);
    case "trapezium":
      return pts(0, 0, w, 0, w * 0.75, h, w * 0.25, h);
    case "l-shape":
      return pts(0, 0, w, 0, w, h * 0.4, w * 0.4, h * 0.4, w * 0.4, h, 0, h);
    case "hexagon":
      return pts(w * 0.25, 0, w * 0.75, 0, w, h / 2, w * 0.75, h, w * 0.25, h, 0, h / 2);
  }
}

/** The picture a cross-section was made from, with its width and height, or null for corners typed by hand. */
export function sectionKind(section: P[]): SectionKind | null {
  return sectionSize(section)?.kind ?? null;
}
export function sectionSize(section: P[]): { kind: SectionKind; width: number; height: number } | null {
  const xs = section.map((q) => q.x),
    ys = section.map((q) => q.y);
  const x0 = Math.min(...xs),
    y0 = Math.min(...ys);
  const width = round(Math.max(...xs) - x0),
    height = round(Math.max(...ys) - y0);
  const moved = section.map((q) => ({ x: q.x - x0, y: q.y - y0 }));
  for (const kind of SECTION_KINDS) {
    const want = sectionOf(kind, width, height);
    if (want.length === moved.length && want.every((q, i) => close(q.x, moved[i].x) && close(q.y, moved[i].y))) return { kind, width, height };
  }
  return null;
}
