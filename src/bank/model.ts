import { compareAccessibility, type QuestionPerformance } from "./performance";
import type { PartPerformanceData } from "./partPerformance";
import { gradeInRange, type PartTypicalGrade } from "./typicalGrade";
import { hasAo, readAo, type Ao, type PartAo } from "./assessmentObjective";
import { bankAssetPath, validateWorkedSolution, type WorkedSolution } from "../../workedSolution";
import { catalogueFolder, paperDetailPath, type DetailKey } from "../../bankCatalogueSplit";
import { SCHEME_UNIT } from "./schemeCodes";
import { normalizeCode } from "./normalizeCode";

/**
 * A question's tier as the catalogue stores it: Foundation or Higher for GCSE (KS2 and ELC questions are stored as F),
 * A level ("A") or AS for a post-16 qualification (qualifications.ts).
 */
export type QuestionTier = "F" | "H" | "A" | "AS";
/** The tier filter: "all", or one tier. GCSE offers F and H; a post-16 qualification offers A and AS. */
export type Tier = "all" | QuestionTier;
export type CalculatorFilter = "all" | "yes" | "no";
export type CollectionFilter = "all" | "past" | "mock" | "practice" | "ks2" | "elc";
/** "only" keeps questions that appear on both a Foundation and a Higher paper (a reviewed `equivalentId` pair). */
export type CrossoverFilter = "all" | "only";
/** "hide" (the default) leaves out questions from papers kept for the Year 11 revision programme (`revisionUse`). */
export type RevisionFilter = "hide" | "include";
export type ViewRole = "question" | "scheme" | "worked-solution";
export type RoomLayout = "auto" | "single" | "two";

export interface BankView {
  id: string;
  label: string;
  page: number;
  width: number;
  height: number;
  preview: string;
  description: string;
  sourcePages: number[];
  repeatedContext?: string;
}

export interface BankPart {
  label: string;
  marks: number;
  codes: string[];
  sourceCodes: string[];
  mappingStatus: string;
  notes: string[];
  /** KS2 parts: the school scheme objective the part practises, as Tim checked it. */
  objectives?: string[];
  /** KS2 parts: the most advanced lesson the part needs in each other strand. */
  needsUpTo?: string[];
  /** ELC parts: the Entry level (1, 2 or 3) the part is set at. */
  entryLevel?: number;
  /** A level Statistics parts that use the large data set. */
  largeDataSet?: boolean;
}

/**
 * One separately served piece of a question, cut from the original paper: a part (as labelled on the
 * paper, covering one or more catalogue parts) or the question's shared stem. `context` lists the
 * cuts shown above it so it makes sense; `requiresAnswerTo` the earlier parts whose answers it needs,
 * so it is never served without them.
 */
export interface BankCut {
  id: string;
  kind: "part" | "stem";
  label: string;
  /** The catalogue part labels this cut covers; empty for a stem. */
  parts: string[];
  pdf: string;
  views: BankView[];
  context: string[];
  requiresAnswerTo: string[];
}

/** A question as the catalogue index lists it: everything except its views, PDFs and worked solution. */
/** A part as the catalogue index lists it. */
export type BankListPart = Pick<BankPart, "label" | "marks" | "codes">;

export interface BankListQuestion {
  performance?: QuestionPerformance;
  /** In memory only: each measured part's typical grade (typicalGrade.ts), once performance-parts.json has loaded. */
  typicalGrades?: PartTypicalGrade[];
  /** In memory only: each part's assessment objective from Pearson (assessmentObjective.ts). */
  aos?: PartAo[];
  id: string;
  source: string;
  set: string;
  paperId: string;
  number: number;
  order: number;
  tier: QuestionTier;
  /** Post-16 questions: their qualification id ("alevel-maths"); absent for GCSE. */
  qualification?: string;
  /** Post-16 questions: "AS" or "A level", matching the tier. */
  level?: string;
  calculator: boolean;
  collection: string;
  marks: number;
  codes: string[];
  parts: BankListPart[];
  description: string;
  scaleSensitive: boolean;
  writingSpacePolicy?: "source" | "generated" | "none";
  equivalentId?: string;
  equivalentSource?: string;
  /** Set when the paper is kept for the Year 11 revision programme: its use, such as "Mini-mock MM1". */
  revisionUse?: string;
  /** ELC, practice and post-16 questions: the paper's title, such as "Entry 1 test", "Practice set 18, Paper 2F/3F" or "A level Paper 3: Statistics". */
  paperTitle?: string;
  /** Earlier questions of the same paper (ids) that this question needs as context, as in an ELC task. */
  contextQuestions?: string[];
  /**
   * Practice papers: the whole question's success rate (%) at each grade of its tier, from the averages table
   * printed with the paper's mark scheme. A typical grade is read from it as from Pearson's part rates (typicalGrade.ts).
   */
  gradeRates?: Record<string, number>;
  review: "reviewed" | "draft";
  revision: string;
  sourceErrata?: {note: string}[];
  schemeSourceNote?: string;
  /** Index only: how many question views the detail file holds. */
  questionViewCount?: number;
  /** Index only: whether the detail file holds a worked solution. */
  hasWorkedSolution?: boolean;
}

/** The fields kept in the per-paper detail files (`DETAIL_KEYS` in bankCatalogueSplit.ts). */
export interface BankQuestionDetail {
  questionViews: BankView[];
  schemeViews: BankView[];
  questionPdf: string;
  printPdf: string;
  schemePdf: string;
  workedSolution?: WorkedSolution;
  printPages: {width: number; height: number}[];
  /** The question's part and stem cuts; absent when the question is only served whole. */
  cuts?: BankCut[];
}
// The split must move exactly these fields; this fails to compile if the two lists drift apart.
const detailKeysMatch: [Exclude<keyof BankQuestionDetail, DetailKey>, Exclude<DetailKey, keyof BankQuestionDetail>] extends [never, never] ? true : false = true;
void detailKeysMatch;

