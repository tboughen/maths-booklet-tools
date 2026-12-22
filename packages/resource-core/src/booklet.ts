import { z } from "zod";
import { cardSchema, leafSchema, resolveCard, resolveLeaves, text, type Card } from "./schema";
import { withFields } from "../../envelope-core/src/errors";

/**
 * An A4 portrait unit booklet in reading order, the shape of the department's lesson booklets
 * (A07 and its siblings): a cover with contents, an optional unit introduction, then one lesson
 * per objective. Each lesson opens on a new page with its key idea, then runs through sections:
 * check-in, worked example beside "your turn", practice, multiple choice questions, spot the
 * mistake and a challenge. Sections hold the same question cards as worksheets, so every item
 * type, diagram family and answer state means exactly what it means on an A3 sheet.
 *
 * Pages are computed: the renderer paginates, never splits a card and never shrinks text.
 */

export const SECTION_KINDS = ["check-in", "worked", "practice", "diagnostic", "mistake", "challenge", "discover", "notes"] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];

/** Default headings, so a section needs only its kind. */
export const SECTION_TITLES: Record<SectionKind, string> = {
  "check-in": "Check in",
  worked: "Worked example",
  practice: "Practice",
  diagnostic: "Multiple choice questions",
  mistake: "Spot the mistake",
  challenge: "Challenge",
  discover: "What do you notice?",
  notes: "Notes",
};
/** Sections whose cards are not numbered questions: worked pairs and notes. */
export const UNNUMBERED: ReadonlySet<SectionKind> = new Set(["worked", "notes"]);

/**
 * How a section labels its questions (booklet standard N1, Tim 17 November 2026). Every question in
 * a lesson has a label no other has:
 * - continue (the default): numbers run on from the last numbered section of the lesson, so a
 *   lesson has one run 1, 2, 3… through every cycle, multiple choice questions included;
 * - restart: numbers start again at 1;
 * - letters: A, B, C…, running on from the last lettered section (check in A to F, From earlier G
 *   and H). Parts of a lettered question print i), ii) so a label never mixes a letter and a number.
 */
export const NUMBERING = ["continue", "restart", "letters"] as const;
export type Numbering = (typeof NUMBERING)[number];

/** Most NCETM links a lesson may carry (Tim, 25 November 2026: one to three, optional extras). */
export const NCETM_LINKS_PER_LESSON = 3;

/** A link to an NCETM page, PDF page or Checkpoints slide: what the chip says, and where it goes. Links only; NCETM content is never copied. */
export const ncetmSchema = z
  .object({
    /** A few words naming the activity and where to look, e.g. "Checkpoint 10: Staircases (slide 31)". */
    label: text(60),
    url: z
      .string()
      .max(300)
      .refine((u) => {
        try {
          const url = new URL(u);
          return url.protocol === "https:" && (url.hostname === "www.ncetm.org.uk" || url.hostname === "ncetm.org.uk") && url.href === u;
        } catch {
          return false;
        }
      }, "Use an https://www.ncetm.org.uk/ address, written in full."),
    /** What the link is for (Tim, 28 November 2026), printed in the chip's tag, e.g. "NCETM Diagnose": explain = teacher background, diagnose = a Checkpoint or example to open a stage, extend = for the Challenge. */
    kind: z.enum(["explain", "diagnose", "extend"]).optional(),
  })
  .strict();
/** The chip's bold tag: "NCETM", then the link's kind when it has one. */
export const ncetmTag = (link: { kind?: "explain" | "diagnose" | "extend" }) => (link.kind ? `NCETM ${link.kind[0].toUpperCase()}${link.kind.slice(1)}` : "NCETM");
export type NcetmLink = z.infer<typeof ncetmSchema>;

