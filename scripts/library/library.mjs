// The Resource library list (docs/content/RESOURCE-LIBRARY.md).
// The source list, library/library.json in the private bank repository, names each file by its path
// beside the list. Publishing turns it into the served list, which names each file by its SHA-256.
// Version 2: booklets only. A unit lists its planned lessons and any parts; a resource belongs to a
// version of its unit ("Main" unless named) and keeps every replaced version in its history.
// One-offs (Tim, 28 Nov): mock revision, follow-up sheets, silent starters and other non-unit material sit
// on each year's One-offs shelf with a class, the date used and who asked; no versions, no lesson codes.
import { createHash } from 'node:crypto';
import { readFileSync, lstatSync, realpathSync } from 'node:fs';
import { join, basename } from 'node:path';
import { hasDetails, lessonDetails, servedFields } from './details.mjs';

export const sourceSchema = 'mathsdock-library/2';
export const servedSchema = 'mathsdock-library-served/2';
export const types = ['unit-booklet', 'lesson-booklet', 'revision-lesson', 'one-off'];
export const oneOffShelf = 'ONEOFFS';
const shortText = /^[^\p{Cc}<>]{1,60}$/u;
const emailText = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
export const statuses = ['ready', 'waiting'];
// source: the lesson source a build wrote (JSON), so staff can open the booklet in the Booklet builder and edit it.
// board, board-answers: a silent starter run's screen copies, one card a page, which Present shows (starter runs only).
export const roles = ['pupil', 'answers', 'source', 'board', 'board-answers'];
const lessonCode = /^[A-Z]{1,3}\d+(\.\d+[a-z]?)?$/;
const versionName = /^[A-Za-z0-9][A-Za-z0-9 ()+&,'-]{0,39}$/;
const isDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '');
// No Word files from 8 December 2026 (Tim: Word output did not work and the booklet editor, Edit, replaces it).
// Older copies keep theirs: a few early booklets (SP7, 23 Nov) were delivered as Word only.
export const lastWordDay = '2026-12-07';
export const formats = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', json: 'application/json', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
const fileName = /^[a-z0-9][a-z0-9._-]{0,150}\.(pdf|docx|json|xlsx)$/;
const safePath = /^y(7|8|9|10|11|1\d\d)\/[A-Za-z0-9_-]+\/[a-z0-9][a-z0-9._-]{0,150}\.(pdf|docx|json|xlsx)$/;

