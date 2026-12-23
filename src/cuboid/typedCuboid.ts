/**
 * Type the maths for cuboids (campaign change 4): "7 × 3 × 2 cm", "cube 4 cm" or "length 7, width 3, height 2 m"
 * sets the cuboid's edges and unit. Structure only, read in the browser: nothing is worked out or filled in (no
 * volume, no area); the labels print as they do now.
 */
export type TypedCuboid = { cube: boolean; unit?: "cm" | "mm" | "m"; width: string; depth: string; height: string };

const NAMES: [RegExp, "width" | "depth" | "height"][] = [
  [/^(length|long|l|across)$/, "width"],
  [/^(width|wide|w|depth|deep|d|back)$/, "depth"],
  [/^(height|high|tall|h|up)$/, "height"],
];
const UNITS = /^(cm|mm|m|centimetres?|millimetres?|metres?)$/;
const unitOf = (u: string): TypedCuboid["unit"] => (u.startsWith("mm") || u.startsWith("milli") ? "mm" : u.startsWith("c") ? "cm" : "m");

export function typedCuboid(text: string): TypedCuboid {
  const lower = text.toLowerCase().trim();
  if (!lower) throw Error("Type the edges, such as 7 × 3 × 2 cm, or cube 4 cm.");
  const cube = /\bcube\b/.test(lower) && !/\bcubes\b/.test(lower);
  const tokens = lower
    .replace(/\b(cuboid|cube|box|a|an|of|the|with|edges?|sides?)\b/g, " ")
    .replace(/[×*]/g, " by ")
    .replace(/(\d)\s*(cm|mm|m)?\s*x(?=\s*\d)/g, "$1 $2 by ")
    .replace(/(\d)([a-z])/g, "$1 $2")
    .split(/[\s,;:=]+|\bby\b|\band\b/)
    .filter(Boolean);
  const out: Partial<Record<"width" | "depth" | "height", string>> = {};
  const order = ["width", "depth", "height"] as const;
  let unit: TypedCuboid["unit"], named: (typeof order)[number] | undefined;
  for (const t of tokens) {
    const name = NAMES.find(([re]) => re.test(t))?.[1];
    if (name) {
      named = name;
      continue;
    }
    if (UNITS.test(t)) {
      const u = unitOf(t);
      if (unit && unit !== u) throw Error(`Use one unit for every edge: ${unit} or ${u}.`);
      unit = u;
      continue;
    }
    if (!/^\d+(\.\d+)?$|^\d+\/\d+$/.test(t)) throw Error(`"${t}" is not a length. Type edges like 7 × 3 × 2 cm.`);
    const key = named ?? order.find((k) => !(k in out));
    if (!key || (cube && Object.keys(out).length)) throw Error(cube ? "A cube takes one edge, such as cube 4 cm." : "A cuboid takes three edges: length × width × height.");
    out[key] = t;
    named = undefined;
  }
  if (cube) {
    if (!out.width) throw Error("Give the cube's edge, such as cube 4 cm.");
    return { cube, unit, width: out.width, depth: out.width, height: out.width };
  }
  const missing = order.filter((k) => !out[k]);
  if (missing.length) throw Error(`Give all three edges: ${missing.map((k) => (k === "width" ? "length" : k === "depth" ? "width" : "height")).join(" and ")} missing.`);
  return { cube, unit, width: out.width!, depth: out.depth!, height: out.height! };
}

/** How the typed text was read, for the Type the maths card's chips, or the reason it cannot be drawn. */
export function readCuboid(text: string): { chips: { name: string; value: string }[] } | string {
  try {
    const c = typedCuboid(text);
    const u = c.unit ? ` ${c.unit}` : "";
    return {
      chips: c.cube
        ? [{ name: "Cube, edge", value: `${c.width}${u}` }]
        : [
            { name: "Length", value: `${c.width}${u}` },
            { name: "Width", value: `${c.depth}${u}` },
            { name: "Height", value: `${c.height}${u}` },
          ],
    };
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