/** A link to a MathsDock live tool set up for this section's questions (docs/tools/LIVE-TOOLS.md; Tim, 5 December 2026). */
export const liveToolSchema = z
  .object({
    /** A few words naming what the tool shows, e.g. "Fold nets A to D". */
    label: text(60),
    url: z
      .string()
      .max(2000)
      .refine((u) => {
        try {
          const url = new URL(u);
          return url.protocol === "https:" && url.hostname === "mathsdock.co.uk" && url.pathname === "/live-tools" && url.href === u;
        } catch {
          return false;
        }
      }, "Use an https://mathsdock.co.uk/live-tools address, written in full."),
  })
  .strict();
export type LiveToolLink = z.infer<typeof liveToolSchema>;
/** The chip at the end of a section's heading line in the answers copy: its NCETM link or, failing that, its live tool. */
export function headingChip(section: { ncetm?: NcetmLink; liveTool?: LiveToolLink }): { label: string; url: string; tag: string; live: boolean } | undefined {
  if (section.ncetm) return { label: section.ncetm.label, url: section.ncetm.url, tag: ncetmTag(section.ncetm), live: false };
  if (section.liveTool) return { label: section.liveTool.label, url: section.liveTool.url, tag: "Live tool", live: true };
  return undefined;
}

/** A common misconception for teachers (Tim, 25 November 2026): what to watch for, one question to ask, and where the evidence comes from. Paraphrased, never copied. */
export const misconceptionSchema = z
  .object({
    /** The mistake, in a few words, e.g. "counting squares, not reading the axes (Mei, Q21)". */
    watch: text(110),
    /** One question the teacher can ask, e.g. "What does one square stand for on each axis?" */
    ask: text(90),
    /** Where it comes from, e.g. "Examiner report June 2018 3H Q12", "NCETM", "This lesson, Q5". */
    source: text(45),
  })
  .strict();
export type Misconception = z.infer<typeof misconceptionSchema>;

/**
 * A lesson card. example (Tim, 5 December 2026, from his OneNote worked examples): a short teaching card among
 * the questions, such as "Any triangle on the line works" beside a your turn. It is printed with no number or
 * letter, and the run of question labels carries on round it. Booklet lessons only.
 */
export const lessonCardSchema = cardSchema.extend({ example: z.literal(true).optional() }).strict();

export const sectionSchema = z
  .object({
    kind: z.enum(SECTION_KINDS),
    /** Printed heading; empty uses the kind's default ("Check in", "Practice"…). */
    title: text(60).default(""),
    /** One short line under the heading, e.g. "Circle the right answer." */
    instruction: text(160).default(""),
    /** Shaded banner printed above the heading, e.g. "Part 1": marks where a teaching cycle starts (START on the right). */
    startBanner: text(60).default(""),
    /** Shaded banner printed after the section's last card, e.g. "End of part 1": marks where pupils stop (STOP on the right). */
    endBanner: text(60).default(""),
    /** N39 (Tim, 29 November 2026): why this worked section has two or three our turns (one is the default). Never printed; the script checks need it for any extra our turn. */
    ourTurnsReason: text(160).optional(),
    /** 2 puts cards side by side in rows (worked example | your turn, pairs of short questions). */
    columns: z.union([z.literal(1), z.literal(2)]).default(1),
    /** Question labels: continue the lesson's run of numbers (default), restart at 1, or letters A, B, C… */
    numbering: z.enum(NUMBERING).default("continue"),
    /** An optional NCETM link for teachers (Tim, 25 November 2026): a small clickable chip at the right-hand end of the heading line, printed in the ANSWERS copy only (PDF and Word), never in the pupil copy. Used on a stage's first section or the Challenge, one to three a lesson. */
    ncetm: ncetmSchema.optional(),
    /** An optional link to a live tool set up for this section (Tim, 5 December 2026): a blue chip in the same place as the NCETM chip, answers copy only (PDF and Word). Present opens it over the lesson. A section has one chip: its NCETM link wins if it has both. */
    liveTool: liveToolSchema.optional(),
    /** An optional common misconception (Tim, 25 November 2026): a "Watch for" box and an "Ask" box either side of the page number, in the footer of the page where the section starts, printed in the ANSWERS copy only (PDF and Word). Used on a stage's first section, one a stage. */
    misconception: misconceptionSchema.optional(),
    cards: z.array(lessonCardSchema).min(1).max(16),
  })
  .strict();

