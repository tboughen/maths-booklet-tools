/**
 * A Sparx or scheme code as typed, without spaces and in capitals. Kept apart from `model.ts` so the homepage
 * search can use it without loading the question bank's exam-performance data (about 260 KB).
 */
export const normalizeCode = (code: string) => code.replace(/\s/g, "").toUpperCase();