export interface BankQuestion extends BankListQuestion, BankQuestionDetail {
  parts: BankPart[];
}

export interface BankTopic {
  code: string;
  title: string;
  strand: string;
  bankCount: number;
  /** GCSE topics only; post-16 topics give availableCount. */
  pilotCount?: number;
  availableCount?: number;
  /** Post-16 topics: "AS" or "A level", the first course that teaches it. */
  level?: string;
}

export interface BankCatalogue<Q extends BankListQuestion = BankQuestion> {
  paperQuestionCounts?: Record<string, number>;
  schemaVersion: 1;
  version: string;
  title: string;
  /** GCSE only. */
  reviewedAt?: string;
  /** GCSE only: the topics suggested before anything is typed. */
  pilotCodes?: string[];
  /** Post-16 catalogues: their qualification id; absent for GCSE. */
  qualification?: string;
  aliases: Record<string, string>;
  topics: BankTopic[];
  questions: Q[];
  /** Index only: each paper's detail file. */
  papers?: Record<string, string>;
  scope: {sets: number; papers: number; sourceQuestions: number; publishedQuestions: number};
  /** In memory only: Pearson rates per part, when performance-parts.json has loaded. */
  partPerformance?: PartPerformanceData;
  publication?: {status: "draft" | "partial" | "complete"; label: string; heading: string; description: string};
}

export interface BankRoute {
  /** A post-16 qualification (`qual=alevel-maths`); absent for GCSE, so every older link opens GCSE as before. */
  qualification?: string;
  bankView?: "questions" | "topics";
  code: string;
  tier: Tier;
  calculator: CalculatorFilter;
  collection: CollectionFilter;
  crossover: CrossoverFilter;
  revision: RevisionFilter;
  /** Typical grade range, 0 for no limit at that end (`grade=4-7`, `grade=5`, `grade=4-`, `grade=-6`). */
  gradeMin: number;
  gradeMax: number;
  /** Assessment objective, 0 or absent for any (`ao=2`). */
  ao?: 0 | Ao;
  /** One paper (`paperId`, e.g. 1MA1_NOV_2023_2H) shown whole in paper order; set only when chosen. */
  paper?: string;
  question: string;
  /** The question view, counted from 0 here; the address counts from 1 (`view=1` is the first view). */
  view: number;
  /** Set only when the address asked for a view that does not exist; the route then opens the first view. */
  viewError?: string;
  /** School scheme units chosen by term (schemeSearch.ts withinUnits): only question parts that practise one of them. */
  units?: string[];
  /** With units chosen, also show parts that need something taught after the last chosen unit (address `taught=any`). */
  anyTaught?: boolean;
}

export const emptyRoute: BankRoute = {bankView: "questions", code: "", tier: "all", calculator: "all", collection: "all", crossover: "all", revision: "hide", gradeMin: 0, gradeMax: 0, ao: 0, question: "", view: 0};
export { normalizeCode };

/** The qualification an address names (`qual=alevel-maths`), or undefined for GCSE (no `qual`, or `qual=gcse`). */
export function readQualification(search: string): string | undefined {
  const raw = (new URLSearchParams(search).get("qual") || "").trim().toLowerCase();
  return raw && raw !== "gcse" && QUALIFICATION.test(raw) ? raw : undefined;
}
const QUALIFICATION = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function readRoute(search: string, catalogue?: BankCatalogue<BankListQuestion>): BankRoute {
  const p = new URLSearchParams(search);
  const raw = normalizeCode(p.get("code") || "");
  const paper = (p.get("paper") || "").trim().toUpperCase();
  const qualification = readQualification(search);
  const qual = qualification ? {qualification} : {};
  // A paper is opened whole, with no topic. Its Year 11 revision questions are shown (filterQuestions),
  // but the revision filter stays hidden, so leaving the paper does not include them elsewhere.
  if (paper) return {...emptyRoute, ...qual, bankView: "questions", paper, question: p.get("question") || "", ...readView(p.get("view"), viewCount(catalogue, p.get("question") || ""))};
  // A post-16 qualification has no Paper builder, scheme units, KS2 or ELC collections, crossover, Year 11 revision
  // papers, typical grades or AOs: only its topic, its level (tier A or AS) and the question.
  if (qualification) return {
    ...emptyRoute, ...qual, bankView: "questions",
    code: post16Code(p.get("code") || "", catalogue),
    tier: p.get("tier") === "A" || p.get("tier") === "AS" ? p.get("tier") as Tier : "all",
    question: p.get("question") || "",
    ...readView(p.get("view"), viewCount(catalogue, p.get("question") || "")),
  };
  return {
    bankView: p.get("bankView") === "topics" ? "topics" : "questions",
    ...schemeUnitsOf(p.get("units"), p.get("taught")),
    code: catalogue?.aliases[raw] || raw,
    tier: p.get("tier") === "F" || p.get("tier") === "H" ? p.get("tier") as Tier : "all",
    calculator: p.get("calc") === "yes" || p.get("calc") === "no" ? p.get("calc") as CalculatorFilter : "all",
    collection: ["past", "mock", "practice", "ks2", "elc"].includes(p.get("collection") || "") ? p.get("collection") as CollectionFilter : "all",
    crossover: p.get("crossover") === "only" ? "only" : "all",
    ...readGrade(p.get("grade")),
    ao: readAo(p.get("ao")),
    // A link to a question kept for the Year 11 revision programme opens it, so its papers are included.
    revision: p.get("revision") === "include" || Boolean(p.get("question") && catalogue?.questions.find(q => q.id === p.get("question"))?.revisionUse) ? "include" : "hide",
    question: p.get("question") || "",
    ...readView(p.get("view"), viewCount(catalogue, p.get("question") || "")),
  };
}

