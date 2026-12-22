// A question part's typical grade: the lowest grade at which students got at least half of its marks,
// read from Pearson's success rates by grade (public/bank/assets/data/performance-parts.json). It replaces the raw
// national percentage when choosing questions, because that percentage depends on who sat the paper:
// November is mostly a resit cohort. Plan: typical-grade tags, agreed by Tim on 5 December 2026.
import type { BankListQuestion } from "./model";
import { partKey, type PartPerformanceData, type PartRecord } from "./partPerformance";

export type GradeTier = "F" | "H";

/** Students at a grade "typically" get a part when they average at least this share of its marks. */
export const TYPICAL_THRESHOLD = 50;

/** The grades each tier reports, lowest first. */
export const TIER_GRADES: Record<GradeTier, readonly number[]> = { F: [1, 2, 3, 4, 5], H: [3, 4, 5, 6, 7, 8, 9] };

/**
 * Points added to a November part's success rate at each grade. At the same grade, November students
 * score lower on parts testing the same objective, because a resit cohort bunches just above each
 * boundary. At Foundation grades 1 and 2 November students score a little higher, so the gap is
 * taken off there. Measured over June 2017 to June 2026 on the same objective and grade; typicalGrade.test.ts
 * measures them again from the data, so it fails if a new sitting moves them.
 */
export const NOVEMBER_GAP: Record<GradeTier, Readonly<Record<number, number>>> = {
  F: { 1: -3, 2: -1, 3: 1, 4: 4, 5: 2 },
  H: { 3: 3, 4: 4, 5: 3, 6: 3, 7: 4, 8: 3, 9: 2 },
};

export interface TypicalGrade {
  /** The tier whose rates gave the grade (the other tier's, for a crossover part read at the edge of its own scale). */
  tier: GradeTier;
  /** The lowest whole grade at which students got at least half the marks; one past the top when no grade did. */
  grade: number;
  /** Where the rates cross the threshold, such as 6.4, for finer sorting. Half a grade past the edge when they never cross. */
  value: number;
  /** "below": even the tier's lowest grade got half the marks; "above": not even its top grade did. */
  edge?: "below" | "above";
  /** True when the rates came from the crossover twin on the other tier. */
  borrowed: boolean;
  /** True when November's gap was applied. */
  adjusted: boolean;
  /** The success rate at each grade of `tier`, after any November adjustment, in whole percentages (a rate just under half never shows as 50). */
  rates: Record<number, number>;
}

export const isNovember = (paperId: string): boolean => /_NOV_/.test(paperId);

/** Typical grade from one tier's rates alone, without borrowing from the other tier. */
export function readRates(record: PartRecord, tier: GradeTier, november: boolean): Omit<TypicalGrade, "borrowed"> | undefined {
  const grades = TIER_GRADES[tier].filter(g => Number.isFinite(record.grades[String(g)]));
  if (grades.length < 2) return undefined;
  const rates = Object.fromEntries(grades.map(g => [g, Math.max(0, Math.min(100, record.grades[String(g)] + (november ? NOVEMBER_GAP[tier][g] ?? 0 : 0)))])) as Record<number, number>;
  // Whole percentages for display; a rate just short of the threshold never rounds up to it.
  const shown = Object.fromEntries(grades.map(g => [g, rates[g] < TYPICAL_THRESHOLD ? Math.min(TYPICAL_THRESHOLD - 1, Math.round(rates[g])) : Math.round(rates[g])])) as Record<number, number>;
  const base = { tier, adjusted: november, rates: shown };
  const lowest = grades[0], top = grades[grades.length - 1], scale = TIER_GRADES[tier];
  // An edge is the tier's own end ("3 or below", "5+"); a record missing that end grade cannot say so.
  if (rates[lowest] >= TYPICAL_THRESHOLD) return lowest === scale[0] ? { ...base, grade: lowest, value: lowest - .5, edge: "below" } : undefined;
  for (let i = 1; i < grades.length; i++) {
    const below = rates[grades[i - 1]], at = rates[grades[i]];
    if (at >= TYPICAL_THRESHOLD && below < TYPICAL_THRESHOLD) {
      const value = grades[i - 1] + (grades[i] - grades[i - 1]) * (TYPICAL_THRESHOLD - below) / (at - below);
      return { ...base, grade: grades[i], value: Math.round(value * 100) / 100 };
    }
  }
  // Rates can dip at a higher grade on a small group; the lowest crossing wins, so this is reached
  // only when no grade got half the marks.
  return top === scale[scale.length - 1] ? { ...base, grade: top + 1, value: top + .5, edge: "above" } : undefined;
}

