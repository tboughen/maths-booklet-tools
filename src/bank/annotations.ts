import { isSparkle, sparkleSwatch } from "./sparkleColours";
import { isRailPlace, type RailPlace } from "./railPlace";
import { cleared, DEFAULT_GRID, gridSpecFrom, thingFrom, type GridSpec, type MathsObject, type ObjectKind, type Thing, KINDS } from "./mathsObjects";
/**
 * Screen-only teacher annotations for the question viewer. Ink lives in memory for the session, one layer per
 * view (question, mark scheme and worked solution never share a layer). It is never saved, linked or exported.
 * Points are in view units (the view's size at scale 1), so ink stays on the page through zoom, pan and resize.
 */
export type AnnotationTool = "hand" | "pen" | "highlighter" | "eraser" | "laser" | "spotlight" | "select";
export type StrokeKind = "pen" | "highlighter";
/**
 * `scale` is the zoom the stroke was drawn at, which fixes how fast the pen was moving on screen and so how wide the ink
 * is. `ruled` strokes (straight lines and snapped shapes) are drawn at an even width through their exact points.
 */
export interface Stroke { id: string; /** "object": a maths object such as a coordinate grid (mathsObjects.ts), never ink. */ kind: StrokeKind | "object"; colour: string; size: number; scale: number; points: [number, number][]; ruled?: boolean; /** Strokes dropped in together by the shape tool are chosen together. */ group?: string;
  /** A shape-tool shape with corners: its kind, its corners in page units and page units to the millimetre, so its yellow dots can reshape it. */
  shape?: { id: string; v: [number, number][]; unit: number };
  /** The maths object this is (kind "object" only). */
  object?: MathsObject;
  /** Writing on a maths object: that object's id, so the writing moves, copies and goes with it. */
  on?: string }

/** Points (the ink's view units) in a millimetre of the printed page. */
export const PT_PER_MM = 72 / 25.4;
/**
 * Six thicknesses, the same steps for every pen and highlighter (Tim, 28 Nov 2026), in printed millimetres:
 * pens from a fine 0.3 mm line to a bold 3 mm, highlighters from 3 mm to a 15 mm band.
 */
export const SIZES = [
  { label: "Extra thin", pen: 0.3, highlighter: 3 },
  { label: "Thin", pen: 0.5, highlighter: 4.5 },
  { label: "Medium", pen: 0.8, highlighter: 6 },
  { label: "Thick", pen: 1.2, highlighter: 8 },
  { label: "Extra thick", pen: 1.9, highlighter: 11 },
  { label: "Biggest", pen: 3, highlighter: 15 },
] as const;
/** The ink width, in view units, of a pen or highlighter at one of the six sizes. */
export const sizeWidth = (kind: StrokeKind, size: number) => SIZES[Math.max(0, Math.min(SIZES.length - 1, size))][kind === "highlighter" ? "highlighter" : "pen"] * PT_PER_MM;

