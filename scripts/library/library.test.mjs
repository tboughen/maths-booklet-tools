import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkLibrary, servedLibrary, sourceSchema, servedSchema } from './library.mjs';
import { libraryFileKey } from '../cloudflare/site-worker.mjs';

function sample() {
  const root = mkdtempSync(join(tmpdir(), 'library-'));
  mkdirSync(join(root, 'files', 'y9', 'A7'), { recursive: true });
  writeFileSync(join(root, 'files', 'y9', 'A7', 'y9-a7-03-lesson-booklet_pupil.pdf'), '%PDF pupil');
  writeFileSync(join(root, 'files', 'y9', 'A7', 'y9-a7-03-lesson-booklet_answers.pdf'), '%PDF answers');
  const list = {
    schema: sourceSchema,
    years: [{ year: 9, sections: [{ name: 'Spring term', units: [{ code: 'A7', title: 'Straight-line graphs', lessons: [{ code: 'A7.01', title: 'Plot' }, { code: 'A7.02', title: 'Read' }, { code: 'A7.03', title: 'Gradient' }], parts: [{ name: 'Part 1', from: 'A7.01', to: 'A7.02' }, { name: 'Part 2', from: 'A7.03', to: 'A7.03' }] }] }], now: 'A7' }],
    resources: [{ id: 'y9-a7-03-lesson-booklet', year: 9, unit: 'A7', lesson: 'A7.03', title: 'Gradient', type: 'lesson-booklet', status: 'waiting', updated: '2026-11-22',
      files: [{ role: 'pupil', format: 'pdf', path: 'y9/A7/y9-a7-03-lesson-booklet_pupil.pdf' }, { role: 'answers', format: 'pdf', path: 'y9/A7/y9-a7-03-lesson-booklet_answers.pdf' }] }],
  };
  return { root, list };
}

test('a sound list has no problems and is served by SHA-256', () => {
  const { root, list } = sample();
  assert.deepEqual(checkLibrary(list, root), []);
  const { list: served, uploads } = servedLibrary(list, root, '2026-11-24T12:00:00Z');
  assert.equal(served.schema, servedSchema);
  assert.equal(uploads.length, 2);
  const file = served.resources[0].files[0];
  assert.equal(file.name, 'y9-a7-03-lesson-booklet_pupil.pdf');
  assert.match(file.href, /^library-data\/files\/[a-f0-9]{64}\/y9-a7-03-lesson-booklet_pupil\.pdf$/);
  assert.equal(served.resources[0].version, 'Main');
  assert.deepEqual(served.resources[0].history, []);
  // The Worker serves exactly the keys publishing writes.
  for (const u of uploads) assert.ok(libraryFileKey.test(u.key), u.key);
});