/** Every problem with a source list, as sentences; empty when it is sound. */
export function checkLibrary(list, root) {
  const problems = [];
  if (list?.schema !== sourceSchema) return [`The list must start with "schema": "${sourceSchema}".`];
  if (!Array.isArray(list.years) || !list.years.length || !Array.isArray(list.resources)) return ['The list needs a "years" list and a "resources" list.'];
  const units = new Map();
  for (const year of list.years) {
    if (!Array.isArray(year.sections) || year.sections.some(s => !Array.isArray(s.units))) { problems.push(`Year ${year.year} needs sections, each with a units list.`); continue; }
    // GCSE Years 7 to 11 use their year; another course (Tim, 6 Dec 2026: ELC Entry 1 now, Core Maths and A level later)
    // has a key from 100 to 199, its own name and the qualification it is listed under. `pupils` (a year group) is
    // optional: ELC Entry 1 is year agnostic (Tim, 9 Dec 2026), so it carries none.
    const course = Number.isInteger(year.year) && year.year >= 100 && year.year <= 199;
    if (![7, 8, 9, 10, 11].includes(year.year) && !course) problems.push(`Year ${year.year} is not Year 7 to 11 or a course key from 100 to 199.`);
    if (course && !(shortText.test(year.name ?? '') && shortText.test(year.qualification ?? ''))) problems.push(`Course ${year.year} needs a name (ELC Entry 1) and a qualification (Entry Level).`);
    if (course && year.pupils !== undefined && !shortText.test(year.pupils)) problems.push(`Course ${year.year}: "pupils" is optional, but when given it must be short text such as Year 10.`);
    if (!course && ['name', 'qualification', 'pupils'].some(k => year[k] !== undefined)) problems.push(`Year ${year.year} is a GCSE year: only a course has a name, qualification or pupils.`);
    for (const section of year.sections) {
      if (!section.name) problems.push(`A Year ${year.year} section has no name.`);
      for (const unit of section.units) {
        if (!unit.code || !unit.title) problems.push(`A Year ${year.year} unit needs a code and a title.`);
        if (units.has(`${year.year}/${unit.code}`)) problems.push(`Year ${year.year} lists ${unit.code} twice.`);
        units.set(`${year.year}/${unit.code}`, unit);
        const at = `Year ${year.year} ${unit.code}`, codes = (unit.lessons ?? []).map(l => l.code);
        if (unit.lessons !== undefined && (!Array.isArray(unit.lessons) || unit.lessons.some(l => !lessonCode.test(l?.code ?? '') || !l.title?.trim()))) problems.push(`${at}: each planned lesson needs a code such as A7.03 and a title.`);
        if (new Set(codes).size !== codes.length) problems.push(`${at}: a planned lesson is listed twice.`);
        for (const part of unit.parts ?? []) {
          if (!part.name?.trim() || !codes.includes(part.from) || !codes.includes(part.to) || codes.indexOf(part.from) > codes.indexOf(part.to)) problems.push(`${at}: part ${part.name ?? '(no name)'} must run from one planned lesson to a later one.`);
        }
      }
    }
  }
  // School term dates (Tim, 2 Dec 2026), kept in the private bank so Noticeboard items count school days, not weekdays.
  if (list.terms !== undefined) {
    const day = /^\d{4}-\d{2}-\d{2}$/, ranges = v => Array.isArray(v) && v.every(r => Array.isArray(r) && r.length === 2 && r.every(d => day.test(d ?? '')) && r[0] <= r[1]);
    if (!ranges(list.terms?.open) || !list.terms.open.length || !ranges(list.terms?.closed ?? [])) problems.push('"terms" needs "open" (and optional "closed") lists of ["YYYY-MM-DD", "YYYY-MM-DD"] ranges.');
  }
  for (const year of list.years) if (year.now !== undefined && !units.has(`${year.year}/${year.now}`)) problems.push(`Year ${year.year}: the unit taught now, ${year.now}, is not listed.`);
  // Every planned lesson code in the scheme: a starter slot may only name one of these (never an invented code).
  const planned = new Set([...units.values()].flatMap(u => (Array.isArray(u.lessons) ? u.lessons : []).map(l => l?.code)));
  const ids = new Set();
  for (const r of list.resources ?? []) {
    const at = `Resource ${r.id ?? '(no id)'}`;
    if (!/^[a-z0-9-]+$/.test(r.id ?? '')) problems.push(`${at}: the id must be lower-case letters, digits and hyphens.`);
    if (ids.has(r.id)) problems.push(`${at}: the id is used twice.`);
    ids.add(r.id);
    if (!units.has(`${r.year}/${r.unit}`)) problems.push(`${at}: unit ${r.unit} is not listed for Year ${r.year}.`);
    if (!types.includes(r.type)) problems.push(`${at}: type must be one of ${types.join(', ')}.`);
    if (!statuses.includes(r.status)) problems.push(`${at}: status must be ready or waiting.`);
    if (!r.title?.trim()) problems.push(`${at}: it needs a title.`);
    if (!isDate(r.updated)) problems.push(`${at}: updated must be a date such as 2026-11-24.`);
    if (r.lesson !== undefined && !lessonCode.test(r.lesson)) problems.push(`${at}: lesson ${r.lesson} is not a code such as A7.03.`);
    if (r.version !== undefined && !versionName.test(r.version)) problems.push(`${at}: version ${r.version} must be a short name such as Foundation.`);
    if (r.part !== undefined && !(units.get(`${r.year}/${r.unit}`)?.parts ?? []).some(p => p.name === r.part)) problems.push(`${at}: part ${r.part} is not a part of ${r.unit}.`);
    if (r.note !== undefined && typeof r.note !== 'string') problems.push(`${at}: the note must be a sentence.`);
    if (r.type === 'one-off') checkOneOff(at, r, problems, planned);
    else if (r.unit === oneOffShelf || ['class', 'used', 'askedBy', 'owner', 'kept', 'starter', 'classes', 'topic', 'starters', 'slots'].some(k => r[k] !== undefined)) problems.push(`${at}: only a one-off sits on the ${oneOffShelf} shelf or has a class, used date, askedBy, owner, kept, starter, classes, topic, starters or slots.`);
    checkFiles(at, r, r.files, root, problems);
    if (r.type !== 'one-off') checkNoNewWord(at, r, problems);
    if (r.history !== undefined && !Array.isArray(r.history)) problems.push(`${at}: history must be a list.`);
    for (const old of Array.isArray(r.history) ? r.history : []) {
      if (!isDate(old.updated)) problems.push(`${at}: each earlier version needs an updated date.`);
      checkFiles(`${at}, version of ${old.updated}`, r, old.files, root, problems);
    }
    checkNumbers(at, r, problems);
  }
  const versions = new Set(list.resources.map(r => `${r.year}/${r.unit}/${r.version ?? 'Main'}/${r.type === 'unit-booklet' ? `unit/${r.part ?? ''}` : r.lesson ?? r.id}`));
  if (versions.size !== list.resources.length) problems.push('Two resources are the same booklet of the same unit, version and lesson (one lesson has one booklet).');
  return problems;
}