/**
 * A part's typical grade on its own tier. A crossover part whose own scale cannot place it (a Higher
 * part that grade 3 already passes, a Foundation part that grade 5 does not reach) takes the other
 * tier's figure when that one is inside its own scale.
 */
export function typicalGrade(record: PartRecord, tier: GradeTier, november: boolean, twin?: PartRecord): TypicalGrade | undefined {
  const own = readRates(record, tier, november);
  if (!own) return undefined;
  const borrowWhen = tier === "H" ? "below" : "above";
  if (own.edge === borrowWhen && twin) {
    const other = readRates(twin, tier === "H" ? "F" : "H", november);
    if (other && !other.edge) return { ...other, borrowed: true };
  }
  return { ...own, borrowed: false };
}

/** How a typical grade reads on a badge: "5", "3 or below", "Beyond 9", "5+". */
export function gradeLabel(typical: Pick<TypicalGrade, "grade" | "edge" | "tier">): string {
  if (typical.edge === "below") return typical.tier === "H" ? "3 or below" : "1";
  if (typical.edge === "above") return typical.tier === "H" ? "Beyond 9" : "5+";
  return String(typical.grade);
}

export interface PartTypicalGrade { label: string; marks: number; typical: TypicalGrade }

/** The question's Pearson record for a part label; a one-part question's record has the key "". */
export function recordFor(data: PartPerformanceData, q: Pick<BankListQuestion, "paperId" | "number" | "parts">, label: string, marks: number): PartRecord | undefined {
  const records = data.questions[`${q.paperId}/${q.number}`];
  if (!records) return undefined;
  const key = partKey(label);
  const record = records[key] ?? (q.parts.length === 1 ? records[""] : undefined);
  return record && record.marks === marks ? record : undefined;
}

/**
 * Typical grades for each measured part of a question, in part order. Parts without Pearson rates
 * (mock sets, KS2, a mark mismatch) are left out; `twin` is the question's crossover partner.
 * A practice paper's question has whole-question rates (`gradeRates`), so each of its parts takes the question's grade.
 */
export function questionTypicalGrades(data: PartPerformanceData | undefined, q: Pick<BankListQuestion, "paperId" | "number" | "parts" | "tier" | "gradeRates" | "marks">, twin?: Pick<BankListQuestion, "paperId" | "number" | "parts">): PartTypicalGrade[] {
  if (!data || (q.tier !== "F" && q.tier !== "H")) return []; // Pearson grades are GCSE only
  const tier = q.tier;
  if (q.gradeRates) {
    const typical = typicalGrade({label: "", marks: q.marks, percentage: Number.NaN, ao: null, common: false, grades: q.gradeRates}, tier, false);
    return typical ? q.parts.map(part => ({ label: part.label, marks: part.marks, typical })) : [];
  }
  const november = isNovember(q.paperId);
  return q.parts.flatMap(part => {
    const record = recordFor(data, q, part.label, part.marks);
    if (!record) return [];
    const twinPart = twin?.parts.find(p => partKey(p.label) === partKey(part.label) && p.marks === part.marks) ?? (twin?.parts.length === 1 && q.parts.length === 1 ? twin.parts[0] : undefined);
    const twinRecord = twin && twinPart ? recordFor(data, twin, twinPart.label, twinPart.marks) : undefined;
    const typical = typicalGrade(record, tier, november, twinRecord);
    return typical ? [{ label: part.label, marks: part.marks, typical }] : [];
  });
}

/** Adds each question's typical grades in memory; published questions and files stay as they are. */
export function withTypicalGrades<Q extends BankListQuestion, C extends { questions: Q[] }>(catalogue: C, data: PartPerformanceData | undefined): C {
  if (!data) return catalogue;
  const byId = new Map(catalogue.questions.map(q => [q.id, q]));
  return { ...catalogue, questions: catalogue.questions.map(q => {
    const typicalGrades = questionTypicalGrades(data, q, q.equivalentId ? byId.get(q.equivalentId) : undefined);
    return typicalGrades.length ? { ...q, typicalGrades } : q;
  }) };
}

