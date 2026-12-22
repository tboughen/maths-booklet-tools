/** What teachers write for the unknown in a ratio table (NUM-13): a pupil space with no answer. */
export const PUPIL_MARKS = ["?", "_", "□", "…", "..."];
export const isPupilMark = (text: string) => PUPIL_MARKS.includes(text.trim());