test('problems are named in sentences', () => {
  const { root, list } = sample();
  const r = list.resources[0];
  list.resources.push({ ...r, unit: 'A99', type: 'poster', status: 'done', updated: '24 Nov', files: [{ role: 'pupil', format: 'pdf', path: '../secret.pdf' }, { role: 'pupil', format: 'pdf', path: 'y9/A7/missing.pdf' }] });
  const problems = checkLibrary(list, root).join('\n');
  for (const words of ['used twice', 'unit A99 is not listed', 'type must be', 'status must be', 'updated must be a date', '../secret.pdf must look like', 'two pupil pdf files'])
    assert.match(problems, new RegExp(words.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')), words);
  assert.match(checkLibrary({ schema: 'other' }).join(), /must start with/);
  assert.match(checkLibrary({ schema: sourceSchema, resources: [] }).join(), /needs a "years" list/);
});

test('a file must sit in its own year and unit folder and be a plain file, not a link', () => {
  const { root, list } = sample();
  symlinkSync('/etc/hostname', join(root, 'files', 'y9', 'A7', 'link.pdf'));
  list.resources[0].files[0].path = 'y9/A7/link.pdf';
  list.resources[0].files[1].path = 'y8/A7/y9-a7-03-lesson-booklet_answers.pdf';
  const problems = checkLibrary(list, root).join('\n');
  assert.match(problems, /link\.pdf is missing or is not a plain file/);
  assert.match(problems, /must sit in y9\/A7\//);
  list.resources[0].files[1].path = 'y9/A7/missing.pdf';
  assert.match(checkLibrary(list, root).join(), /missing\.pdf is missing/);
});

test('versions, parts and history are checked, and earlier versions are served too', () => {
  const { root, list } = sample();
  const r = list.resources[0];
  writeFileSync(join(root, 'files', 'y9', 'A7', 'y9-a7-03-v1_pupil.pdf'), '%PDF old');
  r.history = [{ updated: '2026-11-18', note: 'First booklet version', files: [{ role: 'pupil', format: 'pdf', path: 'y9/A7/y9-a7-03-v1_pupil.pdf' }] }];
  list.resources.push({ ...r, id: 'y9-a7-03-foundation', version: 'Foundation', history: undefined });
  assert.deepEqual(checkLibrary(list, root), []);
  const { list: served, uploads } = servedLibrary(list, root, '2026-11-24T12:00:00Z');
  assert.equal(uploads.length, 3);
  assert.match(served.resources[0].history[0].files[0].href, /y9-a7-03-v1_pupil\.pdf$/);
  list.resources.push({ ...r, id: 'y9-a7-03-again' });
  list.resources[1].version = 'Far too long a version name for a little tab';
  list.resources[0].part = 'Part 9';
  r.history[0].updated = 'yesterday';
  list.years[0].now = 'A9';
  list.years[0].sections[0].units[0].parts.push({ name: 'Part 3', from: 'A7.03', to: 'A7.01' });
  const problems = checkLibrary(list, root).join('\n');
  for (const words of ['same booklet of the same unit', 'must be a short name', 'part Part 9 is not a part', 'needs an updated date', 'A9, is not listed', 'part Part 3 must run'])
    assert.match(problems, new RegExp(words.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')), words);
});

test('version numbers: every copy numbered, the current highest, none repeated; the builder is kept but never served', () => {
  const { root, list } = sample();
  const r = list.resources[0];
  const files = r.files;
  Object.assign(r, { number: 3, builder: { standard: '0.4.8', tools: '2245c14' }, history: [{ updated: '2026-11-21', number: 2, files, builder: { standard: '0.4.8', tools: 'abcdef1' } }, { updated: '2026-11-20', number: 1, files }] });
  assert.deepEqual(checkLibrary(list, root), []);
  const served = servedLibrary(list, root).list.resources[0];
  assert.equal(served.number, 3);
  assert.deepEqual(served.history.map(h => h.number), [2, 1]);
  assert.equal(JSON.stringify(served).includes('builder'), false);
  r.history[1].number = 2;
  assert.match(checkLibrary(list, root).join(), /v2 is used twice/);
  r.history[1].number = 4;
  assert.match(checkLibrary(list, root).join(), /must have the highest version number/);
  delete r.history[1].number;
  assert.match(checkLibrary(list, root).join(), /every copy needs a version number/);
  r.history[1].number = 1.5;
  assert.match(checkLibrary(list, root).join(), /every copy needs a version number/);
  r.history[1].number = 1;
  r.builder = { standard: 'new', tools: 'main' };
  assert.match(checkLibrary(list, root).join(), /builder must be/);
});

test('a one-off sits on the One-offs shelf with a used date, its files anywhere in its year', () => {
  const { root, list } = sample();
  list.years[0].sections.push({ name: 'Also for Year 9', units: [{ code: 'ONEOFFS', title: 'One-offs' }] });
  const oneOff = { id: 'y9-mock-p1', year: 9, unit: 'ONEOFFS', type: 'one-off', title: 'Mock revision', class: '9Y4', used: '2026-11-30', askedBy: 'Tim', owner: 'tim@school.example', status: 'waiting', updated: '2026-11-28',
    files: [{ role: 'pupil', format: 'pdf', path: 'y9/A7/y9-a7-03-lesson-booklet_pupil.pdf' }] };
  list.resources.push(oneOff);
  assert.deepEqual(checkLibrary(list, root), []);
  const { used, ...noDate } = oneOff;
  assert.equal(used, '2026-11-30');
  list.resources[1] = { ...noDate };
  assert.match(checkLibrary(list, root).join(' '), /needs the date it is used/);
  list.resources[1] = { ...noDate, kept: true };
  assert.deepEqual(checkLibrary(list, root), []);
  list.resources[1] = { ...oneOff, lesson: 'A7.03', owner: 'Tim' };
  assert.match(checkLibrary(list, root).join(' '), /no lesson code.*owner must be/);
  list.resources[1] = { ...oneOff, type: 'revision-lesson' };
  assert.match(checkLibrary(list, root).join(' '), /only a one-off sits on the ONEOFFS shelf/);
  list.resources[1] = { ...oneOff, unit: 'A7' };
  assert.match(checkLibrary(list, root).join(' '), /a one-off sits on the ONEOFFS shelf/);
});

test('a booklet may carry its lesson source (JSON) so staff can edit it on the site; only the source role is JSON', () => {
  const { root, list } = sample();
  writeFileSync(join(root, 'files', 'y9', 'A7', 'y9-a7-03-lesson-booklet_source.json'), '{"booklet":{}}');
  list.resources[0].files.push({ role: 'source', format: 'json', path: 'y9/A7/y9-a7-03-lesson-booklet_source.json' });
  assert.deepEqual(checkLibrary(list, root), []);
  const { list: served, uploads } = servedLibrary(list, root, '2026-11-28T12:00:00Z');
  const source = served.resources[0].files.find(f => f.role === 'source');
  assert.match(source.href, /^library-data\/files\/[a-f0-9]{64}\/y9-a7-03-lesson-booklet_source\.json$/);
  assert.equal(uploads.find(u => u.key.endsWith('.json')).contentType, 'application/json');
  for (const u of uploads) assert.ok(libraryFileKey.test(u.key), u.key);
  list.resources[0].files.push({ role: 'pupil', format: 'json', path: 'y9/A7/y9-a7-03-lesson-booklet_source.json' });
  assert.match(checkLibrary(list, root).join(), /role pupil and format json/);
});

test('a silent starter run may carry board copies (one card a page) and the classes it is for; nothing else may', () => {
  const { root, list } = sample();
  list.years[0].sections.push({ name: 'Also for Year 9', units: [{ code: 'ONEOFFS', title: 'One-offs' }] });
  const run = { id: 'y9-run-2-silent-starters', year: 9, unit: 'ONEOFFS', type: 'one-off', title: 'Run 2 silent starters', kept: true, starter: true, classes: ['9X1'], status: 'waiting', updated: '2026-11-29',
    files: [{ role: 'pupil', format: 'pdf', path: 'y9/A7/y9-a7-03-lesson-booklet_pupil.pdf' }, { role: 'board', format: 'pdf', path: 'y9/A7/y9-a7-03-lesson-booklet_answers.pdf' }] };
  list.resources.push(run);
  assert.deepEqual(checkLibrary(list, root), []);
  list.resources[1] = { ...run, classes: ['9 x'] };
  assert.match(checkLibrary(list, root).join(' '), /classes belong to a starter run/);
  list.resources[1] = { ...run, starter: undefined, classes: undefined };
  assert.match(checkLibrary(list, root).join(' '), /only a starter run has board copies/);
  list.resources[1] = run;
  list.resources[0] = { ...list.resources[0], starter: true };
  assert.match(checkLibrary(list, root).join(' '), /only a one-off sits on the ONEOFFS shelf or has/);
});

test('a starter run may have a topic, its starter numbers and tagged slots, using only planned lesson codes', () => {
  const { root, list } = sample();
  list.years[0].sections.push({ name: 'Also for Year 9', units: [{ code: 'ONEOFFS', title: 'One-offs' }] });
  const run = { id: 'y9-run-3-silent-starters', year: 9, unit: 'ONEOFFS', type: 'one-off', title: 'Run 3 silent starters', kept: true, starter: true, status: 'waiting', updated: '2026-11-30',
    topic: 'Straight lines', starters: [4, 5, 6], slots: [{ name: 'Gradient up', codes: ['A7.03'] }, { name: 'Plot', codes: ['A7.01'] }, { name: 'Multiply fractions' }, { name: 'Read', codes: ['A7.02'], extension: true }],
    files: [{ role: 'pupil', format: 'pdf', path: 'y9/A7/y9-a7-03-lesson-booklet_pupil.pdf' }] };
  list.resources.push(run);
  assert.deepEqual(checkLibrary(list, root), []);
  list.resources[1] = { ...run, slots: [...run.slots.slice(0, 3), { name: 'Invented', codes: ['A7.99'] }] };
  assert.match(checkLibrary(list, root).join(' '), /A7\.99 is not a planned lesson/);
  list.resources[1] = { ...run, starters: [5, 4] };
  assert.match(checkLibrary(list, root).join(' '), /starters lists the starter on each page in order/);
  list.resources[1] = { ...run, slots: run.slots.slice(0, 2) };
  assert.match(checkLibrary(list, root).join(' '), /4 to 6 question slots/);
  list.resources[1] = { ...run, starter: undefined };
  assert.match(checkLibrary(list, root).join(' '), /only a starter run has a topic/);
});

test('a starter run board copy keeps the top card of each A4 sheet', async () => {
  const { PDFDocument } = await import('pdf-lib');
  const { starterBoard } = await import('./starter-board.mjs');
  const doc = await PDFDocument.create();
  doc.addPage([595.28, 841.89]); doc.addPage([595.28, 841.89]);
  const board = await PDFDocument.load(await starterBoard(await doc.save()));
  assert.equal(board.getPageCount(), 2);
  const box = board.getPage(0).getMediaBox();
  assert.deepEqual([Math.round(box.y), Math.round(box.width), Math.round(box.height)], [423, 595, 419]);
  const landscape = await PDFDocument.create(); landscape.addPage([841.89, 595.28]);
  await assert.rejects(starterBoard(await landscape.save()), /landscape already/);
});

test('optional school term dates are checked and served for counting school days', () => {
  const { root, list } = sample();
  assert.equal('terms' in servedLibrary(list, root).list, false);
  list.terms = { open: [['2026-09-08', '2026-12-18']], closed: [['2026-10-23', '2026-10-30']] };
  assert.deepEqual(checkLibrary(list, root), []);
  assert.deepEqual(servedLibrary(list, root).list.terms, list.terms);
  delete list.terms.closed;
  assert.deepEqual(servedLibrary(list, root).list.terms, { open: [['2026-09-08', '2026-12-18']], closed: [] });
  for (const terms of [{ open: [] }, { open: [['2026-12-18', '2026-09-08']] }, { open: [['8 Sep', '2026-12-18']] }, { open: [['2026-09-08', '2026-12-18']], closed: 'x' }, []])
    assert.match(checkLibrary({ ...list, terms }, root).join(), /"terms" needs/);
});

test('a course outside GCSE has a key from 100, a name and a qualification; pupils is optional (Tim, 6 and 9 Dec 2026)', () => {
  const { root, list } = sample();
  mkdirSync(join(root, 'files', 'y101', 'ELC4'), { recursive: true });
  writeFileSync(join(root, 'files', 'y101', 'ELC4', 'elc4-01_pupil.pdf'), '%PDF pupil');
  list.years.push({ year: 101, name: 'ELC Entry 1', qualification: 'Entry Level', pupils: 'Year 10', sections: [{ name: 'Booklets', units: [{ code: 'ELC4', title: 'Money', lessons: [{ code: 'ELC4.01', title: 'Recognise coins and notes' }] }] }] });
  list.resources.push({ id: 'elc4-01', year: 101, unit: 'ELC4', lesson: 'ELC4.01', title: 'Recognise coins and notes', type: 'lesson-booklet', status: 'waiting', updated: '2026-12-06', files: [{ role: 'pupil', format: 'pdf', path: 'y101/ELC4/elc4-01_pupil.pdf' }] });
  assert.deepEqual(checkLibrary(list, root), []);
  assert.equal(servedLibrary(list, root, '2026-12-06T12:00:00Z').list.years[1].name, 'ELC Entry 1');
  const noName = structuredClone(list); delete noName.years[1].name;
  assert.match(checkLibrary(noName, root).join('\n'), /Course 101 needs a name/);
  const anyYear = structuredClone(list); delete anyYear.years[1].pupils;
  assert.deepEqual(checkLibrary(anyYear, root), []);
  const badPupils = structuredClone(list); badPupils.years[1].pupils = '';
  assert.match(checkLibrary(badPupils, root).join('\n'), /"pupils" is optional/);
  const gcseNamed = structuredClone(list); gcseNamed.years[0].name = 'Year nine';
  assert.match(checkLibrary(gcseNamed, root).join('\n'), /Year 9 is a GCSE year/);
  const odd = structuredClone(list); odd.years[1].year = 12; odd.resources[1].year = 12;
  assert.match(checkLibrary(odd, root).join('\n'), /Year 12 is not Year 7 to 11 or a course key/);
});

test('no Word files from 8 December 2026 (Tim): older copies keep theirs, new copies are PDF and source JSON only', () => {
  const { root, list } = sample();
  writeFileSync(join(root, 'files', 'y9', 'A7', 'old_pupil.docx'), 'PK word');
  const r = list.resources[0];
  r.history = [{ updated: '2026-11-20', files: [...r.files, { role: 'pupil', format: 'docx', path: 'y9/A7/old_pupil.docx' }] }];
  assert.deepEqual(checkLibrary(list, root), []);
  r.updated = '2026-12-08';
  r.files = [...r.files, { role: 'pupil', format: 'docx', path: 'y9/A7/old_pupil.docx' }];
  assert.deepEqual(checkLibrary(list, root), ['Resource y9-a7-03-lesson-booklet: the copy of 2026-12-08 lists a Word file; from 8 December 2026 the library takes PDFs and the source JSON only.']);
});

test('a one-off is not a booklet, so the no-Word rule does not apply to it', () => {
  const { root, list } = sample();
  mkdirSync(join(root, 'files', 'y9', 'ONEOFFS'), { recursive: true });
  list.years[0].sections[0].units.push({ code: 'ONEOFFS', title: 'One-offs' });
  writeFileSync(join(root, 'files', 'y9', 'ONEOFFS', 'sheet_pupil.docx'), 'PK word');
  list.resources.push({ id: 'y9-sheet', year: 9, unit: 'ONEOFFS', title: 'Sheet', type: 'one-off', status: 'waiting', updated: '2026-12-09', used: '2026-12-10',
    files: [{ role: 'pupil', format: 'docx', path: 'y9/ONEOFFS/sheet_pupil.docx' }] });
  assert.deepEqual(checkLibrary(list, root), []);
});

test('a one-off may carry a spreadsheet to download; a booklet may not (Tim, 9 Dec 2026)', () => {
  const { root, list } = sample();
  mkdirSync(join(root, 'files', 'y9', 'ONEOFFS'), { recursive: true });
  list.years[0].sections[0].units.push({ code: 'ONEOFFS', title: 'One-offs' });
  writeFileSync(join(root, 'files', 'y9', 'ONEOFFS', 'tracker_pupil.pdf'), '%PDF');
  writeFileSync(join(root, 'files', 'y9', 'ONEOFFS', 'tracker_pupil.xlsx'), 'PK sheet');
  list.resources.push({ id: 'y9-tracker', year: 9, unit: 'ONEOFFS', title: 'Tracker', type: 'one-off', status: 'waiting', updated: '2026-12-09', kept: true,
    files: [{ role: 'pupil', format: 'pdf', path: 'y9/ONEOFFS/tracker_pupil.pdf' }, { role: 'pupil', format: 'xlsx', path: 'y9/ONEOFFS/tracker_pupil.xlsx' }] });
  assert.deepEqual(checkLibrary(list, root), []);
  const served = servedLibrary(list, root).list.resources.find(r => r.id === 'y9-tracker');
  assert.equal(served.files[1].format, 'xlsx');
  writeFileSync(join(root, 'files', 'y9', 'A7', 'sheet_answers.xlsx'), 'PK sheet');
  list.resources[0].files.push({ role: 'answers', format: 'xlsx', path: 'y9/A7/sheet_answers.xlsx' });
  assert.ok(checkLibrary(list, root).some(p => p.includes('only a one-off has a spreadsheet')));
});

test('lesson details are read once from each lesson source and served with the fields that name them (Tim, 9 Dec 2026)', () => {
  const { root, list } = sample();
  const section = (extra) => ({ kind: 'practice', title: '', cards: [], ...extra });
  const source = { launches: [{}, {}, {}], booklet: { document: { lessons: [{ didYouKnow: 'A fact.', sections: [
    section({ startBanner: 'Stage 1', misconception: { watch: 'x' }, ncetm: [1, 2] }), section({ cards: [{ newStep: true }] }), section({ startBanner: 'Stage 2', misconception: { watch: 'y' }, ncetm: [3] }), section({ title: 'Challenge' }),
  ] }] } } };
  writeFileSync(join(root, 'files', 'y9', 'A7', 'y9-a7-03-lesson-booklet_source.json'), JSON.stringify(source));
  const r = list.resources[0];
  r.files.push({ role: 'source', format: 'json', path: 'y9/A7/y9-a7-03-lesson-booklet_source.json' });
  r.number = 2; r.builder = { standard: '0.4.11', tools: 'ed18f40' };
  r.history = [{ updated: '2026-11-20', number: 1, files: [r.files[0]] }];
  assert.deepEqual(checkLibrary(list, root), []);
  const served = servedLibrary(list, root, '2026-12-09T06:00:00Z').list;
  assert.deepEqual(served.resources[0].details, { made: '2026-11-20', stages: 2, model: 3, newStep: true, standard: '0.4.11', didYouKnow: true, misconceptions: 2, ncetm: 3 });
  assert.equal('builder' in served.resources[0], false);
  assert.deepEqual(served.detailFields.map(f => f.key), ['made', 'stages', 'model', 'newStep', 'standard', 'didYouKnow', 'misconceptions', 'ncetm']);
  assert.ok(served.detailFields.every(f => f.label && ['everyone', 'editors'].includes(f.audience) && !('read' in f)));
  // Without a source only what the library entry records is served: nothing is guessed.
  r.files.pop(); delete r.builder; r.history = [];
  assert.deepEqual(servedLibrary(list, root).list.resources[0].details, { made: '2026-11-22' });
  // A source without the booklet's lessons is not recorded, never zeros.
  writeFileSync(join(root, 'files', 'y9', 'A7', 'y9-a7-03-lesson-booklet_source.json'), '{}');
  r.files.push({ role: 'source', format: 'json', path: 'y9/A7/y9-a7-03-lesson-booklet_source.json' });
  assert.deepEqual(servedLibrary(list, root).list.resources[0].details, { made: '2026-11-22' });
  r.files.pop();
  // An unreadable source counts as none.
  writeFileSync(join(root, 'files', 'y9', 'A7', 'y9-a7-03-lesson-booklet_source.json'), '{not json');
  r.files.push({ role: 'source', format: 'json', path: 'y9/A7/y9-a7-03-lesson-booklet_source.json' });
  assert.deepEqual(servedLibrary(list, root).list.resources[0].details, { made: '2026-11-22' });
});
