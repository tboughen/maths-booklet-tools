import { createPortal } from "react-dom";
import { PT_PER_MM } from "../../bank/annotations";
import { CompassesBody, RadiusTag, Ruler } from "../../bank/MathsTools";
import { compassesTagAt, handleScale, RULER, RULER_H, RULER_PAD, RULER_TOP } from "../../bank/mathsToolsGeometry";
import { inkPath, type ToolScene } from "./constructionTools";
import { MODEL_COLOUR } from "./modelColour";

/**
 * The tools drawn over the board at screen pixels, with the step's pencil lines so far, held inside the card they work
 * on (`clip`, its box on screen) so they never cover the other card or leave the board (Tim, 19 Dec 2026).
 */
export function ToolsOverlay({ scene, clip }: { scene: ToolScene; clip?: DOMRect }) {
  const { comp, rul, k } = scene;
  // The tag sits where the pen's compasses put it, turning over at once with the drawing (never half-way).
  const flip: 1 | -1 = comp.f >= 0 ? 1 : -1, tag = compassesTagAt(comp.r, comp.a, flip, handleScale(k));
  const w = Math.max(1.2, 0.35 * k);
  const inset = clip && `inset(${Math.max(0, clip.top)}px ${Math.max(0, innerWidth - clip.right)}px ${Math.max(0, innerHeight - clip.bottom)}px ${Math.max(0, clip.left)}px)`;
  return createPortal(
    <svg className="present-construction-tools" aria-hidden="true" style={inset ? { clipPath: inset } : undefined}>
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
          <CompassesBody r={comp.r} a={comp.a} flip={flip} colour={MODEL_COLOUR.construct} width={(w / k) * PT_PER_MM} handle={handleScale(k)}/>
        </g>
        <RadiusTag at={[comp.x + tag.at[0] * k, comp.y + tag.at[1] * k]} end={tag.end} r={Math.round(comp.r)}/>
      </g>}
    </svg>,
    // Inside Present's own element: when it fills the screen, only it and what it holds show.
    document.fullscreenElement ?? document.querySelector(".present") ?? document.body,
  );
}

