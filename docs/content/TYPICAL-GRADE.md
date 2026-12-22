# Typical grade

A question part's **typical grade** is the lowest grade at which students got at least half of its
marks, read from Pearson's success rates by grade (`public/bank/assets/data/performance-parts.json`). Use it, not
the raw national percentage, when choosing questions for a grade: the raw percentage depends on who
sat the paper, and November is mostly a resit cohort. Agreed with Tim on 5 December 2026.

The rule lives in `src/bank/typicalGrade.ts`; anything that chooses questions (Question Bank,
Paper builder, auto-built assessments, Claude) reads it from there rather than re-deriving it.

- **Threshold:** 50% of the marks, on the part's own tier (Higher grades 3 to 9, Foundation 1 to 5).
  The exact crossing point (for example 6.46) is kept for sorting and for aiming at a "low" or "high" grade.
- **November:** the resit-cohort gap is applied first (`NOVEMBER_GAP`, per tier and grade). It was
  measured on parts testing the same scheme objective at the same grade; `typicalGrade.test.ts`
  measures it again and fails if a new sitting moves any value by more than 1.5 points.
- **Tiers:** a Higher grade 4 student scores about 7 points more than a Foundation grade 4 student on
  the same crossover question (only about 2 more at grade 5), so each tier keeps its own typical grade.
  A part at the edge of its own scale (Higher "3 or below", Foundation "5+") takes its crossover
  twin's figure when that one is inside its scale.
- **Years:** no adjustment. Same-topic success at the same grade rose about 8 points from 2017-18 to
  2025-26; the data cannot tell stronger grade 5 students from easier questions (Tim's choice).
- **Not measured:** mock sets, KS2 tests and any part whose marks disagree with Pearson's have no
  typical grade. Nothing is estimated from position in the paper.
- **Per part, not per mark:** a 4-mark part with typical grade 6 means grade 6 students averaged 2 of
  the 4 marks.

An edge grade is a span when filtering: "3 or below" matches any range reaching down to 3, and
"5+" or "Beyond 9" match any range reaching up past the top (an upper limit of 9 has nothing above it).
A record missing its tier's end grade gets no typical grade rather than an edge it cannot show.

In the Question Bank the grade shows on every measured question, the filter is
`?grade=4-7` (also `5`, `4-`, `-6`), and the paper review shows the paper's marks at each grade.

## Assessment objectives

The same Pearson grids give each real-paper part one assessment objective (`assessmentObjective.ts`):
AO1 use and apply standard techniques, AO2 reason, interpret and communicate, AO3 solve problems.
GCSE maths has no AO4. Pearson names the part's main AO, so a part that mixes AOs counts as its main
one. A crossover part that Pearson left blank or out takes the AO of the same part on the other tier's
paper: June 2025 1H Q2b and Q3a (from 1F), and November 2017 1F Q26 (from 1H Q4). Mock sets and KS2 tests have no AO, and none is estimated.

In the Question Bank each exam question shows its AOs beside the typical grade, the filter is `?ao=1`
(2 or 3; a topic search counts only the topic's parts), and the paper review totals the printed marks
on each AO against Edexcel's targets: Foundation 50% / 25% / 25%, Higher 40% / 30% / 30%. When
choosing questions for an assessment, use these marks to match the target mix.
