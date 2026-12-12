import { parseSchemeIndex, SCHEMES_PATH } from "../../bankSchemes";
import { siteBase } from "../site/routes";

// Shadow questions (docs/content/QUESTION-ENGINE.md "Shadow questions"): the private bank's schemes/shadow-families.json
// links an exam part (its question-tags.json key) to the question-engine family that makes the same kind of question,
// at the level nearest the exam part. The Question Bank offers "Shadow question" only on a question that has one.

export type ShadowLink = { family: string; level: number };
export interface ShadowFile { kind: "question-shadows"; parts: Record<string, ShadowLink> }

export function parseShadowFile(value: unknown): ShadowFile | null {
  const file = value as Partial<ShadowFile> | null;
  if (!file || file.kind !== "question-shadows" || !file.parts || typeof file.parts !== "object") return null;
  const parts: Record<string, ShadowLink> = {};
  for (const [key, link] of Object.entries(file.parts)) {
    if (key.includes("#") && link && typeof link.family === "string" && Number.isInteger(link.level) && link.level > 0) parts[key] = { family: link.family, level: link.level };
  }
  return { kind: "question-shadows", parts };
}

let shadows: Promise<ShadowFile | null> | undefined;
/** The shadow file named by the site's scheme index, fetched once; null when it is missing (for example without the bank). */
export function loadShadows(): Promise<ShadowFile | null> {
  const get = async (path: string) => {
    const r = await fetch(siteBase() + path, { headers: { Accept: "application/json" } });
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) { await r.body?.cancel(); return null; }
    return r.json() as Promise<unknown>;
  };
  shadows ??= (async () => {
    const raw = await get(SCHEMES_PATH);
    const path = raw ? parseSchemeIndex(raw).shadows : undefined;
    const file = path ? parseShadowFile(await get(path)) : null;
    // A missing file (or a sign-in page in its place) is not remembered, so a later visit asks again.
    if (!file) shadows = undefined;
    return file;
  })().catch(() => { shadows = undefined; return null; });
  return shadows;
}

/**
 * The family link for a question: a matched part's (from a topic search) when one has a link, else the question's
 * first linked part in paper order. Part labels are the catalogue's ("17a"); a key can join labels with "+".
 */
export function shadowFor(file: ShadowFile | null | undefined, questionId: string, partLabels: readonly string[], matched: readonly string[] = []): ShadowLink | null {
  if (!file) return null;
  const links = Object.entries(file.parts).filter(([key]) => key.slice(0, key.indexOf("#")) === questionId)
    .map(([key, link]) => ({ labels: key.slice(key.indexOf("#") + 1).split("+"), link }));
  if (!links.length) return null;
  const order = (labels: string[]) => Math.min(...labels.map((l) => { const i = partLabels.indexOf(l); return i < 0 ? Infinity : i; }));
  links.sort((a, b) => order(a.labels) - order(b.labels));
  return (links.find((x) => x.labels.some((l) => matched.includes(l))) ?? links[0]).link;
}