/**
 * Lesson version numbers (Tim, 1 December 2026): "number" is the printed v1, v2, v3. Every copy of a numbered
 * resource has one; the current copy's is the highest and none repeats, so a printed copy always finds its row.
 * "builder" ({ standard, tools }) records what built a copy; it stays in the source list; only its standard is served, as a lesson detail (details.mjs).
 */
function checkNumbers(at, r, problems) {
  const copies = [r, ...(Array.isArray(r.history) ? r.history : [])];
  for (const c of copies) {
    if (c.builder !== undefined && !(c.builder && /^\d+\.\d+\.\d+$/.test(c.builder.standard ?? '') && /^[0-9a-f]{7,40}$/.test(c.builder.tools ?? ''))) problems.push(`${at}: builder must be { "standard": "0.4.8", "tools": "<commit>" }.`);
  }
  if (copies.every(c => c.number === undefined)) return;
  if (r.type === 'one-off') { problems.push(`${at}: a one-off has no version number.`); return; }
  if (copies.some(c => !Number.isInteger(c.number) || c.number < 1 || c.number > 999)) { problems.push(`${at}: every copy needs a version number from 1 (v1), the current one and each earlier one.`); return; }
  const numbers = copies.map(c => c.number);
  if (new Set(numbers).size !== numbers.length) problems.push(`${at}: version number v${numbers.find((n, i) => numbers.indexOf(n) !== i)} is used twice.`);
  if (copies.slice(1).some(old => old.number >= r.number)) problems.push(`${at}: the current copy, v${r.number}, must have the highest version number.`);
}

