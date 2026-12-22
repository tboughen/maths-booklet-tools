# Question cuts (November 2026 recut)

Every bank question is served from the November 2026 recut of the original Edexcel papers, in the
private bank folder `cuts-2026-11/<questionId>/`. Tim reviewed every flagged cut before the swap
(15 November 2026).

## Files in each question folder

| File | What it is |
| --- | --- |
| `question.pdf`, `print.pdf` | The whole question, vector, at the size Edexcel printed it, one page per paper page it spans. Keeps "Total for Question N" and the printed working space. |
| `question-N.png` | Preview of page N at 2x. |
| `part-<label>.pdf`, `part-<label>-N.png` | One separately served part, as labelled on the paper. |
| `stem.pdf`, `stem-N.png` | The question's shared stem or diagram, when it has one. |
| `scheme.pdf`, `scheme-N.png` | The mark scheme, copied unchanged from the earlier bank folder. |

Side-by-side content that belongs to another part or question is painted out, so a cut need not be
a rectangle; a blank band left wholly by painted-out content is closed up.

## Cutting rules

- Cut at every letter. Keep (i) and (ii) together when they share a Sparx code, otherwise split them.
- A whole question keeps its "Total for Question N" line; a part keeps only its own grey (N).
- An answer prefix, answer line, box, grid or table belongs to its part.
- A stem or shared diagram is its own cut, shown above each part that needs it.
- A part that refers back to an earlier part shows that part as context.
- A part that needs the answer to an earlier part is never served without that part.

## Catalogue

Each question's detail (`DETAIL_KEYS` in `bankCatalogueSplit.ts`) may hold `cuts`, absent for a
question served only whole:

```ts
{ id: "b", kind: "part", label: "(b)", parts: ["18b"], pdf, views,
  context: ["stem", "a"], requiresAnswerTo: ["a"] }
```

- `parts` lists the catalogue part labels the cut covers. Together the part cuts cover every
  catalogue part exactly once. A stem has `id: "stem"` and no parts.
- `context` lists the cuts shown above this one; it always includes every `requiresAnswerTo` id.
- `requiresAnswerTo` lists earlier part cuts whose answers this part needs.

`verifyQuestionDetail` rejects cuts that miss or repeat a part, or link to a cut that does not exist.
`question.revision` is the first 16 hex digits of the SHA-256 of the new `question.pdf`; worked
solutions were drawn on the old images, so they are hidden until each is redrawn for the recut and
registered again (Tim, 15 November 2026). Their files stay in the bank.

## Regenerating

The paper cutter (`scripts/bank/cutter/`, see [PAPER-CUTTER.md](PAPER-CUTTER.md)) writes one
`<paperId>.units.json` per paper. With the bank checked out:

```
python3 -I scripts/bank/apply-recut.py <manifest-dir> public/bank/assets
```

It rewrites `public/bank/assets/data/catalogue.json` and stops, writing nothing, on any missing file, any part
label that does not match the catalogue or any broken link. The original papers, the cuts and the
manifests stay outside the repositories; only the cutter's code is here.

### Lost-lines fix (17 November 2026)

The first vector cut redacted the strips outside each crop and the masks with MuPDF's
`LINE_ART_REMOVE_IF_TOUCHED` and `TEXT_REMOVE`. MuPDF then dropped whole paths that did not visibly
touch them (a parallelogram drawn in one path with its angle arc, spinners, pie charts, semicircles,
cylinders, number-machine boxes, hatching, recurring-decimal dots) and letters whose boxes grazed a
mask. The cutter now removes a letter only when its centre is outside the crop or inside a mask, and a
path only when a strip or mask wholly covers it; the crop clip hides the rest.

A sweep rendered every bank cut and compared it with the cutter's render of the original page, both
for missing ink and for marks drawn clearly lighter (an outline lost from a grey shape): 63 cuts in 54
questions had lost ink. They were re-cut at the same paths and sizes. Fifteen were whole questions,
so their `revision` changed:

```
python3 -I scripts/bank/apply-cut-fix.py <bank-checkout> <question id> ...
```