/** "Grade 5", or "Grades 3 to 6" across a question's measured parts; "" when none is measured. */
export function questionGradeText(parts: readonly PartTypicalGrade[] | undefined): string {
  if (!parts?.length) return "";
  const sorted = [...parts].sort((a, b) => a.typical.value - b.typical.value);
  const first = sorted[0].typical, last = sorted[sorted.length - 1].typical;
  const one = (t: TypicalGrade) => t.edge === "above" && t.tier === "H" ? "Beyond grade 9" : `Grade ${gradeLabel(t)}`;
  if (gradeLabel(first) === gradeLabel(last)) return one(first);
  // In a range the ends read short: "Grades 3 to 6", "Grades 7 to 9+".
  if (last.edge === "above" && first.grade >= last.grade - 1) return `Grade ${last.grade - 1}+`;
  const short = (t: TypicalGrade) => t.edge === "above" ? `${t.grade - 1}+` : String(t.grade);
  return short(first) === short(last) ? one(last) : `Grades ${short(first)} to ${short(last)}`;
}

const tierName = (tier: "F" | "H") => tier === "F" ? "Foundation" : "Higher";

/** One part's evidence in words: "Grade 4 students 57%, grade 3 33%". */
export function gradeEvidence(part: PartTypicalGrade): string {
  const t = part.typical, grades = Object.keys(t.rates).map(Number);
  const at = t.edge === "above" ? grades[grades.length - 1] : t.edge === "below" ? grades[0] : t.grade;
  const below = grades.filter(g => g < at).pop();
  const words = [`grade ${at} students ${t.rates[at]}%`, ...(below !== undefined ? [`grade ${below} ${t.rates[below]}%`] : [])].join(", ");
  const notes = [t.borrowed ? `from the ${tierName(t.tier)} paper` : "", t.adjusted ? "November, adjusted for the resit cohort" : ""].filter(Boolean).join("; ");
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}${notes ? ` (${notes})` : ""}`;
}

export interface GradeMix {
  /** Marks at each typical grade, easiest first; `label` reads as on the badges ("3 or below", "5"). */
  grades: { label: string; grade: number; tier: GradeTier; marks: number }[];
  /** Marks on parts with no results by grade. */
  unmeasured: number;
  total: number;
}

/**
 * How a paper's marks spread over typical grades. Each entry is a question with the marks it prints and,
 * when only some parts print, their labels; marks not on a graded part count as not measured.
 */
export function gradeMix(entries: readonly { question: Pick<BankListQuestion, "typicalGrades">; marks: number; parts?: readonly string[] }[]): GradeMix {
  const buckets = new Map<string, GradeMix["grades"][number] & { order: number }>();
  let total = 0, measured = 0;
  for (const { question, marks, parts } of entries) {
    total += marks;
    for (const part of question.typicalGrades ?? []) {
      if (parts && !parts.includes(part.label)) continue;
      // Grades merge across tiers: a grade 5 is the same standard on both.
      const label = gradeLabel(part.typical), key = label;
      const bucket = buckets.get(key) ?? { label, grade: part.typical.grade, tier: part.typical.tier, marks: 0, order: part.typical.edge === "below" ? part.typical.grade - .5 : part.typical.grade };
      bucket.marks += part.marks; measured += part.marks;
      buckets.set(key, bucket);
    }
  }
  const grades = [...buckets.values()].sort((a, b) => a.order - b.order || a.tier.localeCompare(b.tier)).map(({ order: _order, ...rest }) => { void _order; return rest; });
  return { grades, unmeasured: Math.max(0, total - measured), total };
}

/**
 * Whether a part's typical grade can lie in a range (0 = no limit). An edge grade is a span, not a
 * point: Higher "3 or below" reaches down to grade 1, and "5+" or "Beyond 9" reach up past the top,
 * so they match any range that overlaps that span. An upper limit of 9 has nothing above it.
 */
export function gradeInRange(typical: Pick<TypicalGrade, "grade" | "edge">, min = 0, max = 0): boolean {
  const low = typical.edge === "below" ? 1 : typical.grade, high = typical.edge === "above" ? Infinity : typical.grade;
  const from = min || 1, to = !max || max >= 9 ? Infinity : max;
  return low <= to && high >= from;
}