/** A one-off: its shelf, a used date (unless kept), and no lesson, part or version. */
function checkOneOff(at, r, problems, planned = new Set()) {
  if (r.unit !== oneOffShelf) problems.push(`${at}: a one-off sits on the ${oneOffShelf} shelf.`);
  if (r.lesson !== undefined || r.part !== undefined || (r.version ?? 'Main') !== 'Main') problems.push(`${at}: a one-off has no lesson code, part or version.`);
  if (r.kept !== undefined && r.kept !== true) problems.push(`${at}: kept is true or left out.`);
  if (r.used !== undefined ? !isDate(r.used) : r.kept !== true) problems.push(`${at}: a one-off needs the date it is used, such as 2026-11-30 (a kept one may leave it out).`);
  if (r.class !== undefined && !shortText.test(r.class)) problems.push(`${at}: class must be a short name such as 9Y4.`);
  if (r.askedBy !== undefined && !shortText.test(r.askedBy)) problems.push(`${at}: askedBy must be a name such as Tim.`);
  if (r.owner !== undefined && !emailText.test(r.owner)) problems.push(`${at}: owner must be the lower-case school email of the person who asked.`);
  if (r.starter !== undefined && r.starter !== true) problems.push(`${at}: starter is true or left out.`);
  if (r.classes !== undefined && (!r.starter || !Array.isArray(r.classes) || !r.classes.length || r.classes.some(c => !/^[A-Z0-9]{1,12}$/.test(c)))) problems.push(`${at}: classes belong to a starter run and are short names such as 9X1 (capitals and digits).`);
  checkStarterRun(at, r, problems, planned);
}

/**
 * A starter run's name and tags (Tim, 2 Dec 2026): "topic" names it on the shelf, "starters" says which starter each
 * page of its PDF is (in order, 1 to 6), and "slots" gives each question slot's type and the planned lessons it draws on.
 */
function checkStarterRun(at, r, problems, planned) {
  if (['topic', 'starters', 'slots'].some(k => r[k] !== undefined) && r.starter !== true) { problems.push(`${at}: only a starter run has a topic, starters or slots.`); return; }
  if (r.topic !== undefined && !(typeof r.topic === 'string' && r.topic.trim() && r.topic.length <= 80)) problems.push(`${at}: topic must be a short name for the run, such as "Straight lines and factorising".`);
  if (r.starters !== undefined && !(Array.isArray(r.starters) && r.starters.length && r.starters.every((n, i) => Number.isInteger(n) && n >= 1 && n <= 6 && (i === 0 || n > r.starters[i - 1])))) problems.push(`${at}: starters lists the starter on each page in order, from 1 to 6, such as [4, 5, 6].`);
  if (r.slots === undefined) return;
  if (!Array.isArray(r.slots) || r.slots.length < 4 || r.slots.length > 6) { problems.push(`${at}: slots lists the run's 4 to 6 question slots.`); return; }
  r.slots.forEach((slot, i) => {
    const where = `${at}, slot ${i + 1}`;
    if (!(typeof slot?.name === 'string' && slot.name.trim() && slot.name.length <= 40)) problems.push(`${where}: needs the question type as its name (up to 40 characters).`);
    if (slot?.extension !== undefined && typeof slot.extension !== 'boolean') problems.push(`${where}: extension is true, false or left out.`);
    if (slot?.codes !== undefined && !(Array.isArray(slot.codes) && slot.codes.length <= 3 && slot.codes.every(c => lessonCode.test(c ?? '')))) { problems.push(`${where}: codes lists up to three lesson codes such as A7.03.`); return; }
    for (const code of slot?.codes ?? []) if (!planned.has(code)) problems.push(`${where}: ${code} is not a planned lesson in the scheme; use only codes the list plans.`);
  });
}

/** A booklet copy dated after lastWordDay lists no Word file: booklets are PDF (print) and source JSON (Edit) only. One-offs are not booklets and may still be Word. */
function checkNoNewWord(at, r, problems) {
  for (const c of [r, ...(Array.isArray(r.history) ? r.history : [])]) {
    if (isDate(c.updated) && c.updated > lastWordDay && (c.files ?? []).some(f => f?.format === 'docx')) problems.push(`${at}: the copy of ${c.updated} lists a Word file; from 8 December 2026 the library takes PDFs and the source JSON only.`);
  }
}

