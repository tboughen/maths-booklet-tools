import { parseSchemeIndex, SCHEMES_PATH } from "../../bankSchemes";
import { siteBase } from "../site/routes";

// When a bank question is ready to teach: each exam question part is tagged with the school scheme objectives it
// needs (bank schemes/question-tags.json, school information, so it lives in the private bank). A part's readyAfter
// is the latest of those objectives in the class sequence. The report dialog shows it so a teacher can say a
// question was shown too early.

export interface Readiness { code: string; year: number; term: number; text: string; /** The part it comes from, when the parts differ. */ part?: string }
export interface TagFile { kind: "question-scheme-tags"; objectives: Record<string, { year: number; term: number; text: string }>; parts: Record<string, { on?: string[]; readyAfter?: string }> }

export const TERMS: Record<number, string> = { 1: "autumn", 2: "spring", 3: "summer" };

/** The latest ready-after across a question's tagged parts, or undefined when none is tagged. */
export function questionReadiness(file: TagFile, question: string): Readiness | undefined {
  const order = Object.keys(file.objectives);
  const parts = Object.entries(file.parts).filter(([key, p]) => key.slice(0, key.indexOf("#")) === question && p.readyAfter && file.objectives[p.readyAfter]);
  if (!parts.length) return undefined;
  const rank = (code: string) => order.indexOf(code);
  const [key, latest] = parts.reduce((a, b) => rank(b[1].readyAfter!) > rank(a[1].readyAfter!) ? b : a);
  const code = latest.readyAfter!, differ = parts.some(([, p]) => p.readyAfter !== code);
  return { code, ...file.objectives[code], ...(differ ? { part: key.slice(key.indexOf("#") + 1).replace(/\+/g, ", ") } : {}) };
}

export function parseTagFile(value: unknown): TagFile | null {
  const file = value as Partial<TagFile> | null;
  return file && file.kind === "question-scheme-tags" && file.objectives && typeof file.objectives === "object" && file.parts && typeof file.parts === "object" ? file as TagFile : null;
}

let tags: Promise<TagFile | null> | undefined;
/** The tag file named by the site's scheme index, fetched once; null when it is missing (for example without the bank). */
export function loadQuestionTags(): Promise<TagFile | null> {
  const get = async (path: string) => {
    const r = await fetch(siteBase() + path, { headers: { Accept: "application/json" } });
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) { await r.body?.cancel(); return null; }
    return r.json() as Promise<unknown>;
  };
  tags ??= (async () => {
    const raw = await get(SCHEMES_PATH);
    const path = raw ? parseSchemeIndex(raw).questionTags : undefined;
    const file = path ? parseTagFile(await get(path)) : null;
    // A missing file (or a sign-in page in its place) is not remembered, so a later search asks again.
    if (!file) tags = undefined;
    return file;
  })().catch(() => { tags = undefined; return null; });
  return tags;
}