A worked solution registered on the old revision is removed by that script and stays hidden until it
is checked against the re-cut and registered again. Any future cut should be swept the same way
before it reaches the bank.

## In the app

- **Question Bank.** With a topic open, a question cut into parts shows only the parts mapped to that
  topic, stacked under the stem and any earlier part they need ("Comes with (b)"), as one view.
  "Show whole question" switches back; the choice holds for the visit. Mark schemes stay whole.
- **Paper Builder.** "Only the matching parts" in Review your paper prints each code-matched question
  as its matching parts with the stem and the parts they need (`servedParts` in `src/bank/cuts.ts`),
  at true size, and counts only their marks. Individually chosen questions, and questions whose
  matching parts would make up the whole question, print whole. Mark schemes print whole.
- **Assessment Follow-Up** still uses whole questions.

## KS2 tests

KS2 maths tests (Standards and Testing Agency, OGL v3) live in the bank as one folder a year
(`ks2-2026/`), in the same file layout, and join the catalogue as collection `ks2` through
`scripts/bank/add-ks2.py`. Each part keeps the school objective it practises (`objectives`), the most
advanced lesson it needs in each strand (`needsUpTo`) and the STA content domain refs (`sourceCodes`).
Its `codes` are the Sparx topics the bank scheme links to its objectives, so it is listed beside the
GCSE questions on the same topic; the Collection filter's "KS2 tests" option shows or hides them.
KS2 questions are non-calculator, stored as tier F and shown as "KS2"; papers are named
"KS2 2026 Paper 2" and found by searching "KS2 2026".

## Entry Level Certificate papers

The ELC maths specimen and sample assessment papers (Pearson Edexcel; Entry 1, 2 and 3 tests and the
tasks) live in the bank folder `elc-2026-12/`, in the same file layout, and join the catalogue as
collection `elc` through `scripts/bank/add-elc.py` (120 questions, 130 parts, 10 papers, December
2026). Each part keeps the ELC content refs (`sourceCodes`) and its Entry level (`entryLevel`); its
`codes` are the GCSE topic codes two blind taggers agreed, so it is listed beside the GCSE questions
on the same topic. Each question keeps its paper title (`paperTitle`) and, when a task question needs
an earlier question of the same paper, that question's id in `contextQuestions` (shown in the Question
Bank as "Uses question 1 of this paper as context"). ELC questions are stored as tier F and shown as
"ELC"; the Collection filter's "ELC" option shows only them, and like KS2 they are included in the
default "All sources" view. Papers sort after KS2 and are named by set and title ("ELC Specimen
Entry 1 test", "ELC SAMs Task"); searching "ELC" or "entry level" finds them, narrowed by "specimen",
"SAMs", "entry 3", "calculator" or "task".

## Practice tests and problem-solving sets

Pearson's GCSE (1MA1) practice tests, sets 12 to 24 (set 13 in versions A and B; Papers 1F, 2F/3F, 1H and 2H/3H),
and problem-solving sets 1 to 4 (Foundation and Higher) live in the bank folder `practice-2026-12/`, in the same
file layout, and join the GCSE catalogue as collection `practice` through `scripts/bank/add-practice.py` (1316
questions, 1954 parts, 64 papers, December 2026). Paper ids are `1MA1_PT_SET_18_2F3F` and `1MA1_PS_SET_02_H`;
each question keeps its paper title (`paperTitle`: "Practice set 18, Paper 2F/3F", "Problem-solving set 2,
Higher"), its tier F or H and its calculator use (2F/3F and 2H/3H papers, and problem-solving questions not marked
non-calculator on the cover). Each part's `codes` are GCSE topic codes two blind taggers gave and a third pass
settled; there are no Sparx source codes, national averages, AOs or worked solutions.

Where the mark scheme prints Pearson's averages by grade, the question keeps them as `gradeRates` (whole question,
per cent of its marks); the Question Bank reads a typical grade from them by the rule in `typicalGrade.ts`, and
every part of the question takes that grade. Problem-solving sets and Practice set 18 Paper 2F/3F (whose table
cannot be read reliably) have none.