/** A real calendar date written YYYY-MM-DD. */
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Write the date as YYYY-MM-DD.")
  .refine((s) => {
    const [y, m, d] = s.split("-").map(Number);
    const t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
  }, "Use a real date.");

/**
 * A cover lesson's class, room and date (Tim, 27 November 2026). When set, the lesson uses the cover template:
 * the check-in prints as the "Silent starter" and the start block's top right shows "Class 10X2" over "Room M4 · Fri 28 Nov".
 */
export const lessonCoverSchema = z
  .object({
    className: text(20).refine((s) => s.trim().length > 0, "Give the class name."),
    room: text(20).refine((s) => s.trim().length > 0, "Give the room."),
    date: isoDate,
  })
  .strict();
export type LessonCover = z.infer<typeof lessonCoverSchema>;

export const lessonSchema = z
  .object({
    title: text(80),
    /** Objective code such as A7.03; may be empty. */
    code: text(16).default(""),
    /** The objective in full, for the editor, plans and the AI. Not printed: the title line says it once (N2). */
    objective: text(200).default(""),
    /** The lesson's big idea: one or two sentences, printed in a two-cell key-idea box under the title. A line break starts a new line. */
    keyIdea: z
      .string()
      .max(500)
      .refine((s) => ![...s].some((c) => c.charCodeAt(0) < 32 && c !== "\n"), "Use ordinary text without control characters; a line break starts a new line.")
      .default(""),
    /** A one-line "Did you know?" fact on the lesson's first side (BOOKLET-STANDARD N12): where this maths is used, or a surprising fact. Printed in a small bubble under the key idea; empty prints nothing. */
    didYouKnow: text(160).default(""),
    sections: z.array(sectionSchema).min(1).max(20),
    /** A cover lesson's class, room and date; absent for every other lesson (lessonCoverSchema). */
    cover: lessonCoverSchema.optional(),
    /**
     * The lesson's version in the Resource library (1 for v1), set by the build so a printed copy can be matched to
     * the library (Tim, 1 December 2026). Printed small and quiet at the start block's right ("v3"); absent prints nothing.
     */
    version: z.number().int().min(1).max(999).optional(),
    /** Teacher-facing plan: purpose, misconceptions, how support fades. Never printed. */
    teacherNotes: z.string().max(6000).default(""),
  })
  .strict();

const keyword = z.object({ word: text(40), meaning: text(160) }).strict();

export const introSchema = z
  .object({
    /** Prior learning pupils should recall. */
    remember: z.array(text(120)).max(8).default([]),
    /** What the unit teaches. */
    learn: z.array(text(120)).max(8).default([]),
    /** Where it leads next. */
    next: z.array(text(120)).max(8).default([]),
    keywords: z.array(keyword).max(24).default([]),
    /** The topic's lessons, listed under the key words (N30). Empty lists the booklet's own lessons. */
    lessons: z.array(text(120)).max(20).default([]),
    /** Which of those lines are in this booklet (0-based), printed highlighted; empty highlights none. */
    highlight: z.array(z.number().int().min(0).max(19)).max(20).default([]),
  })
  .strict();

/**
 * The front pages (N50, Tim 9 December 2026, option C of the cover mock-ups): page 1 is the booklet's
 * identity and route, page 2 its picture glossary. Nothing is printed on both. With front set, the
 * cover prints a title band, the goal of the booklet, what pupils have met before, ONE true-size
 * picture from the booklet, the route of lessons (pages and Got it / Help boxes) and what comes next;
 * page 2 prints "Words you need": only this booklet's words, each with its meaning, a tool-drawn
 * picture or worked line, and an "I can explain it" box. The introduction page is not printed.
 */
const frontWord = z
  .object({
    word: text(40),
    meaning: text(160),
    /** The word's picture: a diagram drawn by its tool at true size, a small table, or a line of maths. Never hand-drawn. */
    picture: z.array(leafSchema).max(3).default([]),
  })
  .strict();
