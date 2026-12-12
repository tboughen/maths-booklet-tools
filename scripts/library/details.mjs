// Lesson details in the Resource library (Tim, 8 and 9 December 2026: design B + C). Publishing reads each
// lesson's source once and serves the answers beside it, so the page never opens a lesson file to show them.
// The list below is the only place a detail is defined: add one line here and the info card on each lesson
// row and the editors' Details grid both show it, with no change to the page and no website release.
//
// key: the name in each resource's `details`. label: what staff read (short: the Details grid heading, if shorter). audience: "everyone" (the info card) or
// "editors" (the card's Build part and the Details grid only). kind tells the page how to word a value:
//   date   "2026-11-22"      shown as a day
//   count  0, 1, 2…          a number, "None" for 0
//   ready  0, 1, 2…          "Ready (3 skills)", "Not yet" for 0
//   yesno  true / false      "Yes" / "No"
//   text   "0.4.11"          as it is
// flag: true marks a zero or No in amber, for details every new lesson should have (a Model board, one misconception
// note a stage); a New step or NCETM link is optional, so its absence is plain. The standard is amber when older than
// the newest any lesson was built to.
// read(source, resource) gives the value, or undefined when it is not recorded (older lessons: the page says
// "Not recorded", never a guess). source is the parsed lesson source JSON, or undefined without one.

const lessonsOf = source => source?.booklet?.document?.lessons ?? [];
const sectionsOf = source => lessonsOf(source).flatMap(lesson => (Array.isArray(lesson?.sections) ? lesson.sections : []));
const cardsOf = source => sectionsOf(source).flatMap(section => (Array.isArray(section?.cards) ? section.cards : []));
// A source counts only when it holds the booklet's lessons: anything else is "not recorded", never zeros.
const withSource = read => (source, r) => (Array.isArray(source?.booklet?.document?.lessons) ? read(source, r) : undefined);

export const detailFields = [
  // The day the first copy of this lesson was made: the oldest date among the copy and every earlier one. The row and
  // the card's "This version" give the current copy's date (Tim, 9 Dec 2026: two bare "made" dates read as a clash).
  { key: 'made', label: 'First version', audience: 'everyone', kind: 'date', read: (_, r) => [r.updated, ...(r.history ?? []).map(old => old.updated)].filter(Boolean).sort()[0] },
  // Stages begin with a "Stage 1", "Stage 2"… banner (N11, N37). The Challenge is not a stage.
  { key: 'stages', label: 'Stages', audience: 'everyone', kind: 'count', read: withSource(source => sectionsOf(source).filter(s => /^Stage\s*\d/i.test(s?.startBanner ?? '')).length) },
  // A Model board is one launch for each skill (the lesson source's `launches`, shown by Present's Model button). The
  // whiteboards-only launches on every other engine question (12 Dec 2026) have no Model, so they are not counted.
  { key: 'model', label: 'Model board', short: 'Model', audience: 'everyone', kind: 'ready', flag: true, read: withSource(source => (Array.isArray(source.launches) ? source.launches.filter(l => l?.whiteboards !== true).length : 0)) },
  // N38: a New step worked example inside a long stage 2.
  { key: 'newStep', label: 'New step', audience: 'everyone', kind: 'yesno', read: withSource(source => cardsOf(source).some(card => card?.newStep === true)) },
  // N42: the booklet standard the copy was built to, from the library entry's builder (lessons built since 1 December).
  { key: 'standard', label: 'Booklet standard', short: 'Standard', audience: 'editors', kind: 'text', read: (_, r) => (typeof r.builder?.standard === 'string' ? r.builder.standard : undefined) },
  { key: 'didYouKnow', label: 'Did you know', audience: 'editors', kind: 'yesno', read: withSource(source => lessonsOf(source).some(lesson => !!lesson?.didYouKnow?.trim?.())) },
  // N34: misconception notes (one a stage) and NCETM links, both printed in the answers copy only.
  { key: 'misconceptions', label: 'Misconception notes', short: 'Misconceptions', audience: 'editors', kind: 'count', flag: true, read: withSource(source => sectionsOf(source).filter(s => s?.misconception).length) },
  { key: 'ncetm', label: 'NCETM links', audience: 'editors', kind: 'count', read: withSource(source => sectionsOf(source).reduce((n, s) => n + (Array.isArray(s?.ncetm) ? s.ncetm.length : s?.ncetm ? 1 : 0), 0)) },
];

/** The fields as the page receives them: everything but the reader. */
export const servedFields = () => detailFields.map(({ read, ...field }) => field);

/** Only lesson booklets and revision lessons have details; unit booklets and one-offs do not. */
export const hasDetails = r => r.type === 'lesson-booklet' || r.type === 'revision-lesson';

/** A resource's details, given its parsed lesson source (or undefined). Undefined values are left out. */
export function lessonDetails(r, source) {
  const details = {};
  for (const field of detailFields) {
    let value;
    try { value = field.read(source, r); } catch { value = undefined; }
    if (value !== undefined && value !== null) details[field.key] = value;
  }
  return details;
}
