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