export const frontSchema = z
  .object({
    /** One sentence: what pupils can do at the end of the booklet, e.g. "Find the equation of a straight line from its graph." */
    goal: text(90),
    /** A line under the goal that says how, in pupils' words. */
    goalDetail: text(160).default(""),
    /** Earlier units pupils have met, each with an example, e.g. { code: "A6", text: "Solving equations like 2x + 5 = 11" }. */
    met: z.array(z.object({ code: text(8), text: text(60) }).strict()).max(4).default([]),
    /** The cover's one picture: a worked example from the booklet, drawn by its tool at true size (at most 70 mm by 74 mm). */
    picture: z.array(leafSchema).max(2).default([]),
    /** A short pupil title for each lesson, in order; an empty entry uses the lesson's own title. */
    routeTitles: z.array(text(48)).max(18).default([]),
    /** What comes after this booklet, e.g. "Part 1 of 2 in unit A7. Next: A7b, parallel lines and real-life graphs." */
    next: text(120).default(""),
    /** What to bring, e.g. "You need a pencil and a ruler." */
    need: text(60).default(""),
    /** A small line at the cover's foot, e.g. the school and department. Never the MathsDock name. */
    school: text(60).default(""),
    /** Page 2: only the words this booklet teaches or uses, at most 11 so the page fits one side. */
    words: z.array(frontWord).max(11).default([]),
  })
  .strict();
export type Front = z.infer<typeof frontSchema>;

const retrievalItem = z
  .object({
    question: text(160),
    answer: text(80),
    /** A heading printed above this question, starting a block such as "Words: say what each word means" (Know it, N30). */
    heading: text(60).default(""),
  })
  .strict();

/**
 * The fold-over retrieval page at the back of a full unit booklet (BOOKLET-STANDARD N12, Tim 18
 * November 2026): short questions from across the unit with an answer line each, and the answers
 * in a strip beyond a dashed fold line. Pupils fold the strip back, answer, then unfold to check,
 * so the answers print in BOTH copies: that is the page's purpose, not a reveal.
 */
export const retrievalSchema = z
  .object({
    title: text(60).default("Fold and test yourself"),
    instruction: text(160).default("Fold the answers back along the dashed line. Answer each question, then unfold the page and check."),
    items: z.array(retrievalItem).min(1).max(20),
  })
  .strict();
export type Retrieval = z.infer<typeof retrievalSchema>;

const revisionAnswer = z.object({ label: text(8), answer: text(60) }).strict();

/**
 * The "Do it" revision page on the back cover (BOOKLET-STANDARD N30, Tim 25 November 2026): the whole
 * topic on one side. One card per lesson, in two columns: the school method worked over several
 * lines, a "Watch out" and a "Try it" question like the example. The try-it answers print small and
 * upside down at the foot in BOTH copies, so pupils check themselves: that is the page's purpose.
 */
const revisionObject = z
  .object({
    title: text(60).default("Revision"),
    instruction: text(160).default("Read each example, then try the question below it. The answers are upside down at the bottom."),
    cards: z.array(cardSchema).min(1).max(12),
    /** The try-it answers, e.g. { label: "1", answer: "m^2 n^3" }, printed upside down at the foot. */
    answers: z.array(revisionAnswer).max(16).default([]),
    /**
     * do-it: the Do it revision page (N30). check: a Topic check in its place (ELC topic booklets, Tim 9 December
     * 2026): short marked questions and a practical task the adult watches and ticks; answers only in the answers copy.
     */
    kind: z.enum(["do-it", "check"]).default("do-it"),
    /** A Topic check's aids strip under the title, e.g. "You may use: counters, drawing, real money." */
    aids: text(200).default(""),
    /** A Topic check's total marks, printed at the foot as "Total ___ out of N". Typed, never added up. */
    totalMarks: z.number().int().min(1).max(40).optional(),
  })
  .strict();
