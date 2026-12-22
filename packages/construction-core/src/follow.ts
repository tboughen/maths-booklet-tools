/**
 * Constructions follow their points (audit GEO-20, 22 Dec 2026). A saved construction is stored as its parts (arcs,
 * hidden crossing points and lines), so moving a point it was built from would leave it drawn from the old place.
 * Instead of refusing the move, the drawing works out how each construction was made (its helper and options) by
 * rebuilding it on the old drawing and checking that every part comes out the same, then rebuilds it the same way on
 * the moved points. A construction that cannot be matched (hand-made parts) keeps the old refusal, in teacher words.
 *
 * Only ruler-and-compass geometry is redrawn: labels, roles (answer or given), pupil spaces and the first step stay as
 * the teacher saved them. Nothing is measured or written into a label.
 */
import {
  angleBisector,
  locusFromPoint,
  locusFromPolygon,
  locusFromSegment,
  perpendicularAtPoint,
  perpendicularBisector,
  perpendicularFromPoint,
  validate,
  RENDERER_VERSION,
  type ConstructionDocument,
  type Envelope,
  type Obj,
  type Point,
} from "./index";

/** `keepOn`: a point that must stay on the line through two others (a perpendicular at a point on a line). */
type Recipe = { uses: string[]; build: (e: Envelope, fresh: boolean) => Envelope; keepOn?: { point: string; a: string; b: string } };
const close = (a: number, b: number) => Math.abs(a - b) < 2e-3;
const partsOf = (d: ConstructionDocument, g: string) => [...d.points.filter((p) => p.group === g), ...d.objects.filter((o) => o.group === g)];
const pid = (g: string, name: string) => `${g}-${name}`;

/** The same parts, in the same places (ids, centres, ends, radii, sweeps and roles). */
function sameParts(a: ConstructionDocument, b: ConstructionDocument, g: string): boolean {
  const pa = partsOf(a, g),
    pb = partsOf(b, g);
  if (pa.length !== pb.length) return false;
  const byId = new Map(pb.map((x) => [x.id, x]));
  for (const x of pa) {
    const y = byId.get(x.id) as typeof x | undefined;
    if (!y || x.role !== y.role) return false;
    if ("x" in x && "x" in y && (!close(x.x, y.x) || !close(x.y, y.y))) return false;
    if ("type" in x && "type" in y) {
      const o = x as Obj,
        q = y as Obj;
      if (o.type !== q.type) return false;
      if (o.type === "arc" && q.type === "arc" && (o.center !== q.center || !close(o.radius, q.radius) || !close(o.start, q.start) || !close(o.sweep, q.sweep))) return false;
      if (o.type === "segment" && q.type === "segment" && (o.from !== q.from || o.to !== q.to)) return false;
    }
  }
  return true;
}

const ungrouped = (d: ConstructionDocument) => d.points.filter((p) => !p.group || p.mark !== "none");
/** Points (not this group's own) that lie on the line through u and v, within 0.02 cm. */
function onLine(d: ConstructionDocument, g: string, u: Point, v: Point): Point[] {
  const L = Math.hypot(v.x - u.x, v.y - u.y);
  if (L < 1e-6) return [];
  return ungrouped(d).filter((p) => p.group !== g && Math.abs((v.x - u.x) * (p.y - u.y) - (v.y - u.y) * (p.x - u.x)) / L < 0.02);
}
/** Points (not this group's own) on the ray from V through T. */
function onRay(d: ConstructionDocument, g: string, V: Point, T: Point): Point[] {
  return onLine(d, g, V, T).filter((p) => p.id !== V.id && (p.x - V.x) * (T.x - V.x) + (p.y - V.y) * (T.y - V.y) > 0);
}
const pairs = <T,>(list: T[]) => list.flatMap((a, i) => list.slice(i + 1).flatMap((b) => [[a, b] as const, [b, a] as const]));

