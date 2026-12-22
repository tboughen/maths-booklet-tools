// The qualifications the Question bank offers (Tim, 22 Dec 2026). GCSE is built in and stays the default: an address
// without `qual` opens it exactly as before. Each post-16 qualification (A level Maths and A level Further Maths,
// 22 Dec 2026) is found by the build in the bank's data/post16 folder (bankData.ts) and listed in
// bank/post16/qualifications.json, so adding one needs its data only. Post-16 questions are for school staff only:
// the site Worker refuses everything under bank/post16/ to guests, even those allowed the exam papers.
import { cataloguePaths, QUALIFICATIONS_PATH } from "../../bankCatalogueSplit";
import { resolveBankAssetUrl } from "./assetUrl";

export const GCSE = "gcse";

export interface Qualification {
  /** "gcse", or the post-16 folder name: "alevel-maths", "alevel-further". */
  id: string;
  /** As the choice shows it: "GCSE", "A level Maths", "A level Further Maths". */
  label: string;
  /** The served catalogue files (bankCatalogueSplit.ts). */
  paths: { catalogue: string; index: string; papers: string };
  /** True for every post-16 qualification: guests never see it. */
  staffOnly: boolean;
  /** GCSE: Foundation and Higher papers, KS2 and ELC, typical grades, AOs, schemes and the Paper builder. */
  gcse: boolean;
  /** How many questions it has, when the list says. */
  questions?: number;
}

/** Labels for post-16 qualifications the list may name without one. */
const KNOWN_LABELS: Record<string, string> = { "alevel-maths": "A level Maths", "alevel-further": "A level Further Maths" };

export const gcseQualification: Qualification = { id: GCSE, label: "GCSE", paths: cataloguePaths(), staffOnly: false, gcse: true };

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A post-16 qualification by id, labelled from the list or the known labels. */
export function post16Qualification(id: string, label?: string, questions?: number): Qualification {
  return { id, label: label?.trim() || KNOWN_LABELS[id] || id, paths: cataloguePaths(id), staffOnly: true, gcse: false, ...(questions !== undefined ? { questions } : {}) };
}

/** The qualification for a route's `qualification` (undefined is GCSE). */
export function qualificationFor(id: string | undefined, known: readonly Qualification[] = []): Qualification {
  if (!id || id === GCSE) return gcseQualification;
  return known.find(q => q.id === id) ?? post16Qualification(id);
}

/** Every qualification in the order the choice lists them: GCSE, then the post-16 list's, with any bad entry left out. */
export function parseQualifications(data: unknown): Qualification[] {
  const list = (data as { schemaVersion?: unknown; qualifications?: unknown } | null);
  if (list?.schemaVersion !== 1 || !Array.isArray(list.qualifications)) return [gcseQualification];
  const post16 = list.qualifications.flatMap((entry: unknown) => {
    const q = entry as { id?: unknown; label?: unknown; questions?: unknown } | null;
    if (typeof q?.id !== "string" || !ID.test(q.id) || q.id === GCSE) return [];
    return [post16Qualification(q.id, typeof q.label === "string" ? q.label : undefined, typeof q.questions === "number" ? q.questions : undefined)];
  });
  return [gcseQualification, ...post16.filter((q, i) => post16.findIndex(other => other.id === q.id) === i)];
}

/**
 * The qualifications this person may choose. Only GCSE when the list cannot be read: a guest is refused it (403),
 * and a bank without post-16 data has none.
 */
export async function loadQualifications(signal?: AbortSignal): Promise<Qualification[]> {
  try {
    const response = await fetch(resolveBankAssetUrl(QUALIFICATIONS_PATH, import.meta.env.BASE_URL, import.meta.env.VITE_BANK_ASSET_ORIGIN), { signal });
    return response.ok ? parseQualifications(await response.json()) : [gcseQualification];
  } catch {
    return [gcseQualification];
  }
}

/** The exam board and subject on every image a qualification exports. */
const SOURCES: Record<string, { a: string; as: string }> = {
  "alevel-maths": { a: "Edexcel A level Mathematics", as: "Edexcel AS Mathematics" },
  "alevel-further": { a: "Edexcel A level Further Mathematics", as: "Edexcel AS Further Mathematics" },
};
export const GCSE_SOURCE = "Edexcel GCSE Mathematics";

/** The source line under an exported image: "Edexcel GCSE Mathematics", or "Edexcel AS Mathematics" for an AS question. */
export function sourceLabel(qualification: Pick<Qualification, "id" | "label" | "gcse">, tier?: string): string {
  if (qualification.gcse || qualification.id === GCSE) return GCSE_SOURCE;
  const known = SOURCES[qualification.id];
  if (known) return tier === "AS" ? known.as : known.a;
  return `Edexcel ${qualification.label}`;
}

/** What the Question bank says when a guest (or anyone the site refuses) asks for a staff-only qualification. */
export const STAFF_ONLY_MESSAGE = "A level questions are for school staff only.";
