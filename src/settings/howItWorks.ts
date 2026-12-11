/**
 * How MathsDock works (Tim, 4-5 Dec 2026, plan https://claude.ai/artifact/KRsYq4xbaKmBxgGR8YHziM): the four ways work
 * reaches the Resource library, in staff words, for the Settings page's How it works section. Every step can be
 * pointed at with Suggest an improvement, which shares an idea tagged "How MathsDock works" naming the step.
 *
 * Keep this in step with docs/content/RESOURCE-LIBRARY.md, docs/content/COVER-REQUESTS.md,
 * docs/content/QUESTION-ENGINE.md (engine-first booklets, Tim 9-10 Dec 2026) and the booklet builder skill: src/settings/howItWorks.test.tsx checks the facts that change most often.
 */
export type StepKind = "step" | "tim" | "check";
export type Step = { id: string; title: string; text: string; kind: StepKind };
export type Lane = { id: "lesson" | "change" | "cover" | "idea"; title: string; colour: string; summary: string; steps: Step[]; detail: string };

export const lanes: Lane[] = [
  {
    id: "lesson",
    title: "A new lesson",
    colour: "Blue in the Noticeboard",
    summary: "A lesson that is not made yet, built from its scheme of work objective.",
    steps: [
      { id: "request", kind: "step", title: "Request", text: "In the Resource library, tick lessons not made yet and press Request. Give your teacher code; the class and date are optional." },
      { id: "queue", kind: "step", title: "Tonight's queue", text: "The request goes straight into tonight's queue. You see it under My requests in the Noticeboard." },
      { id: "card", kind: "tim", title: "10 PM check", text: "At about 10 PM Tim is asked whether to run tonight. Nothing builds on its own." },
      { id: "plan", kind: "step", title: "Plan the lesson", text: "Built with the latest tools. A plan of stages and questions is read by a reviewer and a blind solver first." },
      { id: "engine", kind: "step", title: "Questions from the engine", text: "Drill questions come from the question engine. A drill it can't make yet is added to the engine first, never hand-written. Worked examples, Our turns, mistake cards, multiple choice, Challenges and problem solving are still written by hand." },
      { id: "scripts", kind: "check", title: "Script checks", text: "Take seconds. Exact rules must pass: eight sides, no empty gaps, dotted answer lines, stacked fractions, a Model board on each skill's first question and more." },
      { id: "reviewers", kind: "check", title: "Two reviewers", text: "A blind solver works every question as a pupil would. One reviewer checks the standard, a struggling reader and how each page looks. Up to three rounds." },
      { id: "waiting", kind: "step", title: "Library: Waiting", text: "The lesson appears amber in the Resource library and in your Noticeboard Inbox, with a Model pill when its Model boards are ready. A new kind of engine question comes with a sample sheet for Tim to check too." },
      { id: "checked", kind: "step", title: "Checked", text: "Any teacher who has looked it over taps Checked. The lesson turns green for everyone, with their name." },
    ],
    detail: "Booklet builder skill on the latest main; source.py asks scripts/engine/engine.mjs for cards (rule N49) and saves their refs in source made; a missing family goes in its own pull request with a 40-a-level sample sheet. build-booklet.mjs runs booklet-checks.mjs (N51: a Model board on each skill's first question); packs from make-booklet-packs.py, collected by booklet-round.py. When a unit's lessons are all made, unit-plan.mjs reports UNIT BOOKLET DUE and build-unit.mjs builds the unit booklet the same night. After each unit, script-ledger.py turns the reviewers' repeated finds into new script checks.",
  },
  {
    id: "change",
    title: "A change to a lesson",
    colour: "Purple",
    summary: "Feedback on a lesson or a whole booklet, rebuilt overnight.",
    steps: [
      { id: "feedback", kind: "step", title: "Feedback", text: "Anyone signed in comments on a lesson or a whole booklet in the Resource library." },
      { id: "queue", kind: "step", title: "Add to queue", text: "An editor (Tim, or a colleague he names) adds the comments to tonight's queue." },
      { id: "card", kind: "tim", title: "10 PM check", text: "Changes are listed apart from new lessons on Tim's 10 PM check." },
      { id: "rebuild", kind: "check", title: "Rebuild and check", text: "Rebuilt from the comments to the booklet standard, engine questions included. The script checks must pass." },
      { id: "version", kind: "step", title: "New version, Waiting", text: "The new version replaces the old one. The earlier version stays in History." },
      { id: "told", kind: "step", title: "Rebuilt from your feedback", text: "Everyone who commented sees an orange chip on the row and an item in their Inbox." },
    ],
    detail: "Issues labelled library-feedback and queued in the private bank. The closing comment ends with a library-rebuilt marker naming the version it published.",
  },
  {
    id: "cover",
    title: "Cover",
    colour: "Teal, used only for Cover",
    summary: "One revision lesson for a class, built straight away.",
    steps: [
      { id: "form", kind: "step", title: "Cover form", text: "Resource library, Cover (top right). Year, class, room and date, then describe the lesson. A file is optional." },
      { id: "sentence", kind: "step", title: "Check sentence", text: "Says which objectives it will revise, never later than the lesson your class is on." },
      { id: "build", kind: "step", title: "Check and build", text: "Tim is emailed and the build starts at once. There is no 10 PM check." },
      { id: "scripts", kind: "check", title: "Script checks only", text: "The same script checks must pass. No reviewers, to save time and usage." },
      { id: "library", kind: "step", title: "Cover library", text: "Usually within 15 minutes. One lesson, PDF only, marked Cover lesson on every page." },
      { id: "checked", kind: "step", title: "You check it", text: "The teacher who asked looks it over before the lesson. Tim is emailed about every request and can stop a build." },
    ],
    detail: "Issues labelled cover-request; the Worker starts the saved cloud task \"Build a cover lesson\". Tim closing the issue stops the build.",
  },
  {
    id: "idea",
    title: "An idea",
    colour: "Navy",
    summary: "Anything bigger than one lesson: layout, a year group, new formats, or how all of this works.",
    steps: [
      { id: "suggest", kind: "step", title: "Suggest an idea", text: "From the Noticeboard's Ideas column, or from any step on this page." },
      { id: "metoo", kind: "step", title: "Me too and replies", text: "Colleagues add their support or a reply." },
      { id: "answer", kind: "tim", title: "Tim answers", text: "Tim, or an editor he names, answers Planned, Not now or Done. Ideas are never built automatically." },
    ],
    detail: "Issues labelled library-idea. The nightly run never reads them.",
  },
];

