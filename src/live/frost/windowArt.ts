/**
 * The great window of Santa's Grotto, as geometry: a pointed arch with a rose window (The Star) above three or four
 * lancets (The Tree, The Sleigh, The Village, The Snowman). Each panel is cut into one pane for every puzzle every
 * team will solve in its round (teams x 12), as a glazier would make it (Tim, 18 Dec 2026): the picture is drawn in
 * lead first (a gold star on deep blue, a green tree with baubles, a red sleigh under the moon, a snowy village, a
 * snowman), then each part of the picture and the sky round it is cut into panes (glassCut.ts), so no pane crosses a
 * line of the picture. Each pane is one colour of glass; the team that melted it shows as a thin rim of its colour.
 */
import { PER_ROUND, seeded, shuffle } from "./frozenWindow";
import { cutPanel } from "./glassCut";

export type Pt = [number, number];
/** A pane: one piece of one part of the picture. `tag` names special pieces (bauble, lamp, gem, star) for effects. */
export type Pane = { team: number; k: number; pts: Pt[]; c: Pt; glass: string; tag: string; rim: Pt[] };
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
function bounds(p: Pt[]): [number, number, number, number] {
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

const star = (cx: number, cy: number, ro: number, ri: number, n: number, turn = -Math.PI / 2): Pt[] =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = turn + (i * Math.PI) / n, rr = i % 2 ? ri : ro;
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  });
const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

const pick = (xs: string[], n: number) => xs[((n % xs.length) + xs.length) % xs.length];
const GOLD = ["#ffd35a", "#ffc233", "#ffe28a", "#f5b52e"], CREAM = ["#fff3c4", "#f8e6a0", "#fff8dc"];
const NIGHT = ["#1d3f9e", "#2b56c4", "#18337f", "#3a2f8f", "#2747a8"], SNOW = ["#f4f8ff", "#dfeaf7", "#eaf2fc"];
const GREEN = ["#1f8a4c", "#2fa35e", "#187a40", "#3bb36b"], RED = ["#c8323a", "#e03a3e", "#a8222e"];
const BRICK = ["#c0612b", "#a8502a", "#d9783a"], ROOF = ["#7a2e2a", "#8e3a30", "#6a2622"], DARK = ["#2a2a35", "#3a3a48"];
const SKY = ["#3a2f8f", "#4b3aa0", "#2b56c4", "#5a3f9e", "#1d3f9e"];

type Part = { shape: Pt[]; glass: string[]; tag?: string };
/** A picture: its parts, most important first, the glass round them, and any effect drawn over it. */
type Picture = { parts: Part[]; bg: string[]; extra: string };

