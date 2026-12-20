/**
 * Folding nets on the board (docs/tools/LIVE-TOOLS.md). The flat net is drawn as the Nets tool draws it,
 * exam style: 1 pt grey squares, 1.5 pt black outlines, STIX Two letters. Faces that a real piece of
 * card could fold, fold towards the class; everything else stays flat (foldModel.ts).
 *
 * The board shows no instructions: drag to turn the net (or use the pen rail's Move hand), tap a face to put a dot on it.
 * It is laid out at a fixed size (NETS_STAGE) and scaled to its card, so ink stays on the same face on any screen.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import {
  addSquare,
  FAMILY,
  FONT,
  GRID_COLOUR,
  GRID_STROKE,
  NET_STROKE,
  removeFace,
  renderSvg,
  type Envelope,
  type Face,
} from "../../../packages/net-core/src/index";
import { apply, foldAt, foldBack, foldModel, foldNext, foldOrder, mul, placeFaces, rotX, rotY, translate, type FoldModel, type M4, type Rect } from "./foldModel";
import type { LiveFrame } from "../liveFrame";
import { netsStart, type NetsView } from "./netsView";

/** CSS wants a column-major matrix; ours are row-major. */
const css = (m: M4) => `matrix3d(${[0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14, 3, 7, 11, 15].map((i) => +m[i].toFixed(6)).join(",")})`;
const scale = (k: number): M4 => [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1];
const FOLD_MS = 700;

type View = { ax: number; ay: number };
const REST: View = { ax: 24, ay: -14 };
export const NETS_STAGE = { w: 960, h: 720 } as const;
const netName = (e: Envelope, i: number) => {
  const c = e.document.nets[i].caption;
  return c.show === "show" && c.text ? c.text : `Net ${i + 1}`;
};

/** One side of a face: grid squares, the outline and anything printed on it. Everything sits centred, so the back of the card shows it the same way round. */
function FaceArt({ face, rect, px, mm, dot }: { face: Face; rect: Rect; px: number; mm: number; dot: boolean }) {
  const w = (rect.x1 - rect.x0) * px,
    h = (rect.y1 - rect.y0) * px;
  const grid: string[] = [];
  for (let i = 1; i < rect.x1 - rect.x0 - 1e-6; i++) grid.push(`M${i * px} 0V${h}`);
  for (let j = 1; j < rect.y1 - rect.y0 - 1e-6; j++) grid.push(`M0 ${j * px}H${w}`);
  const net = NET_STROKE * mm;
  const label = face.label.show === "show" ? face.label.text : "";
  const mark = face.mark.show === "show" ? face.mark.kind : "none";
  const showDot = dot || mark === "dot";
  const r = Math.max(1.2 * mm, 3);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <rect width={w} height={h} fill={mark === "shade" ? "#c6c6c6" : "white"} />
      {grid.length > 0 && <path d={grid.join("")} stroke={GRID_COLOUR} strokeWidth={GRID_STROKE * mm} fill="none" />}
      <g>
        {showDot && <circle cx={w / 2} cy={label ? h / 2 + FONT * mm * 0.9 : h / 2} r={r} fill="black" />}
        {mark === "cross" && (
          <path d={`M${w / 2 - r} ${h / 2 - r}l${2 * r} ${2 * r}M${w / 2 + r} ${h / 2 - r}l${-2 * r} ${2 * r}`} stroke="black" strokeWidth={net} />
        )}
      </g>
      {label && (
        <text x={w / 2} y={h / 2 + FONT * mm * 0.33} textAnchor="middle" fontFamily={FAMILY} fontSize={FONT * mm} fill="black">
          {label}
        </text>
      )}
      <rect x={net / 2} y={net / 2} width={w - net} height={h - net} fill="none" stroke="black" strokeWidth={net} />
    </svg>
  );
}