/** One pen or highlighter on the rail, as in OneNote: it remembers its own colour and size. */
export interface PenTool { colour: string; size: number }
/** A plain colour, or one of the two sparkle pens (`rainbow`, `galaxy`), which only pens can be. */
const COLOUR = /^(#[0-9a-f]{6}|rainbow|galaxy)$/;
/** Colours offered in a pen's pop-up; at least 3:1 against white so they read on a projector, plus white for dark backgrounds. */
export const PEN_PALETTE = ["#1b1b1b", "#3a3f47", "#6c808c", "#ffffff", "#e8343a", "#c8102e", "#e8730c", "#f2b705", "#17a34a", "#6cc04a", "#1e6fe8", "#0a4fa3", "#16a6d9", "#7b3fc4", "#a0179b", "#d9339c", "rainbow", "galaxy"] as const;
/** Highlighter brights and pastels; they sit under the ink in multiply mode. */
export const HIGHLIGHTER_PALETTE = ["#fffc00", "#00f900", "#00fdff", "#ff40ff", "#ff8c1a", "#a8e070", "#a8d8ff", "#ffaad4", "#ff2d5a", "#16b84e", "#1a6fc2", "#d8b4ff", "#ff3b1f", "#e6e6e6", "#9a9a9a", "#000000"] as const;
/** The rail a teacher starts with: the eight pen colours teachers already know (black first), the two sparkle pens, and four highlighters. */
export const DEFAULT_PENS: PenTool[] = ["#1b1b1b", "#6c808c", "#e8343a", "#1e6fe8", "#17a34a", "#d9339c", "#7b3fc4", "#e8730c", "rainbow", "galaxy"].map(colour => ({ colour, size: 3 }));
export const DEFAULT_HIGHLIGHTERS: PenTool[] = ["#fffc00", "#00f900", "#00fdff", "#ff40ff"].map(colour => ({ colour, size: 2 }));
const COLOUR_NAMES: Record<string, string> = { "#1b1b1b": "Black", "#3a3f47": "Charcoal", "#6c808c": "Grey", "#ffffff": "White", "#e8343a": "Red", "#c8102e": "Dark red", "#e8730c": "Orange", "#f2b705": "Gold", "#17a34a": "Green", "#6cc04a": "Light green", "#1e6fe8": "Blue", "#0a4fa3": "Dark blue", "#16a6d9": "Sky blue", "#7b3fc4": "Purple", "#a0179b": "Plum", "#d9339c": "Pink",
  rainbow: "Rainbow sparkle", galaxy: "Galaxy sparkle",
  "#fffc00": "Yellow", "#00f900": "Green", "#00fdff": "Blue", "#ff40ff": "Pink", "#ff8c1a": "Orange", "#a8e070": "Pale green", "#a8d8ff": "Pale blue", "#ffaad4": "Pale pink", "#ff2d5a": "Red", "#16b84e": "Dark green", "#1a6fc2": "Dark blue", "#d8b4ff": "Lilac", "#ff3b1f": "Scarlet", "#e6e6e6": "Light grey", "#9a9a9a": "Grey", "#000000": "Black" };
/** A colour's everyday name, or "Custom colour" for one picked under More colours. */
export const colourName = (colour: string) => COLOUR_NAMES[colour] ?? "Custom colour";
/** The rail's name for a pen: its colour and size, e.g. "Red pen, thick". */
export const penName = (kind: StrokeKind, tool: PenTool) => `${colourName(tool.colour)} ${kind === "highlighter" ? "highlighter" : "pen"}, ${SIZES[tool.size].label.toLowerCase()}`;

export interface Layer { strokes: Stroke[]; past: Stroke[][]; future: Stroke[][] }
export type AnnotationState = Record<string, Layer>;
export type AnnotationAction =
  | { type: "set"; key: string; strokes: Stroke[] }
  | { type: "undo"; key: string }
  | { type: "redo"; key: string }
  | { type: "clearAll" };

const empty: Layer = { strokes: [], past: [], future: [] };
export const layerOf = (state: AnnotationState, key: string): Layer => state[key] ?? empty;
const HISTORY = 200;

/** Every change is one undoable step for its view; Clear all is one undoable step in each view it cleared. */
export function annotationReducer(state: AnnotationState, action: AnnotationAction): AnnotationState {
  if (action.type === "clearAll") {
    const next: AnnotationState = {};
    // The writing goes and the grids stay; where only grids are left, they go too (mathsObjects.ts).
    for (const [key, layer] of Object.entries(state)) next[key] = layer.strokes.length ? { strokes: cleared(layer.strokes), past: [...layer.past, layer.strokes].slice(-HISTORY), future: [] } : layer;
    return next;
  }
  const layer = layerOf(state, action.key);
  if (action.type === "set") {
    if (action.strokes === layer.strokes) return state;
    return { ...state, [action.key]: { strokes: action.strokes, past: [...layer.past, layer.strokes].slice(-HISTORY), future: [] } };
  }
  if (action.type === "undo") {
    if (!layer.past.length) return state;
    return { ...state, [action.key]: { strokes: layer.past[layer.past.length - 1], past: layer.past.slice(0, -1), future: [layer.strokes, ...layer.future] } };
  }
  if (!layer.future.length) return state;
  return { ...state, [action.key]: { strokes: layer.future[0], past: [...layer.past, layer.strokes], future: layer.future.slice(1) } };
}

export const hasInk = (state: AnnotationState) => Object.values(state).some(layer => layer.strokes.length > 0);

function segmentDistance(p: [number, number], a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

/** Whether an eraser circle at `point` with `radius` (view units) touches the stroke. */
export function touchesStroke(stroke: Stroke, point: [number, number], radius: number): boolean {
  // A maths object is never rubbed out or picked as ink.
  if (stroke.kind === "object") return false;
  const pts = stroke.points;
  // The highlighter's upright chisel nib is as tall as its size but a quarter as wide: test against that box.
  if (stroke.kind === "highlighter") {
    const h = stroke.size / 2 + radius, w = stroke.size * 0.12 + radius;
    const inBox = (c: [number, number]) => Math.abs(point[0] - c[0]) <= w && Math.abs(point[1] - c[1]) <= h;
    if (pts.length === 1) return inBox(pts[0]);
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(1, w)));
      for (let k = 0; k <= steps; k++) if (inBox([a[0] + (b[0] - a[0]) * k / steps, a[1] + (b[1] - a[1]) * k / steps])) return true;
    }
    return false;
  }
  const reach = radius + stroke.size / 2;
  if (pts.length === 1) return Math.hypot(point[0] - pts[0][0], point[1] - pts[0][1]) <= reach;
  for (let i = 1; i < pts.length; i++) if (segmentDistance(point, pts[i - 1], pts[i]) <= reach) return true;
  return false;
}