/** The candidate ways this group could have been made, most likely first. */
function candidates(d: ConstructionDocument, g: string): Recipe[] {
  const P = (name: string) => d.points.find((p) => p.id === pid(g, name));
  const O = (name: string) => d.objects.find((o) => o.id === pid(g, name));
  const role = (O("line") ?? O("circle") ?? O("side1") ?? partsOf(d, g).find((x) => "type" in x))?.role ?? "answer";
  const firstStep = (O("arc1")?.role === "given" && role === "answer") || P("x")?.mark === "dot";
  const kind = g.replace(/\d+$/, "");
  const out: Recipe[] = [];
  const arc1 = O("arc1"),
    line = O("line");
  const keepExtend = (e: Envelope) => {
    const l = e.document.objects.find((o) => o.id === pid(g, "line"));
    if (l?.type === "segment" && line?.type === "segment") l.extend = [...line.extend];
    return e;
  };
  if (kind === "pb" && arc1?.type === "arc" && O("arc2")?.type === "arc") {
    const a = arc1.center,
      b = (O("arc2") as Extract<Obj, { type: "arc" }>).center;
    out.push({
      uses: [a, b],
      build: (e, fresh) => {
        const opts = { group: g, role, firstStep, a, b };
        if (!fresh) return keepExtend(perpendicularBisector(e, { ...opts, radius: arc1.radius }));
        // A radius the helper chose for itself is chosen again; a teacher's radius is kept while it still works.
        try {
          if (sameParts(d, keepExtend(perpendicularBisector(without(wrap(d), g), opts)).document, g)) return keepExtend(perpendicularBisector(e, opts));
        } catch {
          /* fall through */
        }
        try {
          return keepExtend(perpendicularBisector(e, { ...opts, radius: arc1.radius }));
        } catch {
          return keepExtend(perpendicularBisector(e, opts));
        }
      },
    });
  }
  if (kind === "ab" && arc1?.type === "arc" && P("x") && P("y")) {
    const V = d.points.find((p) => p.id === arc1.center);
    if (V)
      for (const from of onRay(d, g, V, P("x")!))
        for (const to of onRay(d, g, V, P("y")!)) {
          const ext = line?.type === "segment" ? line.extend[1] : undefined;
          out.push({ uses: [V.id, from.id, to.id], build: (e) => keepExtend(angleBisector(e, { group: g, role, firstStep, at: V.id, from: from.id, to: to.id, radius: arc1.radius, extend: ext })) });
        }
  }
  if ((kind === "pf" || kind === "pa") && arc1?.type === "arc" && P("x") && P("y")) {
    const at = kind === "pf" ? arc1.center : line?.type === "segment" ? line.from : arc1.center;
    for (const [A, B] of pairs(onLine(d, g, P("x")!, P("y")!))) {
      if (kind === "pf") out.push({ uses: [at, A.id, B.id], build: (e) => perpendicularFromPoint(e, { group: g, role, firstStep, point: at, a: A.id, b: B.id, radius: arc1.radius }) });
      else
        for (const side of ["left", "right"] as const)
          for (const firstArc of ["one", "two"] as const)
            out.push({ uses: [at, A.id, B.id], keepOn: { point: at, a: A.id, b: B.id }, build: (e) => keepExtend(perpendicularAtPoint(e, { group: g, role, firstStep, point: at, a: A.id, b: B.id, radius: arc1.radius, side, firstArc })) });
    }
  }
  const dashOf = partsOf(d, g).some((x) => "dash" in x && x.dash);
  const circle = O("circle");
  if (kind === "lp" && circle?.type === "arc")
    out.push({ uses: [circle.center], build: (e) => locusFromPoint(e, { group: g, role, point: circle.center, distance: circle.radius, dash: dashOf }) });
  const end1 = O("end1"),
    end2 = O("end2");
  if (kind === "ls" && end1?.type === "arc" && end2?.type === "arc")
    out.push({ uses: [end1.center, end2.center], build: (e) => locusFromSegment(e, { group: g, role, a: end1.center, b: end2.center, distance: end1.radius, dash: dashOf }) });
  if (kind === "lg") {
    const parts = partsOf(d, g);
    const hasO = parts.some((x) => /-o[spc]\d/.test(x.id)),
      hasI = parts.some((x) => /-i[spc]\d/.test(x.id));
    const side = hasO && hasI ? "both" : hasI ? "inside" : "outside";
    const piece = parts.find((x) => "type" in x && x.type === "segment") as Extract<Obj, { type: "segment" }> | undefined;
    for (const poly of d.objects)
      if (poly.type === "polygon" && !poly.group && piece) {
        // The distance: how far the first piece's start lies from the outline.
        const from = d.points.find((p) => p.id === piece.from);
        if (!from) continue;
        const corners = poly.points.map((x) => d.points.find((p) => p.id === x)!);
        let k = Infinity;
        corners.forEach((a, i) => {
          const b = corners[(i + 1) % corners.length];
          const abx = b.x - a.x,
            aby = b.y - a.y,
            l2 = abx * abx + aby * aby;
          const t = l2 ? Math.max(0, Math.min(1, ((from.x - a.x) * abx + (from.y - a.y) * aby) / l2)) : 0;
          k = Math.min(k, Math.hypot(from.x - a.x - abx * t, from.y - a.y - aby * t));
        });
        const distance = Math.round(k * 1000) / 1000;
        out.push({ uses: poly.points, build: (e) => locusFromPolygon(e, { group: g, role, shape: poly.id, distance, side, dash: dashOf }) });
      }
  }
  return out;
}
const wrap = (d: ConstructionDocument): Envelope => ({ tool: "construction", schemaVersion: 1, rendererVersion: RENDERER_VERSION, document: structuredClone(d) });
const without = (e: Envelope, g: string): Envelope => {
  const n = structuredClone(e);
  n.document.points = n.document.points.filter((p) => p.group !== g);
  n.document.objects = n.document.objects.filter((o) => o.group !== g);
  return n;
};

/** How the group was made, checked by rebuilding it on the drawing as it is; null when it cannot be matched. */
export function recipeOf(e: Envelope, g: string): Recipe | null {
  for (const r of candidates(e.document, g)) {
    try {
      if (sameParts(e.document, r.build(without(e, g), false).document, g)) return r;
    } catch {
      /* not this one */
    }
  }
  return null;
}

