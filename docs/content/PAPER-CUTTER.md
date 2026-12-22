# Paper cutter

`scripts/bank/cutter/` cuts an exam paper PDF into question-bank files: whole questions, parts, shared
stems, links between them, vector PDFs and PNG previews. It replaces the November 2026 scripts that
lived in the project folder (they sent every page of every paper to Opus).

**Code first, model second.** Code segments the paper and cuts it. Checks then flag anything doubtful,
and only the flagged questions go to a model reviewer, each as one small picture of its own page area
and its numbered text lines (ruled answer lines left out). An unflagged paper costs no model tokens.

## Run it

Needs Python 3 with `pymupdf pikepdf numpy pillow`.

```
python3 -I scripts/bank/cutter/cut.py PAPER.pdf --id 1MA1_JUN_2025_1F --out /tmp/cuts \
    [--catalogue public/bank/assets/data/catalogue.json]      # paper already in the bank: codes and marks
python3 -I scripts/bank/cutter/cut.py SAM.pdf --id ELC_SAM_E1_TEST --pages 9-16 --out /tmp/cuts
python3 -I scripts/bank/cutter/cut.py --jobs jobs.json --out /tmp/cuts     # many papers, in parallel
```

`--pages` takes one paper out of a combined document (the ELC sample assessment materials hold seven
papers and their mark schemes in one PDF). Each paper gets `<out>/<id>/`:

| File | What it is |
| --- | --- |
| `units.json` | The segmentation (`spec`), every unit's crop, mask, context and flags, and a summary. |
| `bank/` | `<id>_Q<n>/question.pdf`, `part-<label>.pdf`, `stem.pdf` with PNG views, and `<id>.units.json`, the manifest `scripts/bank/apply-recut.py` reads. |
| `sheet.html` | Contact sheet, flagged cuts first, for a quick look by a person. |
| `review/` | Only when something is flagged: `TASK.md` and per question `Q<n>.png`, `Q<n>.lines.txt`, `Q<n>.spec.json`. |

## Review loop

Only flags a line-range answer can fix go to the reviewer. Margin, edge and lost-ink flags are for a
person on the contact sheet, and a question already reviewed is never sent again.

1. Run the cutter. Unflagged questions are done.
2. A reviewer (a subagent or Claude itself) reads `review/TASK.md` and writes `answer.json` with the
   corrected line ranges, only for the flagged questions.
3. Run again with `--answer answer.json` (or `"answer"` in a job). For a decision such as "question 2
   of this task needs question 1 above it", a job's `"overrides": {"2": {"context": ["Q1"]}}` is enough.
4. Check `sheet.html`, then add the files to the bank (`docs/content/QUESTION-CUTS.md`).

Original papers never go into either repository. Strip nothing by hand: the cutter removes hidden PDF
layers (Mock Sets 5, 6, 8; November 2019) itself before cutting.

## What it handles

- GCSE (1MA1): grey part marks, "Total for Question N" lines, stems, (i)/(ii) kept together only when
  the catalogue gives them one Sparx code (or the paper prints one mark for both), side-by-side
  content painted out (non-rectangular cuts) and the blank band left behind closed up.
- ELC tests: the same layout; a lead-in printed above a question number ("Ask your teacher for some
  counters.") stays with that question.
- ELC tasks: no per-question totals, so a question ends at the next question, "Total for Part N" or
  "TOTAL FOR TASK"; "Part N (Entry Levels …)" headings belong to no question. A later question in the
  same Part is flagged, because it often builds on the one before.
- A level (9MA0): black bold marks at the right (also on a line shared with a fraction or the part's own
  words), "12." question numbers, "Question N continued" pages of answer lines left out (noted in the
  spec), a numerator printed above a part's label kept with that part, "Hence" links the part before.
  `papercut/tails.py` ends each whole question at its last content line on the page of its last mark:
  answer lines, "Question N continued" pages, spare-grid notes and the Total line after it are left out.
  A figure on a later page is kept as a region of its own and given to the stem or the part that names
  it ("Diagram 1", "opposite", "next page"); spare copies ("copy of Figure 5", "Only use this grid if…")
  and wordless answer space are dropped. "(a) … (i) … (ii) …" with one mark is one unit labelled `a`.
- A level mark schemes (`cut_page_schemes`): a note above a question's header, with nothing of the
  question before above it, goes to the next question; so does a lone heading at a page foot when the
  next header opens the next page. Embedded pictures count as content ("Helpful Diagram"). The Pearson
  registered-office footer and the signature line are left out.
- Combined documents (`--pages`), and pages carrying an off-page frame from a printed spread.

## Checks (flags)

Text or a drawing cut by an edge, another question's text inside, page furniture inside, a dark line on
an edge, uneven margins, grey marks that do not add up to the Total, part letters out of order, a part
without a mark, an unresolved "above/previous", a question named by a Total line but not found, text on
a question page that belongs to no question, catalogue parts that do not match, and **lost ink**: each
served PDF is rendered and compared with the raster cut, so a dropped path or letter (the November 2026
lost-lines fault) is caught as it happens.

## Measured (22 December 2026)

- Regression: 10 GCSE papers already in the bank (June 2019 all six, November 2018 1F and 3H, June 2024
  1F and 1H) cut by code alone, compared with the reviewed November cut: 500 of 500 units agree within
  3 pt (`compare.py`). No question needed the model reviewer (the old way sent all 252, with every page image, to Opus); three had margin or edge notes for a person on the contact sheet.
- ELC: all 110 test questions of the specimen set and sample assessments, and the 10 task questions,
  cut by code; the only flags are task questions that may need the question before.
- A level June 2024 Paper 1 and Paper 3 (Statistics): 21 questions, 58 parts, 14 stems; none for the reviewer, one
  edge note (a numerator touching the top of its part).
- Speed: 6–10 s for a GCSE paper (20–28 s for the larger 2024 files), about 4 papers at once. The old
  per-letter redaction took over 50 s a paper.

## Self-test

`python3 -I scripts/bank/cutter/test_cutter.py` draws a small paper and checks the cut (no exam content).
`compare.py NEW REF ids…` compares a new cut with an earlier reviewed one.
