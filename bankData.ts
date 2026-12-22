// Exam data lives in the private question bank, never in this public repository.
// public/bank/assets is the mathsdock-bank submodule; its data/ folder holds the catalogue and
// Pearson's performance data. The site still serves them at the same addresses (/bank/...).
export const BANK_DATA_FOLDER = "bank/assets/data";

/** Source file under public/ for each data file the site serves, keyed by its served path. */
export const BANK_DATA_FILES = Object.freeze({
  "bank/catalogue.json": `${BANK_DATA_FOLDER}/catalogue.json`,
  "bank/performance-parts.json": `${BANK_DATA_FOLDER}/performance-parts.json`,
} as const);

export const CATALOGUE_SOURCE = BANK_DATA_FILES["bank/catalogue.json"];

// Post-16 qualifications (A level Maths from Dec 2026; A level Further Maths later) each have their own catalogue in
// the bank, at data/post16/<qualification>/catalogue.json, made by scripts/bank/add-post16.py. The build and the
// release find them by listing that folder, so adding a qualification needs its data only, no code change. They are
// served under bank/post16/<qualification>/ (bankCatalogueSplit.ts), never in the GCSE catalogue, and are for school
// staff only: the site Worker refuses bank/post16/ to every guest (scripts/cloudflare/guest-access.mjs).
export const POST16_DATA_FOLDER = `${BANK_DATA_FOLDER}/post16`;
/** A qualification id as its folder is named: "alevel-maths", "alevel-further". */
export const QUALIFICATION_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** The source catalogue under public/ for a post-16 qualification. */
export function post16CatalogueSource(qualification: string): string {
  if (!QUALIFICATION_ID.test(qualification)) throw new Error(`"${qualification}" is not a qualification id.`);
  return `${POST16_DATA_FOLDER}/${qualification}/catalogue.json`;
}
