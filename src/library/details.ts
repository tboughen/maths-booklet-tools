/**
 * Lesson details (Tim, 8 and 9 December 2026, design B + C): what a lesson booklet has, worked out at publish from
 * its lesson source (scripts/library/details.mjs) and served with the fields that name it. Everyone sees the
 * "everyone" details on a lesson's info card; editors also see the Build part and the unit's Details grid.
 * A detail the list does not record says "Not recorded": nothing is guessed.
 */
import type { DetailField, Library, Resource } from "./model";
import { day } from "./notices";
import { versionTag } from "./model";

/** missing: something the lesson lacks (amber). unknown: the list does not record it for this copy (grey, never a fault). */
export type Fact = { label: string; text: string; missing: boolean; unknown?: boolean; key?: string };

/** The words for one detail's value, and whether it marks something missing (amber in the grid). */
export function detailText(field: DetailField, value: string | number | boolean | undefined, newest?: string): Fact {
  const fact = (text: string, missing: boolean): Fact => ({ key: field.key, label: field.label, text, missing });
  if (value === undefined || value === null || value === "") return { key: field.key, label: field.label, text: "Not recorded", missing: false, unknown: true };
  switch (field.kind) {
    case "date": return fact(typeof value === "string" ? day(value) : String(value), false);
    case "count": return Number(value) > 0 ? fact(String(value), false) : fact("None", !!field.flag);
    case "ready": {
      const n = Number(value);
      return n > 0 ? fact(`Ready (${n} skill${n === 1 ? "" : "s"})`, false) : fact("Not yet", !!field.flag);
    }
    case "yesno": return value === true ? fact("Yes", false) : fact("No", !!field.flag);
    default: {
      const text = String(value);
      // A standard number older than the newest any lesson was built to is worth an editor's look.
      return fact(text, field.key === "standard" && !!newest && compareVersions(text, newest) < 0);
    }
  }
}

/** 0.4.9 before 0.4.11. */
export function compareVersions(a: string, b: string) {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

/** The newest booklet standard any lesson in the list was built to. */
export function newestStandard(list: Library) {
  let newest: string | undefined;
  for (const r of list.resources) {
    const s = r.details?.standard;
    if (typeof s === "string" && (!newest || compareVersions(s, newest) > 0)) newest = s;
  }
  return newest;
}

export const fieldsFor = (list: Library, audience: DetailField["audience"]) => (list.detailFields ?? []).filter((f) => f.audience === audience);

/** The info card: the copy's own line, then every "everyone" detail; editors also get the Build part. */
export function cardFacts(list: Library, r: Resource, editor: boolean): { facts: Fact[]; build: Fact[] } {
  const newest = newestStandard(list);
  // The current copy's date, as the row's "made" says it (Tim, 9 Dec 2026), beside the first version's.
  const current: Fact = { key: "current", label: versionTag(r) ? `This version (${versionTag(r)})` : "This version", text: day(r.updated), missing: false };
  const facts = [current, ...fieldsFor(list, "everyone").map((f) => detailText(f, r.details?.[f.key], newest))];
  // The first version reads best before this one. Lists published before 9 Dec call it "Made".
  const made = facts.findIndex((f) => f.key === "made");
  if (made > 0) facts[made] = { ...facts[made], label: "First version" };
  if (made > 0) facts.unshift(...facts.splice(made, 1));
  const build = editor ? fieldsFor(list, "editors").map((f) => detailText(f, r.details?.[f.key], newest)) : [];
  return { facts, build };
}

/** The Model pill on a lesson row: only where a Model board is ready. */
export const modelReady = (r: Resource) => Number(r.details?.model) > 0;
