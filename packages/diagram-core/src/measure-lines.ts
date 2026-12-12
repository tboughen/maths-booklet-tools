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
import { ARM_LIMITS_MM, armsMeet, armRule, MEASURE_LEVEL_NAMES, NORTH_LINE_MIN_MM, PIE_RADIUS_MIN_MM, type MeasureLevel } from "../../envelope-core/src/measure-lines";

/**
 * soft: the diagram may well not be measured (a triangle, accurate by default, whose unknown angle is
 * often calculated; a pie chart pupils may only read), so a booklet warns rather than fails. softFirstArm: only
 * the first arm is soft (a bearing's own north line, 15 to 24 mm with no length setting): a booklet warns when
 * that arm alone is too short, and fails when the other arm is.
 */
export type MeasureTarget = ({ arms: [number, number]; softFirstArm?: boolean; /** A bearing: arms[0] is its north line. */ north?: boolean } | { radiusMm: number }) & { what: string; soft?: boolean };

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
    return triangle.measureArms(e).map(({ id, arms }) => ({ what: `the angle at ${triangle.nameOf(e, e.document.angles.find((a) => a.id === id)!.vertex)}`, arms, soft: true }));
  }
  if (kind === "construction")
    return construction.measureArms((envelope as construction.Envelope).document).map(({ what, arms, ownNorth, north }) => ({ what: what.charAt(0).toLowerCase() + what.slice(1), arms, softFirstArm: ownNorth, north }));
  if (kind === "charts") {
    const d = (envelope as chart.Envelope).document;
    const pie = chart.pieOf(d);
    // A hidden sector is drawn with a protractor; names alone (or no labels) may be measured; printed angles or percentages are not.
    const drawn = !!d.series[0]?.values.some((v) => v.show === "hidden");
    if (d.kind !== "pie" || (!drawn && pie.labels !== "name" && pie.labels !== "none")) return [];
    return [{ what: "the pie chart", radiusMm: pie.radiusMm, soft: !drawn }];
  }
  return [];
}

/** Whether a booklet only warns about this target at this level (see MeasureTarget). */
export function measureSoft(t: MeasureTarget, level: MeasureLevel): boolean {
  if (t.soft) return true;
  // Soft when the other arm is long enough to be the longer arm at this level, so only the first arm fails.
  return "arms" in t && !!t.softFirstArm && (t.north ? armsMeet([NORTH_LINE_MIN_MM[level], t.arms[1]], level, true) : armsMeet([t.arms[1], ARM_LIMITS_MM[level].shorter], level));
}

/** Why a target is too short for a level, or null when it is long enough. */
export function measureProblem(t: MeasureTarget, level: MeasureLevel): string | null {
  const r = (v: number) => String(Math.round(v * 10) / 10);
  if ("radiusMm" in t)
    return t.radiusMm >= PIE_RADIUS_MIN_MM ? null : `${t.what} has a radius of ${r(t.radiusMm)} mm; a pie chart pupils measure or draw needs at least ${PIE_RADIUS_MIN_MM} mm.`;
  if (armsMeet(t.arms, level, t.north)) return null;
  if (t.north)
    return `${t.what} has a north line of ${r(t.arms[0])} mm and a line of ${r(t.arms[1])} mm; ${MEASURE_LEVEL_NAMES[level]} level needs ${armRule(level, true)}, so pupils would have to extend the lines.`;
  const [a, b] = [...t.arms].sort((x, y) => y - x);
  return `${t.what} has arms of ${r(a)} and ${r(b)} mm; ${MEASURE_LEVEL_NAMES[level]} level needs ${armRule(level)}, so pupils would have to extend the lines.`;
}
