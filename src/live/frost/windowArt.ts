/**
 * The great window of Santa's Grotto, as geometry: a pointed arch with a rose window (The Star) above three or four
 * lancets (The Tree, The Sleigh, The Village, The Snowman). Each panel is cut into one pane for every puzzle every
 * team will solve in its round (teams x 12), like real leaded glass: the panes are Voronoi cells of evenly spread
 * points, relaxed so they are even in size. Every pane has its own colour in a stained-glass picture (a gold star on
 * deep blue, a green tree with baubles, a red sleigh under the moon, a snowy village, a snowman), so the picture
 * appears as the panes melt; the team that melted a pane shows as a thin rim of its colour (Tim, 18 Dec 2026).
 */
import { PER_ROUND, seeded, shuffle } from "./frozenWindow";

export type Pt = [number, number];
/** A piece of a pane: where the design's leading cuts it, each side is its own colour of glass. */
export type Piece = { pts: Pt[]; glass: string };
export type Pane = { team: number; k: number; pts: Pt[]; c: Pt; bg: string; pieces: Piece[]; glass: string; rim: Pt[] };
export type Panel = { round: number; kind: string; outline: Pt[]; panes: Pane[]; motif: Pt[][]; paint: string; box: [number, number, number, number] };

export const VIEW = { w: 800, h: 1090 };
export const ARCH = { left: 92, right: 708, spring: 400, top: 52, bottom: 1000 };
const ROSE = { cx: 400, cy: 268, r: 170 };
const LANCET = { left: 118, right: 682, top: 478, bottom: 975, gap: 18 };

function arc(cx: number, cy: number, r: number, a0: number, a1: number, n: number): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}
export const circle = (cx: number, cy: number, r: number, n = 64): Pt[] => arc(cx, cy, r, 0, Math.PI * 2, n).slice(0, n);

/** A pointed arch from x0 to x1, springing at y = spring, apex at y = top, straight sides down to y = bottom. */
export function pointedArch(x0: number, x1: number, spring: number, top: number, bottom: number, n = 24): Pt[] {
  const half = (x1 - x0) / 2, h = spring - top;
  // The circle centred on the spring line through a springing point and the apex: (half − r)² + h² = r².
  const r = (half * half + h * h) / (2 * half);
  const cl = x0 + r, cr = x1 - r, xm = x0 + half;
  const left = arc(cl, spring, r, Math.PI, Math.atan2(top - spring, xm - cl) + Math.PI * 2, n);
  const right = arc(cr, spring, r, Math.atan2(top - spring, xm - cr), 0, n);
  return [[x0, bottom], ...left, ...right.slice(1), [x1, bottom]];
}

