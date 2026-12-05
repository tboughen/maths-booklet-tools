/**
 * The angles pupils measure with a protractor in a diagram of any family, with their line lengths
 * (booklet standard rule N43). Only accurately drawn diagrams have any: angle figures, triangles
 * and construction drawings (angles and bearings) with "not accurately drawn" off, and pie charts
 * whose sector angles are not printed or that have a sector for pupils to draw.
 */
import * as angles from "../../angle-core/src/index";
import * as chart from "../../chart-core/src/index";
import * as construction from "../../construction-core/src/index";
import * as triangle from "../../triangle-core/src/index";
import { armsMeet, armRule, MEASURE_LEVEL_NAMES, PIE_RADIUS_MIN_MM, type MeasureLevel } from "../../envelope-core/src/measure-lines";

export type MeasureTarget = { what: string; arms: [number, number] } | { what: string; radiusMm: number };

/** Every angle pupils could measure in a diagram, as its family draws it at true size. */
export function measureTargets(kind: string, envelope: unknown): MeasureTarget[] {
  if (kind === "angles") {
    const e = envelope as angles.Envelope;
    return angles.measureArms(e.document).map(({ id, name, arms }) => {
      const label = e.document.angles.find((a) => a.id === id)?.label;
      return { what: label?.state === "symbol" && label.text ? `angle ${label.text}` : name, arms };
    });
  }
  if (kind === "triangle") {
    const e = envelope as triangle.Envelope;
    return triangle.measureArms(e).map(({ id, arms }) => ({ what: `the angle at ${triangle.nameOf(e, e.document.angles.find((a) => a.id === id)!.vertex)}`, arms }));
  }
  if (kind === "construction")
    return construction.measureArms((envelope as construction.Envelope).document).map(({ what, arms }) => ({ what: what.charAt(0).toLowerCase() + what.slice(1), arms }));
  if (kind === "charts") {
    const d = (envelope as chart.Envelope).document;
    const pie = chart.pieOf(d);
    const drawn = d.series[0]?.values.some((v) => v.show === "hidden");
    return d.kind === "pie" && (pie.labels !== "name-angle" || drawn) ? [{ what: "the pie chart", radiusMm: pie.radiusMm }] : [];
  }
  return [];
}

/** Why a target is too short for a level, or null when it is long enough. */
export function measureProblem(t: MeasureTarget, level: MeasureLevel): string | null {
  const r = (v: number) => String(Math.round(v * 10) / 10);
  if ("radiusMm" in t)
    return t.radiusMm >= PIE_RADIUS_MIN_MM ? null : `${t.what} has a radius of ${r(t.radiusMm)} mm; a pie chart pupils measure or draw needs at least ${PIE_RADIUS_MIN_MM} mm.`;
  if (armsMeet(t.arms, level)) return null;
  const [a, b] = [...t.arms].sort((x, y) => y - x);
  return `${t.what} has arms of ${r(a)} and ${r(b)} mm; ${MEASURE_LEVEL_NAMES[level]} level needs ${armRule(level)}, so pupils would have to extend the lines.`;
}
