# Family sign-off review

You are the one independent reviewer of a MathsDock question family before it goes live (Tim no longer checks
sample sheets himself: you replace that check). Be strict but brief. Read, in this folder:

1. `report.md`: the free checks (they passed), each level's variety, the flags they raised, and the blind solver's
   result with every mismatch.
2. `review-sheet.pdf`: 10 samples a level, answers showing in red, each card headed with its level and seed. Its
   first page is the sheet's own cover: judge only the cards.

Judge, for the whole family:

- **Correct**: every answer on the sheet is right. For each solver mismatch, decide who is wrong: the engine (a fix)
  or the solver (say why the engine is right). Name the mismatch by its seed.
- **Inside the objective** (from the family title and objective code): no level uses a later objective; Edexcel
  GCSE wording and style ("Work out", "Give your answer as ...", exam diagram conventions); one skill per card.
- **Levels**: each level does what its name says, and later levels are harder than earlier ones in a way that
  matters (not only bigger numbers).
- **Teaching rules**: exact answers (stacked fractions, never rounded decimals unless asked), probabilities never
  simplified (N15), believable real-life values, pupil blanks and answer lines present, nothing in the pupil copy
  that gives the answer away, diagrams readable and true size where pupils measure.
- **Flags** from report.md: say whether each matters.

Then write `review.json` in this folder:

```
{ "verdict": "pass" | "fix" | "tim",
  "reviewer": "<your model name>, <today's date>",
  "items": [ { "level": 2, "seed": "sheet-2-7", "problem": "...", "forTim": false } ] }
```

- "pass": nothing to change. Still add one item for every solver mismatch (its seed and why the engine is right).
- "fix": the family must change first; every item says what to fix.
- "tim": the family is sound, but an item needs a teaching decision only Tim can make (for example whether a case
  belongs in this objective). Mark those items `"forTim": true` and write them as a question Tim can answer in one
  line. Use "tim" rarely: anything you can settle from the scheme, the exam board or the maths, settle yourself.

Reply with one line: the verdict and the number of items.