export const revisionSchema = revisionObject.superRefine((r, ctx) => {
  if (r.kind === "check" && r.answers.length) ctx.addIssue({ code: "custom", path: ["answers"], message: "A Topic check prints no upside-down answers: put each answer on its answer line, which only the answers copy shows." });
  if (r.kind !== "check" && (r.aids || r.totalMarks)) ctx.addIssue({ code: "custom", path: ["kind"], message: "Aids and total marks belong to a Topic check: set kind to check." });
});
export type Revision = z.infer<typeof revisionSchema>;

export const bookletSchema = z
  .object({
    tool: z.literal("resource"),
    schemaVersion: z.literal(1),
    document: z
      .object({
        kind: z.literal("booklet-a4"),
        title: text(80),
        /** Unit code such as A7; may be empty. */
        code: text(16).default(""),
        /** Year group or tier, printed on the cover. */
        group: text(40).default(""),
        /** One or two lines on the cover: equipment and how to use the booklet. */
        coverNote: text(240).default(""),
        nameLine: z.boolean().default(true),
        /**
         * What one part of the booklet is called, e.g. "Mock revision": the end band then says
         * "End of mock revision 1" and the contents list "Mock revision 1". Empty means "Lesson".
         */
        lessonName: text(30).default(""),
        /** The one word on the start tile and the corner badge above the number, e.g. "Revision". Empty uses the last word of the name. */
        lessonBadge: text(12).default(""),
        /**
         * false prints no lesson number: the start tile and the corner badge show the name itself
         * (e.g. "Cover" over "lesson"), the end band says "End of cover lesson" and the contents list the name
         * alone. For one-off booklets such as a cover lesson, so they can't pass as a numbered lesson of a unit.
         */
        lessonNumbered: z.boolean().default(true),
        /**
         * standard, or elc for Entry Level booklets (Tim, 9 December 2026, N48): larger text and answer rows, and the
         * ELC script checks (a picture with every stage 1 question, a Do it box, easy words, no letters for numbers).
         */
        profile: z.enum(["standard", "elc"]).default("standard"),
        /**
         * plain (saved booklets from before, and the default): text prints as typed. maths: {3/4}
         * prints as a stacked fraction, and as a native equation in Word, as on worksheets.
         * Typed maths also prints as a paper prints it (typeset.ts).
         */
        notation: z
          .enum(["plain", "maths"])
          .default("plain")
          .describe("maths (every new booklet): {3/4} prints as a stacked fraction, and typed maths prints as on a paper (x^2 as x², a true minus, <= as ≤, sqrt as √, pi as π, letters used as maths in italic). plain: text prints as typed."),
        /** The unit introduction page, or null for none. Its key words are the unit's glossary (N12). */
        intro: introSchema.nullable().default(null),
        /** The front pages (N50): a route cover and a "Words you need" page 2, in place of the contents cover and introduction. Null keeps the older pages. */
        front: frontSchema.nullable().default(null),
        /**
         * The unit or topic booklet's version in the Resource library (1 for v1), set by the build (Tim, 11 December
         * 2026, N42): printed as the lesson booklets print theirs, small and quiet at the right of side 1's title band.
         * Absent prints nothing. Lesson booklets keep theirs on the lesson (lesson.version).
         */
        version: z.number().int().min(1).max(999).optional(),
        /** The printed number of the first lesson: 0 when a unit opens with a "get ready" lesson 0 of earlier skills; higher in a booklet that holds one later lesson of a unit (topicLessonBooklet). */
        firstLessonNumber: z.number().int().min(0).max(20).default(1),
        /** Up to 18 lessons: A13 (Year 10) has 17, and a unit's last part carries the whole unit's lessons (N33). Not more: past lesson 18 a unit's hand-launch ink keys (5n + k + 1, unitLaunches.ts) would run past 99 and meet earlier lessons' keys. */
        lessons: z.array(lessonSchema).min(1).max(18),
        /** The fold-over retrieval page printed last, or null for none (N12, full unit booklets). */
        retrieval: retrievalSchema.nullable().default(null),
        /**
         * The "Do it" revision page printed last, on the back cover, or null for none (N30). With
         * an introduction and a fold-over page it completes the four topic pages: the booklet is
         * then checked to be a multiple of 4 sides with every lesson starting on an odd page.
         */
        revision: revisionSchema.nullable().default(null),
        /**
         * Which part of a split unit this booklet is, or null for a whole unit (N33, Tim 25 November
         * 2026: the school copier finishers staple at most 60 sides, so a long unit prints as parts). The cover
         * code then prints lettered, A4a, A4b (Tim, 29 November 2026); topicPartBooklet makes a part.
         */
        part: z.object({ n: z.number().int().min(1).max(9), of: z.number().int().min(2).max(9) }).strict().nullable().default(null),
        /** The most sides the photocopier can staple (default 60: the school copier finishers, Tim 6 Dec 2026); a longer booklet is reported, and should be split into parts. */
        maxSides: z.number().int().min(4).max(400).default(60),
      })
      .strict()
      .describe("The booklet: cover fields, an optional unit introduction and the lessons in order."),
  })
  .strict();

