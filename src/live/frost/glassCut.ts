/**
 * Cuts a stained-glass panel into panes the way a glazier would (Tim, 18 Dec 2026): the picture is drawn in lead
 * first, and only then is each part of the picture (and the sky round it) cut into pieces. No pane ever crosses a
 * line of the picture.
 *
 * How: the panel is sampled on a fine grid and each sample is labelled with the part of the picture it lies in; each
 * connected part gets a share of the panes by its size; seeds are spread through every part and grown outwards inside
 * that part only, nearest seed first, so each pane is one connected piece of one part. The panes' outlines are then
 * traced from the grid, and every stretch of lead between two panes is straightened once and shared by both, so the
 * leading meets without gaps or doubled lines.
 */
export type Pt = [number, number];
export type Cut = { pts: Pt[]; part: number };

const STEP = 2;

function insidePoly(x: number, y: number, poly: Pt[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** A binary heap of [priority, value]. */
class Heap {
  private a: [number, number][] = [];
  get size() { return this.a.length; }
  push(p: number, v: number) {
    const a = this.a;
    a.push([p, v]);
    let i = a.length - 1;
    while (i > 0) {
      const j = (i - 1) >> 1;
      if (a[j][0] <= a[i][0]) break;
      [a[i], a[j]] = [a[j], a[i]];
      i = j;
    }
  }
  pop(): [number, number] {
    const a = this.a, top = a[0], last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}

/** Douglas-Peucker on an open polyline. */
function simplify(p: Pt[], tol: number): Pt[] {
  if (p.length < 3) return p;
  const keep = new Uint8Array(p.length);
  keep[0] = keep[p.length - 1] = 1;
  const stack: [number, number][] = [[0, p.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = p[a], [bx, by] = p[b], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    let far = -1, at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * (p[i][0] - ax) - dx * (p[i][1] - ay)) / len;
      if (d > far) { far = d; at = i; }
    }
    if (far > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep[i]);
}

/**
 * Cuts a panel. `parts` are the picture's shapes, most important first (a point belongs to the first that holds it);
 * whatever is left inside the outline is the background, part `parts.length`. Returns exactly `n` panes.
 */
export function cutPanel(outline: Pt[], parts: Pt[][], n: number, rnd: () => number): Cut[] {
  const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
  const X0 = Math.min(...xs), Y0 = Math.min(...ys);
  const W = Math.ceil((Math.max(...xs) - X0) / STEP), H = Math.ceil((Math.max(...ys) - Y0) / STEP);
  const at = (i: number, j: number) => j * W + i;
  const label = new Int16Array(W * H).fill(-1);
  const boxes = parts.map((s) => [Math.min(...s.map((p) => p[0])), Math.min(...s.map((p) => p[1])), Math.max(...s.map((p) => p[0])), Math.max(...s.map((p) => p[1]))]);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = X0 + (i + 0.5) * STEP, y = Y0 + (j + 0.5) * STEP;
      if (!insidePoly(x, y, outline)) continue;
      let l = parts.length;
      for (let k = 0; k < parts.length; k++) {
        const b = boxes[k];
        if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
        if (insidePoly(x, y, parts[k])) { l = k; break; }
      }
      label[at(i, j)] = l;
    }

  // Connected areas of one part (the snow either side of a trunk is two areas).
  const area = new Int32Array(W * H).fill(-1), sizes: number[] = [], areaPart: number[] = [];
  for (let s = 0; s < W * H; s++) {
    if (label[s] < 0 || area[s] >= 0) continue;
    const id = sizes.length, stack = [s];
    area[s] = id;
    let count = 0;
    while (stack.length) {
      const q = stack.pop()!, i = q % W, j = (q / W) | 0;
      count++;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue;
        const r = at(ii, jj);
        if (area[r] < 0 && label[r] === label[s]) { area[r] = id; stack.push(r); }
      }
    }
    sizes.push(count);
    areaPart.push(label[s]);
  }
  // Specks too small to hold a pane join the area round them.
  const tiny = sizes.map((c) => c < 6);
  for (let s = 0; s < W * H; s++) {
    if (area[s] < 0 || !tiny[area[s]]) continue;
    const i = s % W, j = (s / W) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const r = at(Math.min(W - 1, Math.max(0, i + di)), Math.min(H - 1, Math.max(0, j + dj)));
      if (area[r] >= 0 && !tiny[area[r]]) { area[s] = area[r]; label[s] = label[r]; break; }
    }
  }

  // Share the panes out by size: at least one each, the rest in proportion.
  const real = sizes.map((c, id) => (tiny[id] ? 0 : c)), total = real.reduce((a, b) => a + b, 0);
  const share = real.map((c) => (c ? Math.max(1, Math.round((n * c) / total)) : 0));
  let diff = n - share.reduce((a, b) => a + b, 0);
  while (diff !== 0) {
    let best = -1;
    for (let id = 0; id < share.length; id++) {
      if (!real[id] || (diff < 0 && share[id] <= 1)) continue;
      const score = real[id] / share[id];
      if (best < 0 || (diff > 0 ? score > real[best] / share[best] : score < real[best] / share[best])) best = id;
    }
    if (best < 0) break;
    share[best] += Math.sign(diff);
    diff -= Math.sign(diff);
  }

  // Seeds: spread through each area (farthest point first), then three rounds of moving each to its piece's middle.
  const members: number[][] = sizes.map(() => []);
  for (let s = 0; s < W * H; s++) if (area[s] >= 0) members[area[s]].push(s);
  const seeds: { s: number; area: number }[] = [];
  members.forEach((list, id) => {
    const k = share[id];
    if (!k) return;
    const d = new Float64Array(list.length).fill(Infinity);
    let pick = list[Math.floor(rnd() * list.length)];
    for (let m = 0; m < k; m++) {
      seeds.push({ s: pick, area: id });
      const pi = pick % W, pj = (pick / W) | 0;
      let far = -1;
      for (let q = 0; q < list.length; q++) {
        const i = list[q] % W, j = (list[q] / W) | 0, dd = (i - pi) ** 2 + (j - pj) ** 2;
        if (dd < d[q]) d[q] = dd;
        if (d[q] > far) { far = d[q]; pick = list[q]; }
      }
    }
  });

  const owner = new Int32Array(W * H);
  const grow = () => {
    owner.fill(-1);
    const best = new Float64Array(W * H).fill(Infinity), heap = new Heap();
    seeds.forEach((sd, k) => { best[sd.s] = 0; owner[sd.s] = k; heap.push(0, sd.s); });
    while (heap.size) {
      const [d, s] = heap.pop();
      if (d > best[s]) continue;
      const k = owner[s], si = seeds[k].s % W, sj = (seeds[k].s / W) | 0, i = s % W, j = (s / W) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue;
        const r = at(ii, jj);
        if (area[r] !== seeds[k].area) continue;
        const nd = (ii - si) ** 2 + (jj - sj) ** 2;
        if (nd < best[r]) { best[r] = nd; owner[r] = k; heap.push(nd, r); }
      }
    }
  };
  for (let round = 0; round < 3; round++) {
    grow();
    const sx = new Float64Array(seeds.length), sy = new Float64Array(seeds.length), sc = new Float64Array(seeds.length);
    for (let s = 0; s < W * H; s++) if (owner[s] >= 0) { sx[owner[s]] += s % W; sy[owner[s]] += (s / W) | 0; sc[owner[s]]++; }
    seeds.forEach((sd, k) => {
      if (!sc[k]) return;
      const cx = Math.round(sx[k] / sc[k]), cy = Math.round(sy[k] / sc[k]), c = at(cx, cy);
      if (cx >= 0 && cy >= 0 && cx < W && cy < H && owner[c] === k) sd.s = c;
    });
  }
  grow();

  // Trace each pane's outline along the grid, noting which pane is over each stretch of edge.
  const ownerAt = (i: number, j: number) => (i < 0 || j < 0 || i >= W || j >= H ? -1 : owner[at(i, j)]);
  const world = (ci: number, cj: number): Pt => [X0 + ci * STEP, Y0 + cj * STEP];
  type Edge = { a: number; b: number; other: number };
  const loops: { corners: number[]; others: number[] }[] = seeds.map(() => ({ corners: [], others: [] }));
  const CW = W + 1;
  const edgesOf: Map<number, Edge[]>[] = seeds.map(() => new Map());
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const k = owner[at(i, j)];
      if (k < 0) continue;
      const add = (a: number, b: number, other: number) => {
        const m = edgesOf[k], list = m.get(a);
        if (list) list.push({ a, b, other }); else m.set(a, [{ a, b, other }]);
      };
      // Clockwise on screen (y down), the pane on the right of each edge.
      const tl = j * CW + i, tr = tl + 1, bl = tl + CW, br = bl + 1;
      if (ownerAt(i, j - 1) !== k) add(tl, tr, ownerAt(i, j - 1));
      if (ownerAt(i + 1, j) !== k) add(tr, br, ownerAt(i + 1, j));
      if (ownerAt(i, j + 1) !== k) add(br, bl, ownerAt(i, j + 1));
      if (ownerAt(i - 1, j) !== k) add(bl, tl, ownerAt(i - 1, j));
    }
  edgesOf.forEach((m, k) => {
    let bestLoop: { corners: number[]; others: number[] } | null = null, bestLen = 0;
    while (m.size) {
      const start = m.keys().next().value as number;
      const corners: number[] = [], others: number[] = [];
      let cur = start;
      for (let guard = 0; guard < 200000; guard++) {
        const list = m.get(cur);
        if (!list || !list.length) break;
        const e = list.pop()!;
        if (!list.length) m.delete(cur);
        corners.push(e.a);
        others.push(e.other);
        cur = e.b;
        if (cur === start) break;
      }
      if (corners.length > bestLen) { bestLen = corners.length; bestLoop = { corners, others }; }
    }
    if (bestLoop) loops[k] = bestLoop;
  });

  // Straighten each stretch between two panes once, so both panes share the very same lead.
  const shared = new Map<string, Pt[]>();
  const tol = 0.9 * STEP;
  const stretch = (corners: number[]): Pt[] => {
    const first = corners[0], last = corners[corners.length - 1];
    const flip = first > last || (first === last && corners.length > 1 && corners[1] > corners[corners.length - 2]);
    const key = flip ? [...corners].reverse().join(",") : corners.join(",");
    let line = shared.get(key);
    if (!line) {
      const pts = (flip ? [...corners].reverse() : corners).map((c) => world(c % CW, (c / CW) | 0));
      line = simplify(pts, tol);
      shared.set(key, line);
    }
    return flip ? [...line].reverse() : line;
  };
  return loops.map(({ corners, others }, k) => {
    const len = corners.length;
    if (len < 3) return { pts: corners.map((c) => world(c % CW, (c / CW) | 0)), part: label[seeds[k].s] };
    // Start at a place where the neighbour changes, so every stretch is whole.
    let s0 = others.findIndex((o, i) => o !== others[(i - 1 + len) % len]);
    const whole = s0 < 0;
    if (whole) s0 = corners.indexOf(Math.min(...corners));
    const c = [...corners.slice(s0), ...corners.slice(0, s0)], o = [...others.slice(s0), ...others.slice(0, s0)];
    const pts: Pt[] = [];
    if (whole) {
      // A pane with one neighbour all round: split the loop at its far side and straighten each half.
      const all = c.map((q) => world(q % CW, (q / CW) | 0));
      let far = 0;
      all.forEach((p, i) => { if ((p[0] - all[0][0]) ** 2 + (p[1] - all[0][1]) ** 2 > (all[far][0] - all[0][0]) ** 2 + (all[far][1] - all[0][1]) ** 2) far = i; });
      pts.push(...simplify(all.slice(0, far + 1), tol).slice(0, -1), ...simplify([...all.slice(far), all[0]], tol).slice(0, -1));
    } else {
      let i = 0;
      while (i < len) {
        let j = i + 1;
        while (j < len && o[j] === o[i]) j++;
        const line = stretch([...c.slice(i, j), c[j % len]]);
        pts.push(...line.slice(0, -1));
        i = j;
      }
    }
    return { pts, part: label[seeds[k].s] };
  });
}