/** A smooth SVG path through the points (quadratic curves through the midpoints). */
export function strokePath(points: [number, number][]): string {
  if (!points.length) return "";
  const f = (n: number) => Math.round(n * 100) / 100;
  if (points.length === 1) { const [x, y] = points[0]; return `M${f(x)} ${f(y)}L${f(x + 0.01)} ${f(y)}`; }
  if (points.length === 2) return `M${f(points[0][0])} ${f(points[0][1])}L${f(points[1][0])} ${f(points[1][1])}`;
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i], [nx, ny] = points[i + 1];
    d += `Q${f(x)} ${f(y)} ${f((x + nx) / 2)} ${f((y + ny) / 2)}`;
  }
  const last = points[points.length - 1];
  return d + `L${f(last[0])} ${f(last[1])}`;
}

/** Straight segments through the points, for ruled strokes whose corners must stay sharp. */
export function polylinePath(points: [number, number][]): string {
  const f = (n: number) => Math.round(n * 100) / 100;
  if (points.length === 1) { const [x, y] = points[0]; return `M${f(x)} ${f(y)}L${f(x + 0.01)} ${f(y)}`; }
  return points.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("");
}

/** Drops points closer than `minimum` to the previous kept point, so long strokes stay light. */
export function addPoint(points: [number, number][], point: [number, number], minimum: number): [number, number][] {
  const last = points[points.length - 1];
  if (last && Math.hypot(point[0] - last[0], point[1] - last[1]) < minimum) return points;
  return [...points, point];
}

/** A stylus eraser end, or a board that reports its own eraser. */
export const isStylusEraser = (event: { pointerType: string; buttons: number; button: number }) => event.pointerType === "pen" && ((event.buttons & 32) !== 0 || event.button === 5);

/**
 * The rail's pens and highlighters, each with its own colour and size, which one of each is chosen, and the colours
 * used lately. The tool and straight lines are not remembered, so every visit starts on the pen with straight lines off.
 */
/** A shape's line: a pen colour (not white or a sparkle pen) and one of the six thicknesses. */
export interface ShapeLine { colour: string; size: number }
/** The pen palette less white and the sparkle pens, which would not show as a shape's line. */
export const SHAPE_COLOURS: string[] = PEN_PALETTE.filter(c => !isSparkle(c) && c !== "#ffffff");
export const DEFAULT_SHAPE_LINE: ShapeLine = { colour: "#1b1b1b", size: 2 };
const shapeLineFrom = (v: unknown, base: ShapeLine): ShapeLine => {
  const l = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return typeof l.colour === "string" && SHAPE_COLOURS.includes(l.colour) && Number.isInteger(l.size) && (l.size as number) >= 0 && (l.size as number) < SIZES.length ? { colour: l.colour, size: l.size as number } : base;
};

/**
 * The spotlight a teacher starts with (Tim, 9 Dec 2026): a circle or a strip, its size as a share of the question area's
 * height (the circle's radius, the strip's half height doubled), and dim or black around it. Changed only by "Use as my default".
 */