/**
 * The booklet as the MCP tool advertises it: the revision page's cards are described as "cards as
 * in a lesson" rather than repeating the whole card schema, to keep the tool list within its byte
 * budget. Every call is still checked in full by validateBooklet.
 */
export const bookletToolSchema = bookletSchema.extend({
  document: bookletSchema.shape.document.extend({
    revision: revisionObject
      .extend({ cards: z.array(z.record(z.string(), z.unknown())).min(1).max(12).describe("Booklet cards, exactly as in a lesson section's cards.") })
      .nullable()
      .default(null),
    front: z.record(z.string(), z.unknown()).nullable().default(null).describe("Front pages (N50): goal, met, picture, routeTitles, next, need, school, words [{word, meaning, picture}]; pictures are card items."),
  }),
});

export type Booklet = z.infer<typeof bookletSchema>;
export type BookletDocument = Booklet["document"];
export type Lesson = z.infer<typeof lessonSchema>;
export type Section = z.infer<typeof sectionSchema>;
export type Intro = z.infer<typeof introSchema>;

/** The printed words for a lesson (badge word, full name, end band phrase); "Lesson" unless the booklet names its parts. */
export interface LessonWords {
  /** The word above the number on the start tile and the corner badge. */
  badge: string;
  /** The name before the number in the contents and the teaching notes, e.g. "Mock revision". */
  name: string;
  /** The end band's words before the number, e.g. "End of mock revision". */
  end: string;
  /** false: no number is printed anywhere (lessonNumbered). */
  numbered: boolean;
}
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Lower-case the first letter only when the word is an ordinary word (so "SATs" stays as typed). */
const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
export function lessonWords(doc: { lessonName?: string; lessonBadge?: string; lessonNumbered?: boolean }): LessonWords {
  const name = (doc.lessonName ?? "").trim().replace(/\s+/g, " ") || "Lesson";
  const badge = (doc.lessonBadge ?? "").trim() || capital(name.split(" ").pop() ?? name);
  return { badge, name, end: `End of ${lowerFirst(name)}`, numbered: doc.lessonNumbered !== false };
}
/** "Lesson 3", or the name alone when lessons are not numbered. */
export const lessonLabel = (words: LessonWords, n: number): string => (words.numbered ? `${words.name} ${n}` : words.name);
/** "End of lesson 3", or "End of cover lesson" when lessons are not numbered. */
export const endLabel = (words: LessonWords, n: number): string => (words.numbered ? `${words.end} ${n}` : words.end);
/**
 * The two lines on the start tile and the corner badge: the badge word over the number, or, when lessons are
 * not numbered, the name's first word over the rest ("Cover" over "lesson"), both at the small size.
 */
export function tileLines(words: LessonWords, n: number): { top: string; main: string; small: boolean } {
  if (words.numbered) return { top: words.badge, main: String(n), small: false };
  const [first, ...rest] = words.name.split(" ");
  return rest.length ? { top: capital(first), main: rest.join(" "), small: true } : { top: "", main: capital(first), small: true };
}
/** What is added to a lesson's place (1, 2, 3...) to give its printed number. */
export const lessonShift = (doc: { firstLessonNumber?: number }): number => (doc.firstLessonNumber ?? 1) - 1;
export const LESSON_WORDS: LessonWords = lessonWords({});