/**
 * A post-16 topic code as the catalogue writes it. A level codes keep their case (P1.1a), so the code is
 * matched to the loaded catalogue's topics and aliases case-insensitively: an older link that says P1.1A
 * still finds P1.1a. Without a catalogue the code is kept as written, less spaces.
 */
function post16Code(raw: string, catalogue?: BankCatalogue<BankListQuestion>): string {
  const code = raw.replace(/\s/g, "");
  if (!code || !catalogue) return code;
  const key = code.toUpperCase();
  const exact = catalogue.topics.find(t => t.code === code)?.code ?? catalogue.aliases[code];
  if (exact) return exact;
  const topic = catalogue.topics.find(t => t.code.toUpperCase() === key)?.code;
  if (topic) return topic;
  const alias = Object.entries(catalogue.aliases).find(([from]) => from.toUpperCase() === key)?.[1];
  return alias ?? code;
}

/** The chosen scheme units in an address ("NP10,GM3"), kept only when written like unit codes, without repeats. */
function schemeUnitsOf(units: string | null, taught: string | null): Pick<BankRoute, "units" | "anyTaught"> {
  const codes = [...new Set((units ?? "").split(",").map(code => code.trim().toUpperCase().replace(/^([A-Z]+)0+(?=\d)/, "$1")).filter(code => SCHEME_UNIT.test(code)))];
  return codes.length ? {units: codes, ...(taught === "any" ? {anyTaught: true} : {})} : {};
}

/** Reads `grade=4-7` (or `5`, `4-`, `-6`); anything else, or an empty range, is no grade filter. */
export function readGrade(raw: string | null): Pick<BankRoute, "gradeMin" | "gradeMax"> {
  const m = /^\s*(\d?)\s*(?:(-)\s*(\d?))?\s*$/.exec(raw || "");
  if (!m || !(m[1] || m[3])) return {gradeMin: 0, gradeMax: 0};
  const min = Number(m[1] || 0), max = m[2] ? Number(m[3] || 0) : min;
  if ((min && (min < 1 || min > 9)) || (max && (max < 1 || max > 9)) || (min && max && min > max)) return {gradeMin: 0, gradeMax: 0};
  return {gradeMin: min, gradeMax: max};
}

export const gradeQuery = (route: Pick<BankRoute, "gradeMin" | "gradeMax">): string =>
  !route.gradeMin && !route.gradeMax ? "" : route.gradeMin === route.gradeMax ? String(route.gradeMin) : `${route.gradeMin || ""}-${route.gradeMax || ""}`;

/** Most views a question link may name; matches the cap old links were clamped to. */
const MAX_VIEWS = 100;

function viewCount(catalogue: BankCatalogue<BankListQuestion> | undefined, id: string): number | undefined {
  const q = id ? catalogue?.questions.find(item => item.id === id) : undefined;
  return q?.questionViewCount ?? (q as Partial<BankQuestion> | undefined)?.questionViews?.length;
}

/**
 * Reads the 1-based `view` address value. A missing value is the first view. A value that is not a
 * whole number from 1, or names a view the question does not have, opens the first view and says so
 * instead of quietly showing a different one.
 */
function readView(raw: string | null, count: number | undefined): Pick<BankRoute, "view" | "viewError"> {
  if (raw === null || raw === "") return {view: 0};
  const n = /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
  const limit = count && count > 0 ? Math.min(count, MAX_VIEWS) : MAX_VIEWS;
  if (Number.isInteger(n) && n >= 1 && n <= limit) return {view: n - 1};
  const reason = !(Number.isInteger(n) && n > limit) ? "views are numbered from 1"
    : count && count <= MAX_VIEWS ? `this question has ${count} view${count === 1 ? "" : "s"}`
    : `a link can name at most ${MAX_VIEWS} views`;
  return {view: 0, viewError: `The link asked for view ${raw.trim() || "(blank)"}, but ${reason}. Showing view 1.`};
}

/** The query string for a bank route, without the page path; empty for the default route. */
export function routeQuery(route: BankRoute): string {
  const p = new URLSearchParams();
  if (route.qualification) p.set("qual", route.qualification);
  if (route.paper) {
    p.set("paper", route.paper);
    if (route.question) p.set("question", route.question);
    if (route.view > 0) p.set("view", String(route.view + 1));
    return `?${p}`;
  }
  if (route.bankView === "topics") p.set("bankView", "topics");
  // A post-16 code keeps its case (P1.1a); GCSE codes are written in capitals.
  if (route.code) p.set("code", route.qualification ? route.code.replace(/\s/g, "") : normalizeCode(route.code));
  if (route.tier !== "all") p.set("tier", route.tier);
  if (route.calculator !== "all") p.set("calc", route.calculator);
  if (route.collection !== "all") p.set("collection", route.collection);
  if (route.crossover === "only") p.set("crossover", "only");
  if (route.revision === "include") p.set("revision", "include");
  if (route.units?.length) { p.set("units", route.units.join(",")); if (route.anyTaught) p.set("taught", "any"); }
  if (gradeQuery(route)) p.set("grade", gradeQuery(route));
  if (route.ao) p.set("ao", String(route.ao));
  if (route.question) p.set("question", route.question);
  if (route.view > 0) p.set("view", String(route.view + 1));
  const query = p.toString().replace(/%2C/g, ","); // commas read better in a shared link and are safe in a query
  return query ? `?${query}` : "";
}