export interface SpotDefault { shape: "circle" | "strip"; size: number; black: boolean }
export const DEFAULT_SPOT: SpotDefault = { shape: "circle", size: 0.18, black: false };
export const SPOT_SIZES = { min: 0.06, max: 0.45 } as const;
const spotFrom = (v: unknown, base: SpotDefault): SpotDefault => {
  const s = v && typeof v === "object" ? v as Record<string, unknown> : undefined;
  return s && (s.shape === "circle" || s.shape === "strip") && typeof s.size === "number" && s.size >= SPOT_SIZES.min && s.size <= SPOT_SIZES.max && typeof s.black === "boolean" ? { shape: s.shape, size: s.size, black: s.black } : base;
};
/** The magnifier's size across, in screen pixels, and how many times it enlarges. */
export interface LoupeSettings { size: number; zoom: number }
export const LOUPE_SIZES = { min: 120, max: 400 } as const, LOUPE_ZOOMS = [2, 3, 4] as const;
export const DEFAULT_LOUPE: LoupeSettings = { size: 190, zoom: 3 };
const loupeFrom = (v: unknown, base: LoupeSettings): LoupeSettings => {
  const l = v && typeof v === "object" ? v as Record<string, unknown> : undefined;
  return l && Number.isInteger(l.size) && (l.size as number) >= LOUPE_SIZES.min && (l.size as number) <= LOUPE_SIZES.max && (LOUPE_ZOOMS as readonly unknown[]).includes(l.zoom) ? { size: l.size as number, zoom: l.zoom as number } : base;
};

export interface AnnotationPreferences {
  /** The spotlight's starting shape, size and darkness, and the magnifier's size and zoom. */
  spot: SpotDefault;
  loupe: LoupeSettings;
  /** Where the pen rail sits, the same in every place the pen appears (Tim, 30 Nov 2026). */
  rail: RailPlace;
  /** The line new shapes are drawn with, chosen in the Shapes menu. */
  shapeLine: ShapeLine;
  /** The coordinate grid the Maths button drops with one tap (Use as my default). */
  grid: GridSpec;
  /** The teacher's own default for each other maths object (Use as my default); the kind's own default otherwise. */
  maths?: MathsDefaults;
  tool: AnnotationTool;
  pens: PenTool[];
  highlighters: PenTool[];
  pen: number;
  highlighter: number;
  recentPens: string[];
  recentHighlighters: string[];
  straight: boolean;
}

export const defaultAnnotationPreferences: AnnotationPreferences = { spot: DEFAULT_SPOT, loupe: DEFAULT_LOUPE, rail: "right", shapeLine: DEFAULT_SHAPE_LINE, grid: DEFAULT_GRID, tool: "pen", pens: DEFAULT_PENS, highlighters: DEFAULT_HIGHLIGHTERS, pen: 0, highlighter: 0, recentPens: [], recentHighlighters: [], straight: false };

/**
 * Moves one pen (or highlighter) to another place in its row (Tim, 30 Nov 2026: drag to reorder). The chosen one stays
 * chosen wherever it ends up.
 */