/** Copies the teacher's own choices (roles, labels, marks, dashes) from the old parts onto the rebuilt ones. */
function keepChoices(old: ConstructionDocument, next: ConstructionDocument, g: string) {
  const before = new Map(partsOf(old, g).map((x) => [x.id, x]));
  for (const p of next.points) {
    const q = before.get(p.id) as Point | undefined;
    if (p.group === g && q) Object.assign(p, { role: q.role, label: q.label, mark: q.mark });
  }
  for (const o of next.objects) {
    const q = before.get(o.id) as Obj | undefined;
    if (o.group === g && q) {
      o.role = q.role;
      if ("dash" in o && "dash" in q) o.dash = q.dash;
    }
  }
}

/** Puts the rebuilt group back where the old one was in the lists, so drawing order and other references stay. */
function splice(old: Envelope, rebuilt: Envelope, g: string): Envelope {
  const n = structuredClone(old);
  const fresh = { points: rebuilt.document.points.filter((p) => p.group === g), objects: rebuilt.document.objects.filter((o) => o.group === g) };
  const put = <T extends { id: string; group?: string }>(list: T[], parts: T[]): T[] => {
    const byId = new Map(parts.map((x) => [x.id, x]));
    const used = new Set<string>();
    const out = list.flatMap((x) => {
      if (x.group !== g) return [x];
      const y = byId.get(x.id);
      if (!y) return [];
      used.add(y.id);
      return [y];
    });
    return [...out, ...parts.filter((x) => !used.has(x.id))];
  };
  n.document.points = put(n.document.points, fresh.points);
  n.document.objects = put(n.document.objects, fresh.objects);
  return n;
}

export type MoveResult = { envelope: Envelope; redrawn: string[] } | { refused: string };

/**
 * Moves point `id` to (x, y) and redraws every saved construction built from it. Refuses (with a teacher message)
 * when the point is part of a construction, or a construction built from it cannot be redrawn.
 */
export function movePointWithConstructions(e: Envelope, id: string, x: number, y: number, names: (g: string) => string = (g) => g): MoveResult {
  const d = e.document;
  const p = d.points.find((q) => q.id === id);
  if (!p) return { refused: "That point is no longer in the drawing." };
  if (p.group && p.mark === "none") return { refused: "This point belongs to a construction, so it moves when the points it was drawn from move." };
  const groups = [...new Set([...d.points, ...d.objects].map((q) => q.group).filter((g): g is string => !!g && g !== p.group))];
  const recipes = new Map<string, Recipe>();
  const affected: string[] = [];
  for (const g of groups) {
    const r = recipeOf(e, g);
    if (r && !r.uses.includes(id)) continue;
    if (!r) {
      // Only refuse for a construction that could depend on this point: one whose parts are centred on it or lie on it.
      const touches = partsOf(d, g).some((q) => "type" in q && ((q.type === "arc" && q.center === id) || (q.type === "segment" && (q.from === id || q.to === id))));
      if (touches) return { refused: `The ${names(g)} was drawn by hand, so it cannot follow ${p.label.text.trim() || "this point"}. Remove it, move the point, then add it again.` };
      continue;
    }
    recipes.set(g, r);
    affected.push(g);
  }
  let next = structuredClone(e);
  const moved = next.document.points.find((q) => q.id === id)!;
  moved.x = x;
  moved.y = y;
  // A point on a line stays on it: dragged itself, it slides along the line; when an end moves, it keeps its place
  // the same fraction of the way along.
  for (const g of affected) {
    const k = recipes.get(g)!.keepOn;
    if (!k) continue;
    const at = (q: string) => d.points.find((v) => v.id === q)!;
    const [A0, B0, P0] = [at(k.a), at(k.b), at(k.point)];
    const now = (q: string) => next.document.points.find((v) => v.id === q)!;
    const [A, B, P] = [now(k.a), now(k.b), now(k.point)];
    const along = (Q: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => {
      const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
      return l2 ? ((Q.x - a.x) * (b.x - a.x) + (Q.y - a.y) * (b.y - a.y)) / l2 : 0;
    };
    const t = id === k.point ? along(P, A, B) : along(P0, A0, B0);
    P.x = Math.round((A.x + (B.x - A.x) * t) * 1000) / 1000;
    P.y = Math.round((A.y + (B.y - A.y) * t) * 1000) / 1000;
  }
  for (const g of affected) {
    try {
      const rebuilt = recipes.get(g)!.build(without(next, g), true);
      keepChoices(next.document, rebuilt.document, g);
      next = splice(next, rebuilt, g);
    } catch (err) {
      const why = err instanceof Error ? err.message : String(err);
      return { refused: `The ${names(g)} cannot be drawn there: ${why}` };
    }
  }
  try {
    return { envelope: validate(next), redrawn: affected };
  } catch (err) {
    return { refused: err instanceof Error ? err.message : String(err) };
  }
}
