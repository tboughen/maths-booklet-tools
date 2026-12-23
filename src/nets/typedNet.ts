import { DEFAULT_PRESETS, type Preset, type PresetType } from "../../packages/net-core/src";

/**
 * Type the maths for nets (campaign change 4): "cuboid 3 by 2 by 1" or "cube net 5" picks the shape and its sizes in
 * grid squares. Structure only, read in the browser: nothing is folded, measured or filled in for pupils.
 */

/** The numbers each shape takes, in the order a teacher says them, with their limits (as the Shape card's fields). */
export const NET_FIELDS: Record<PresetType, { key: string; label: string; words: RegExp; min: number; max: number; step: number }[]> = {
  cube: [
    { key: "net", label: "Net (1 to 11)", words: /^(net|number|no)$/, min: 1, max: 11, step: 1 },
    { key: "side", label: "Squares across a face", words: /^(side|squares|across|edge|size)$/, min: 1, max: 4, step: 1 },
  ],
  cuboid: [
    { key: "length", label: "Length", words: /^(length|long|l)$/, min: 0.5, max: 12, step: 0.5 },
    { key: "width", label: "Width", words: /^(width|wide|w|depth|d)$/, min: 0.5, max: 12, step: 0.5 },
    { key: "height", label: "Height", words: /^(height|high|tall|h)$/, min: 0.5, max: 12, step: 0.5 },
  ],
  "triangular-prism": [
    { key: "a", label: "Triangle side a", words: /^a$/, min: 0.5, max: 12, step: 0.5 },
    { key: "b", label: "Triangle side b", words: /^b$/, min: 0.5, max: 12, step: 0.5 },
    { key: "length", label: "Length", words: /^(length|long|l)$/, min: 0.5, max: 12, step: 0.5 },
  ],
  "square-pyramid": [
    { key: "base", label: "Base", words: /^(base|side|b)$/, min: 0.5, max: 12, step: 0.5 },
    { key: "slant", label: "Triangle height", words: /^(slant|height|triangle|h|s)$/, min: 0.5, max: 12, step: 0.5 },
  ],
  tetrahedron: [{ key: "side", label: "Side", words: /^(side|edge|s)$/, min: 0.5, max: 12, step: 0.5 }],
  cylinder: [
    { key: "radius", label: "Radius", words: /^(radius|r)$/, min: 0.5, max: 4, step: 0.5 },
    { key: "height", label: "Height", words: /^(height|high|tall|h)$/, min: 0.5, max: 12, step: 0.5 },
  ],
  cone: [
    { key: "radius", label: "Base radius", words: /^(radius|r)$/, min: 0.5, max: 6, step: 0.5 },
    { key: "slant", label: "Slant height", words: /^(slant|s|l)$/, min: 1, max: 12, step: 0.5 },
  ],
};

const SHAPE_WORDS: [RegExp, PresetType][] = [
  [/\btriangular\s+prism\b|\btriangle\s+prism\b|\bprism\b/, "triangular-prism"],
  [/\b(square[- ]based\s+)?pyramid\b/, "square-pyramid"],
  [/\btetrahedron\b/, "tetrahedron"],
  [/\bcuboid\b|\bbox\b/, "cuboid"],
  [/\bcube\b/, "cube"],
  [/\bcylinder\b/, "cylinder"],
  [/\bcone\b/, "cone"],
];
export const SHAPE_NAMES: Record<PresetType, string> = {
  cube: "Cube",
  cuboid: "Cuboid",
  "triangular-prism": "Triangular prism",
  "square-pyramid": "Square-based pyramid",
  tetrahedron: "Tetrahedron",
  cylinder: "Cylinder",
  cone: "Cone",
};

/** Checks one size against its field: the teacher-worded reason, or "" when it can be drawn. */
export function sizeProblem(f: (typeof NET_FIELDS)[PresetType][number], v: number): string {
  if (!Number.isFinite(v)) return `Type ${f.label.toLowerCase().replace(/ \(.*\)$/, "")} as a number, like ${f.step === 1 ? 2 : 2.5}.`;
  if (v < f.min || v > f.max) return `${f.label.replace(/ \(.*\)$/, "")} goes from ${f.min} to ${f.max}.`;
  if (Math.abs(v / f.step - Math.round(v / f.step)) > 1e-9) return f.step === 1 ? `${f.label.replace(/ \(.*\)$/, "")} is a whole number.` : `Use whole or half squares, like ${Math.floor(v) + 0.5}.`;
  return "";
}

/** A typed size: "3", "3 cm", "2.5 squares". NaN when it is not a number. */
export const readSize = (text: string) => {
  const t = text.trim().replace(/\s*(cm|centimetres?|squares?)$/i, "");
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
};

/** Reads typed text into a preset, or throws an Error with the teacher-worded reason. */
export function typedNet(text: string): Preset {
  const lower = text.toLowerCase().trim();
  if (!lower) throw Error("Type a shape and its sizes, such as: cuboid 3 by 2 by 1.");
  const type = SHAPE_WORDS.find(([re]) => re.test(lower))?.[1];
  if (!type) throw Error("Start with a shape: cube, cuboid, triangular prism, pyramid, tetrahedron, cylinder or cone.");
  const fields = NET_FIELDS[type];
  const rest = lower
    .replace(SHAPE_WORDS.find(([, t]) => t === type)![0], " ")
    .replace(/[×*]/g, " by ")
    .replace(/(\d)\s*(cm|squares?)?\s*x(?=\s*\d)/g, "$1 by ")
    .replace(/(\d)([a-z])/g, "$1 $2");
  const tokens = rest.split(/[\s,;:=]+|\bby\b|\band\b/).filter(Boolean);
  const out: Record<string, number> = {};
  const free = fields.map((f) => f.key);
  let named: string | undefined;
  for (const t of tokens) {
    if (/^(of|a|an|the|net|with|cm|centimetres?|squares?)$/.test(t) && !(t === "net" && type === "cube")) continue;
    const field = fields.find((f) => f.words.test(t));
    if (field) {
      named = field.key;
      continue;
    }
    const v = readSize(t);
    if (Number.isNaN(v)) throw Error(`"${t}" is not a size. Type sizes in squares, like 3 or 2.5.`);
    const key = named ?? free.find((k) => !(k in out));
    if (!key) throw Error(`A ${SHAPE_NAMES[type].toLowerCase()} net takes ${fields.length === 1 ? "one size" : `${fields.length} sizes`}: ${fields.map((f) => f.label.toLowerCase()).join(", ")}.`);
    const problem = sizeProblem(fields.find((f) => f.key === key)!, v);
    if (problem) throw Error(problem);
    out[key] = v;
    named = undefined;
  }
  return { ...DEFAULT_PRESETS[type], ...out } as Preset;
}

/** How the typed text was read, for the Type the maths card's chips, or the reason it cannot be drawn. */
export function readNet(text: string): { chips: { name: string; value: string }[] } | string {
  try {
    const p = typedNet(text) as Preset & Record<string, number>;
    return { chips: [{ name: "Net of a", value: SHAPE_NAMES[p.type] }, ...NET_FIELDS[p.type].map((f) => ({ name: f.label.replace(/ \(.*\)$/, ""), value: String(p[f.key]) }))] };
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
