import { dim, label, validate, type Dim, type Envelope, type Label } from "../../packages/solid-core/src";
import { plainShapes } from "../../packages/solid-core/src/plain";

/**
 * Type the maths (campaign change 4): "triangular prism 8 cm, 6 cm, length 10 cm" draws the plain shape with those
 * labels. Structure only, read in the browser: the words pick the shape, the lengths become its given labels in
 * order (or by name: length, width, height, base, radius, diameter, slant). Nothing is calculated or filled in; a
 * letter (x) prints as a letter, and pupil spaces are made afterwards on the drawing, as always.
 */

type Part = "length" | "width" | "height" | "base" | "radius" | "diameter" | "slant";
interface Shape {
  /** The plain shape it starts from. */
  plain: string;
  /** Words that name it, longest first where one contains another. */
  words: RegExp;
  /** The parts a bare length fills, in order. */
  order: Part[];
  /** Every part it can label, by name. */
  parts: Part[];
  name: string;
}

const SHAPES: Shape[] = [
  { plain: "roof-prism", words: /\b(roof|isosceles|tent)\b[^0-9]*\bprism\b|\bprism\b[^0-9]*\b(roof|isosceles|tent)\b/, order: ["base", "length"], parts: ["base", "length"], name: "roof-shaped prism" },
  { plain: "triangular-prism", words: /\btriangular\s+prism\b|\btriangle\s+prism\b/, order: ["base", "height", "length"], parts: ["base", "height", "length"], name: "triangular prism" },
  { plain: "cuboid", words: /\bcuboid\b|\bbox\b|\bcube\b/, order: ["length", "width", "height"], parts: ["length", "width", "height"], name: "cuboid" },
  { plain: "cylinder", words: /\bcylinder\b/, order: ["radius", "height"], parts: ["radius", "diameter", "height"], name: "cylinder" },
  { plain: "cone", words: /\bcone\b/, order: ["radius", "height"], parts: ["radius", "diameter", "height", "slant"], name: "cone" },
  { plain: "square-pyramid", words: /\b(square[- ]based\s+)?pyramid\b/, order: ["base", "height"], parts: ["base", "height", "slant"], name: "square-based pyramid" },
  { plain: "hemisphere", words: /\bhemisphere\b/, order: ["radius"], parts: ["radius", "diameter"], name: "hemisphere" },
  { plain: "sphere", words: /\bsphere\b|\bball\b/, order: ["radius"], parts: ["radius", "diameter"], name: "sphere" },
];

const PART_WORDS: [RegExp, Part][] = [
  [/^(length|long|l)$/, "length"],
  [/^(width|wide|w|depth|deep|d)$/, "width"],
  [/^(height|high|tall|h|perpendicular)$/, "height"],
  [/^(base|b|side)$/, "base"],
  [/^(radius|r)$/, "radius"],
  [/^(diameter|diam|across)$/, "diameter"],
  [/^(slant|sloping|s)$/, "slant"],
];
const UNIT = /^(mm|cm|m|km|in|ft|units?)$/;

/** One typed length: its printed text and the part it was named for, if any. */
interface Given {
  text: string;
  part?: Part;
}

/** The lengths in what was typed: "8 cm", "8cm", "length 10 cm", "h = 6", "x". Units are kept as typed. */
function readGivens(rest: string): Given[] {
  const tokens = rest
    .replace(/([0-9])([a-z])/gi, "$1 $2")
    .replace(/[×*]/g, " by ")
    // "7 x 3" and "7cm x 3cm" read x as "by"; a lone x is a letter.
    .replace(/(\d\s*(?:[a-z]+\s*)?)x(?=\s*\d)/gi, "$1 by ")
    .split(/[\s,;:=]+|\bby\b|\band\b/i)
    .map((t) => t.trim())
    .filter(Boolean);
  const out: Given[] = [];
  let named: Part | undefined;
  for (const [at, raw] of tokens.entries()) {
    const t = raw.toLowerCase();
    const part = PART_WORDS.find(([re]) => re.test(t))?.[1];
    // A one-letter word is a part name only when a length follows it ("h 6"), otherwise it is a letter ("x").
    if (part && (t.length > 1 || /^\d/.test(tokens[at + 1] ?? ""))) {
      named = part;
      continue;
    }
    if (UNIT.test(t) && out.length) {
      const last = out[out.length - 1];
      if (/\d$/.test(last.text)) last.text = `${last.text} ${raw}`;
      continue;
    }
    if (/^\d+(\.\d+)?$/.test(t) || /^\d+\/\d+$/.test(t)) {
      out.push({ text: raw, part: named });
      named = undefined;
      continue;
    }
    if (/^(with|of|a|an|the|is|are|cm|mm|m|units?)$/.test(t)) continue;
    if (/^[a-z]$/i.test(raw)) {
      out.push({ text: raw, part: named });
      named = undefined;
      continue;
    }
    throw Error(`"${raw}" is not a length. Type lengths like 8 cm, or a letter such as x.`);
  }
  // A bare number takes the unit typed with the others ("8, 6, 10 cm"), never one that was not typed.
  const unit = out.map((g) => g.text.match(/\s(\S+)$/)?.[1]).find(Boolean);
  if (unit) for (const g of out) if (/^\d+(\.\d+)?$|^\d+\/\d+$/.test(g.text)) g.text = `${g.text} ${unit}`;
  return out;
}

const given = (text: string): Label => label(text, /\d/.test(text) ? "value" : "symbol");

