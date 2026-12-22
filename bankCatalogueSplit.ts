// Shared browser, build and release contract for the split question-bank catalogue
// (improvement list S43, A15). No Node or browser side effects.
//
// `bank/catalogue.json` stays the single source of truth and is still published whole. The build
// derives from it:
//
//   - `bank/catalogue-index.json`: everything the topic list, filters, paper builder and question list
//     need, with each question's view, PDF and worked-solution detail removed;
//   - `bank/catalogue-papers/<paperId>.<hash>.json`: that detail for one paper's questions. The name
//     carries a hash of the file, so a released file never changes and can be cached for good.
//
// The question bank page loads the index first and fetches a paper file only when a question from
// that paper is opened, previewed or exported.
//
// Each post-16 qualification (bankData.ts) has the same three kinds of file in its own folder,
// bank/post16/<qualification>/: catalogue.json, catalogue-index.json and catalogue-papers/. The GCSE
// files stay where they always were, so every existing link and cache rule keeps working.

/** Question fields that live in the per-paper files, not in the index. `parts` is in both: the
 * index keeps each part's label, marks and codes, and the detail file the whole part. */
export const DETAIL_KEYS = [
  "questionViews",
  "schemeViews",
  "questionPdf",
  "printPdf",
  "schemePdf",
  "workedSolution",
  "printPages",
  "cuts",
] as const;
export type DetailKey = (typeof DETAIL_KEYS)[number];

export const INDEX_PATH = "bank/catalogue-index.json";
export const PAPER_FOLDER = "bank/catalogue-papers/";
/** The GCSE catalogue's folder. */
export const GCSE_FOLDER = "bank/";
/** Every post-16 qualification's files sit under here, so the site Worker can keep guests out with one rule. */
export const POST16_FOLDER = "bank/post16/";
/** The post-16 qualifications the build found: `{schemaVersion: 1, qualifications: [{id, label, questions}]}`. */
export const QUALIFICATIONS_PATH = `${POST16_FOLDER}qualifications.json`;
const qualificationId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const paperName = /^[A-Za-z0-9_-]+\.[a-f0-9]{16}\.json$/;

/** The folder of a qualification's catalogue files: "bank/" for GCSE (no id), "bank/post16/<id>/" otherwise. */
export function catalogueFolder(qualification?: string): string {
  if (qualification === undefined) return GCSE_FOLDER;
  if (!qualificationId.test(qualification)) throw new Error(`"${qualification}" is not a qualification id.`);
  return `${POST16_FOLDER}${qualification}/`;
}

/** The served paths of a qualification's catalogue, index and paper detail folder. */
export function cataloguePaths(qualification?: string): { catalogue: string; index: string; papers: string } {
  const folder = catalogueFolder(qualification);
  return { catalogue: `${folder}catalogue.json`, index: `${folder}catalogue-index.json`, papers: `${folder}catalogue-papers/` };
}

/** True for a paper detail path as the index lists it, in the given catalogue folder (GCSE by default). */
export const paperDetailPath = (path: unknown, folder = GCSE_FOLDER): path is string =>
  typeof path === "string" && path.startsWith(`${folder}catalogue-papers/`) && paperName.test(path.slice(`${folder}catalogue-papers/`.length));

interface SplittableQuestion {
  id: string;
  paperId: string;
  questionViews: unknown[];
  workedSolution?: unknown;
  [key: string]: unknown;
}
interface SplittableCatalogue {
  version: string;
  questions: SplittableQuestion[];
  [key: string]: unknown;
}

export interface PaperDetailFile {
  schemaVersion: 1;
  version: string;
  paperId: string;
  questions: Record<string, Record<string, unknown>>;
}

/**
 * Splits a verified catalogue into its index and one detail file per paper. `hash` returns a hex
 * digest of a string (SHA-256 in the build). The output is deterministic for the same catalogue.
 * `folder` is the catalogue's folder (`catalogueFolder`): GCSE by default.
 */
export function splitCatalogue(
  catalogue: SplittableCatalogue,
  hash: (text: string) => string,
  folder = GCSE_FOLDER,
): { index: string; files: { path: string; json: string }[] } {
  if (folder !== GCSE_FOLDER && folder !== catalogueFolder(folder.slice(POST16_FOLDER.length, -1))) throw new Error(`${folder} is not a catalogue folder.`);
  const byPaper = new Map<string, PaperDetailFile>();
  const questions = catalogue.questions.map((question) => {
    if (!/^[A-Za-z0-9_-]+$/.test(question.paperId || ""))
      throw new Error(`Question ${question.id} has no usable paper id for the split catalogue.`);
    const light: Record<string, unknown> = {};
    const detail: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(question))
      ((DETAIL_KEYS as readonly string[]).includes(key) ? detail : light)[key] = value;
    // The index keeps what the paper builder needs from each part; the detail keeps the whole part.
    if (Array.isArray(question.parts)) {
      light.parts = (question.parts as {label: unknown; marks: unknown; codes: unknown}[]).map(({label, marks, codes}) => ({label, marks, codes}));
      detail.parts = question.parts;
    }
    light.questionViewCount = question.questionViews.length;
    light.hasWorkedSolution = question.workedSolution !== undefined;
    let paper = byPaper.get(question.paperId);
    if (!paper) {
      paper = { schemaVersion: 1, version: catalogue.version, paperId: question.paperId, questions: {} };
      byPaper.set(question.paperId, paper);
    }
    paper.questions[question.id] = detail;
    return light;
  });
  const files: { path: string; json: string }[] = [];
  const papers: Record<string, string> = {};
  for (const [paperId, paper] of [...byPaper].sort(([a], [b]) => a.localeCompare(b))) {
    const json = JSON.stringify(paper);
    const path = `${folder}catalogue-papers/${paperId}.${hash(json).slice(0, 16)}.json`;
    papers[paperId] = path;
    files.push({ path, json });
  }
  const index = JSON.stringify({ ...catalogue, questions, papers });
  return { index, files };
}
