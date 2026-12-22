/**
 * Assessment objectives (AO1 to AO3) for each real-paper part, from Pearson's Enhanced Skills grids
 * (public/bank/assets/data/performance-parts.json, the same file as the typical grades). Pearson gives one main AO
 * per part. Mock sets and KS2 tests have none, so they read "AO not given"; nothing is estimated.
 * GCSE maths has no AO4. See docs/content/TYPICAL-GRADE.md.
 */
import type { BankListQuestion } from "./model";
import { partKey, type PartPerformanceData } from "./partPerformance";
import { recordFor } from "./typicalGrade";

export type Ao = 1 | 2 | 3;
export const AOS: readonly Ao[] = [1, 2, 3];

/** Edexcel 1MA1 targets, as a share of the paper's marks (specification section 2). */
export const AO_TARGETS: Record<"F" | "H", Record<Ao, number>> = { F: { 1: 50, 2: 25, 3: 25 }, H: { 1: 40, 2: 30, 3: 30 } };

export const AO_NAMES: Record<Ao, string> = {
  1: "Use and apply standard techniques",
  2: "Reason, interpret and communicate mathematically",
  3: "Solve problems within mathematics and in other contexts",
};

/** Short names for menus. */
export const AO_SHORT: Record<Ao, string> = { 1: "techniques", 2: "reasoning", 3: "problem solving" };

/** One part's AO; `borrowed` when Pearson's grid left it blank and the other tier's copy of the question gave it. */
export interface PartAo { label: string; marks: number; ao: Ao; borrowed: boolean }

const asAo = (value: unknown): Ao | undefined => value === 1 || value === 2 || value === 3 ? value : undefined;

/** Each part's AO, in part order; parts without one are left out. `twin` is the crossover partner. */
export function questionAos(data: PartPerformanceData | undefined, q: Pick<BankListQuestion, "paperId" | "number" | "parts">, twin?: Pick<BankListQuestion, "paperId" | "number" | "parts">): PartAo[] {
  if (!data) return [];
  return q.parts.flatMap((part): PartAo[] => {
    const own = asAo(recordFor(data, q, part.label, part.marks)?.ao);
    if (own) return [{ label: part.label, marks: part.marks, ao: own, borrowed: false }];
    const twinPart = twin?.parts.find(p => partKey(p.label) === partKey(part.label) && p.marks === part.marks) ?? (twin?.parts.length === 1 && q.parts.length === 1 ? twin.parts[0] : undefined);
    const borrowed = twin && twinPart ? asAo(recordFor(data, twin, twinPart.label, twinPart.marks)?.ao) : undefined;
    return borrowed ? [{ label: part.label, marks: part.marks, ao: borrowed, borrowed: true }] : [];
  });
}

/** Adds each question's AOs in memory; published questions and files stay as they are. */
export function withAos<Q extends BankListQuestion, C extends { questions: Q[] }>(catalogue: C, data: PartPerformanceData | undefined): C {
  if (!data) return catalogue;
  const byId = new Map(catalogue.questions.map(q => [q.id, q]));
  return { ...catalogue, questions: catalogue.questions.map(q => {
    const aos = questionAos(data, q, q.equivalentId ? byId.get(q.equivalentId) : undefined);
    return aos.length ? { ...q, aos } : q;
  }) };
}

/** "AO2", or "AO1 and AO3" across a question's parts; "" when none is given. */
export function questionAoText(parts: readonly PartAo[] | undefined): string {
  const aos = [...new Set((parts ?? []).map(p => p.ao))].sort();
  return aos.length ? aos.map(a => `AO${a}`).join(aos.length === 2 ? " and " : ", ").replace(/, (AO\d)$/, " and $1") : "";
}

/** Whether the question has a part with this AO (0 = any). With `code`, only the parts on that topic count. */
export function hasAo(q: Pick<BankListQuestion, "aos" | "parts">, ao = 0, code = ""): boolean {
  if (!ao) return true;
  const labels = code ? new Set(q.parts.filter(p => p.codes.includes(code)).map(p => p.label)) : undefined;
  return Boolean(q.aos?.some(p => p.ao === ao && (!labels || labels.has(p.label))));
}

/** Reads `ao=1`, `ao=2` or `ao=3`; anything else is no AO filter. */
export const readAo = (raw: string | null): 0 | Ao => asAo(Number((raw || "").trim().replace(/^ao/i, ""))) ?? 0;

export interface AoMix {
  marks: Record<Ao, number>;
  /** Marks on parts with no AO from Pearson. */
  unknown: number;
  total: number;
  /** "F" or "H" when every question with an AO is on one tier, otherwise undefined. */
  tier?: "F" | "H";
}

/** How a paper's printed marks spread over AO1 to AO3; marks not on a part with an AO count as not given. */
export function aoMix(entries: readonly { question: Pick<BankListQuestion, "aos" | "tier">; marks: number; parts?: readonly string[] }[]): AoMix {
  const marks: Record<Ao, number> = { 1: 0, 2: 0, 3: 0 };
  const tiers = new Set<"F" | "H">();
  let total = 0, given = 0;
  for (const { question, marks: printed, parts } of entries) {
    total += printed;
    for (const part of question.aos ?? []) {
      if (parts && !parts.includes(part.label)) continue;
      marks[part.ao] += part.marks; given += part.marks; if (question.tier === "F" || question.tier === "H") tiers.add(question.tier);
    }
  }
  return { marks, unknown: Math.max(0, total - given), total, tier: tiers.size === 1 ? [...tiers][0] : undefined };
}

const partName = (label: string) => label.replace(/^\d+/, "") || label;

/** Each part's AO in words, for a tooltip. */
export function aoDetail(question: Pick<BankListQuestion, "aos" | "parts">): string {
  const several = question.parts.length > 1;
  return `Assessment objective, from Pearson.\n${(question.aos ?? []).map(p => `${several ? `(${partName(p.label)}) ` : ""}AO${p.ao}: ${AO_NAMES[p.ao]}${p.borrowed ? " (from the other tier's paper)" : ""}`).join("\n")}`;
}
