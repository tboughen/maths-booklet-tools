import { useState } from "react";
import {
  addBearing,
  locusFromPoint,
  perpendicularBisector,
  segment,
  freshId,
  type Envelope,
  type Point,
  type Role,
} from "../../packages/construction-core/src";

/**
 * What a teacher can draw from a point, in the point's own options box (audit GEO-22): the usual next steps of a
 * construction, bearings or loci question, each one click with sensible defaults (the nearest other point, 3 cm, an
 * answer). Each press is one undo step; nothing is measured or written into a label.
 */
export function PointActions({
  e,
  point,
  disabled,
  onCommit,
  scaleNote,
}: {
  e: Envelope;
  point: Point;
  disabled: boolean;
  onCommit: (next: () => Envelope, label: string) => boolean;
  /** Extra words after the circle's radius, for a map's scale ("3 cm on the map"). */
  scaleNote?: string;
}) {
  const d = e.document;
  const others = d.points.filter((p) => p.id !== point.id && (!p.group || p.mark !== "none"));
  const nearest = [...others].sort((a, b) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(b.x - point.x, b.y - point.y))[0];
  const [withId, setWithId] = useState<string>("");
  const [radius, setRadius] = useState("3");
  const [answer, setAnswer] = useState(true);
  const other = others.find((p) => p.id === withId) ?? nearest;
  const role: Role = answer ? "answer" : "given";
  const name = (p: Point) => p.label.text.trim() || "the point";
  const P = name(point),
    Q = other ? name(other) : "";
  const joined = other && d.objects.some((o) => o.type === "segment" && !o.group && ((o.from === point.id && o.to === other.id) || (o.from === other.id && o.to === point.id)));
  const r = Number(radius.trim().replace(/\s*cm$/i, "").replace(",", "."));
  return (
    <div className="cn-actions" role="group" aria-label={`Draw from ${P}`}>
      <p className="cn-actions-title">Draw from {P}</p>
      {other && (
        <>
          {others.length > 1 && (
            <label className="cn-actions-with">
              With
              <select aria-label="With point" value={other.id} disabled={disabled} onChange={(ev) => setWithId(ev.target.value)}>
                {others.map((p) => (
                  <option key={p.id} value={p.id}>
                    {name(p)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="cn-actions-row">
            <button
              type="button"
              disabled={disabled || !!joined}
              title={joined ? `${P} and ${Q} are already joined` : undefined}
              onClick={() =>
                onCommit(() => {
                  const n = structuredClone(e);
                  n.document.objects.push(segment(freshId(n.document, "s"), point.id, other.id));
                  return n;
                }, `join ${P}${Q}`)
              }
            >
              Join {P}
              {Q}
            </button>
            <button type="button" disabled={disabled} onClick={() => onCommit(() => perpendicularBisector(e, { a: point.id, b: other.id, role }), `perpendicular bisector of ${P}${Q}`)}>
              Perpendicular bisector of {P}
              {Q}
            </button>
            <button type="button" disabled={disabled} onClick={() => onCommit(() => addBearing(e, { from: point.id, to: other.id, role }), `bearing of ${Q} from ${P}`)}>
              Bearing of {Q} from {P}
            </button>
          </div>
        </>
      )}
      <div className="cn-actions-row">
        <label className="cn-actions-radius">
          Circle round {P}, radius
          <input aria-label={`Radius of the circle round ${P} in centimetres`} inputMode="decimal" value={radius} disabled={disabled} onChange={(ev) => setRadius(ev.target.value)} />
          cm{scaleNote ? ` ${scaleNote}` : ""}
        </label>
        <button
          type="button"
          disabled={disabled || !(r > 0)}
          onClick={() => onCommit(() => locusFromPoint(e, { point: point.id, distance: r, role }), `circle round ${P}`)}
        >
          Draw circle
        </button>
      </div>
      <label className="pt-hide">
        <input type="checkbox" checked={answer} disabled={disabled} onChange={(ev) => setAnswer(ev.target.checked)} />
        Constructions, circles and bearings as answers (answers copy only)
      </label>
    </div>
  );
}