export function movePen(p: AnnotationPreferences, kind: StrokeKind, from: number, to: number): AnnotationPreferences {
  const highlighter = kind === "highlighter", list = highlighter ? p.highlighters : p.pens;
  if (from === to || from < 0 || from >= list.length || to < 0 || to >= list.length) return p;
  const next = [...list], [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  const was = highlighter ? p.highlighter : p.pen;
  const chosen = was === from ? to : was > from && was <= to ? was - 1 : was < from && was >= to ? was + 1 : was;
  return highlighter ? { ...p, highlighters: next, highlighter: chosen } : { ...p, pens: next, pen: chosen };
}

/** Picks a tool. Straight lines are a one-off, so they turn off whenever the tool changes. */
export const withTool = (p: AnnotationPreferences, tool: AnnotationTool): AnnotationPreferences => tool === p.tool ? p : { ...p, tool, straight: false };

/** The pen or highlighter in use for that kind of ink. */
export const currentPen = (p: AnnotationPreferences, kind: StrokeKind): PenTool => kind === "highlighter" ? p.highlighters[p.highlighter] ?? p.highlighters[0] : p.pens[p.pen] ?? p.pens[0];

const MAX_TOOLS = 24, MAX_RECENT = 6;
const tools = (value: unknown, fallback: PenTool[]): PenTool[] => {
  if (!Array.isArray(value)) return fallback;
  const kept = value.filter((t): t is PenTool => !!t && typeof t.colour === "string" && COLOUR.test(t.colour) && Number.isInteger(t.size) && t.size >= 0 && t.size < SIZES.length).slice(0, MAX_TOOLS).map(t => ({ colour: t.colour, size: t.size }));
  return kept.length ? kept : fallback;
};
const colours = (value: unknown) => Array.isArray(value) ? value.filter((c): c is string => typeof c === "string" && COLOUR.test(c)).slice(0, MAX_RECENT) : [];
const index = (value: unknown, length: number) => Number.isInteger(value) && (value as number) >= 0 && (value as number) < length ? value as number : 0;

/**
 * The pens as saved: on this device (`qb-pens`) and, behind staff sign-in, on the site (/api/pens), so they follow the
 * teacher between computers; the copy changed most recently wins. The ink itself is never saved with them.
 */
/** Each maths object's own default (the coordinate grid's is `grid`). */
export type MathsDefaults = { [K in Exclude<ObjectKind, "grid">]?: Extract<Thing, { kind: K }>["spec"] };
/** The sound defaults among saved ones; unknown kinds and unsound settings are dropped. */
export function mathsDefaultsFrom(value: unknown): MathsDefaults | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const kept = Object.fromEntries(Object.entries(value).flatMap(([kind, spec]) => { const thing = kind !== "grid" && thingFrom(kind, spec); return thing ? [[kind, thing.spec]] : []; }));
  return Object.keys(kept).length ? kept as MathsDefaults : undefined;
}
/** The object the Maths menu drops with one tap: the teacher's default for that kind, else the kind's own. */
export function mineOf(prefs: Pick<AnnotationPreferences, "grid" | "maths">, kind: ObjectKind): Thing {
  if (kind === "grid") return { kind, spec: prefs.grid };
  return thingFrom(kind, prefs.maths?.[kind]) ?? thingFrom(kind, KINDS[kind].fallback)!;
}
export interface SavedPens { schema: 1; updated: string; pens: PenTool[]; highlighters: PenTool[]; pen: number; highlighter: number; recentPens: string[]; recentHighlighters: string[]; rail?: RailPlace; shapeLine?: ShapeLine; spot?: SpotDefault; loupe?: LoupeSettings; grid?: GridSpec; maths?: MathsDefaults }

/** Saved pens, checked: anything unknown falls back to the defaults. */
export function pensFrom(value: unknown, base: AnnotationPreferences = defaultAnnotationPreferences): AnnotationPreferences {
  const saved = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const pens = tools(saved.pens, DEFAULT_PENS), highlighters = tools(saved.highlighters, DEFAULT_HIGHLIGHTERS).filter(t => t.colour.startsWith("#"));
  if (!highlighters.length) highlighters.push(...DEFAULT_HIGHLIGHTERS);
  return { ...base, pens, highlighters, pen: index(saved.pen, pens.length), highlighter: index(saved.highlighter, highlighters.length), recentPens: colours(saved.recentPens), recentHighlighters: colours(saved.recentHighlighters).filter(c => c.startsWith("#")),
    // A copy saved before the rail and shape line were kept leaves this device's as they are.
    rail: isRailPlace(saved.rail) ? saved.rail : base.rail, shapeLine: shapeLineFrom(saved.shapeLine, base.shapeLine), spot: spotFrom(saved.spot, base.spot), loupe: loupeFrom(saved.loupe, base.loupe), grid: gridSpecFrom(saved.grid) ?? base.grid, maths: mathsDefaultsFrom(saved.maths) ?? base.maths };
}
export const savedPens = ({ pens, highlighters, pen, highlighter, recentPens, recentHighlighters, rail, shapeLine, spot, loupe, grid, maths }: AnnotationPreferences, updated: string): SavedPens => ({ schema: 1, updated, pens, highlighters, pen, highlighter, recentPens, recentHighlighters, rail, shapeLine, spot, loupe, grid, ...(maths ? { maths } : {}) });
/** True when two sets of preferences have the same pens (the tool chosen and straight lines are not saved). */
export const samePens = (a: AnnotationPreferences, b: AnnotationPreferences) => JSON.stringify(savedPens(a, "")) === JSON.stringify(savedPens(b, ""));

