/**
 * How long the lines of an angle must be for pupils to measure it with a protractor without
 * extending them (booklet standard rule N43; Tim, 5 December 2026). A school protractor's
 * radius is about 50 mm, and Edexcel's angles measured on 1MA1 papers (June 2017 to June 2026)
 * have arms from 45 to 95 mm, mostly 60 mm; the shorter arm only has to be lined up, the
 * longer arm is read against the scale.
 *
 * Three levels, easiest first. Year 7 is Supported, Years 8 and 9 Standard, Years 10 and 11
 * Exam (true exam style, the hardest allowed). Since 11 December 2026 (Tim) both arms are at least
 * 50 mm at every level (Supported 55 mm): Edexcel's shortest measured arm is 45 mm once (June 2023
 * 2F Q7), every other 50 mm or more, and 50 mm is the protractor's radius. A bearing's north line is
 * only lined up, never read, and Edexcel prints them 23 to 46 mm, so it keeps its own shorter limits
 * (NORTH_LINE_MIN_MM). Pie charts pupils measure have a radius of at least 50 mm at every level.
 * These apply only to accurately drawn diagrams.
 */
export const MEASURE_LEVELS = ["supported", "standard", "exam"] as const;
export type MeasureLevel = (typeof MEASURE_LEVELS)[number];
export const MEASURE_LEVEL_NAMES: Record<MeasureLevel, string> = { supported: "Supported", standard: "Standard", exam: "Exam" };

/** The shortest the longer and the shorter arm may be, in mm. */
export const ARM_LIMITS_MM: Record<MeasureLevel, { longer: number; shorter: number }> = {
  supported: { longer: 55, shorter: 55 },
  standard: { longer: 55, shorter: 50 },
  exam: { longer: 50, shorter: 50 },
};
/** The shortest a bearing's north line may be (it is only lined up): the 5 December 2026 shorter-arm limits. */
export const NORTH_LINE_MIN_MM: Record<MeasureLevel, number> = { supported: 55, standard: 40, exam: 30 };
/** The smallest radius of a pie chart pupils measure, at every level. */
export const PIE_RADIUS_MIN_MM = 50;

/** The level a year group starts at: Year 7 Supported, Years 8 and 9 Standard, Years 10 and up Exam. */
export function levelForYear(year: number | undefined): MeasureLevel | undefined {
  if (!year || !Number.isFinite(year)) return undefined;
  return year <= 7 ? "supported" : year <= 9 ? "standard" : "exam";
}

// Lengths are compared to a tenth of a millimetre, so 54.96 mm counts as 55 mm.
const tenth = (mm: number) => Math.round(mm * 10) / 10;
const sorted = (arms: readonly [number, number]): [number, number] => {
  const [a, b] = arms.map(tenth);
  return a >= b ? [a, b] : [b, a];
};

/**
 * Whether an angle with these two arm lengths (mm) can be measured at this level. With `north`, the angle is a
 * bearing and arms[0] is its north line: the north line needs NORTH_LINE_MIN_MM and the line to the point the
 * longer-arm limit.
 */
export function armsMeet(arms: readonly [number, number], level: MeasureLevel, north = false): boolean {
  const limit = ARM_LIMITS_MM[level];
  if (north) return tenth(arms[0]) >= NORTH_LINE_MIN_MM[level] && tenth(arms[1]) >= limit.longer;
  const [longer, shorter] = sorted(arms);
  return longer >= limit.longer && shorter >= limit.shorter;
}

/** The easiest level these arms suit, or null when even Exam level would need the lines extended. */
export function easiestLevel(arms: readonly [number, number], north = false): MeasureLevel | null {
  return MEASURE_LEVELS.find((level) => armsMeet(arms, level, north)) ?? null;
}

const mm = (v: number) => `${String(tenth(v))} mm`;

/** What a level asks of the arms, for messages: "both arms at least 55 mm". */
export function armRule(level: MeasureLevel, north = false): string {
  const { longer, shorter } = ARM_LIMITS_MM[level];
  if (north) return `the north line at least ${NORTH_LINE_MIN_MM[level]} mm and the other line at least ${longer} mm`;
  return longer === shorter ? `both arms at least ${longer} mm` : `the longer arm at least ${longer} mm and the shorter at least ${shorter} mm`;
}

/**
 * A teacher-facing note for an accurately drawn angle whose arms are too short for some level,
 * or null when they suit every level. `what` names the angle: "Angle x", "The bearing of B from A".
 */
export function armNote(what: string, arms: readonly [number, number], north = false): string | null {
  const best = easiestLevel(arms, north);
  if (best === "supported") return null;
  const [longer, shorter] = sorted(arms);
  if (!best)
    return `${what} has arms of ${mm(longer)} and ${mm(shorter)}: too short for pupils to measure with a protractor without extending the lines. Exam level needs ${armRule("exam", north)}; Supported level needs ${armRule("supported", north)}.`; // rule N43
  const levels = MEASURE_LEVELS.slice(MEASURE_LEVELS.indexOf(best)).map((l) => MEASURE_LEVEL_NAMES[l]);
  return `${what} has arms of ${mm(longer)} and ${mm(shorter)}: fine at ${levels.join(" and ")} level, but too short for Supported level (Year 7), which needs ${armRule("supported", north)}.`; // rule N43
}

/** A teacher-facing note for a pie chart pupils measure or draw whose radius is under the minimum, or null. */
export function pieNote(radiusMm: number): string | null {
  return tenth(radiusMm) >= PIE_RADIUS_MIN_MM
    ? null
    : `The pie chart's radius is ${mm(radiusMm)}. If pupils measure or draw its angles, make the radius at least ${PIE_RADIUS_MIN_MM} mm so the lines reach the protractor's scale.`; // rule N43
}