function picture(kind: string, b: [number, number, number, number]): Picture {
  const [x0, y0, x1, y1] = b, w = x1 - x0, cx = (x0 + x1) / 2, X = (u: number) => x0 + u * w;
  if (kind === "star") return {
    parts: [
      { shape: circle(ROSE.cx, ROSE.cy, 28, 28), glass: CREAM, tag: "gem" },
      { shape: star(ROSE.cx, ROSE.cy, 138, 52, 8), glass: GOLD },
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): Part => {
        const a = -Math.PI / 2 + Math.PI / 8 + (i * Math.PI) / 4;
        return { shape: circle(ROSE.cx + 112 * Math.cos(a), ROSE.cy + 112 * Math.sin(a), 11, 16), glass: CREAM, tag: "star" };
      }),
      { shape: circle(ROSE.cx, ROSE.cy, 148, 64), glass: NIGHT },
    ],
    bg: ["#9e1b32", "#b8263f", "#8a1630"],
    extra: "",
  };
  if (kind === "tree") {
    const P = (u: number, v: number): Pt => [cx + u * w, y0 + v];
    const tree: Pt[] = [P(0, 78), P(0.3, 196), P(0.17, 190), P(0.4, 300), P(0.24, 292), P(0.47, 408), P(-0.47, 408), P(-0.24, 292), P(-0.4, 300), P(-0.17, 190), P(-0.3, 196)];
    const baubles = [[-0.12, 172], [0.1, 228], [-0.16, 262], [0.2, 330], [-0.22, 360], [0.02, 300], [0.3, 392], [-0.02, 380]]
      .map(([u, v], i): Part => ({ shape: circle(cx + u * w, y0 + v, 9, 14), glass: i % 3 === 2 ? GOLD : RED, tag: "bauble" }));
    return {
      parts: [
        { shape: star(cx, y0 + 62, 26, 11, 5), glass: GOLD, tag: "star" },
        ...baubles,
        { shape: tree, glass: GREEN },
        { shape: [P(-0.08, 408), P(0.08, 408), P(0.08, 462), P(-0.08, 462)], glass: ["#7a4a2a", "#8c5a3c"] },
        { shape: rect(x0 - 5, y0 + 446, x1 + 5, y1 + 5), glass: SNOW },
      ],
      bg: NIGHT,
      extra: "",
    };
  }
  if (kind === "sleigh") {
    const body: Pt[] = [[X(0.14), y0 + 330], [X(0.8), y0 + 330], [X(0.9), y0 + 282], [X(0.85), y0 + 270], [X(0.72), y0 + 300], [X(0.32), y0 + 300], [X(0.24), y0 + 262], [X(0.1), y0 + 266]];
    const runner: Pt[] = [[X(0.06), y0 + 376], [X(0.88), y0 + 376], [X(0.95), y0 + 352], [X(0.9), y0 + 350], [X(0.86), y0 + 364], [X(0.1), y0 + 364]];
    const sack: Pt[] = [[X(0.34), y0 + 300], [X(0.4), y0 + 248], [X(0.5), y0 + 238], [X(0.6), y0 + 250], [X(0.64), y0 + 300]];
    return {
      parts: [
        ...[[0.2, 70], [0.86, 80], [0.16, 200]].map(([u, v]): Part => ({ shape: star(X(u), y0 + v, 11, 5, 4), glass: CREAM, tag: "star" })),
        { shape: rect(X(0.28), y0 + 330, X(0.32), y0 + 364), glass: GOLD },
        { shape: rect(X(0.7), y0 + 330, X(0.74), y0 + 364), glass: GOLD },
        { shape: sack, glass: ["#8c5a3c", "#a0693f"] },
        { shape: body, glass: RED },
        { shape: runner, glass: GOLD },
        { shape: circle(X(0.62), y0 + 150, 0.27 * w, 40), glass: CREAM },
        { shape: rect(x0 - 5, y0 + 396, x1 + 5, y1 + 5), glass: SNOW },
      ],
      bg: NIGHT,
      extra: `<g transform="translate(${X(0.5)} ${y0 + 150})"><g class="fw-ride"><path d="M-30 6 h34 l6 -10 h-6 l-4 4 h-24 l-4 -6 h-6z M-34 12 h44 q6 0 8 -6" fill="#14110f" stroke="#14110f" stroke-width="2"/>`
        + `<path d="M14 0 l14 -4 M30 -6 l8 -2 l3 -8 M41 -8 l4 3 M30 -6 l-3 8 M38 -6 l3 8" stroke="#14110f" stroke-width="3" fill="none" stroke-linecap="round"/></g></g>`,
    };
  }
  if (kind === "village") {
    const g = y1 - 34;
    const lamp = (u: number, v: number): Part => ({ shape: rect(X(u) - 7, v, X(u) + 7, v + 18), glass: ["#ffd35a", "#ffe28a"], tag: "lamp" });
    return {
      parts: [
        lamp(0.14, g - 78), lamp(0.26, g - 78), lamp(0.74, g - 62), lamp(0.86, g - 62), lamp(0.5, g - 140), lamp(0.5, g - 64),
        { shape: [[X(0.41), g - 170], [X(0.5), g - 310], [X(0.59), g - 170]], glass: ROOF },
        { shape: rect(X(0.41), g - 170, X(0.59), g + 1), glass: ["#8a7bb8", "#7464a8", "#9b8cc6"] },
        { shape: [[X(0.02), g - 110], [X(0.2), g - 178], [X(0.38), g - 110]], glass: ROOF },
        { shape: rect(X(0.05), g - 110, X(0.35), g + 1), glass: BRICK },
        { shape: [[X(0.62), g - 92], [X(0.8), g - 152], [X(0.98), g - 92]], glass: ROOF },
        { shape: rect(X(0.65), g - 92, X(0.95), g + 1), glass: BRICK },
        { shape: rect(x0 - 5, g, x1 + 5, y1 + 5), glass: SNOW },
      ],
      bg: SKY,
      extra: "",
    };
  }
  // The snowman.
  const head: Pt = [cx, y1 - 340];
  return {
    parts: [
      { shape: circle(head[0] - 0.07 * w, head[1] - 6, 5, 10), glass: DARK },
      { shape: circle(head[0] + 0.07 * w, head[1] - 6, 5, 10), glass: DARK },
      { shape: [[cx, y1 - 334], [cx + 0.22 * w, y1 - 328], [cx, y1 - 322]], glass: ["#ff8a3d"] },
      ...[262, 228, 194].map((v): Part => ({ shape: circle(cx, y1 - v, 6, 12), glass: DARK, tag: "button" })),
      { shape: rect(cx - 0.22 * w, y1 - 380, cx + 0.22 * w, y1 - 370), glass: RED },
      { shape: rect(cx - 0.13 * w, y1 - 442, cx + 0.13 * w, y1 - 380), glass: DARK },
      { shape: circle(head[0], head[1], 0.19 * w, 28), glass: SNOW },
      { shape: circle(cx, y1 - 240, 0.27 * w, 32), glass: SNOW },
      { shape: circle(cx, y1 - 105, 0.36 * w, 36), glass: SNOW },
      { shape: rect(x0 - 5, y1 - 60, x1 + 5, y1 + 5), glass: ["#cfe0f3", "#bcd3ee"] },
    ],
    bg: NIGHT,
    extra: "",
  };
}

export const KINDS = ["star", "tree", "sleigh", "village", "snowman"];

/** A pane drawn a little smaller round its centre: where the team's coloured rim sits, just inside the lead. */
const shrink = (pts: Pt[], c: Pt, by = 4): Pt[] => pts.map(([x, y]) => {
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
    const box = bounds(outline);
    const pic = picture(KINDS[round], box);
    const cuts = cutPanel(outline, pic.parts.map((p) => p.shape), n, r);
    const order = shuffle(Array.from({ length: n }, (_, i) => i), r);
    const panes = cuts.map((cut, i) => {
      const slot = order[i], c = centroid(cut.pts), part = pic.parts[cut.part];
      const glass = pick(part ? part.glass : pic.bg, Math.floor(r() * 1000));
      return { team: slot % teams, k: Math.floor(slot / teams), pts: cut.pts, c, glass, tag: part?.tag ?? "", rim: shrink(cut.pts, c) };
    });
    return { round, kind: KINDS[round], outline, panes, motif: pic.parts.map((p) => p.shape), paint: pic.extra, box };
  });
}

export const path = (p: Pt[]) => `M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;

/** Mixes a colour toward another: t = 0 keeps a, 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}