const area = (p: Pt[]) => p.reduce((s, [x, y], i) => { const [x2, y2] = p[(i + 1) % p.length]; return s + x * y2 - x2 * y; }, 0) / 2;
export function centroid(p: Pt[]): Pt {
  const a = area(p);
  if (Math.abs(a) < 1e-9) return p[0];
  let cx = 0, cy = 0;
  p.forEach(([x, y], i) => {
    const [x2, y2] = p[(i + 1) % p.length], f = x * y2 - x2 * y;
    cx += (x + x2) * f; cy += (y + y2) * f;
  });
  return [cx / (6 * a), cy / (6 * a)];
}
export function inside(p: Pt, poly: Pt[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** Keeps the part of a convex polygon on the near side of the perpendicular bisector of a and b. */
function clip(poly: Pt[], a: Pt, b: Pt): Pt[] {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1];
  const side = (p: Pt) => (p[0] - mx) * nx + (p[1] - my) * ny;
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
    if (sp <= 0) out.push(p);
    if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}
/** The part of any polygon inside a convex one (Sutherland-Hodgman, one edge of the convex polygon at a time). */
function clipTo(subject: Pt[], convex: Pt[]): Pt[] {
  const turn = Math.sign(area(convex)) || 1;
  let out = subject;
  for (let i = 0; i < convex.length && out.length; i++) {
    const a = convex[i], b = convex[(i + 1) % convex.length];
    const side = (p: Pt) => turn * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    const next: Pt[] = [];
    for (let j = 0; j < out.length; j++) {
      const p = out[j], q = out[(j + 1) % out.length], sp = side(p), sq = side(q);
      if (sp >= 0) next.push(p);
      if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) {
        const t = sp / (sp - sq);
        next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    out = next;
  }
  return out;
}

/** Voronoi cells of the points inside a convex outline. */
export function cells(outline: Pt[], pts: Pt[]): Pt[][] {
  return pts.map((a, i) => {
    let poly = outline;
    const near = pts.map((b, j) => ({ b, j, d: (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 })).filter((x) => x.j !== i).sort((x, y) => x.d - y.d);
    for (const { b, d } of near) {
      // Once the cell lies closer to a than half the way to b, b (and every point further away) cannot cut it.
      const reach = Math.max(...poly.map((p) => (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2));
      if (d > 4 * reach) break;
      poly = clip(poly, a, b);
      if (poly.length < 3) break;
    }
    return poly;
  });
}

function bounds(p: Pt[]): [number, number, number, number] {
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
/** Evenly spread points (best candidate), then three relaxations so the panes come out even. */
function spread(outline: Pt[], n: number, r: () => number): Pt[] {
  const [x0, y0, x1, y1] = bounds(outline);
  const rnd = (): Pt => {
    for (;;) {
      const p: Pt = [x0 + r() * (x1 - x0), y0 + r() * (y1 - y0)];
      if (inside(p, outline)) return p;
    }
  };
  const pts: Pt[] = [rnd()];
  while (pts.length < n) {
    let best = rnd(), far = -1;
    for (let c = 0; c < 12; c++) {
      const q = rnd(), d = Math.min(...pts.map((p) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2));
      if (d > far) { far = d; best = q; }
    }
    pts.push(best);
  }
  let out = pts;
  for (let it = 0; it < 3; it++) out = cells(outline, out).map((c) => (c.length > 2 ? centroid(c) : out[0]));
  return out;
}

const star = (cx: number, cy: number, ro: number, ri: number, n: number, turn = -Math.PI / 2): Pt[] =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = turn + (i * Math.PI) / n, rr = i % 2 ? ri : ro;
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  });

/** The picture painted across each panel, as shapes (for which panes shine) and fine painted detail (SVG). */
function motif(kind: string, b: [number, number, number, number]): { shapes: Pt[][]; paint: string } {
  const [x0, y0, x1, y1] = b, w = x1 - x0, cx = (x0 + x1) / 2, X = (u: number) => x0 + u * w;
  if (kind === "star") {
    const s = star(ROSE.cx, ROSE.cy, 138, 52, 8, -Math.PI / 2);
    return {
      shapes: [s],
      paint: `<circle cx="${ROSE.cx}" cy="${ROSE.cy}" r="22" class="fw-gem"/><circle cx="${ROSE.cx}" cy="${ROSE.cy}" r="9" fill="#fff8d6" opacity=".9"/>`,
    };
  }
  if (kind === "tree") {
    const P = (u: number, v: number): Pt => [cx + u * w, y0 + v];
    const tree: Pt[] = [P(0, 78), P(0.3, 196), P(0.17, 190), P(0.4, 300), P(0.24, 292), P(0.47, 408), P(0.08, 408), P(0.08, 462), P(-0.08, 462), P(-0.08, 408), P(-0.47, 408), P(-0.24, 292), P(-0.4, 300), P(-0.17, 190), P(-0.3, 196)];
    const top = star(cx, y0 + 62, 26, 11, 5);
    const trunk: Pt[] = [P(-0.08, 404), P(0.08, 404), P(0.08, 462), P(-0.08, 462)];
    const balls = [[0.46, 172], [0.58, 250], [0.38, 270], [0.56, 340], [0.3, 380], [0.7, 386], [0.47, 360]]
      .map(([u, v], i) => `<circle cx="${X(u)}" cy="${y0 + v}" r="${7 + (i % 3)}" class="fw-bead"/>`).join("")
      + `<path d="M${X(0.36)} ${y0 + 215} q${0.14 * w} 22 ${0.3 * w} 4 M${X(0.28)} ${y0 + 320} q${0.22 * w} 30 ${0.46 * w} 2" class="fw-paint fw-thin"/>`;
    return { shapes: [tree, top, trunk], paint: balls };
  }
  if (kind === "sleigh") {
    const moon = circle(X(0.62), y0 + 150, 0.27 * w, 40);
    const body: Pt[] = [[X(0.14), y0 + 330], [X(0.8), y0 + 330], [X(0.9), y0 + 282], [X(0.85), y0 + 270], [X(0.72), y0 + 300], [X(0.32), y0 + 300], [X(0.24), y0 + 262], [X(0.1), y0 + 266]];
    const runner: Pt[] = [[X(0.06), y0 + 372], [X(0.88), y0 + 372], [X(0.95), y0 + 350], [X(0.9), y0 + 348], [X(0.86), y0 + 362], [X(0.1), y0 + 362]];
    const sack: Pt[] = [[X(0.34), y0 + 300], [X(0.4), y0 + 248], [X(0.5), y0 + 238], [X(0.6), y0 + 250], [X(0.64), y0 + 300]];
    const paint = `<path d="M${X(0.26)} ${y0 + 330} L${X(0.22)} ${y0 + 366} M${X(0.72)} ${y0 + 330} L${X(0.7)} ${y0 + 366}" class="fw-paint"/>`
      + [[0.2, 60], [0.36, 110], [0.18, 200], [0.86, 70], [0.3, 430], [0.8, 450]].map(([u, v]) => `<circle cx="${X(u)}" cy="${y0 + v}" r="3" fill="#fff6cf" opacity=".85"/>`).join("")
      + `<g transform="translate(${X(0.5)} ${y0 + 150})"><g class="fw-ride"><path d="M-30 6 h34 l6 -10 h-6 l-4 4 h-24 l-4 -6 h-6z M-34 12 h44 q6 0 8 -6" fill="#14110f" stroke="#14110f" stroke-width="2"/>`
      + `<path d="M14 0 l14 -4 M30 -6 l8 -2 l3 -8 M41 -8 l4 3 M30 -6 l-3 8 M38 -6 l3 8" stroke="#14110f" stroke-width="3" fill="none" stroke-linecap="round"/></g></g>`;
    return { shapes: [moon, body, runner, sack], paint };
  }
  if (kind === "village") {
    const g = y1 - 30;
    const house = (u0: number, u1: number, wall: number, roof: number): Pt[] => [[X(u0), g], [X(u0), g - wall], [X(u0 - 0.03), g - wall], [X((u0 + u1) / 2), g - roof], [X(u1 + 0.03), g - wall], [X(u1), g - wall], [X(u1), g]];
    const church: Pt[] = [[X(0.41), g], [X(0.41), g - 170], [X(0.5), g - 310], [X(0.59), g - 170], [X(0.59), g]];
    const shapes = [house(0.05, 0.35, 110, 175), church, house(0.65, 0.95, 92, 150)];
    const lit = [[0.14, g - 72], [0.26, g - 72], [0.74, g - 58], [0.86, g - 58], [0.5, g - 130], [0.5, g - 60]]
      .map(([u, v]) => `<rect x="${X(u) - 6}" y="${v}" width="12" height="16" rx="2" class="fw-lamp"/>`).join("");
    return { shapes, paint: lit + `<path d="M${x0} ${y0 + 100} q${w / 2} -40 ${w} 0" class="fw-paint fw-thin"/>` };
  }
  // The snowman.
  const s = [circle(cx, y1 - 105, 0.36 * w, 36), circle(cx, y1 - 240, 0.27 * w, 32), circle(cx, y1 - 340, 0.19 * w, 28)];
  const hat: Pt[] = [[cx - 0.22 * w, y1 - 372], [cx + 0.22 * w, y1 - 372], [cx + 0.22 * w, y1 - 380], [cx + 0.13 * w, y1 - 380], [cx + 0.13 * w, y1 - 440], [cx - 0.13 * w, y1 - 440], [cx - 0.13 * w, y1 - 380], [cx - 0.22 * w, y1 - 380]];
  const paint = [[0, 260], [0, 228], [0, 196]].map(([du, v]) => `<circle cx="${cx + du}" cy="${y1 - v}" r="5" class="fw-bead"/>`).join("")
    + `<path d="M${cx} ${y1 - 336} l${0.2 * w} 6 l${-0.2 * w} 4z" fill="#ff8a3d" stroke="#1d1a18" stroke-width="2"/>`
    + `<path d="M${cx - 0.22 * w} ${y1 - 372}h${0.44 * w}v-8h${-0.09 * w}v-60h${-0.26 * w}v60h${-0.09 * w}z" class="fw-hat" fill="#2a2a35" stroke="#1d1a18" stroke-width="3"/>`;
  return { shapes: [...s, hat], paint };
}

export const KINDS = ["star", "tree", "sleigh", "village", "snowman"];

const pick = (xs: string[], n: number) => xs[((n % xs.length) + xs.length) % xs.length];
const GOLD = ["#ffd35a", "#ffc233", "#ffe28a", "#f5b52e"], CREAM = ["#fff3c4", "#f8e6a0", "#fff8dc"];
const NIGHT = ["#1d3f9e", "#2b56c4", "#18337f", "#3a2f8f", "#2747a8"], SNOW = ["#f4f8ff", "#dfeaf7", "#eaf2fc"];
const GREEN = ["#1f8a4c", "#2fa35e", "#187a40", "#3bb36b"], RED = ["#c8323a", "#e03a3e", "#a8222e"];

type Paint = (n: number) => string;
const from = (xs: string[]): Paint => (n) => pick(xs, n);
const sprinkle = (xs: string[], every: number, extra = "#fff3c4"): Paint => (n) => (n % every === 0 ? extra : pick(xs, n));
const box = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/**
 * The stained-glass design of a panel: its regions, most important first, each with its glass colours, and the
 * colour of the glass round them. The regions' outlines are leaded like the panes, so the design is part of the
 * leading and cuts the panes it crosses (Tim, 18 Dec 2026).
 */
function design(kind: string, b: [number, number, number, number], shapes: Pt[][]): { regions: { shape: Pt[]; paint: Paint }[]; bg: Paint } {
  const [x0, y0, x1, y1] = b;
  if (kind === "star") return {
    regions: [
      { shape: circle(ROSE.cx, ROSE.cy, 34, 28), paint: from(CREAM) },
      { shape: shapes[0], paint: from(GOLD) },
      { shape: circle(ROSE.cx, ROSE.cy, 148, 56), paint: sprinkle(NIGHT, 9) },
    ],
    bg: from(["#9e1b32", "#b8263f", "#8a1630"]),
  };
  if (kind === "tree") return {
    regions: [
      { shape: shapes[1], paint: from(GOLD) },
      { shape: shapes[2], paint: from(["#7a4a2a", "#8c5a3c"]) },
      { shape: shapes[0], paint: (n) => (n % 6 === 0 ? pick(RED, n) : n % 11 === 0 ? pick(GOLD, n) : pick(GREEN, n)) },
      { shape: box(x0 - 5, y0 + 446, x1 + 5, y1 + 5), paint: from(SNOW) },
    ],
    bg: sprinkle(NIGHT, 10),
  };
  if (kind === "sleigh") return {
    regions: [
      { shape: shapes[3], paint: from(["#8c5a3c", "#a0693f"]) },
      { shape: shapes[1], paint: from(RED) },
      { shape: shapes[2], paint: from(GOLD) },
      { shape: shapes[0], paint: from(CREAM) },
      { shape: box(x0 - 5, y0 + 392, x1 + 5, y1 + 5), paint: from(SNOW) },
    ],
    bg: sprinkle(NIGHT, 10),
  };
  if (kind === "village") return {
    regions: [
      { shape: shapes[1], paint: from(["#8a7bb8", "#7464a8", "#9b8cc6"]) },
      { shape: shapes[0], paint: from(["#c0612b", "#a8502a", "#d9783a"]) },
      { shape: shapes[2], paint: from(["#c0612b", "#a8502a", "#d9783a"]) },
      { shape: box(x0 - 5, y1 - 34, x1 + 5, y1 + 5), paint: from(SNOW) },
    ],
    bg: sprinkle(["#3a2f8f", "#4b3aa0", "#2b56c4", "#5a3f9e", "#1d3f9e"], 7),
  };
  return {
    regions: [
      { shape: shapes[3], paint: from(["#2a2a35", "#3a3a48"]) },
      { shape: shapes[2], paint: from(SNOW) },
      { shape: shapes[1], paint: from(SNOW) },
      { shape: shapes[0], paint: from(SNOW) },
      { shape: box(x0 - 5, y1 - 60, x1 + 5, y1 + 5), paint: from(["#cfe0f3", "#bcd3ee"]) },
    ],
    bg: sprinkle(NIGHT, 8),
  };
}

/** A pane drawn a little smaller round its centre: where the team's coloured rim sits, just inside the lead. */
const shrink = (pts: Pt[], c: Pt, by = 4.5): Pt[] => pts.map(([x, y]) => {
  const dx = x - c[0], dy = y - c[1], d = Math.hypot(dx, dy) || 1, t = Math.max(0, (d - by) / d);
  return [c[0] + dx * t, c[1] + dy * t];
});

/** The whole window for this many teams and rounds; the class code decides where each team's panes are. */
export function buildWindow(code: string, teams: number, rounds: number): Panel[] {
  const lancets = rounds - 1, wl = (LANCET.right - LANCET.left - LANCET.gap * (lancets - 1)) / lancets;
  const outlines: Pt[][] = [circle(ROSE.cx, ROSE.cy, ROSE.r, 72)];
  for (let i = 0; i < lancets; i++) {
    const x0 = LANCET.left + i * (wl + LANCET.gap), x1 = x0 + wl;
    outlines.push(pointedArch(x0, x1, LANCET.top + wl * 0.62, LANCET.top, LANCET.bottom, 14));
  }
  return outlines.map((outline, round) => {
    const r = seeded(`${code}|window|${teams}|${round}`);
    const n = teams * PER_ROUND;
    const pts = spread(outline, n, r);
    const polys = cells(outline, pts);
    const box = bounds(outline);
    const m = motif(KINDS[round], box);
    const order = shuffle(Array.from({ length: n }, (_, i) => i), r);
    const d = design(KINDS[round], box, m.shapes);
    const panes = polys.map((pts, i) => {
      const slot = order[i], c = centroid(pts), n = Math.floor(r() * 1000);
      const bg = d.bg(n), whole = Math.abs(area(pts));
      // Painted from the back: the lowest region first, so the most important one ends on top.
      const pieces: Piece[] = [];
      let best = { glass: bg, size: 0 }, covered = 0;
      for (let j = d.regions.length - 1; j >= 0; j--) {
        const part = clipTo(d.regions[j].shape, pts), size = Math.abs(area(part));
        if (part.length < 3 || size < 6) continue;
        const glass = d.regions[j].paint(n + j * 7);
        pieces.push({ pts: part, glass });
        covered += size;
        if (size > best.size) best = { glass, size };
      }
      const glass = whole - covered > best.size ? bg : best.glass;
      return { team: slot % teams, k: Math.floor(slot / teams), pts, c, bg, pieces, glass, rim: shrink(pts, c) };
    });
    return { round, kind: KINDS[round], outline, panes, motif: d.regions.map((x) => x.shape), paint: m.paint, box };
  });
}

export const path = (p: Pt[]) => `M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;

/** Mixes a colour toward another: t = 0 keeps a, 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}