/** Draws what was typed, or throws an Error with the teacher-worded reason. */
export function typedSolid(text: string): { e: Envelope; title: string; parts: [string, string][] } {
  const lower = text.toLowerCase().trim();
  if (!lower) throw Error("Type a shape and its lengths, such as: cylinder radius 4 cm height 10 cm.");
  const shape = SHAPES.find((s) => s.words.test(lower));
  if (!shape) throw Error("Start with a shape: cuboid, triangular prism, cylinder, cone, pyramid, sphere or hemisphere.");
  const rest = lower.replace(shape.words, " ").replace(/\b(prism|based|square|triangular|right[- ]angled)\b/g, " ");
  const givens = readGivens(rest);
  const parts = new Map<Part, string>();
  const free = [...shape.order];
  for (const g of givens)
    if (g.part) {
      if (!shape.parts.includes(g.part)) throw Error(`A ${shape.name} has no ${g.part} to label here. It takes ${shape.parts.join(", ")}.`);
      parts.set(g.part, g.text);
      free.splice(free.indexOf(g.part), free.includes(g.part) ? 1 : 0);
    }
  for (const g of givens)
    if (!g.part) {
      const next = free.shift();
      if (!next) throw Error(`A ${shape.name} takes ${shape.order.length === 1 ? "one length" : `${shape.order.length} lengths`} here (${shape.order.join(", ")}).`);
      parts.set(next, g.text);
    }
  if (parts.has("radius") && parts.has("diameter")) throw Error("Give the radius or the diameter, not both.");

  const plain = plainShapes.find((s) => s.id === shape.plain)!;
  const e = plain.make();
  const d = e.document;
  const byPart: Partial<Record<Part, string>> = Object.fromEntries(parts);
  const keep = (id: string, part: Part) => {
    const m = d.dims.find((x) => x.id === id);
    if (!m) return;
    if (byPart[part] !== undefined) m.label = given(byPart[part]!);
    else d.dims = d.dims.filter((x) => x !== m);
  };
  const rim = (id: string, solid: string, end: "base" | "top", deg: number) => d.points.push({ id, place: { type: "rim", solid, end, deg }, show: "none" });
  const add = (m: Dim) => d.dims.push(m);
  switch (shape.plain) {
    case "cuboid":
      keep("w", "length");
      keep("dp", "width");
      keep("h", "height");
      break;
    case "triangular-prism":
      keep("b", "base");
      keep("h", "height");
      keep("l", "length");
      break;
    case "roof-prism":
      keep("b", "base");
      keep("l", "length");
      break;
    case "cylinder": {
      rim("r1", "c", "top", 0);
      rim("r2", "c", "top", 180);
      rim("r3", "c", "base", 0);
      if (byPart.radius) add(dim("rad", "ct", "r1", given(byPart.radius), { side: "left" }));
      if (byPart.diameter) add(dim("dia", "r2", "r1", given(byPart.diameter), { kind: "arrow", offset: 7, gap: true, side: "left" }));
      if (byPart.height) add(dim("ht", "r3", "r1", given(byPart.height), { side: "left" }));
      break;
    }
    case "cone": {
      rim("r1", "k", "base", 0);
      rim("r2", "k", "base", 180);
      if (byPart.radius) add(dim("rad", "ko", "r1", given(byPart.radius), { side: "right" }));
      if (byPart.diameter) add(dim("dia", "r2", "r1", given(byPart.diameter), { kind: "arrow", offset: -6, gap: true, side: "right" }));
      if (byPart.height) add(dim("ht", "kt", "ko", given(byPart.height), { side: "left" }));
      if (byPart.slant) add(dim("sl", "kt", "r1", given(byPart.slant), { side: "right" }));
      break;
    }
    case "square-pyramid":
      if (byPart.base) add(dim("b", "v1", "v2", given(byPart.base), { side: "auto" }));
      if (byPart.height) {
        d.points.push({ id: "m", place: { type: "along", a: "v1", b: "v3", t: 0.5 }, show: "none" });
        d.lines.push({ id: "k1", a: "vt", b: "m", style: "dashed" });
        add(dim("ht", "vt", "m", given(byPart.height), { side: "right" }));
      }
      if (byPart.slant) {
        d.points.push({ id: "n", place: { type: "along", a: "v1", b: "v2", t: 0.5 }, show: "none" });
        d.lines.push({ id: "k2", a: "vt", b: "n", style: "solid" });
        add(dim("sl", "vt", "n", given(byPart.slant), { side: "left" }));
      }
      break;
    case "sphere":
    case "hemisphere": {
      const sid = shape.plain === "sphere" ? "s" : "h";
      rim("r1", sid, "base", 0);
      rim("r2", sid, "base", 180);
      if (byPart.radius) add(dim("rad", `${sid}o`, "r1", given(byPart.radius), { side: "left" }));
      if (byPart.diameter) add(dim("dia", "r2", "r1", given(byPart.diameter), { kind: "arrow", offset: 0, gap: true, side: "left" }));
      if (byPart.radius) d.lines.push({ id: "k1", a: `${sid}o`, b: "r1", style: "solid" });
      break;
    }
  }
  const title = plain.title;
  return { e: validate(e), title, parts: [...parts].map(([k, v]) => [k[0].toUpperCase() + k.slice(1), v]) };
}

/** An example of what to type, for the field's placeholder. */
export const TYPED_SOLID_EXAMPLE = "triangular prism 8 cm, 6 cm, length 10 cm";

/** How the typed text was read, for the card's chips, or the reason it cannot be drawn. */
export function readSolid(text: string): { chips: { name: string; value: string }[] } | string {
  try {
    const r = typedSolid(text);
    return { chips: [{ name: "Shape", value: r.title }, ...r.parts.map(([name, value]) => ({ name, value }))] };
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