function checkFiles(at, r, files, root, problems) {
  if (!files?.length) problems.push(`${at}: it has no files.`);
  const seen = new Set();
  for (const f of files ?? []) {
    if (!roles.includes(f.role) || !(f.format in formats) || (f.role === 'source') !== (f.format === 'json')) { problems.push(`${at}: a file has role ${f.role} and format ${f.format}.`); continue; }
    if (seen.has(`${f.role}.${f.format}`)) problems.push(`${at}: two ${f.role} ${f.format} files.`);
    seen.add(`${f.role}.${f.format}`);
    if ((f.role === 'board' || f.role === 'board-answers') && (r.starter !== true || f.format !== 'pdf')) problems.push(`${at}: only a starter run has board copies, and they are PDFs.`);
    // A spreadsheet (Tim, 9 Dec 2026: the ELC record tracker) is a download for a one-off, never part of a booklet.
    if (f.format === 'xlsx' && (r.type !== 'one-off' || f.role !== 'pupil')) problems.push(`${at}: only a one-off has a spreadsheet, as its pupil copy.`);
    if (!safePath.test(f.path ?? '') || !f.path.endsWith(`.${f.format}`)) problems.push(`${at}: ${f.path} must look like y9/A7/name.${f.format} (lower-case file name).`);
    // A one-off's files stay wherever they were first filed in the year (STARTERS, MOCK), so none move.
    else if (!f.path.startsWith(r.type === 'one-off' ? `y${r.year}/` : `y${r.year}/${r.unit}/`)) problems.push(`${at}: ${f.path} must sit in y${r.year}/${r.type === 'one-off' ? '' : `${r.unit}/`}.`);
    else if (root && !regularFile(root, f.path)) problems.push(`${at}: files/${f.path} is missing or is not a plain file.`);
  }
}

/** True for a plain file inside <root>/files: no links out of the folder. */
function regularFile(root, path) {
  try {
    const base = realpathSync(join(root, 'files')), full = join(root, 'files', path);
    return lstatSync(full).isFile() && realpathSync(full).startsWith(base + '/');
  } catch { return false; }
}

/** The served list and the files to upload. */
export function servedLibrary(list, root, published = new Date().toISOString()) {
  const uploads = new Map();
  const serve = files => files.map(f => {
    if (!regularFile(root, f.path)) throw new Error(`Not a plain file: ${f.path}`);
    const path = join(root, 'files', f.path), data = readFileSync(path), name = basename(f.path);
    if (!fileName.test(name)) throw new Error(`Unsafe file name: ${name}`);
    const sha256 = createHash('sha256').update(data).digest('hex');
    const key = `library/files/${sha256}/${name}`;
    uploads.set(key, { key, path, bytes: data.length, sha256, md5: createHash('md5').update(data).digest('hex'), contentType: formats[f.format] });
    return { role: f.role, format: f.format, name, bytes: data.length, href: key.replace(/^library\//, 'library-data/') };
  });
  // The builder stays in the bank's source list (Tim asks Claude for lists); only its standard is served, as a detail.
  const unbuilt = ({ builder, ...copy }) => copy;
  // Lesson details (scripts/library/details.mjs): worked out here once from each lesson's source.
  const sourceOf = r => {
    const file = r.files.find(f => f.role === 'source');
    if (!file || !regularFile(root, file.path)) return undefined;
    try { return JSON.parse(readFileSync(join(root, 'files', file.path), 'utf8')); } catch { return undefined; }
  };
  const detailsOf = r => (hasDetails(r) ? { details: lessonDetails(r, sourceOf(r)) } : {});
  const resources = list.resources.map(r => ({ ...unbuilt(r), version: r.version ?? 'Main', files: serve(r.files), history: (r.history ?? []).map(old => ({ ...unbuilt(old), files: serve(old.files) })), ...detailsOf(r) }));
  return { list: { schema: servedSchema, published, years: list.years, resources, detailFields: servedFields(), ...(list.terms ? { terms: { open: list.terms.open, closed: list.terms.closed ?? [] } } : {}) }, uploads: [...uploads.values()] };
}
