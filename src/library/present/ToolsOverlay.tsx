import { createPortal } from "react-dom";
import { PT_PER_MM } from "../../bank/annotations";
import { CompassesBody, Ruler } from "../../bank/MathsTools";
import { RULER, RULER_H, RULER_PAD, RULER_TOP } from "../../bank/mathsToolsGeometry";
import { compassesParts, inkPath, type ToolScene } from "./constructionTools";
import { MODEL_COLOUR } from "./modelColour";

/** The tools drawn over the board at screen pixels, with the step's pencil lines so far. */
export function ToolsOverlay({ scene }: { scene: ToolScene }) {
  const { comp, rul, k } = scene;
  // The label follows the drawn hinge, which turns over at once (the toolbar's compasses flip, never half-way).
  const parts = compassesParts({ ...comp, f: comp.f >= 0 ? 1 : -1 }, k);
  const w = Math.max(1.2, 0.35 * k);
  return createPortal(
    <svg className="present-construction-tools" aria-hidden="true">
      {scene.ink.map((i, n) => i.kind === "mark"
        ? <path key={n} d={`M${i.at[0] - 1.1 * k} ${i.at[1] - 1.1 * k}L${i.at[0] + 1.1 * k} ${i.at[1] + 1.1 * k}M${i.at[0] - 1.1 * k} ${i.at[1] + 1.1 * k}L${i.at[0] + 1.1 * k} ${i.at[1] - 1.1 * k}`} stroke={MODEL_COLOUR.construct} strokeWidth={w} opacity={i.p}/>
        : <path key={n} d={inkPath(i)} fill="none" stroke={MODEL_COLOUR.construct} strokeWidth={w} strokeLinecap="round"/>)}
      {rul.vis > 0.01 && <g opacity={rul.vis} transform={`translate(${rul.x} ${rul.y}) rotate(${(rul.t * 180) / Math.PI}) scale(${k})`}>
        <rect x={-RULER / 2 - RULER_PAD} y={RULER_TOP} width={RULER + 2 * RULER_PAD} height={RULER_H} rx={1.5} fill="rgba(214,232,255,.6)" stroke="#3c5f8f" strokeWidth={0.3}/>
        <Ruler/>
      </g>}
      {scene.pen && <g strokeLinecap="round"><line x1={scene.pen[0]} y1={scene.pen[1]} x2={scene.pen[0] + 9 * k} y2={scene.pen[1] - 16 * k} stroke="#e0b04a" strokeWidth={2.6 * k}/><line x1={scene.pen[0]} y1={scene.pen[1]} x2={scene.pen[0] + 1.6 * k} y2={scene.pen[1] - 2.8 * k} stroke="#3a3f47" strokeWidth={1.2 * k}/></g>}
      {/* The toolbar's own compasses drawing, so they look the same before, during and after a step. */}
      {comp.vis > 0.01 && <g opacity={comp.vis}>
        <g transform={`translate(${comp.x} ${comp.y}) scale(${k})`}>
          <CompassesBody r={comp.r} a={comp.a} flip={comp.f >= 0 ? 1 : -1} colour={MODEL_COLOUR.construct} width={(w / k) * PT_PER_MM}/>
        </g>
        <text x={parts.hinge[0] + 4 * k} y={parts.hinge[1] - 3 * k} fontSize={Math.max(13, 3.6 * k)} fontWeight={600} fill="#1565c0" stroke="white" strokeWidth={3} paintOrder="stroke">{(comp.r / 10).toFixed(1)} cm</text>
      </g>}
    </svg>,
    // Inside Present's own element: when it fills the screen, only it and what it holds show.
    document.fullscreenElement ?? document.querySelector(".present") ?? document.body,
  );
}