/** Letters A to Z, then AA, AB and so on. */
export const questionLetter = (k: number): string => (k < 26 ? String.fromCharCode(65 + k) : questionLetter(Math.floor(k / 26) - 1) + String.fromCharCode(65 + (k % 26)));

/** A question's printed label: a number, a letter, or null for worked and notes cards. */
export type QuestionLabel = number | string | null;

/** The label of every card in a lesson, section by section (N1): one run of numbers, one run of letters. */
export function lessonLabels(lesson: Pick<Lesson, "sections">): QuestionLabel[][] {
  let number = 0,
    letter = 0;
  return lesson.sections.map((s) => {
    // N38: a New step's worked example is unnumbered; the helped question beside it is numbered in the run.
    if (s.kind === "worked" && s.cards[0]?.newStep) return s.cards.map((c, i) => (i === 0 || c.example ? null : ++number));
    if (UNNUMBERED.has(s.kind)) return s.cards.map(() => null);
    if (s.numbering === "letters") return s.cards.map((c) => (c.example ? null : questionLetter(letter++)));
    if (s.numbering === "restart") number = 0;
    return s.cards.map((c) => (c.example ? null : ++number));
  });
}

/** The check-in block's banner words: "Silent starter" for a cover lesson, otherwise "Check in". */
export function checkInWords(lesson: { cover?: unknown }): { start: string; end: string } {
  return lesson.cover ? { start: "Silent starter", end: "End of silent starter" } : { start: "Check in", end: "End of check in" };
}
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-11-28" as "Sat 28 Nov" (UK order). */
export function shortUkDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return `${DAYS[t.getUTCDay()]} ${d} ${MONTHS[m - 1]}`;
}
/** The two lines at the start block's top right of a cover lesson: "Class 10X2" over "Room M4 · Fri 28 Nov". */
export function coverTagLines(cover: LessonCover): [string, string] {
  const squash = (s: string) => s.trim().replace(/\s+/g, " ");
  return [`Class ${squash(cover.className)}`, `Room ${squash(cover.room)} · ${shortUkDate(cover.date)}`];
}

export const sectionTitle = (s: Pick<Section, "kind" | "title">) => s.title.trim() || SECTION_TITLES[s.kind];

export function isBooklet(input: unknown): boolean {
  return (input as { document?: { kind?: unknown } } | null)?.document?.kind === "booklet-a4";
}

/** Parses a booklet and builds any diagram specs into envelopes. Throws with the first problem's path. */
export function validateBooklet(input: unknown): Booklet {
  const r = bookletSchema.safeParse(input);
  if (!r.success) {
    const issue = r.error.issues[0];
    throw withFields(Error(`${issue.path.join(".") || "booklet"}: ${issue.message}`), r.error);
  }
  return resolveBookletDiagrams(r.data);
}

export const resolveLesson = (lesson: Lesson): Lesson => ({ ...lesson, sections: lesson.sections.map((s) => ({ ...s, cards: s.cards.map(resolveCard) })) });

export function resolveBookletDiagrams(b: Booklet): Booklet {
  const r = b.document.revision;
  const f = b.document.front;
  // N50 front pictures are saved as envelopes too, so a tool's later defaults never change a saved cover.
  const front = f ? { ...f, picture: resolveLeaves(f.picture), words: f.words.map((w) => ({ ...w, picture: resolveLeaves(w.picture) })) } : f;
  return { ...b, document: { ...b.document, lessons: b.document.lessons.map(resolveLesson), revision: r ? { ...r, cards: r.cards.map(resolveCard) } : r, front } };
}

/** Every card of a lesson with its section, for editors and checks. */
export function lessonCards(lesson: Lesson): { section: number; card: number; value: Card }[] {
  return lesson.sections.flatMap((s, si) => s.cards.map((c, ci) => ({ section: si, card: ci, value: c })));
}