function readLocal(): Record<string, unknown> {
  try { const v = JSON.parse(localStorage.getItem("qb-pens") || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
export function readAnnotationPreferences(): AnnotationPreferences {
  const local = readLocal();
  // The rail and shape line were once kept apart, Present's rail and the Question Bank's separately; the first found is used.
  const legacy = (key: string) => { try { return JSON.parse(localStorage.getItem(key) ?? "null") as unknown; } catch { return null; } };
  return pensFrom({ rail: legacy("present-rail") ?? legacy("qb-rail") ?? undefined, shapeLine: legacy("qb-shape-pen") ?? undefined, ...local });
}
/** When the pens on this device were last changed ("" when never). */
export const localPensUpdated = () => { const u = readLocal().updated; return typeof u === "string" ? u : ""; };

export function saveAnnotationPreferences(prefs: AnnotationPreferences, updated: string) {
  try { localStorage.setItem("qb-pens", JSON.stringify(savedPens(prefs, updated))); } catch { /* Optional device preference. */ }
}

/** A colour just used goes to the front of the recent colours. */
export const withRecent = (recent: string[], colour: string) => [colour, ...recent.filter(c => c !== colour)].slice(0, MAX_RECENT);

const svgCursor = (body: string, x: number, y: number, fallback: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${body}</svg>`)}") ${x} ${y}, ${fallback}`;

/**
 * A pointer that looks like the tool, so teachers see what will happen before they touch the page: a dot of the
 * pen's colour and size, an upright highlighter nib, a chunky block eraser with a dotted target where its top and left edges would meet, which is where it rubs out,
 * and a glowing laser dot. Cursors are capped at 32 px, the largest size every browser shows.
 */
export function toolCursor(tool: AnnotationTool, colour: string, size: number, scale: number): string | undefined {
  if (tool === "hand" || tool === "select" || tool === "spotlight") return undefined;
  colour = isSparkle(colour) ? sparkleSwatch[colour] : colour;
  if (tool === "pen") {
    const r = Math.max(2.5, Math.min(11, size * scale / 2));
    return svgCursor(`<circle cx="16" cy="16" r="${r + 2}" fill="white" fill-opacity=".9"/><circle cx="16" cy="16" r="${r + 2}" fill="none" stroke="#33415c" stroke-width="1"/><circle cx="16" cy="16" r="${r}" fill="${colour}"/>`, 16, 16, "crosshair");
  }
  if (tool === "highlighter") {
    const w = Math.max(5, Math.min(12, size * scale / 2.5));
    return svgCursor(`<rect x="${16 - w / 2}" y="3" width="${w}" height="26" rx="1.5" fill="${colour}" stroke="#33415c" stroke-width="1"/><line x1="${16 - w / 2 + 1}" y1="16" x2="${16 + w / 2 - 1}" y2="16" stroke="#33415c" stroke-opacity=".35" stroke-width="1"/>`, 16, 16, "crosshair");
  }
  if (tool === "eraser") {
    return svgCursor(
      `<g transform="translate(-3.7 -3.86) rotate(35 20 20)"><rect x="11" y="14" width="18" height="11" rx="1.5" fill="#f4b3cb"/><rect x="11.6" y="20.6" width="16.8" height="3.8" rx="1" fill="#de86a9"/><rect x="11" y="14" width="18" height="11" rx="1.5" fill="none" stroke="#33415c" stroke-width="1.3"/></g>` +
      `<g stroke="#33415c" stroke-width="1" stroke-dasharray="1.5 1.5"><line x1="1" y1="6.5" x2="12" y2="6.5"/><line x1="6.5" y1="1" x2="6.5" y2="12"/></g><circle cx="6.5" cy="6.5" r="1.6" fill="#33415c"/>`,
      6, 6, "cell");
  }
  return svgCursor(`<circle cx="16" cy="16" r="10" fill="#ff2a2a" fill-opacity=".18"/><circle cx="16" cy="16" r="6.5" fill="#ff2a2a" fill-opacity=".35"/><circle cx="16" cy="16" r="4" fill="#ff2a2a" stroke="white" stroke-width="1.2"/>`, 16, 16, "crosshair");
}
