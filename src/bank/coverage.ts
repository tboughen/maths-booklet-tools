import { collectionKind, questionEligible, questionIdentity, type BankCatalogue, type BankListQuestion, type BankRoute } from "./model";

export type PaperFilters = Pick<BankRoute, "tier" | "collection" | "calculator" | "crossover" | "revision">;
export interface Coverage<Q extends BankListQuestion = BankListQuestion> {
  groups: Map<string, Q[]>;
  codes: Map<string, Set<string>>;
  foundation: Map<string, Set<string>>;
  higher: Map<string, Set<string>>;
  examSeries: number;
  mockSeries: number;
  examPapers: number;
  mockPapers: number;
}

/** Index the eligible appearances before grouping mapped identities. */
export function catalogueCoverage<Q extends BankListQuestion>(catalogue: BankCatalogue<Q>, filters: PaperFilters): Coverage<Q> {
  const groups = new Map<string, Q[]>();
  const codes = new Map<string, Set<string>>(), foundation = new Map<string, Set<string>>(), higher = new Map<string, Set<string>>();
  const examSeries = new Set<string>(), mockSeries = new Set<string>(), examPapers = new Set<string>(), mockPapers = new Set<string>();
  for (const q of [...catalogue.questions].sort((a,b) => a.order-b.order || a.id.localeCompare(b.id))) {
    if (!questionEligible(q, filters)) continue;
    const key = questionIdentity(q);
    groups.set(key, [...(groups.get(key) || []), q]);
    for (const code of q.codes) {
      for (const index of [codes, q.tier === "F" ? foundation : higher]) {
        const found = index.get(code) || new Set<string>(); found.add(key); index.set(code, found);
      }
    }
    const mock = /^mock/i.test(q.collection), series = collectionKind(q) === "elc" || collectionKind(q) === "practice" ? q.set : q.paperId.replace(/_(?:[123][FH]|P\d)$/, ""); // ELC and practice paper ids carry no GCSE paper number
    (mock ? mockSeries : examSeries).add(series);
    (mock ? mockPapers : examPapers).add(q.paperId);
  }
  return {groups, codes, foundation, higher, examSeries: examSeries.size, mockSeries: mockSeries.size, examPapers: examPapers.size, mockPapers: mockPapers.size};
}
