/**
 * The early number objects (counters, cubes, stars, balls and pencils), drawn at a fixed print size.
 * Shared by the early number tool and the Venn diagrams' sorting pictures (tooling map item 7, 18 Dec 2026),
 * so a star is the same star on every resource. No schema here: a small module, cheap to import.
 */
const num = (v: number) => String(Math.round(v * 1000) / 1000);

/** Each object is about this many millimetres across. */
export const OBJECT_MM = 7.6;

export const OBJECTS = ["counter", "cube", "star", "ball", "pencil"] as const;
export type ObjectName = (typeof OBJECTS)[number];
export const OBJECT_WORDS: Record<ObjectName, [string, string]> = {
  counter: ["counter", "counters"],
  cube: ["cube", "cubes"],
  star: ["star", "stars"],
  ball: ["ball", "balls"],
  pencil: ["pencil", "pencils"],
};
type Tones = { a: string; b: string; edge: string; light: string };
/** Two-colour counters: dark blue and amber (colour-blind safe) on the board and in colour booklets; dark grey and white in black and white. */
export const TONES: Record<"grey" | "colour", Tones> = {
  grey: { a: "#3d3d3d", b: "#ffffff", edge: "#1a1a1a", light: "#9a9a9a" },
  colour: { a: "#004c8c", b: "#f5b400", edge: "#2b2b2b", light: "#7a7a7a" },
};

/* ---------- Objects (each centred on 0, 0, about `s` mm across) ---------- */

function star(R: number, r: number): string {
  let d = "";
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5,
      q = k % 2 ? r : R;
    d += (k ? "L" : "M") + num(q * Math.cos(a)) + " " + num(q * Math.sin(a));
  }
  return d + "Z";
}
/** One object: `fill` for drawn ones; an answer object is an outline in the answer ink with no fill. */
export function objectSvg(o: ObjectName, x: number, y: number, fill: string, edge: string, answer = false): string {
  const s = OBJECT_MM,
    h = s / 2,
    w = answer ? 0.35 : 0.25,
    dash = answer ? ` stroke-dasharray="0.8 0.5"` : "",
    f = answer ? "none" : fill,
    at = `transform="translate(${num(x)} ${num(y)})"`;
  if (o === "counter")
    return `<g ${at}><circle r="${num(h)}" fill="${f}" stroke="${edge}" stroke-width="${w}"${dash}/>${answer ? "" : `<circle r="${num(h * 0.68)}" fill="none" stroke="${edge}" stroke-width="0.15" stroke-opacity="0.7"/>`}</g>`;
  if (o === "cube") {
    const c = s * 0.8;
    return `<g ${at}><rect x="${num(-1.2)}" y="${num(-h)}" width="2.4" height="1" fill="${f}" stroke="${edge}" stroke-width="${w}"${dash}/><rect x="${num(-c / 2)}" y="${num(-h + 0.9)}" width="${num(c)}" height="${num(c)}" fill="${f}" stroke="${edge}" stroke-width="${w}"${dash}/>${answer ? "" : `<rect x="${num(-c / 2 + 1.1)}" y="${num(-h + 2)}" width="${num(c - 2.2)}" height="${num(c - 2.2)}" fill="none" stroke="${edge}" stroke-width="0.15" stroke-opacity="0.7"/>`}</g>`;
  }
  if (o === "star") return `<g ${at}><path d="${star(h * 1.05, h * 0.45)}" fill="${f}" stroke="${edge}" stroke-width="${w}" stroke-linejoin="round"${dash}/></g>`;
  if (o === "ball")
    return `<g ${at}><circle r="${num(h)}" fill="${f}" stroke="${edge}" stroke-width="${w}"${dash}/>${answer ? "" : `<path d="M${num(-h * 0.72)} ${num(-h * 0.7)}Q0 0 ${num(-h * 0.72)} ${num(h * 0.7)}M${num(h * 0.72)} ${num(-h * 0.7)}Q0 0 ${num(h * 0.72)} ${num(h * 0.7)}" fill="none" stroke="${edge}" stroke-width="0.2"/>`}</g>`;
  // A pencil, point down: rubber, body, a bare wood cone and its lead.
  const pw = 2.8,
    top = -h,
    bodyEnd = h - 2.6;
  return `<g ${at}><rect x="${num(-pw / 2)}" y="${num(top)}" width="${num(pw)}" height="1.3" fill="${answer ? "none" : "#ffffff"}" stroke="${edge}" stroke-width="${w}"${dash}/><rect x="${num(-pw / 2)}" y="${num(top + 1.3)}" width="${num(pw)}" height="${num(bodyEnd - top - 1.3)}" fill="${f}" stroke="${edge}" stroke-width="${w}"${dash}/><path d="M${num(-pw / 2)} ${num(bodyEnd)}L0 ${num(h)}L${num(pw / 2)} ${num(bodyEnd)}Z" fill="${answer ? "none" : "#ffffff"}" stroke="${edge}" stroke-width="${w}" stroke-linejoin="round"${dash}/>${answer ? "" : `<path d="M${num(-0.45)} ${num(h - 0.9)}L0 ${num(h)}L${num(0.45)} ${num(h - 0.9)}Z" fill="${edge}"/>`}</g>`;
}

