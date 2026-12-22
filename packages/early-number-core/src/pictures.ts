/**
 * The early number objects (counters, cubes, stars, balls, pencils and the everyday apples, cups, trees, cars and
 * people), drawn at a fixed print size. The everyday ones were added 22 Dec 2026 so ELC counting meets a variety
 * of objects, as the Entry 1 specification asks (spec point 1.1).
 * Shared by the early number tool and the Venn diagrams' sorting pictures (tooling map item 7, 18 Dec 2026),
 * so a star is the same star on every resource. No schema here: a small module, cheap to import.
 */
const num = (v: number) => String(Math.round(v * 1000) / 1000);

/** Each object is about this many millimetres across. */
export const OBJECT_MM = 7.6;

export const OBJECTS = ["counter", "cube", "star", "ball", "pencil", "apple", "cup", "tree", "car", "person"] as const;
export type ObjectName = (typeof OBJECTS)[number];
export const OBJECT_WORDS: Record<ObjectName, [string, string]> = {
  counter: ["counter", "counters"],
  cube: ["cube", "cubes"],
  star: ["star", "stars"],
  ball: ["ball", "balls"],
  pencil: ["pencil", "pencils"],
  apple: ["apple", "apples"],
  cup: ["cup", "cups"],
  tree: ["tree", "trees"],
  car: ["car", "cars"],
  person: ["person", "people"],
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
  const line = (d: string, fill: string) => `<path d="${d}" fill="${answer ? "none" : fill}" stroke="${edge}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${dash}/>`;
  if (o === "apple")
    // A round apple with a dip at the top, a short stalk and a leaf.
    return `<g ${at}>${line("M0 -2.1C-1 -3.1-3.3 -3-3.3 -0.4C-3.3 1.7-2 3.6-1.1 3.6C-0.55 3.6-0.35 3.3 0 3.3C0.35 3.3 0.55 3.6 1.1 3.6C2 3.6 3.3 1.7 3.3 -0.4C3.3 -3 1 -3.1 0 -2.1Z", f)}${line("M0 -2.1Q0.05 -3.1 0.6 -3.8", "none")}${line("M0.45 -3.1Q1.7 -4.3 2.8 -3.4Q1.6 -2.5 0.45 -3.1Z", f)}</g>`;
  if (o === "cup")
    // A mug, handle to the right.
    return `<g ${at}>${line("M1.9 -1.9C4.2 -2.1 4.3 1.9 1.7 1.9L1.75 0.9C3.2 0.9 3.2 -1.1 1.85 -0.95Z", f)}${line("M-3.3 -3L2.1 -3L1.7 3.3Q1.65 3.8 1.15 3.8L-2.35 3.8Q-2.85 3.8-2.9 3.3Z", f)}</g>`;
  if (o === "tree")
    // A round crown on a white trunk.
    return `<g ${at}>${line("M-0.75 0.9L-0.75 3.8L0.75 3.8L0.75 0.9Z", "#ffffff")}${line("M0 -3.8C1.6 -3.8 2.4 -2.7 2.4 -1.9C3.3 -1.6 3.6 -0.7 3.4 0.1C3.2 1 2.4 1.5 1.5 1.4C1 2 -1 2 -1.5 1.4C-2.4 1.5-3.2 1-3.4 0.1C-3.6 -0.7-3.3 -1.6-2.4 -1.9C-2.4 -2.7-1.6 -3.8 0 -3.8Z", f)}</g>`;
  if (o === "car")
    // A car from the side: body, cabin with white windows and two dark wheels.
    return `<g ${at}>${line("M-3.8 1.4L-3.8 -0.2Q-3.8 -0.8-3.2 -0.9L-2.3 -1L-1.3 -2.6Q-1.1 -2.9-0.7 -2.9L1.3 -2.9Q1.7 -2.9 1.9 -2.6L2.9 -1L3.3 -0.9Q3.8 -0.8 3.8 -0.2L3.8 1.4Z", f)}${line("M-1.7 -1L-0.8 -2.35L-0.2 -2.35L-0.2 -1ZM0.3 -1L0.3 -2.35L1.2 -2.35L2.1 -1Z", "#ffffff")}<circle cx="-2" cy="1.5" r="1.05" fill="${answer ? "none" : edge}" stroke="${edge}" stroke-width="${w}"${dash}/><circle cx="2" cy="1.5" r="1.05" fill="${answer ? "none" : edge}" stroke="${edge}" stroke-width="${w}"${dash}/></g>`;
  if (o === "person")
    // A person standing: white face, coloured body and legs.
    return `<g ${at}><circle cy="-2.75" r="1.05" fill="${answer ? "none" : "#ffffff"}" stroke="${edge}" stroke-width="${w}"${dash}/>${line("M-1.55 1.3L-1.55 -0.9Q-1.55 -1.55-0.9 -1.55L0.9 -1.55Q1.55 -1.55 1.55 -0.9L1.55 1.3Z", f)}${line("M-1.2 1.3L-1.2 3.8L-0.15 3.8L-0.15 1.3ZM0.15 1.3L0.15 3.8L1.2 3.8L1.2 1.3Z", f)}${line("M-1.55 -0.9L-2.4 1M1.55 -0.9L2.4 1", "none")}</g>`;
  // A pencil, point down: rubber, body, a bare wood cone and its lead.
  const pw = 2.8,
    top = -h,
    bodyEnd = h - 2.6;
  return `<g ${at}><rect x="${num(-pw / 2)}" y="${num(top)}" width="${num(pw)}" height="1.3" fill="${answer ? "none" : "#ffffff"}" stroke="${edge}" stroke-width="${w}"${dash}/><rect x="${num(-pw / 2)}" y="${num(top + 1.3)}" width="${num(pw)}" height="${num(bodyEnd - top - 1.3)}" fill="${f}" stroke="${edge}" stroke-width="${w}"${dash}/><path d="M${num(-pw / 2)} ${num(bodyEnd)}L0 ${num(h)}L${num(pw / 2)} ${num(bodyEnd)}Z" fill="${answer ? "none" : "#ffffff"}" stroke="${edge}" stroke-width="${w}" stroke-linejoin="round"${dash}/>${answer ? "" : `<path d="M${num(-0.45)} ${num(h - 0.9)}L0 ${num(h)}L${num(0.45)} ${num(h - 0.9)}Z" fill="${edge}"/>`}</g>`;
}