Questions whose printed question or scheme is wrong in a way that changes the answer, and questions that repeat a
bank question word for word, were left out (listed in the bank pull request). The Collection filter's "Practice
tests" option and the Topic Paper Builder's paper type show only them; like KS2 and ELC they are in the default
"All sources" view. Papers sort after the mock sets (practice sets in number order, then problem-solving sets), are
named by their title and are found by searching "practice set 18 2F", "PT13B 1H", "practice tests",
"problem solving set 2 higher" or "PS2 F".

## Post-16 qualifications

A level Maths (Pearson Edexcel 8MA0 AS and 9MA0 A level; 509 questions, 1314 parts, 52 papers, December
2026) is a separate qualification, not part of the GCSE catalogue. Its question folders are in the bank at
`post16-2026-12/<id>/`, in the same file layout and with the same stem and part cuts, and its catalogue is
`data/post16/alevel-maths/catalogue.json`, made by `scripts/bank/add-post16.py`. The catalogue has the GCSE
schema plus `qualification` (on the catalogue and every question) and `topicListVersion`; each question has
`level` ("AS" or "A level"), tier `AS` or `A`, `paperTitle` ("A level Paper 3: Statistics") and A level topic
codes such as `P7.3` or `S5.2`, and a part may carry `largeDataSet: true`. There are no performance data,
grades, AOs, scheme units, worked solutions or Sparx codes.

A level Further Maths (Pearson Edexcel 8FM0 AS and 9FM0 A level; 865 questions, 2,468 parts, 137 papers: Core
Pure and every option paper, December 2026) is a second post-16 qualification in the same way:
`data/post16/alevel-further/catalogue.json`, question folders also in `post16-2026-12/`, topic codes from the
Further Maths topic list (draft 2). The Question bank lists A level Maths first, then Further Maths
(`post16Qualifications` in `scripts/cloudflare/release.ts`). The 30 Decision papers (8FM0 27/28, 9FM0 3D/4D; 168
questions, codes D1-x.y and D2-x.y) came in a second batch; 47 of them ask for work in the paper's answer book, which
is not in the bank.

- **Served apart.** The build and the release list `data/post16/` (`bankData.ts`, `post16Qualifications` in
  `scripts/cloudflare/release.ts`) and serve each qualification under `bank/post16/<qualification>/`:
  `catalogue.json`, `catalogue-index.json` and `catalogue-papers/` (`bankCatalogueSplit.ts`), plus
  `bank/post16/qualifications.json`, the list the Question Bank offers. Its files join the same R2 inventory
  by SHA-256. The GCSE catalogue and index never hold a post-16 question; the build, release and browser all
  check this.
- **Staff only.** The site Worker refuses everything under `/bank/post16/` to guests, even those allowed the
  exam papers (`guestMay` in `scripts/cloudflare/guest-access.mjs`; `docs/release/STAFF-SIGN-IN.md`).
- **In the app.** The Question Bank's Qualification choice (`src/bank/qualifications.ts`) adds `qual=alevel-maths`
  to the address; without it the bank is GCSE exactly as before. A level has a Level filter (AS, A level),
  its own topics grouped by strand, papers by series and title ("June 2023 A level Paper 3: Statistics"),
  part cuts, mark schemes and exports, and keeps its own paper on the device. The GCSE-only filters (tier,
  calculator, collection, crossover, typical grade, AO, Year 11 revision, terms and units) and the national
  average are not shown. The Paper Builder, Topic Paper Builder and Assessment Follow-Up stay GCSE only.

To add A level Further Maths: cut its papers into a new bank folder in this layout, then run
`python3 -I scripts/bank/add-post16.py <questions.json> <bank-checkout> <further-topics.json>` with
`"qualification": "alevel-further"` in the questions file and its own topic list. That makes
`data/post16/alevel-further/catalogue.json`; commit it in the bank, update the bank link here and rebuild.
No code change is needed: the build finds the folder, and the Question Bank lists "A level Further Maths".