export function topicQuestions<Q extends BankListQuestion>(catalogue: BankCatalogue<Q>, code: string): Q[] {
  return catalogue.questions.filter(q => !code || q.codes.includes(code)).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

export function filterQuestions<Q extends BankListQuestion>(catalogue: BankCatalogue<Q>, route: BankRoute): Q[] {
  if (route.paper) return paperQuestions(catalogue, route.paper);
  const questions = topicQuestions(catalogue, route.code).filter(q => questionEligible(q, route) && inGradeRange(q, route.gradeMin, route.gradeMax, route.code) && hasAo(q, route.ao, route.code));
  // Filter first: retain the matching tier and mapping, including old direct links.
  return (route.code ? distinctQuestions(questions, route.question) : questions).sort(compareAccessibility);
}

/**
 * Which collection a question belongs to: an Edexcel exam paper, a mock paper, a Pearson practice paper (practice
 * tests and problem-solving sets), a KS2 test (STA) or an Entry Level Certificate paper.
 */
export const collectionKind = (q: Pick<BankListQuestion, "collection">): "past" | "mock" | "practice" | "ks2" | "elc" =>
  q.collection === "ks2" ? "ks2" : q.collection === "elc" ? "elc" : q.collection === "practice" ? "practice" : /^mock/i.test(q.collection) ? "mock" : "past";

/** "Foundation", "Higher" or, for a KS2 test or ELC question (both stored as tier F), "KS2" or "ELC". */
export const levelLabel = (q: Pick<BankListQuestion, "collection" | "tier">): string =>
  q.tier === "A" || q.tier === "AS" ? tierLabel(q.tier) : collectionKind(q) === "ks2" ? "KS2" : collectionKind(q) === "elc" ? "ELC" : q.tier === "H" ? "Higher" : "Foundation";

/** A tier's name: "Foundation", "Higher", "A level" or "AS". */
export const tierLabel = (tier: QuestionTier): string =>
  ({F: "Foundation", H: "Higher", A: "A level", AS: "AS"} as const)[tier];

export const questionIdentity = (q: BankListQuestion): string => q.equivalentId ? [q.id, q.equivalentId].sort().join("|") : q.id;

/**
 * Whether a measured part's typical grade lies in the range; a question with no measured part never does.
 * With `code`, only the parts on that topic count, so a topic search shows the part it matched.
 */
export function inGradeRange(q: Pick<BankListQuestion, "typicalGrades" | "parts">, min = 0, max = 0, code = ""): boolean {
  if (!min && !max) return true;
  const labels = code ? new Set(q.parts.filter(p => p.codes.includes(code)).map(p => p.label)) : undefined;
  return Boolean(q.typicalGrades?.some(({label, typical}) => (!labels || labels.has(label)) && gradeInRange(typical, min, max)));
}

export function questionEligible(q: BankListQuestion, filters: Pick<BankRoute, "tier" | "calculator" | "collection" | "crossover" | "revision"> & Partial<Pick<BankRoute, "gradeMin" | "gradeMax" | "ao">>): boolean {
  return (filters.crossover === "all" || Boolean(q.equivalentId)) &&
    inGradeRange(q, filters.gradeMin, filters.gradeMax) &&
    hasAo(q, filters.ao) &&
    (filters.revision === "include" || !q.revisionUse) &&
    (filters.tier === "all" || q.tier === filters.tier) &&
    (filters.calculator === "all" || q.calculator === (filters.calculator === "yes")) &&
    (filters.collection === "all" || collectionKind(q) === filters.collection);
}

function distinctQuestions<Q extends BankListQuestion>(questions: Q[], preferredId = ""): Q[] {
  const key = questionIdentity;
  const preferred = questions.find(q => q.id === preferredId);
  const seen = new Set<string>();
  return questions.flatMap(q => {
    const identity = key(q);
    if (seen.has(identity)) return [];
    seen.add(identity);
    return [preferred && key(preferred) === identity ? preferred : q];
  });
}

export function matchingParts(question: BankListQuestion, code: string): {labels: string[]; marks: number} {
  const parts = question.parts.filter(p => !code || p.codes.includes(code));
  return {labels: parts.map(p => p.label), marks: parts.reduce((n, p) => n + p.marks, 0)};
}

export function exportSelection<Q extends BankListQuestion>(catalogue: BankCatalogue<Q>, ids: string[]): {questions: Q[]; marks: number; version: string} {
  const byId = new Map(catalogue.questions.map(q => [q.id, q]));
  const unique = [...new Set(ids)];
  if (!unique.length) throw new Error("Choose at least one question.");
  const questions = distinctQuestions(unique.map(id => {
    const question = byId.get(id);
    if (!question) throw new Error(`Question ${id} is not in this catalogue.`);
    return question;
  }));
  return {questions, marks: questions.reduce((n, q) => n + q.marks, 0), version: catalogue.version};
}

export function emptyReason(catalogue: BankCatalogue<BankListQuestion>, route: BankRoute): "unknown" | "unknown-paper" | "filtered" | "revision" | "no-bank-match" | "not-in-pilot" | null {
  if (route.paper) return paperQuestions(catalogue, route.paper).length ? null : "unknown-paper";
  const topic = catalogue.topics.find(t => t.code === route.code);
  if (route.code && !topic) return "unknown";
  if (filterQuestions(catalogue, route).length) return null;
  // Only Year 11 revision programme questions match: say so, since clearing the other filters cannot help.
  if (route.revision === "hide" && filterQuestions(catalogue, {...route, tier: "all", calculator: "all", collection: "all", crossover: "all", gradeMin: 0, gradeMax: 0, ao: 0, revision: "include"}).length && !filterQuestions(catalogue, {...route, tier: "all", calculator: "all", collection: "all", crossover: "all", gradeMin: 0, gradeMax: 0, ao: 0}).length) return "revision";
  if (topicQuestions(catalogue, route.code).length) return "filtered";
  return topic?.bankCount === 0 ? "no-bank-match" : "not-in-pilot";
}

/**
 * Stops the catalogue check for one question. Teachers keep the short message; the console also
 * names the question and the field that failed, so the bad entry can be found and fixed (A95).
 */
function failQuestion(message: string, id: unknown, field: string): never {
  console.error(`Catalogue check failed: question ${String(id || "(no id)")}, field ${field}. ${message}`);
  throw new Error(message);
}

/** The first missing detail field of a full question, or null when every detail is present. */
function missingDetail(q: BankQuestion): string | null {
  if (!q.questionViews?.length) return "questionViews";
  if (!q.schemeViews?.length) return "schemeViews";
  if (!q.questionPdf) return "questionPdf";
  if (!q.printPdf) return "printPdf";
  if (!q.schemePdf) return "schemePdf";
  if (q.cuts !== undefined && !cutsValid(q)) return "cuts";
  return null;
}

/**
 * True when the cuts cover every catalogue part exactly once, each has its file and previews, and
 * every context and needs-answer link points at another cut of the same question.
 */
function cutsValid(q: BankQuestion): boolean {
  const cuts = q.cuts;
  if (!Array.isArray(cuts) || !cuts.length) return false;
  const ids = new Set(cuts.map(c => c.id));
  if (ids.size !== cuts.length) return false;
  if (!cuts.every(c => c && Array.isArray(c.parts))) return false;
  const covered = cuts.flatMap(c => c.parts);
  const labels = q.parts.map(p => p.label);
  if (covered.length !== labels.length || new Set(covered).size !== covered.length || covered.some(l => !labels.includes(l))) return false;
  return cuts.every(c => Array.isArray(c.parts) && Array.isArray(c.context) && Array.isArray(c.requiresAnswerTo) && (c.kind === "part" ? c.parts.length > 0 : c.kind === "stem" && c.parts.length === 0)
    && typeof c.label === "string" && !!c.label && bankAssetPath(c.pdf, "pdf") && Array.isArray(c.views) && c.views.length > 0 && c.views.every(v => bankAssetPath(v.preview, "png"))
    && [...c.context, ...c.requiresAnswerTo].every(id => id !== c.id && ids.has(id))
    && c.requiresAnswerTo.every(id => c.context.includes(id) && cuts.find(o => o.id === id)?.kind === "part"));
}

const QUESTION_FAILED = "A question failed its catalogue check. Please report the affected question.";

/** Checks a whole catalogue: GCSE without `qualification`, or a post-16 qualification's (qualifications.ts). */
export function verifyCatalogue(data: unknown, qualification?: string): BankCatalogue {
  return checkCatalogue(data, true, qualification) as BankCatalogue;
}

/**
 * Checks the light catalogue index (`bank/catalogue-index.json`, or `bank/post16/<qualification>/catalogue-index.json`
 * with `qualification`); details are checked as they load.
 */
export function verifyCatalogueIndex(data: unknown, qualification?: string): BankCatalogue<BankListQuestion> & {papers: Record<string, string>} {
  const d = checkCatalogue(data, false, qualification);
  const papers = d.papers;
  if (!papers || typeof papers !== "object") throw new Error("This catalogue could not be read. Reload the page or use a saved PDF.");
  const folder = catalogueFolder(qualification);
  for (const q of d.questions) {
    if (!paperDetailPath(papers[q.paperId], folder)) failQuestion(QUESTION_FAILED, q.id, "paperId");
    if (!Number.isInteger(q.questionViewCount) || (q.questionViewCount ?? 0) < 1) failQuestion(QUESTION_FAILED, q.id, "questionViewCount");
    if (typeof q.hasWorkedSolution !== "boolean") failQuestion(QUESTION_FAILED, q.id, "hasWorkedSolution");
  }
  return d as BankCatalogue<BankListQuestion> & {papers: Record<string, string>};
}

/** Checks one question once its detail has been merged in from its paper file. */
export function verifyQuestionDetail(q: BankQuestion): BankQuestion {
  if (q.workedSolution !== undefined) validateWorkedSolution(q.workedSolution, q.revision);
  const missing = missingDetail(q);
  if (missing) failQuestion(QUESTION_FAILED, q.id, missing);
  if (q.questionViewCount !== undefined && q.questionViewCount !== q.questionViews.length) failQuestion(QUESTION_FAILED, q.id, "questionViewCount");
  if (q.hasWorkedSolution !== undefined && q.hasWorkedSolution !== (q.workedSolution !== undefined)) failQuestion(QUESTION_FAILED, q.id, "hasWorkedSolution");
  return q;
}

function checkCatalogue(data: unknown, detail: boolean, qualification?: string): BankCatalogue<BankListQuestion> {
  const d = data as BankCatalogue<BankListQuestion>;
  if (d?.schemaVersion !== 1 || !Array.isArray(d.questions) || !Array.isArray(d.topics) || !d.version || !d.aliases) {
    throw new Error("This catalogue could not be read. Reload the page or use a saved PDF.");
  }
  // The qualifications never mix: the GCSE catalogue holds no post-16 question, and a post-16 catalogue holds only
  // its own qualification's questions, each at A level or AS.
  const gcse = (value: unknown) => value === undefined || value === "gcse";
  if (qualification === undefined ? !gcse(d.qualification) : d.qualification !== qualification) throw new Error("This catalogue is for another qualification. Reload the page.");
  const ids = new Set<string>();
  const byId = new Map(d.questions.map(q => [q.id, q]));
  const codes = new Set(d.topics.map(t => t.code));
  for (const q of d.questions) {
    const full = q as BankQuestion;
    if (detail && full.workedSolution !== undefined) validateWorkedSolution(full.workedSolution, q.revision);
    if (q.review !== "reviewed" && !(d.publication?.status === "draft" && q.review === "draft")) {
      failQuestion("This question has not passed review and cannot be included in a released catalogue.", q.id, "review");
    }
    if (qualification === undefined ? !gcse(q.qualification) : q.qualification !== qualification) failQuestion(QUESTION_FAILED, q.id, "qualification");
    if (qualification !== undefined && q.tier !== "A" && q.tier !== "AS") failQuestion(QUESTION_FAILED, q.id, "tier");
    if (ids.has(q.id)) failQuestion(QUESTION_FAILED, q.id, "id (duplicate)");
    const missing = detail ? missingDetail(full) : null;
    if (missing) failQuestion(QUESTION_FAILED, q.id, missing);
    const unknownCode = q.codes.find(c => !codes.has(c));
    if (unknownCode !== undefined) failQuestion(QUESTION_FAILED, q.id, `codes (${unknownCode} is not a topic)`);
    if (q.writingSpacePolicy !== undefined && !["source", "generated", "none"].includes(q.writingSpacePolicy)) failQuestion("Question writing-space policy is invalid.", q.id, "writingSpacePolicy");
    if (q.revisionUse !== undefined && (typeof q.revisionUse !== "string" || !q.revisionUse.trim())) failQuestion(QUESTION_FAILED, q.id, "revisionUse");
    if (q.parts.reduce((sum, p) => sum + p.marks, 0) !== q.marks) failQuestion("Question marks do not match the catalogue.", q.id, "marks");
    if (q.equivalentId) {
      const other = byId.get(q.equivalentId);
      const sameSeries = other && (q.paperId && other.paperId ? q.paperId.replace(/_[123][FH]$/, "") === other.paperId.replace(/_[123][FH]$/, "") : q.set === other.set);
      if (!other || !sameSeries || other.equivalentId !== q.id || other.tier === q.tier || other.calculator !== q.calculator || other.marks !== q.marks) {
        failQuestion("A crossover question failed its catalogue check.", q.id, "equivalentId");
      }
    }
    ids.add(q.id);
  }
  return d;
}

/** One paper's questions in the order they are printed on it. */
export function paperQuestions<Q extends BankListQuestion>(catalogue: BankCatalogue<Q>, paperId: string): Q[] {
  return catalogue.questions.filter(q => q.paperId === paperId).sort((a, b) => a.number - b.number || a.order - b.order || a.id.localeCompare(b.id));
}

export interface BankPaper {
  id: string;
  /** The series or mock set, as `set` on its questions: "November 2023", "Mock Set 6". */
  set: string;
  /** "1", "2" or "3". */
  paper: string;
  tier: QuestionTier;
  calculator: boolean;
  mock: boolean;
  /** A KS2 test paper (STA), named "KS2 2026 Paper 2". */
  ks2: boolean;
  /** An Entry Level Certificate paper, named by its set and title: "ELC Specimen Entry 1 test". */
  elc?: boolean;
  /** ELC, practice and post-16 papers: the paper's title, such as "Entry 3 calculator test", "Practice set 18, Paper 2F/3F" or "A level Paper 3: Statistics". */
  title?: string;
  /** A Pearson practice paper (practice test or problem-solving set), named by its title: "Practice set 13A, Paper 1H". */
  practice?: boolean;
  /** A post-16 paper, named by its series and title: "June 2023 A level Paper 3: Statistics". */
  post16?: boolean;
  questions: number;
  marks: number;
  revisionUse?: string;
}

const MONTHS: Record<string, number> = {january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12};
/**
 * Exam series newest first, then mock sets in number order, then practice sets (12, 13A, 13B ... 24) and problem-solving
 * sets in number order, then KS2 tests newest first, then ELC (specimen, then SAMs).
 */
function compareSets(a: string, b: string): number {
  const elc = (s: string) => /^ELC /.test(s);
  if (elc(a) || elc(b)) return elc(a) && elc(b) ? Number(/sam/i.test(a)) - Number(/sam/i.test(b)) || a.localeCompare(b) : elc(a) ? 1 : -1;
  const ks2 = (s: string) => /^KS2 /.test(s);
  if (ks2(a) || ks2(b)) return ks2(a) && ks2(b) ? b.localeCompare(a) : ks2(a) ? 1 : -1;
  const practice = (s: string) => {const m = /^(Practice|Problem-solving) set (\d+)([A-Z]?)$/.exec(s); return m ? {kind: m[1] === "Practice" ? 0 : 1, n: Number(m[2]), v: m[3]} : null;};
  const p = practice(a), r = practice(b);
  if (p && r) return p.kind - r.kind || p.n - r.n || p.v.localeCompare(r.v);
  if (p || r) return p ? 1 : -1;
  const series = (s: string) => {const m = /^(\w+) (\d{4})$/.exec(s); return m && MONTHS[m[1].toLowerCase()] ? Number(m[2]) * 12 + MONTHS[m[1].toLowerCase()] : null;};
  const mock = (s: string) => Number(/(\d+)\s*$/.exec(s)?.[1] ?? 0);
  const x = series(a), y = series(b);
  if (x !== null && y !== null) return y - x;
  if (x !== null || y !== null) return x !== null ? -1 : 1;
  return mock(a) - mock(b) || a.localeCompare(b);
}

/** ELC papers in the order they are taken: Entry 1, Entry 2, Entry 3 non-calculator, Entry 3 calculator, then the task. */
const elcRank = (title = ""): number => {
  const t = title.toLowerCase();
  return t.startsWith("task") ? 9 : Number(/entry\s*(\d)/.exec(t)?.[1] ?? 8) * 2 + (/(?<!non[\s-])calculator/.test(t) ? 1 : 0);
};

/** Every paper in the bank, grouped by set (series newest first, then mocks, practice sets, KS2, then ELC), then Foundation 1-3, Higher 1-3. */
export function bankPapers(catalogue: BankCatalogue<BankListQuestion>): BankPaper[] {
  const papers = new Map<string, BankPaper>();
  for (const q of catalogue.questions) {
    const found = papers.get(q.paperId);
    if (found) {found.questions++; found.marks += q.marks; continue;}
    const post16 = q.tier === "A" || q.tier === "AS";
    // A post-16 paper's number is in its title: "A level Paper 3: Statistics" (paper id 9MA0_JUN_2023_31).
    // A practice test's calculator paper is "2F/3F" (paper id 1MA1_PT_SET_18_2F3F): paper 2. A problem-solving set has no number.
    const practice = collectionKind(q) === "practice";
    const number = post16 ? /\bPaper (\d[A-Z]?)\b/.exec(q.paperTitle ?? "")?.[1] : practice ? /_(\d)[FH](?:3[FH])?$/.exec(q.paperId)?.[1] : /_P?(\d)[FH]?$/.exec(q.paperId)?.[1];
    papers.set(q.paperId, {id: q.paperId, set: q.set, paper: number === undefined ? "" : number.replace(/^0+(?=\d)/, ""), tier: q.tier, calculator: q.calculator, mock: /^mock/i.test(q.collection), ks2: collectionKind(q) === "ks2", ...(collectionKind(q) === "elc" ? {elc: true, title: q.paperTitle ?? ""} : {}), ...(practice ? {practice: true, title: q.paperTitle ?? ""} : {}), ...(post16 ? {post16: true, title: q.paperTitle ?? ""} : {}), questions: 1, marks: q.marks, revisionUse: q.revisionUse});
  }
  return [...papers.values()].sort((a, b) => compareSets(a.set, b.set) || a.tier.localeCompare(b.tier) || (a.elc && b.elc ? elcRank(a.title) - elcRank(b.title) : 0) || a.paper.localeCompare(b.paper));
}

/** A paper's name as teachers say it: "November 2023 2H", "KS2 2026 Paper 2", "ELC Specimen Entry 1 test", "Practice set 18, Paper 2F/3F". */
export const paperName = (paper: Pick<BankPaper, "set" | "paper" | "tier"> & {ks2?: boolean; elc?: boolean; post16?: boolean; practice?: boolean; title?: string}): string =>
  paper.practice ? paper.title || paper.set : paper.elc || paper.post16 ? `${paper.set} ${paper.title ?? ""}`.trim() : paper.ks2 ? `${paper.set} Paper ${paper.paper}` : `${paper.set} ${paper.paper}${paper.tier}`;

/** A paper's level as its heading shows it: "Foundation", "Higher", "KS2", "ELC", "A level" or "AS". */
export const paperLevel = (paper: Pick<BankPaper, "tier" | "ks2"> & {elc?: boolean}): string =>
  paper.elc ? "ELC" : paper.ks2 ? "KS2" : tierLabel(paper.tier);

/** A paper's short name in the Browse all papers grid: "2H", "Entry 1 test", "A level Paper 3", "2F/3F", "Higher". */
export const paperShortName = (paper: Pick<BankPaper, "paper" | "tier"> & {elc?: boolean; post16?: boolean; practice?: boolean; title?: string}): string =>
  paper.practice ? (paper.title ?? "").replace(/^.*,\s*(?:Paper\s+)?/, "") : paper.elc ? paper.title ?? "" : paper.post16 ? (paper.title ?? "").replace(/:.*$/, "") : `${paper.paper}${paper.tier}`;

const MONTH_WORDS: Record<string, string> = {j: "june", jun: "june", june: "june", n: "november", nov: "november", november: "november", oct: "october", october: "october"};
/**
 * Papers a typed search names, newest first: "nov 23 2h", "N23 2H", "November 2023 paper 2 higher",
 * "1MA1 June 2019 1F", "mock set 6 2h", "MS6 3F", "KS2 2026 paper 2", "ELC", "entry level specimen entry 3 calculator",
 * "practice set 18 2f", "PT13B 1H", "practice tests", "problem solving set 2 higher", "PS2 H". Empty when the text names no series, year, mock set
 * or paper code, so topic searches are left alone.
 */
export function matchPapers(papers: BankPaper[], text: string): BankPaper[] {
  let rest = ` ${text.toLowerCase().replace(/1ma1|[89]ma0/g, " ").replace(/[_,./:-]/g, " ")} `;
  let month = "", year = "", mock = "", number = "", tier = "", ks2 = false, elc = false, part = "";
  let elcSet = "", entry = "", task = false, calc = "", practice = "", practiceSet = "";
  const take = (pattern: RegExp, apply: (m: RegExpMatchArray) => void) => {const m = rest.match(pattern); if (m) {apply(m); rest = rest.replace(m[0], " ");}};
  take(/\s(?:mock\s*(?:set\s*)?|ms\s*)(\d{1,2})\s/, m => {mock = String(Number(m[1]));});
  take(/\s(?:ks2|key\s*stage\s*2|sats)\s/, () => {ks2 = true;});
  // Practice papers: "practice set 13b", "practice tests", "PT18"; problem-solving sets: "problem solving set 2", "PS2".
  take(/\s(?:problem\s*solving(?:\s*sets?)?|ps(?:\s*set)?(?=\s*\d))\s*(\d{1,2})?\s/, m => {practice = "ps"; practiceSet = m[1] ? String(Number(m[1])) : "";});
  if (!practice) take(/\s(?:practice(?:\s*(?:tests?|papers?))?(?:\s*sets?)?|pt(?:\s*set)?(?=\s*\d))\s*(\d{1,2}\s*[ab]?)?\s/, m => {practice = "pt"; practiceSet = m[1] ? m[1].replace(/\s+/g, "").replace(/^0+(?=\d)/, "").toUpperCase() : "";});
  // A practice test's calculator paper is printed "2F-3F": "2f 3f" names paper 2.
  if (practice) take(/\s([12])\s*([fh])\s*3\s*[fh]\s/, m => {number = m[1]; tier = m[2].toUpperCase();});
  take(/\s(?:elc|entry\s*level(?:\s*certificate)?)\s/, () => {elc = true;});
  if (elc) {
    take(/\s(specimen|spec|sams?|sample(?:\s*assessments?)?(?:\s*materials?)?)\s/, m => {elcSet = m[1].startsWith("spec") ? "specimen" : "sams";});
    take(/\s(?:entry\s*|e)([123])\s/, m => {entry = m[1];});
    take(/\s(?:tasks?)\s/, () => {task = true;});
    take(/\s(non\s*calc(?:ulator)?|calc(?:ulator)?)\s/, m => {calc = m[1].startsWith("non") ? "no" : "yes";});
    take(/\s(?:tests?)\s/, () => {});
  }
  take(/\s([123])\s*([fh])\s/, m => {number = m[1]; tier = m[2].toUpperCase();});
  // Post-16 papers: "June 2023 A level paper 3", "AS paper 1", "June 2022 statistics".
  take(/\s(?:a\s*level|alevel)\s/, () => {tier = "A";});
  take(/\sas\s/, () => {tier = "AS";});
  take(/\s(pure|statistics|mechanics)(?:\s+(?:and\s+(?:statistics|mechanics)|mathematics))?\s/, m => {part = m[1];});
  take(/\s(?:(jun|june|nov|november|oct|october)\s*(\d{2}|\d{4})?|(j|n)\s*(\d{2}|\d{4}))\s/, m => {const y = m[2] ?? m[4]; month = MONTH_WORDS[m[1] ?? m[3]]; if (y) year = y.length === 2 ? `20${y}` : y;});
  take(/\s(20\d{2})\s/, m => {year = m[1];});
  take(/\spaper\s*([123])\s/, m => {number = m[1];});
  take(/\s(foundation|higher)\s/, m => {tier = m[1][0].toUpperCase();});
  if (practice && !tier) take(/\s([fh])\s/, m => {tier = m[1].toUpperCase();});
  if (!number) take(/\s([123])\s/, m => {number = m[1];});
  if (!year && month) take(/\s(\d{2})\s/, m => {year = `20${m[1]}`;});
  if (!month && !year && !mock && !ks2 && !elc && !practice && !(number && tier)) return [];
  // Anything left over that is not a filler word means the text was not a paper.
  if (rest.replace(/\b(paper|set|tier|calculator|non|exam|series|tests?)\b/g, " ").trim()) return [];
  return papers.filter(p => {
    const set = p.set.toLowerCase();
    if (elc) {
      const title = (p.title ?? "").toLowerCase();
      return Boolean(p.elc) && (!elcSet || set.includes(elcSet === "specimen" ? "specimen" : "sam")) && (!(entry || number) || new RegExp(`entry\\s*${entry || number}\\b`).test(title))
        && (!task || title.startsWith("task")) && (!calc || p.calculator === (calc === "yes")) && !tier && !month && !year && !mock;
    }
    if (practice) {
      // Paper 3 is printed with paper 2 ("2F-3F"), so "3f" finds it too.
      const m = /^(\w+)[\w-]* set (\d+[A-Z]?)$/.exec(p.set);
      return Boolean(p.practice) && m !== null && (m[1] === "Practice") === (practice === "pt")
        && (!practiceSet || (/[A-Z]$/.test(practiceSet) ? m[2] === practiceSet : m[2].replace(/[A-Z]$/, "") === practiceSet))
        && (!number || p.paper === (number === "3" ? "2" : number)) && (!tier || p.tier === tier) && !month && !year && !mock && !ks2 && !elc;
    }
    if (ks2) return p.ks2 && (!year || set.endsWith(year)) && (!number || p.paper === number) && !tier && !month;
    if (mock) return set === `mock set ${mock}` && (!number || p.paper === number) && (!tier || p.tier === tier) && !month && !year && !part;
    return (!month || set.startsWith(month)) && (!year || set.endsWith(year)) && (!number || p.paper === number) && (!tier || p.tier === tier) && (!(month || year) || !p.mock)
      && (!part || Boolean(p.post16 && (p.title ?? "").toLowerCase().includes(part)));
  });
}