export function LiveNets({
  envelope,
  view,
  onView,
  build = false,
  onEnvelope,
  children,
}: {
  envelope: Envelope;
  view: NetsView;
  onView: (v: NetsView) => void;
  /** From Set up: tap the grid to add a square, tap a face to take it away. */
  build?: boolean;
  onEnvelope?: (e: Envelope) => void;
  children: (frame: LiveFrame) => ReactNode;
}) {
  const netIndex = Math.min(view.net, envelope.document.nets.length - 1);
  const net = envelope.document.nets[netIndex];
  const model: FoldModel = useMemo(() => foldModel(net), [net]);
  const target = useMemo(() => model.faces.map((f, i) => Math.min(view.folds[i] ?? 0, f.limit)), [model, view.folds]);
  // The folds on screen move towards the view's over FOLD_MS; the slider moves them at once.
  const [folds, setFolds] = useState<number[]>(target);
  const now = useRef(folds);
  now.current = folds;
  const anim = useRef<number | null>(null);
  const instant = useRef(true);
  const key = target.join(",");
  const shownModel = useRef(model);
  useEffect(() => {
    if (anim.current) cancelAnimationFrame(anim.current);
    anim.current = null;
    // A new net starts as its view says, at once.
    if (instant.current || shownModel.current !== model) {
      shownModel.current = model;
      instant.current = false;
      setFolds(target);
      return;
    }
    const from = model.faces.map((_, i) => now.current[i] ?? 0);
    const start = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / FOLD_MS),
        e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      setFolds(from.map((a, i) => a + (target[i] - a) * e));
      anim.current = k < 1 ? requestAnimationFrame(step) : null;
    };
    anim.current = requestAnimationFrame(step);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, model]);
  useEffect(() => () => void (anim.current && cancelAnimationFrame(anim.current)), []);
  const dots = new Set(view.dots);
  const [drag_, setDragView] = useState<View | null>(null);

  const margin = build ? 2 : 1;
  const b = model.bounds;
  const area = { x0: Math.max(0, Math.floor(b.x0) - margin), y0: Math.max(0, Math.floor(b.y0) - margin), x1: Math.ceil(b.x1) + margin, y1: Math.ceil(b.y1) + margin };
  const across = area.x1 - area.x0,
    down = area.y1 - area.y0;
  const size = NETS_STAGE;
  // Big enough to read at the back of the room, with space for the box to rise.
  const px = Math.max(12, Math.min((size.w * 0.86) / across, (size.h * 0.8) / down));
  /** Screen pixels per millimetre of the printed net, so line weights keep their exam proportions. */
  const mm = px / (envelope.document.unitCm * 10);

  const shown = model.faces.map((f, i) => Math.min(folds[i] ?? 0, f.limit));
  // The board sits at one gentle angle so faces can be seen rising; only a drag turns it (double-click puts it back).
  const v = drag_ ?? view.turn ?? REST;
  const placed = placeFaces(model, folds);
  const deg = Math.PI / 180;
  const turn = mul(rotX(v.ax * deg), rotY(v.ay * deg));
  /** Faces turned away from the class are a little darker, so the box reads as solid. */
  const shade = (m: M4) => {
    const o = apply(mul(turn, m), [0, 0, 0]),
      z = apply(mul(turn, m), [0, 0, 1]);
    return 0.16 * (1 - Math.abs(z[2] - o[2]));
  };

  // Drag turns the net; a tap that hardly moves is a tap.
  const drag = useRef<{ x: number; y: number; v: View; moved: boolean } | null>(null);
  const down_ = (e: ReactPointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, v, moved: false };
  };
  const move = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || (e.buttons & 1) === 0) return;
    // The board is scaled to its card: a drag turns it by screen distance.
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    d.moved = true;
    setDragView({ ax: Math.max(-80, Math.min(80, d.v.ax - dy * 0.4)), ay: Math.max(-180, Math.min(180, d.v.ay + dx * 0.4)) });
  };
  const up = () => {
    if (drag.current?.moved && drag_) onView({ ...view, turn: drag_ });
    setDragView(null);
  };
  const tapped = () => {
    const moved = drag.current?.moved ?? false;
    drag.current = null;
    return !moved;
  };
  const tapFace = (k: number) => {
    if (!tapped()) return;
    if (build && onEnvelope) {
      if (model.faces.length > 1) onEnvelope(removeFace(envelope, net.id, net.faces[model.faces[k].face].id));
      return;
    }
    onView({ ...view, dots: dots.has(k) ? view.dots.filter((d) => d !== k) : [...view.dots, k] });
  };
  const tapCell = (x: number, y: number) => {
    if (!tapped() || !build || !onEnvelope) return;
    try {
      onEnvelope(addSquare(envelope, net.id, x, y, 1));
    } catch {
      // The square would overlap a face or break the net's limits: nothing changes.
    }
  };

  const head =
    envelope.document.nets.length > 1 ? (
      <span className="present-model-segment" role="group" aria-label="Net">
        {envelope.document.nets.map((_, i) => (
          <button key={i} type="button" aria-pressed={i === netIndex} onClick={() => i !== netIndex && onView({ ...netsStart(i), build: view.build })}>
            {netName(envelope, i)}
          </button>
        ))}
      </span>
    ) : undefined;

  const order = foldOrder(model);
  const slider = (
    <input
      type="range"
      className="live-fold-slider"
      min={0}
      max={100}
      // How far the faces are folded together: step by step, three of five faces is 60%.
      value={Math.round((order.reduce((t, k) => t + Math.min(1, shown[k] / (model.faces[k].limit || 1)), 0) / Math.max(1, order.length)) * 100)}
      aria-label="Fold"
      disabled={!model.foldable}
      onChange={(e) => {
        instant.current = true;
        const k = +e.target.value / 100;
        onView({ ...view, folds: model.faces.map(() => k) });
      }}
    />
  );
  const steps = {
    at: foldAt(model, target),
    count: order.length,
    nextName: "Next fold",
    next: () => onView({ ...view, folds: foldNext(model, target) }),
    back: () => onView({ ...view, folds: foldBack(model, target) }),
    extra: model.foldable ? slider : undefined,
  };

  if (!model.foldable && !model.faces.length) {
    // Prisms, pyramids and curved nets: shown flat, exactly as printed.
    const flat = { ...envelope, document: { ...envelope.document, nets: [net] } };
    return children({
      size,
      head,
      steps,
      stage: (
        <div className="live-nets" style={{ width: size.w, height: size.h }}>
          <div className="live-nets-flat" dangerouslySetInnerHTML={{ __html: renderSvg(flat).replace(/<svg /, `<svg style="width:${size.w * 0.86}px;max-height:${size.h * 0.9}px;height:auto" `) }} />
        </div>
      ),
    });
  }

  const toStage = (m: M4, r: Rect) => mul(scale(px), mul(translate(-area.x0, -area.y0, 0), mul(m, mul(translate(r.x0, r.y0, 0), scale(1 / px)))));
  const gridPath: string[] = [];
  for (let i = 0; i <= across; i++) gridPath.push(`M${i * px} 0V${down * px}`);
  for (let j = 0; j <= down; j++) gridPath.push(`M0 ${j * px}H${across * px}`);
  const folded = shown.some((s) => s > 0);

  return children({
    size,
    head,
    steps,
    stage: (
      <div className="live-nets" style={{ width: size.w, height: size.h }}>
        <div className="live-nets-scene" onDoubleClick={() => view.turn && onView({ ...view, turn: null })} onPointerDown={down_} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className="live-nets-stage" style={{ width: across * px, height: down * px, transform: `rotateX(${v.ax}deg) rotateY(${v.ay}deg)` }}>
            <svg className="live-nets-board" width={across * px} height={down * px} aria-hidden="true">
              <path d={gridPath.join("")} stroke={GRID_COLOUR} strokeWidth={GRID_STROKE * mm} fill="none" />
            </svg>
            {build &&
              !folded &&
              Array.from({ length: across * down }, (_, i) => {
                const x = area.x0 + (i % across),
                  y = area.y0 + Math.floor(i / across);
                // Only empty squares take a tap; a face's own tap takes it away.
                if (model.faces.some((f) => x + 0.5 > f.rect.x0 && x + 0.5 < f.rect.x1 && y + 0.5 > f.rect.y0 && y + 0.5 < f.rect.y1)) return null;
                return (
                  <button
                    key={`c${x},${y}`}
                    type="button"
                    className="live-nets-cell"
                    aria-label={`Add a square at column ${x}, row ${y}`}
                    style={{ left: (x - area.x0) * px, top: (y - area.y0) * px, width: px, height: px }}
                    onPointerUp={() => tapCell(x, y)}
                  />
                );
              })}
            {model.faces.map((f, k) => {
              const face = net.faces[f.face];
              const w = (f.rect.x1 - f.rect.x0) * px,
                h = (f.rect.y1 - f.rect.y0) * px;
              return (
                <div
                  key={face.id}
                  className="live-nets-face"
                  role="button"
                  tabIndex={0}
                  aria-label={build ? "Take this square away" : dots.has(k) ? "Take the dot off this face" : "Put a dot on this face"}
                  style={{ width: w, height: h, transform: css(toStage(placed[k], f.rect)) }}
                  onPointerUp={() => tapFace(k)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" && e.key !== " ") return;
                    e.preventDefault();
                    e.stopPropagation();
                    drag.current = null;
                    tapFace(k);
                  }}
                >
                  {(["front", "back"] as const).map((side) => (
                    <div key={side} className={`live-nets-side ${side}`}>
                      <FaceArt face={face} rect={f.rect} px={px} mm={mm} dot={dots.has(k)} />
                      <div className="live-nets-shade" style={{ opacity: shade(placed[k]) }} />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    ),
  });
}