/**
 * The question engine (docs/content/QUESTION-ENGINE.md): one place every new-numbers question comes from, and where
 * staff meet it. Only what is on main goes here; a use still in a pull request waits until it merges.
 */
export const engine: { summary: string; uses: { id: string; title: string; text: string }[] } = {
  summary: "Each skill is a question family: a small tested piece of code with levels, easiest first, that never go past the skill's objective. Every question has exact answers, worked out two separate ways, and the same seed always makes the same question for that version of the family.",
  uses: [
    { id: "booklets", title: "Booklets", text: "New lessons take their drill questions from the engine, and a lesson never repeats one. A rebuild prints the same questions again." },
    { id: "boards", title: "Model boards", text: "Each skill in a new lesson has a Model board in Present. Where the engine makes its questions, each whiteboard says its level, such as Level 2 of 3. Easier and Harder move a level; Another one makes a fresh whiteboard at the same level and won't repeat one until the level runs out. Whiteboards made in class are not saved." },
    { id: "shadow", title: "Shadow questions", text: "In the Question Bank, and in its Display, the Shadow question switch shows a question like the exam question with new numbers, with its worked answer and level. It appears only on questions linked to a family." },
  ],
};

/** The comparison under the diagrams: one row a question, one column a lane. */
export const comparison: { label: string; values: Record<Lane["id"], string> }[] = [
  { label: "Who starts it", values: { lesson: "Any teacher", change: "Any teacher comments; an editor queues it", cover: "Any teacher", idea: "Any teacher" } },
  { label: "When it runs", values: { lesson: "Tonight, after Tim's yes at 10 PM", change: "Tonight, after Tim's yes at 10 PM", cover: "Straight away", idea: "Never on its own" } },
  { label: "Script checks", values: { lesson: "Yes", change: "Yes", cover: "Yes", idea: "No" } },
  { label: "Blind solver and reviewer", values: { lesson: "Yes, up to three rounds", change: "Rebuilt to the booklet standard", cover: "No", idea: "No" } },
  { label: "Lands in", values: { lesson: "Resource library, Waiting", change: "Resource library, new version Waiting", cover: "Cover library, for the teacher who asked to check", idea: "Noticeboard, Ideas" } },
  { label: "Files", values: { lesson: "Pupil and answers PDFs, plus the source for Edit", change: "Pupil and answers PDFs, plus the source for Edit", cover: "PDF only", idea: "None" } },
  { label: "Typical wait", values: { lesson: "Usually the next morning, as capacity allows", change: "Usually the next morning", cover: "About 15 minutes", idea: "Until Tim answers" } },
];

/** The words an idea about one step is filed under, such as "Cover › Script checks only". */
export const stepName = (lane: Lane, step: Step) => `${lane.title} › ${step.title}`;
