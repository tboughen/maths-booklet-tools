/** The nets on the board and their Choose net card, as the board tool's parts (netsTool.ts). */
import { useMemo } from "react";
import { addSquare, CUBE_NET_NAMES, makeNet, type Envelope } from "../../../packages/net-core/src/index";
import type { SetupProps, ToolProps } from "../boardTool";
import { LiveNets } from "./LiveNets";
import { oneSquare, type NetsSetup } from "./netsAddress";
import { netsStart, type NetsView } from "./netsView";

/** The nets on the board; adding squares (from Choose net) is part of what the class has seen. */
export function NetsTool({ setup, view, onView, onSetup, children }: ToolProps<NetsSetup, NetsView>) {
  return <LiveNets envelope={setup} view={view} onView={onView} build={!!view.build} onEnvelope={onSetup}>{children}</LiveNets>;
}

/** Choose net: picking a net starts it flat; Add or take away squares edits the net on the board. */
export function NetsSetup({ setup, view, onView, onSetup, lesson, close }: SetupProps<NetsSetup, NetsView>) {
  return (
    <NetsPicker envelope={setup} netIndex={view.net} lesson={lesson} build={!!view.build}
      onPick={(e, net = 0, drawing = false) => { onSetup(e, { ...netsStart(net), build: drawing }); close(); }}
      onBuild={(b) => { onView({ ...view, build: b }); close(); }} />
  );
}

/**
 * Nets that are not nets of a cube, for "will it fold?": each folds on the board until two faces meet, so the class
 * sees it fail (review USE-08). A 2 by 3 block was dropped: every hinge sits in a loop, so it never folded at all.
 */
const NOT_NETS: [number, number][][] = [
  [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [3, 1]],
  [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [2, 1]],
];
/** Where each not-net goes among the twelve cube-net pictures, so nothing on the board sorts them for the class. */
const NOT_NET_PLACES = [2, 6, 10];

/** One net of an envelope drawn small, from its faces' corners, so every kind of net has a picture. */
function NetPicture({ envelope, index }: { envelope: Envelope; index: number }) {
  const faces = (envelope.document.nets[index] ?? envelope.document.nets[0]).faces.filter((f) => f.show === "show");
  const pts = faces.flatMap((f) => f.points);
  if (!pts.length) return <svg viewBox="0 0 80 56" aria-hidden="true" />;
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs),
    y0 = Math.min(...ys),
    w = Math.max(...xs) - x0 || 1,
    h = Math.max(...ys) - y0 || 1;
  const u = Math.min(76 / w, 52 / h),
    ox = (80 - w * u) / 2,
    oy = (56 - h * u) / 2;
  return (
    <svg viewBox="0 0 80 56" aria-hidden="true">
      {faces.map((f) => <polygon key={f.id} points={f.points.map(([x, y]) => `${(ox + (x - x0) * u).toFixed(1)},${(oy + (y - y0) * u).toFixed(1)}`).join(" ")} />)}
    </svg>
  );
}

function cellsNet(e: Envelope, netIndex: number, cells: readonly (readonly [number, number])[]): Envelope {
  let n = oneSquare(e, netIndex);
  const id = n.document.nets[netIndex].id;
  for (const [x, y] of cells.slice(1)) n = addSquare(n, id, 1 + x - cells[0][0], 1 + y - cells[0][1]);
  return n;
}

/**
 * Choose net (Tim, 12 Dec 2026: the old Set up was "quite obtuse"): pictures, never names. A lesson's own nets come
 * first, then one numbered set: the eleven cube nets and a cuboid with some that are not nets mixed in, and drawing one
 * from a single square. The picker opens on the board, so it never says which are nets (review USE-08): no headings,
 * no names under the pictures and no colour for the not-nets. Only the buttons' accessible names say what each is.
 */
function NetsPicker({ envelope, netIndex, lesson, build, onPick, onBuild }: { envelope: Envelope; netIndex: number; lesson: Envelope | null; build: boolean; onPick: (e: Envelope, net?: number, drawing?: boolean) => void; onBuild: (b: boolean) => void }) {
  const at = envelope.document.nets[netIndex] ? netIndex : 0;
  const id = envelope.document.nets[at].id;
  const presets = useMemo(
    () => [
      ...CUBE_NET_NAMES.map((name, i) => ({ name, e: makeNet(envelope, id, { type: "cube", net: i + 1, side: 1 }) })),
      { name: "Cuboid", e: makeNet(envelope, id, { type: "cuboid", length: 3, width: 1, height: 2 }) },
    ],
    [envelope, id],
  );
  const notNets = useMemo(() => NOT_NETS.flatMap((c) => {
    try {
      return [cellsNet(envelope, at, c)];
    } catch {
      return [];
    }
  }), [envelope, at]);
  const mixed = useMemo(() => {
    const out: { key: string; name: string; e: Envelope }[] = presets.map((o) => ({ key: o.name, name: o.name, e: o.e }));
    notNets.forEach((e, i) => out.splice(Math.min(NOT_NET_PLACES[i] ?? out.length, out.length), 0, { key: `not${i}`, name: `Not a net ${i + 1}`, e }));
    return out;
  }, [presets, notNets]);
  const pick = (key: string, label: string, name: string, e: Envelope, index: number, onClick: () => void) => (
    <button key={key} type="button" className="live-pick" aria-label={name} onClick={onClick}>
      <NetPicture envelope={e} index={index} />
      <small>{label}</small>
    </button>
  );
  return <>
    {lesson && <>
      <h4>This question</h4>
      <div className="live-picks">{lesson.document.nets.map((n, i) => pick(n.id, String.fromCharCode(65 + i), `This question's net ${String.fromCharCode(65 + i)}`, lesson, i, () => onPick(lesson, i)))}</div>
    </>}
    {lesson && <h4>More shapes</h4>}
    <div className="live-picks">{mixed.map((o, i) => pick(o.key, String(i + 1), o.name, o.e, at, () => onPick(o.e, at)))}</div>
    <div className="live-setup-row">
      <button type="button" onClick={() => onPick(oneSquare(envelope, at), at, true)}>Draw your own</button>
      <button type="button" aria-pressed={build} onClick={() => onBuild(!build)}>Add or take away squares</button>
    </div>
  </>;
}
