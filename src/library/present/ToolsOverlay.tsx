import { createPortal } from "react-dom";
import { Ruler } from "../../bank/MathsTools";
import { RULER, RULER_H, RULER_PAD, RULER_TOP } from "../../bank/mathsToolsGeometry";
import { compassesParts, inkPath, type ToolScene } from "./constructionTools";
import { MODEL_COLOUR } from "./modelColour";

/** The tools drawn over the board at screen pixels, with the step's pencil lines so far. */
export function ToolsOverlay({ scene }: { scene: ToolScene }) {
  const { comp, rul, k } = scene;
  const parts = compassesParts(comp, k);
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
      {comp.vis > 0.01 && <g opacity={comp.vis} strokeLinecap="round" fill="none">
        <line x1={parts.n[0]} y1={parts.n[1]} x2={parts.hinge[0]} y2={parts.hinge[1]} stroke="#7f8b9b" strokeWidth={2 * k}/>
        <line x1={parts.hinge[0]} y1={parts.hinge[1]} x2={parts.p[0]} y2={parts.p[1]} stroke="#9aa6b6" strokeWidth={2 * k}/>
        <line x1={parts.p[0]} y1={parts.p[1]} x2={parts.p[0] + (parts.hinge[0] - parts.p[0]) * 0.12} y2={parts.p[1] + (parts.hinge[1] - parts.p[1]) * 0.12} stroke="#e0b04a" strokeWidth={1.6 * k}/>
        <line x1={parts.hinge[0]} y1={parts.hinge[1]} x2={parts.top[0]} y2={parts.top[1]} stroke="#5f6b7b" strokeWidth={2 * k}/>
        <circle cx={parts.hinge[0]} cy={parts.hinge[1]} r={2 * k} fill="#5f6b7b" stroke="none"/>
        <text x={parts.hinge[0] + 4 * k} y={parts.hinge[1] - 3 * k} fontSize={Math.max(13, 3.6 * k)} fontWeight={600} fill="#1565c0" stroke="white" strokeWidth={3} paintOrder="stroke">{(comp.r / 10).toFixed(1)} cm</text>
      </g>}
    </svg>,
    // Inside Present's own element: when it fills the screen, only it and what it holds show.
    document.fullscreenElement ?? document.querySelector(".present") ?? document.body,
  );
}

