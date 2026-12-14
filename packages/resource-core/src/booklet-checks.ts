/* eslint-disable @typescript-eslint/no-explicit-any -- the checks read saved booklet JSON as written, like the build script did. */
/**
 * Script checks for one booklet lesson (Tim, 27 November 2026: "run the script checks"). They take over the
 * mechanical part of the reviewers' work. findings: exact rules, a build fails on them. warnings: heuristics
 * (T10 give-aways, P10 lone words) that a person looks at; they do not fail a build.
 *
 * One copy for everyone: the booklet build script (a3-worksheets/tools/build-booklet.mjs) imports this through
 * its bundle, and the Booklet builder runs it live on the lesson being edited.
 *
 * Usage: scriptChecks({ source, lesson, lessonNumber, pages: { pupil: [svg] } })
 *   source = the saved lesson source ({ working: [...] , booklet }), lesson = one lesson of its booklet.
 */
import { validateBooklet, type Booklet } from "./booklet";
import { modelSection } from "./booklet-model";
import { bookletGaps, issuePlace, lessonPagesOf, renderBooklet } from "./booklet-render";
import { diagramEnvelope } from "./schema";
import { measureProblem, measureSoft, measureTargets } from "../../diagram-core/src/measure-lines";
import { levelForYear, MEASURE_LEVEL_NAMES, MEASURE_LEVELS, type MeasureLevel } from "../../envelope-core/src/measure-lines";

type J = any;

export interface ScriptCheck {
  /** The booklet standard rule, such as "M1" or "N18". */
  check: string;
  /** Where on the lesson, in the printed labels' words. */
  where: string;
  message: string;
}
export interface ScriptCheckResult {
  findings: ScriptCheck[];
  warnings: ScriptCheck[];
}
export interface ScriptCheckInput {
  /** The saved source: its `working` list is the stored working the answers are checked against. */
  source: { working?: J[] } & Record<string, unknown>;
  lesson: J;
  /** 1-based lesson number, for "From lessons ..." headings. */
  lessonNumber: number;
  pages: { pupil?: string[]; answers?: string[] };
}

export const RULER = "Draw with a ruler and a pencil. Write with a pen.";
/**
 * N54: words saying the decimal point moves ("the point moves 4 places left", "move the decimal point"). A point on a
 * diagram that moves (loci) is not caught: the words must name the decimal point, a number of places or a direction.
 */
export const POINT_MOVES =
  /\bdecimal point (?:moves?|moved|moving|goes|jumps?|shifts?|hops?)\b|\b(?:moves?|moved|moving|shifts?|shifting|jumps?) the decimal point\b|\bpoint (?:moves?|moved|moving|goes|jumps?|shifts?|hops?)\s*(?::|\d|(?:one|two|three|four|five|six|seven|eight|nine|ten|a|\d+) places?\b|(?:to the )?(?:left|right)\b)|\bplaces? the point (?:moves?|moved|goes)\b|\b(?:moves?|moved|moving) the point (?:the (?:wrong|right) way|\d|(?:to the )?(?:left|right))/i;
const strip = (t: unknown) =>
  String(t ?? "")
    .replace(/(\d)([½¼¾⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/g, "$1 $2")
    .normalize("NFKC")
    .replace(/⁄/g, "/")
    .replace(/\*/g, "")
    .replace(/(\d)\{(\d+)\/(\d+)\}/g, "$1 $2/$3")
    .replace(/\{(\d+)\/(\d+)\}/g, "$1/$2")
    .replace(/\s+/g, " ")
    .trim();
const norm = (t: unknown) => strip(t).replace(/[−–]/g, "-").replace(/(\d) (\d+\/\d+)/g, "$1+$2").replace(/\s/g, "").toLowerCase();

interface Label {
  si: number;
  ci: number;
  label: string;
  part?: string;
  item?: J;
  kind: "we" | "ot" | "q";
}

// ---- printed labels, as the renderer numbers them: letters for the check in and "From ..." cards, then one run of numbers.
function labels(lesson: J): Label[] {
  // A cover lesson (lesson.cover, Tim 27 Nov 2026) numbers its Silent starter 1 to 8 and restarts at 1 for the stages:
  // its stored working names them "Silent starter 1" ... "Silent starter 8", then 1, 2, 3 ...
  const out: Label[] = [];
  let letter = 0,
    num = 0,
    starter = 0,
    opening = true;
  lesson.sections.forEach((s: J, si: number) => {
    if (s.kind !== "check-in" && !(s.kind === "practice" && /^From /i.test(s.title ?? ""))) opening = false;
    if (lesson.cover && !opening && s.numbering === "restart") num = 0;
    s.cards.forEach((c: J, ci: number) => {
      if (c.example || s.kind === "notes") {
        // A teaching card among the questions (card.example) or a notes card: printed unnumbered, read like a worked example.
        out.push({ si, ci, label: "Example", kind: "we" });
        return;
      }
      if (s.kind === "worked" && (ci === 0 || !s.cards[0]?.newStep)) {
        out.push({ si, ci, label: ci === 0 ? "Worked example" : "Our turn", kind: ci === 0 ? "we" : "ot" });
        return;
      }
      const label = opening ? (lesson.cover ? "Silent starter " + ++starter : "Check in " + String.fromCharCode(65 + letter++)) : String(++num);
      const parts = c.items.filter((i: J) => i.type === "part");
      if (parts.length) parts.forEach((p: J, k: number) => out.push({ si, ci, label, part: "abcdefgh"[k], item: p, kind: "q" }));
      else out.push({ si, ci, label, kind: "q" });
    });
  });
  return out;
}

function cardAnswers(items: J[] | undefined): J[] {
  const a: J[] = [];
  for (const i of items ?? []) {
    if (i.type === "answerLine" && i.answer) a.push(i.answer);
    if (i.type === "choice" && Number.isInteger(i.answer)) a.push(["ABCD"[i.answer], i.options?.[i.answer] ?? ""]);
    if (i.type === "part") continue;
    if (i.items) a.push(...cardAnswers(i.items));
  }
  return a;
}

// Everything printed on the pupil copy of a card (no answers), as plain text.
function cardText(card: J): string {
  const t: string[] = [card.title ?? ""];
  const walk = (items: J[] | undefined) => {
    for (const i of items ?? []) {
      if (i.type === "text" || i.type === "part") t.push(i.text ?? "");
      if (i.type === "choice") t.push(...(i.options ?? []));
      if (i.type === "steps") t.push(...(i.steps ?? []).map((s: J) => s.text));
      if (i.type === "answerLine") t.push(i.prefix ?? "", i.suffix ?? "");
      if (i.type === "diagram" && i.diagram?.tool === "ratio-table") for (const r of i.diagram.spec?.table ?? []) t.push(r.filter((v: string) => !/^\[/.test(v)).join(" | "));
      if (i.items) walk(i.items);
    }
  };
  walk(card.items);
  return strip(t.join("\n"));
}

const graphs = (items: J[] | undefined, out: J[] = []): J[] => {
  for (const i of items ?? []) {
    if (i.type === "diagram" && i.diagram?.tool === "graph" && i.diagram.spec?.axes) out.push(i.diagram.spec);
    if (i.items) graphs(i.items, out);
  }
  return out;
};
const tables = (items: J[] | undefined, out: J[] = []): J[] => {
  for (const i of items ?? []) {
    if (i.type === "diagram" && i.diagram?.tool === "ratio-table" && i.diagram.spec?.table) out.push({ ...i.diagram.spec, beside: !!i.beside });
    if (i.items) tables(i.items, out);
  }
  return out;
};

// Signatures that would let a pupil read off another question's answer: movements, printed ratio rows, equations, coordinates.
function signatures(card: J, view = "pupil"): Set<string> {
  const sig = new Set<string>();
  const text = cardText(card).replace(/[−–]/g, "-");
  for (const m of text.matchAll(/(\d+(?:\/\d+)?) (?:squares? )?right,? (?:then )?(-?\d+(?:\/\d+)?) (?:squares? )?(down|up)/g))
    sig.add(`movement ${m[1]} right, ${m[3] === "down" ? "-" : ""}${m[2].replace("-", "")} up`);
  for (const m of text.matchAll(/\by ?= ?[^,.;”"\n]+/g)) sig.add("equation " + m[0].replace(/\s/g, ""));
  for (const m of text.matchAll(/\((-?\d+), ?(-?\d+)\)/g)) sig.add(`point (${m[1]}, ${m[2]})`);
  for (const t of tables(card.items)) for (const r of t.table ?? []) if (r.length === 2 && r.every((v: string) => v && !/^\[/.test(v)) && r[0] !== "1") sig.add(`ratio row ${norm(r[0])} | ${norm(r[1])}`);
  for (const g of graphs(card.items)) {
    const seg = (g.objects ?? []).filter((o: J) => o.kind === "segment" && o.strokeStyle === "dashed" && (view === "answers" || !o.answerOnly));
    const h = seg.find((o: J) => o.start.y === o.end.y),
      v = seg.find((o: J) => o.start.x === o.end.x);
    if (h && v) {
      const dx = Math.abs(h.end.x - h.start.x),
        dy = v.end.y - v.start.y;
      sig.add(`movement ${dx} right, ${dy} up`);
    }
  }
  return sig;
}

interface SvgText {
  x: number;
  y: number;
  size: number;
  text: string;
  plain: string;
}
interface SvgCard {
  y: number;
  b: number;
  x: number;
  dotted: number[];
  boxes: { y: number; b: number }[];
  texts: SvgText[];
  svgs: { table: boolean; x: number; y: number; b: number }[];
}

// ---- SVG reading: absolute positions from translate()s; nested diagram <svg>s are boxes.
function svgItems(svg: string): SvgCard[] {
  const cards: SvgCard[] = [];
  const stack: { x: number; y: number; card: SvgCard | null }[] = [{ x: 0, y: 0, card: null }];
  let depth = 0,
    inner = 0,
    curText: SvgText | null = null,
    italic = 0;
  const spans: boolean[] = [];
  const re = /<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  const attr = (a: string, n: string) => {
    const r = a.match(new RegExp(`\\s${n}="([^"]*)"`));
    return r ? r[1] : undefined;
  };
  while ((m = re.exec(svg))) {
    const [, close, tag, a = "", self, txt] = m;
    const top = stack[stack.length - 1];
    if (txt !== undefined) {
      if (curText && !inner) {
        curText.text += txt;
        curText.plain += italic ? txt.replace(/\S/g, "§") : txt;
      }
      continue;
    }
    if (tag === "svg" && depth > 0 && !close) {
      if (!inner && top.card) {
        const y0 = top.y + +(attr(a, "y") ?? 0),
          x0 = top.x + +(attr(a, "x") ?? 0);
        top.card.boxes.push({ y: y0, b: y0 + +attr(a, "height")! });
        top.card.svgs.push({ table: attr(a, "aria-label") === "Ratio table", x: x0, y: y0, b: y0 + +attr(a, "height")! });
      }
      if (!self) inner++;
      continue;
    }
    if (tag === "svg" && close) {
      if (inner) inner--;
      else depth--;
      continue;
    }
    if (tag === "svg") {
      depth++;
      continue;
    }
    if (inner) continue;
    if (tag === "g" && !close) {
      const t = (attr(a, "transform") ?? "").match(/translate\(([-\d.]+),\s*([-\d.]+)\)/);
      stack.push({ x: top.x + (t ? +t[1] : 0), y: top.y + (t ? +t[2] : 0), card: top.card });
      if (self) stack.pop();
      continue;
    }
    if (tag === "g" && close) {
      stack.pop();
      continue;
    }
    if (tag === "rect" && attr(a, "stroke") === "#7f8a98" && attr(a, "rx") === "2") {
      const c: SvgCard = { y: top.y + +attr(a, "y")!, b: top.y + +attr(a, "y")! + +attr(a, "height")!, x: top.x, dotted: [], boxes: [], texts: [], svgs: [] };
      cards.push(c);
      top.card = c;
      continue;
    }
    if (tag === "tspan" && !close && !self) {
      const it = attr(a, "font-style") === "italic";
      spans.push(it);
      if (it) italic++;
      continue;
    }
    if (tag === "tspan" && close) {
      if (spans.pop()) italic--;
      continue;
    }
    if (!top.card) continue;
    if (tag === "line") {
      const y = top.y + Math.max(+attr(a, "y1")!, +attr(a, "y2")!);
      if (attr(a, "stroke-dasharray") === "0.05 1.05") top.card.dotted.push(y);
      else top.card.boxes.push({ y, b: y });
    }
    if (tag === "rect") top.card.boxes.push({ y: top.y + +(attr(a, "y") ?? 0), b: top.y + +(attr(a, "y") ?? 0) + +(attr(a, "height") ?? 0) });
    if (tag === "text" && !close) {
      curText = { x: top.x + +(attr(a, "x") ?? 0), y: top.y + +(attr(a, "y") ?? 0), size: +(attr(a, "font-size") ?? 0), text: "", plain: "" };
      top.card.texts.push(curText);
      if (self) curText = null;
    }
    if (tag === "text" && close) curText = null;
  }
  for (const c of cards)
    for (const t of c.texts) {
      t.text = t.text.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
      c.boxes.push({ y: t.y - t.size, b: t.y });
    }
  return cards;
}

export function scriptChecks({ source, lesson, lessonNumber, pages }: ScriptCheckInput): ScriptCheckResult {
  const findings: ScriptCheck[] = [],
    warnings: ScriptCheck[] = [];
  const fail = (check: string, where: string, message: string) => findings.push({ check, where, message });
  const warn = (check: string, where: string, message: string) => warnings.push({ check, where, message });
  const L = labels(lesson);
  const placeOf = (si: number, ci: number) => {
    const l = L.find((x) => x.si === si && x.ci === ci);
    return l ? (l.kind === "q" ? (/^\d/.test(l.label) ? `question ${l.label}` : l.label) : `${lesson.sections[si].title}, ${l.label}`) : `section ${si + 1}`;
  };

  // L13 as relaxed by N4 (booklet standard): the ruler sentence is printed at the FIRST your turn where pupils draw, not repeated.
  let rulerDone = false;
  lesson.sections.forEach((s: J, si: number) => {
    if (s.kind !== "practice" || rulerDone) return;
    const draws = s.cards.some((c: J) => graphs(c.items).some((g) => (g.objects ?? []).some((o: J) => o.answerOnly)) || /\bdraw\b/i.test(cardText(c)));
    if (!draws) return;
    rulerDone = true;
    if (!strip(s.instruction).includes(RULER))
      fail(
        "L13",
        `"${s.title}" section (${placeOf(si, 0)} on)`,
        `Pupils draw on a grid here, but the section instruction ${s.instruction ? `is "${strip(s.instruction)}"` : "is empty"}. The first section where pupils draw must include "${RULER}" (N4: once, not repeated).`,
      );
  });

  // N13: retrieval names real earlier lessons; never "From earlier".
  lesson.sections.forEach((s: J, si: number) =>
    [s.title, ...s.cards.map((c: J) => c.title)].forEach((t: J, k: number) => {
      const txt = strip(t);
      if (/^From earlier/i.test(txt)) fail("N13", placeOf(si, Math.max(0, k - 1)), `"${txt}": name the source lessons, never "From earlier".`);
      const m = txt.match(/^From lessons? ([\d ,and]+)/i);
      if (m) for (const n of m[1].match(/\d+/g) ?? []) if (+n >= lessonNumber) fail("N13", placeOf(si, Math.max(0, k - 1)), `"${txt}" names lesson ${n}, which is not before this lesson (${lessonNumber}).`);
    }),
  );

  // N43 (Tim, 5 December 2026): lines pupils measure with a protractor are long enough that they never extend them.
  // The lesson's level comes from source.measureLevel, else source.year (7 or "Y7"), else a "Y7..." source.code
  // (Y7 Supported, Y8-9 Standard, Y10-11 Exam);
  // the Challenge is always allowed Exam level, the hardest. Unknown year: Exam level, with a warning to give it.
  {
    const asked = String((source as J).measureLevel ?? "").trim().toLowerCase(),
      yearOf = (v: unknown) => Number((String(v ?? "").trim().match(/^(?:Y|Year\s*)?(\d+)$/i) ?? [])[1]) || undefined,
      year = yearOf((source as J).year) ?? yearOf((String((source as J).code ?? "").match(/^Y\d+/i) ?? [])[0]);
    const given: MeasureLevel | undefined = (MEASURE_LEVELS as readonly string[]).includes(asked) ? (asked as MeasureLevel) : levelForYear(year);
    let unknownLevel = false;
    const diagrams = (items: J[] | undefined, out: J[] = []): J[] => {
      for (const i of items ?? []) {
        if (i.type === "diagram" && i.diagram?.tool) out.push(i.diagram);
        if (i.items) diagrams(i.items, out);
      }
      return out;
    };
    lesson.sections.forEach((s: J, si: number) => {
      const challenge = s.kind === "challenge" || /Challenge/i.test(s.title ?? "");
      (s.cards ?? []).forEach((c: J, ci: number) => {
        for (const d of diagrams(c.items)) {
          let targets;
          try {
            targets = measureTargets(d.tool, diagramEnvelope(d));
          } catch {
            continue; // An invalid diagram is reported by the build itself.
          }
          if (!targets.length) continue;
          if (!given && !challenge) unknownLevel = true;
          const level: MeasureLevel = challenge || !given ? "exam" : given;
          for (const t of targets) {
            const problem = measureProblem(t, level);
            if (!problem) continue;
            const message = `${problem.charAt(0).toUpperCase()}${problem.slice(1)} Lengthen the lines, or mark the diagram "not accurately drawn" if pupils do not measure it.`;
            // A soft target may not be measured at all (a triangle whose angle is calculated, a pie chart only read): warn.
            (measureSoft(t, level) ? warn : fail)("N43", placeOf(si, ci), message);
          }
        }
      });
    });
    if (asked && !(MEASURE_LEVELS as readonly string[]).includes(asked))
      warn("N43", "lesson", `source.measureLevel "${String((source as J).measureLevel)}" is not supported, standard or exam, so it was ignored.`);
    if (unknownLevel) warn("N43", "lesson", `Pupils measure angles in this lesson, but the source gives no year or measureLevel, so the lines were checked at ${MEASURE_LEVEL_NAMES.exam} level only. Give source.year as 7 or "Y7" (or source.measureLevel: supported, standard or exam).`);
  }

  // N35 (Tim, 28 November 2026): every stage has one "spot the mistake" or "explain why" card, from the lesson's
  // misconception list. A stage runs from a START banner to the next one; the Challenge is not a stage. Cover lessons are exempt.
  if (!lesson.cover) {
    // Mistake phrasings only: "error" alone would pass every error-intervals stage, "says" every "the table says".
    const MISTAKE = /\bmistakes?\b|\b(?:an|the|any) errors?\b|\berrors? in\b|spot the|explain why|is (?:\S+ ){1,3}(?:correct|right)\?|\b[A-Z][a-z]+ (?:says|thinks|claims|said|thought|claimed)\b/;
    let stage: { name: string; si: number; found: boolean } | null = null;
    const close = () => {
      if (stage && !stage.found) fail("N35", `"${stage.name}" (${placeOf(stage.si, 0)} on)`, 'This stage has no "spot the mistake" or "explain why" card. Add one, built from the lesson\'s misconception list (N35).');
    };
    lesson.sections.forEach((s: J, si: number) => {
      if (s.kind === "challenge" || /Challenge/i.test(s.title ?? "")) {
        close();
        stage = null;
        return;
      }
      if (strip(s.startBanner)) {
        close();
        stage = { name: strip(s.startBanner), si, found: false };
      }
      if (stage && (s.kind === "mistake" || (s.kind !== "worked" && (MISTAKE.test(strip(s.title)) || s.cards.some((c: J) => MISTAKE.test(strip(cardText(c)))))))) stage.found = true;
    });
    close();
  }

  // M1: stored working uses the printed labels, in order, with the same answers.
  const want = L.filter((l) => l.kind === "q").map((l) => l.label + (l.part ? " " + l.part : ""));
  const stored = (source.working ?? []).filter((w: J) => !/^Our turn|^Worked|^Example/i.test(String(w.q))).map((w: J) => String(w.q) + (w.part ? " " + w.part : ""));
  const missing = want.filter((x) => !stored.includes(x)),
    extra = stored.filter((x: string) => !want.includes(x));
  if (missing.length) fail("M1", "stored working", `No stored working for printed ${missing.join(", ")}.`);
  if (extra.length) fail("M1", "stored working", `Stored working for ${extra.join(", ")}, which the page does not print.`);
  if (!missing.length && !extra.length && want.join() !== stored.join()) warn("M1", "stored working", "The stored working is not in printed order.");
  for (const l of L.filter((x) => x.kind === "q")) {
    const w = (source.working ?? []).find((w: J) => String(w.q) === l.label && (w.part ?? undefined) === l.part);
    if (!w || w.answer === undefined || w.open) continue;
    const card = lesson.sections[l.si].cards[l.ci];
    const printed = cardAnswers(l.item ? l.item.items : card.items);
    if (printed.length !== 1) continue;
    const alts = ([] as J[]).concat(printed[0]).filter(Boolean);
    const ok = [w.answer, ...(w.accept ?? [])].some((a: J) => alts.some((p) => norm(a) === norm(p) || (norm(p).length > 3 && norm(a).includes(norm(p)))));
    if (!ok) fail("M1", l.label + (l.part ? " " + l.part : ""), `The answers copy prints "${strip(alts[0])}" but the stored answer is "${strip(w.answer)}".`);
  }

  // P9: no marked point or drawn triangle side on the outermost grid line (unless on an axis).
  lesson.sections.forEach((s: J, si: number) =>
    s.cards.forEach((c: J, ci: number) =>
      graphs(c.items).forEach((g) => {
        const ax = g.axes,
          xs = [-(ax.x.negativeSquares ?? 0) * ax.x.unitsPerSquare, ax.x.positiveSquares * ax.x.unitsPerSquare],
          ys = [-(ax.y.negativeSquares ?? 0) * ax.y.unitsPerSquare, ax.y.positiveSquares * ax.y.unitsPerSquare];
        const edge = (p: J) => (xs.includes(p.x) && p.x !== 0) || (ys.includes(p.y) && p.y !== 0);
        for (const o of g.objects ?? []) {
          if (o.kind === "point" && edge(o.position) && o.position.x !== 0 && o.position.y !== 0)
            fail("P9", placeOf(si, ci), `The marked point (${o.position.x}, ${o.position.y}) is on the edge of the grid. Make the grid one square bigger or move the line.`);
          if (o.kind === "segment" && ((o.start.x === o.end.x && xs.includes(o.start.x) && o.start.x !== 0) || (o.start.y === o.end.y && ys.includes(o.start.y) && o.start.y !== 0)))
            fail("P9", placeOf(si, ci) + (o.answerOnly ? " (answers copy)" : ""), `A triangle side from (${o.start.x}, ${o.start.y}) to (${o.end.x}, ${o.end.y}) runs along the edge of the grid.`);
        }
      }),
    ),
  );

  const turnGroups: { si: number; title: string; labels: (string | undefined)[] }[] = [];
  // B12: the your turns of one section share one layout: same grid, same ratio table, same answer line.
  lesson.sections.forEach((s: J, si: number) => {
    if (s.kind !== "practice" || /^From |Challenge/i.test(s.title ?? "")) return;
    const shape = (c: J) => {
      const g = graphs(c.items)[0],
        t = tables(c.items)[0];
      return (
        g && {
          grid: `${g.axes.x.negativeSquares ?? 0}-${g.axes.x.positiveSquares} by ${g.axes.y.negativeSquares ?? 0}-${g.axes.y.positiveSquares}, ${g.axes.y.unitsPerSquare} a square`,
          table: t ? `${t.table.length} row${t.table.length === 1 ? "" : "s"}${t.columns?.some((h: string) => h && !/^\[/.test(h)) ? " with headings" : ""}${t.beside ? ", beside the grid" : ", under the grid"}` : "no table",
        }
      );
    };
    const prefix = (c: J) => {
      const a: string[] = [];
      const w = (it: J[] | undefined) => {
        for (const i of it ?? []) {
          if (i.type === "answerLine") a.push(strip(i.prefix));
          if (i.items) w(i.items);
        }
      };
      w(c.items);
      return a[0] ?? "";
    };
    const counts: Record<string, number> = {};
    for (const c of s.cards) counts[prefix(c)] = (counts[prefix(c)] ?? 0) + 1;
    const common = Object.entries(counts)
      .filter(([k]) => k)
      .sort((a, b) => b[1] - a[1])[0]?.[0];
    const turns = s.cards
      .map((c: J, ci: number) => ({ ci, sh: !c.example && shape(c), named: /\bsays\b|’s (table|line|graph)/i.test(cardText(c)), same: prefix(c) === common }))
      .filter((x: J) => x.sh && !x.named && x.same);
    if (turns.length < 2) return;
    turnGroups.push({ si, title: s.title, labels: turns.map((t: J) => L.find((l) => l.si === si && l.ci === t.ci)?.label) });
    for (const k of ["grid", "table"] as const) {
      const kinds = [...new Set(turns.map((t: J) => t.sh[k]))] as string[];
      if (kinds.length > 1)
        (k === "grid" && new Set(turns.map((t: J) => t.sh.grid.split(",")[0])).size === 1 ? warn : fail)(
          "B12",
          `"${s.title}" section, ${turns.map((t: J) => placeOf(si, t.ci)).join(", ")}`,
          `The your turns do not share one layout: ${k}s ${kinds
            .map(
              (v) =>
                `"${v}" (${turns
                  .filter((t: J) => t.sh[k] === v)
                  .map((t: J) => placeOf(si, t.ci).replace("question ", "Q"))
                  .join(", ")})`,
            )
            .join(" vs ")}.`,
        );
    }
  });

  // T10 (warning): the same movement, ratio row, equation or point printed in two cards lets a pupil copy an answer.
  const sigs: { si: number; ci: number; kind: Label["kind"] | undefined; sig: Set<string> }[] = [];
  lesson.sections.forEach((s: J, si: number) => s.cards.forEach((c: J, ci: number) => sigs.push({ si, ci, kind: L.find((l) => l.si === si && l.ci === ci)?.kind, sig: signatures(c) })));
  for (let a = 0; a < sigs.length; a++)
    for (let b = a + 1; b < sigs.length; b++) {
      const A = sigs[a],
        B = sigs[b];
      if (A.kind !== "q" && B.kind !== "q") continue; // worked examples and Our turns only rehearse: the design
      const both = [...A.sig].filter((x) => B.sig.has(x));
      if (both.length) warn("T10", `${placeOf(A.si, A.ci)} and ${placeOf(B.si, B.ci)}`, `Both print the same ${both.join("; ")}. Check that neither gives away the other's answer.`);
    }
  // T10 (warning): a part's answer printed in another part of the same card.
  for (const s of lesson.sections)
    s.cards.forEach((c: J, ci: number) => {
      const parts = c.items.filter((i: J) => i.type === "part");
      if (parts.length < 2) return;
      parts.forEach((p: J, k: number) => {
        for (const ans of cardAnswers(p.items)) {
          if (Array.isArray(ans) || norm(ans).length < 2 || /^[a-d]$/.test(norm(ans))) continue;
          parts.forEach((q: J, j: number) => {
            if (j !== k && norm(q.text).includes(norm(ans))) warn("T10", `${placeOf(lesson.sections.indexOf(s), ci)} ${"abcdefgh"[j]}`, `Part ${"abcdefgh"[j]} prints "${strip(ans)}", the answer to part ${"abcdefgh"[k]}.`);
          });
        }
      });
    });

  // Page checks on the drawn pupil copy.
  (pages.pupil ?? []).forEach((svg, pi) => {
    const side = `side ${pi + 1}`;
    for (const c of svgItems(svg)) {
      // N18: the answer line sits at the foot of its card.
      if (c.dotted.length) {
        const low = Math.max(...c.dotted),
          last = Math.max(low, ...c.boxes.map((b) => b.b));
        const blank = c.b - last;
        if (low >= last - 15 && blank > 15)
          fail("N18", `${side}, card at ${Math.round(c.y)} mm`, `The answer line floats with ${Math.round(blank)} mm of blank card under it ("${(c.texts.find((t) => t.text.trim())?.text ?? "").trim().slice(0, 40)}"). Move the working space above it.`);
      }
      // P10 (warning): a wrapped line that leaves one short word alone.
      const lines = c.texts.filter((t) => t.text.trim()).sort((a, b) => a.x - b.x || a.y - b.y);
      for (let i = 1; i < lines.length; i++) {
        const p = lines[i - 1],
          t = lines[i];
        const wrapped = Math.abs(p.x - t.x) < 0.05 && p.size === t.size && t.y - p.y > 1.05 * t.size && t.y - p.y < 1.7 * t.size;
        const next = lines[i + 1],
          continues = next && Math.abs(next.x - t.x) < 0.05 && next.size === t.size && next.y - t.y < 1.7 * t.size;
        if (wrapped && !continues && t.text.trim().length <= 7 && p.text.trim().length > 20) warn("P10", side, `"${t.text.trim()}" is alone on its line after "…${p.text.trim().slice(-30)}".`);
      }
      // M9 / N16: true minus signs; maths letters in serif italic (the renderer prints them as 𝑥, 𝑦).
      for (const t of c.texts) {
        if (/(^|[\s(=:,])-(?=\s*[\d½¼¾]|\s*$)/.test(t.text)) fail("M9", side, `A hyphen prints where a minus sign belongs: "${t.text.trim().slice(0, 40)}".`);
        if (/(^|[^A-Za-z’'§])[xy] ?=|\d[xy]\b/.test(t.plain)) fail("M9", side, `A maths letter prints upright: "${t.text.trim().slice(0, 40)}". Mark it as maths (*x*).`);
      }
    }
  });
  // B12 on the drawn page: each your turn of a section puts its ratio table in the same place relative to its grid.
  const placed: Record<string, { dx: number; dy: number }> = {};
  (pages.pupil ?? []).forEach((svg) => {
    for (const c of svgItems(svg)) {
      const label = (c.texts.find((t) => t.text.trim())?.text ?? "").trim();
      const g = c.svgs.find((v) => !v.table),
        t = c.svgs.find((v) => v.table);
      if (g && t) placed[label] = { dx: t.x - g.x, dy: t.y - g.b };
    }
  });
  for (const grp of turnGroups) {
    const at = grp.labels.filter((l): l is string => !!l && !!placed[l]).map((l) => ({ l, ...placed[l] }));
    if (at.length < 2) continue;
    const key = (p: { dx: number; dy: number }) => `${Math.round(p.dx / 5)}:${Math.round(p.dy / 5)}`;
    const counts: Record<string, number> = {};
    for (const p of at) counts[key(p)] = (counts[key(p)] ?? 0) + 1;
    const common = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    const odd = at.filter((p) => key(p) !== common);
    if (odd.length && odd.length < at.length)
      fail(
        "B12",
        `"${grp.title}" section, question ${odd.map((p) => p.l).join(", ")}`,
        `The ratio table sits in a different place from the other your turns (${odd.map((p) => `Q${p.l}: ${Math.round(p.dx)} mm right of the grid, ${Math.round(p.dy)} mm below it`).join("; ")}; the others: ${at
          .filter((p) => key(p) === common)
          .map((p) => "Q" + p.l)
          .join(", ")}).`,
      );
  }
  // N47 (Tim, 9 December 2026): a listed answer separates its outcomes with a comma and a wide gap, never single spaces
  // ("CV CM CS CL" read as one word). Plain dotted lines only: one slot per outcome would give the count away.
  lesson.sections.forEach((s: J, si: number) =>
    s.cards.forEach((c: J, ci: number) => {
      const walk = (items: J[] | undefined): void => {
        for (const i of items ?? []) {
          if (i.type === "answerLine" && typeof i.answer === "string") {
            // Codes need a letter somewhere, so a number spaced in thousands ("1 000 000") is never read as a list.
            const raw = i.answer.trim();
            const tokens = strip(i.answer).trim().split(/\s+/);
            const codes = (list: string[]) => list.length >= 3 && list.every((t) => /^[A-Z0-9]{1,6}$/.test(t));
            if (codes(tokens) && tokens.some((t: string) => /[A-Z]/.test(t)))
              fail("N47", placeOf(si, ci), `The answer "${strip(i.answer)}" lists outcomes with only spaces between them. Write "${tokens.join(",   ")}" (a comma and a wide gap after each).`);
            // Commas but a narrow gap ("CV, CM, CS"): at least one space after each comma marks a list (so "1,000,000" is not one).
            const items = raw.split(/,(?=\s)/).map((t: string) => t.trim());
            if (codes(items) && /,\s{1,2}(?=\S)/.test(raw))
              fail("N47", placeOf(si, ci), `The answer "${raw}" needs a wider gap after each comma. Write "${items.join(",   ")}".`);
          }
          if (i.items) walk(i.items);
        }
      };
      walk(c.items);
    }),
  );


  // N48 (Tim, 9 December 2026): the ELC profile's checks, for a booklet saved with profile "elc".
  const saved = (source as J).booklet;
  const li = saved?.document?.lessons?.indexOf(lesson) ?? -1;
  if (saved?.document?.profile === "elc" && li >= 0) {
    const whole = renderBooklet(validateBooklet(saved), { view: "pupil", style: "mathsdock" });
    const first = whole.lessonPages[li];
    const r = elcChecks(lesson, whole.cards.filter((c) => c.lesson === li + 1).map((c) => ({ ...c, page: c.page - first + 1 })));
    findings.push(...r.findings);
    warnings.push(...r.warnings);
  }
  // N51 (Tim, 10 December 2026): an engine-first lesson file (one with `made`) ships its Model boards, one on the first
  // question of each skill. Every worked section followed by its stage's questions needs a launch that Present ties to
  // it (modelSection). Unit booklets gather their lessons' launches, so only a one-lesson source is checked; lessons
  // built before N49 are left to their next engine-first rebuild.
  const engineFirst = Array.isArray((source as J).made) ? (source as J).made.length > 0 : !!(source as J).made && Object.keys((source as J).made).length > 0;
  if (engineFirst && saved?.document?.lessons?.length === 1 && li === 0) {
    const sections: J[] = lesson.sections ?? [];
    const launches: J[] = Array.isArray((source as J).launches) ? (source as J).launches : [];
    // A whiteboards-only launch (one on every engine question, 12 Dec 2026) has no Model, so it ties no worked section.
    const tied = new Set(launches.filter((l) => (l?.lesson ?? 0) === 0 && Number.isInteger(l?.section) && l?.whiteboards !== true).map((l) => modelSection(sections, l.section)));
    sections.forEach((s, si) => {
      if (s.kind !== "worked" || tied.has(si)) return;
      const asks = sections.some((_, qi) => qi > si && sections[qi].kind !== "worked" && modelSection(sections, qi) === si);
      if (asks)
        fail("N51", `"${strip(s.title) || "Worked example"}" (section ${si + 1})`, "No Model board for this skill. Add a launch on its first question (launchlib.py engine_launch, or hand_launch where no family makes it), then run check-launches.mjs.");
    });
  }
  // Group repeated findings of one kind on one side into one line each.
  const seen = new Set<string>();
  const dedupe = (list: ScriptCheck[]) =>
    list.filter((f) => {
      const k = f.check + f.where + f.message;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  return { findings: dedupe(findings), warnings: dedupe(warnings) };
}

/** The printed text of SVG pages, one text element after another, for the wording rules. */
export function svgPlainText(pages: string[]): string {
  const out: string[] = [];
  for (const svg of pages) for (const m of svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)) out.push(m[1].replace(/<[^>]*>/g, ""));
  return out.join("\n").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

/** A saved lesson source as threads write it: the booklet, its stored working and how many sides each lesson has. */
export interface LessonSource {
  booklet: Booklet;
  working?: J[];
  sides?: number;
  lessonNumber?: number;
  [key: string]: unknown;
}

/**
 * Every lesson check the booklet build makes that does not need files on disk: layout (P1), empty space (N21),
 * sides (B2), cycles (B9), cover lessons (B11), check in (B7), multiple choice (B14), wording (L14, N14) and the
 * script checks. The build adds only its file checks (Word files, the PDF text). `pupilText` is the pupil copy's
 * text when the caller has it (the build reads the PDF); otherwise it is read from the drawn pages.
 */
/** The steps marked new (N38) anywhere in these items, parts included. */
function newSteps(items: readonly unknown[]): unknown[] {
  return items.flatMap((i) => {
    const it = i as { type?: string; steps?: { isNew?: boolean }[]; items?: unknown[] };
    return [...(it.type === "steps" ? (it.steps ?? []).filter((t) => t.isNew) : []), ...(Array.isArray(it.items) ? newSteps(it.items) : [])];
  });
}

export function lessonChecks(source: LessonSource, li: number, options: { pupilText?: string } = {}): ScriptCheckResult & { pages: { pupil: string[]; answers: string[] } } {
  const findings: ScriptCheck[] = [];
  const warnings: ScriptCheck[] = [];
  const fail = (check: string, where: string, message: string) => findings.push({ check, where, message });
  const booklet = source.booklet;
  const lesson = booklet.document.lessons[li];
  const wantSides = source.sides ?? 6;
  const pages = { pupil: [] as string[], answers: [] as string[] };
  for (const view of ["pupil", "answers"] as const) {
    // A lesson file numbers its own sides from 1 and keeps its lesson number in the unit (source.lessonNumber).
    const firstPage = renderBooklet(booklet, { view, style: "mathsdock" }).lessonPages[li];
    const numbering = { lessonOffset: (source.lessonNumber ?? 1) - 1, pageOffset: 1 - firstPage };
    const r = lessonPagesOf(booklet, li, { view, style: "mathsdock", numbering });
    pages[view] = r.pages;
    for (const i of r.issues) fail("P1", `${view} copy, ${issuePlace(i)}`, i.message);
    if (view === "pupil") for (const g of bookletGaps(booklet, { view, style: "mathsdock", numbering }).filter((g) => g.lesson === li + 1)) fail("N21", `side ${g.page}`, g.message);
  }
  if (pages.pupil.length !== wantSides) fail("B2", "lesson", `The lesson is ${pages.pupil.length} sides of A4; it must be exactly ${wantSides}.`);
  if (pages.pupil.length !== pages.answers.length) fail("B2", "lesson", `The pupil copy is ${pages.pupil.length} sides and the answers copy ${pages.answers.length}.`);
  const kinds: Record<string, number> = {};
  for (const s of lesson.sections) kinds[s.kind] = (kinds[s.kind] ?? 0) + 1;
  // N37 (Tim, 29 November 2026): one to three stages (three only in extremis, reason in the spine); a New step (N38) is not a stage.
  const steps = lesson.sections.filter((x) => x.kind === "worked" && x.cards[0]?.newStep).length;
  const cycles = (kinds.worked ?? 0) - steps;
  if (!lesson.cover && (cycles < 1 || cycles > 3)) fail("B9", "lesson", `The lesson has ${cycles} worked example section(s), not counting a New step; a lesson has one to three stages (N37).`);
  if (lesson.cover && (cycles < 2 || cycles > 3)) fail("B9", "lesson", `The lesson has ${cycles} worked example section(s); a cover lesson has two or three cycles.`);
  // N38: at most one New step a lesson, on a worked section's first card, never in stage 1.
  if (steps > 1) fail("N38", "lesson", `The lesson has ${steps} New steps; at most one a lesson (N38).`);
  let stageNo = 0;
  lesson.sections.forEach((x, si) => {
    if (x.startBanner.trim()) stageNo++;
    x.cards.forEach((c, ci) => {
      if (c.newStep && (x.kind !== "worked" || ci !== 0)) fail("N38", `section ${si + 1}, card ${ci + 1}`, "Only a worked section's first card (its worked example) can be a New step (N38).");
      if (!(c.newStep && x.kind === "worked" && ci === 0) && newSteps(c.items).length) fail("N38", `section ${si + 1}, card ${ci + 1}`, "Only a New step's worked example marks a step as new (bold, NEW tag) (N38).");
    });
    if (x.kind === "worked" && x.cards[0]?.newStep) {
      if (stageNo < 2) fail("N38", `section ${si + 1}`, "A New step belongs in a long stage 2, after the stage 2 START banner (N37, N38).");
      if (x.startBanner.trim()) fail("N38", `section ${si + 1}`, "A New step has no START banner: it is not a stage (N38).");
      if (x.cards.length !== 2) fail("N38", `section ${si + 1}`, `A New step has its worked example and one helped question beside it; this one has ${x.cards.length} card(s) (N38).`);
      const isNew = newSteps(x.cards[0].items);
      if (isNew.length !== 1) fail("N38", `section ${si + 1}`, `A New step marks exactly one step as new (bold, NEW tag); this one marks ${isNew.length} (N38).`);
    }
  });
  // N39 (Tim, 29 November 2026): one our turn a stage; two or three only with the reason line that switches it on.
  lesson.sections.forEach((x, si) => {
    if (x.kind !== "worked" || x.cards[0]?.newStep || lesson.cover) return;
    const ours = x.cards.length - 1;
    if (ours > 3) fail("N39", `section ${si + 1}`, `This stage has ${ours} our turns; at most three, and one is the default (N39).`);
    else if (ours > 1 && !x.ourTurnsReason?.trim()) fail("N39", `section ${si + 1}`, `This stage has ${ours} our turns but no ourTurnsReason. One our turn is the default; set ourTurnsReason to say why this version needs more (N39).`);
  });
  // B11 (cover template, Tim 27 Nov 2026): a cover lesson has no We do, and its Silent starter is numbered, never lettered.
  if (lesson.cover)
    lesson.sections.forEach((s, si) => {
      if (s.kind === "worked" && s.cards.length > 1) fail("B11", `section ${si + 1}`, `A cover lesson has no We do: this worked section has ${s.cards.length - 1} card(s) after its worked example. Put those questions in a practice section.`);
      if (s.kind === "check-in" && s.numbering === "letters") fail("B11", `section ${si + 1}`, 'A cover lesson numbers its Silent starter 1 to 8: use numbering "restart", not letters.');
    });
  if (!kinds["check-in"]) fail("B7", "lesson", "The lesson has no check in section.");
  // B14: multiple choice in the lesson, as its own section or (Tim, 5 December 2026) as an A to D card among the your turns.
  const letters = (items: J[] = []): boolean => items.some((i) => (i.type === "choice" && i.mode === "letters") || letters(i.items));
  const lettersCard = lesson.sections.some((s: J) => s.cards.some((c: J) => letters(c.items)));
  if ((kinds.diagnostic ?? 0) < 1 && !lettersCard) fail("B14", "lesson", "The lesson has no multiple choice questions (a diagnostic section or an A to D card).");
  const text = options.pupilText ?? svgPlainText(pages.pupil);
  if (/\bacross\b/i.test(text)) fail("L14", "lesson", 'The pupil copy says "across"; the school says "right".');
  if (/mini[\s-]*whiteboard/i.test(text)) fail("N14", "lesson", 'The pupil copy says "mini whiteboard"; the heading is "Multiple choice questions" (N14).');
  // N54 (Tim, 14 December 2026): the school teaches that the decimal point never moves; the digits move places.
  for (const [view, words] of [["pupil", text], ["answers", svgPlainText(pages.answers)]] as const) {
    const said = POINT_MOVES.exec(words.replace(/\s+/g, " "));
    if (said) fail("N54", `${view} copy`, `"${said[0].trim()}": the decimal point never moves; say the digits move places (N54).`);
  }
  try {
    const sc = scriptChecks({ source, lesson, lessonNumber: (source.lessonNumber ?? 1) + li, pages });
    // N51 needs the build tools (launchlib.py, check-launches.mjs): in the editor it is a warning, never a failing count.
    for (const f of sc.findings.filter((x) => x.check === "N51")) sc.warnings.push(f);
    sc.findings = sc.findings.filter((x) => x.check !== "N51");
    findings.push(...sc.findings);
    warnings.push(...sc.warnings);
  } catch (e) {
    fail("SC", "lesson", `The script checks could not run: ${e instanceof Error ? e.message : String(e)}`);
  }
  return { findings, warnings, pages };
}

/** Words an Entry Level reader may meet in instructions however long they are (ELC easy-reading check). */
const ELC_LONG_WORDS = new Set(["something", "different", "everything", "yourself", "together", "underline", "partner", "sentence", "multiple", "questions", "question", "challenge", "explain", "numbers", "number"]);
/** Most numbered questions on one pupil side of an ELC booklet ("fewer questions a side"). */
export const ELC_MAX_QUESTIONS = 6;
/** Most words in one sentence of an ELC instruction or question. */
export const ELC_MAX_WORDS = 12;

/**
 * The ELC profile's script checks (Tim, 9 December 2026, rule N48), for a booklet with document.profile "elc":
 * E1 every stage 1 question has a picture; E2 the lesson has a Do it box; E3 easy reading (warning); E4 no letters for
 * numbers; E5 at most ELC_MAX_QUESTIONS numbered questions a side (warning). `cards` are the lesson's printed card spots,
 * with page counted from the lesson's first side.
 */
export function elcChecks(lesson: J, cards: { page: number; section: number; card: number }[]): ScriptCheckResult {
  const findings: ScriptCheck[] = [],
    warnings: ScriptCheck[] = [];
  const L = labels(lesson);
  const label = (si: number, ci: number) => L.find((x) => x.si === si && x.ci === ci);
  const hasPicture = (items: J[] | undefined): boolean => (items ?? []).some((i: J) => i.type === "diagram" || hasPicture(i.items));
  // E1: stage 1 runs from the first START banner to the next; every numbered question in it has a picture.
  let stage = 0;
  lesson.sections.forEach((s: J, si: number) => {
    if (strip(s.startBanner)) stage++;
    if (s.kind === "challenge" || /Challenge/i.test(s.title ?? "")) stage = 99;
    if (stage !== 1 || s.kind === "worked") return;
    s.cards.forEach((c: J, ci: number) => {
      const l = label(si, ci);
      if (l?.kind === "q" && !hasPicture(c.items)) findings.push({ check: "E1", where: `question ${l.label}`, message: "Every stage 1 question in an ELC booklet has a picture (N48): add the coins, objects or number track it is about." });
    });
  });
  // E2: at least one Do it box, a card titled "Do it", where pupils handle real things.
  if (!lesson.sections.some((s: J) => s.cards.some((c: J) => /^Do it\b/i.test(strip(c.title))))) findings.push({ check: "E2", where: "lesson", message: 'An ELC lesson has at least one "Do it" box, a practical task with real things (N48).' });
  lesson.sections.forEach((s: J, si: number) =>
    s.cards.forEach((c: J, ci: number) => {
      const l = label(si, ci);
      const where = l?.kind === "q" ? `question ${l.label}` : `${strip(s.title) || `section ${si + 1}`}, ${l?.label ?? `card ${ci + 1}`}`;
      // Each printed piece apart (cardText runs them together), with amounts such as 5p and £20 taken out.
      const pieces: string[] = [s.instruction ?? "", c.title ?? ""];
      const walk = (items: J[] | undefined) => {
        for (const i of items ?? []) {
          if (i.type === "text" || i.type === "part") pieces.push(i.text ?? "");
          if (i.type === "steps") pieces.push(...(i.steps ?? []).map((x: J) => x.text ?? ""));
          if (i.items) walk(i.items);
        }
      };
      walk(c.items);
      const text = pieces.map((x) => strip(String(x).replace(/\n/g, " | ")).replace(/£?\d+(?:\.\d+)?p?\b/g, " ")).join("\n");
      // E3: short sentences and short everyday words (a word printed in bold is taught, so it is allowed).
      const raw = JSON.stringify(c.items ?? []) + " " + String(c.title ?? "");
      const taught = new Set((raw.match(/\*\*([^*]+)\*\*/g) ?? []).map((w) => w.replace(/\*/g, "").toLowerCase()));
      for (const sentence of text.split(/(?<=[.?!:])\s+|\n|\s\|\s/)) {
        const words = sentence.match(/[A-Za-z][A-Za-z']*/g) ?? [];
        if (words.length > ELC_MAX_WORDS) warnings.push({ check: "E3", where, message: `"${sentence.slice(0, 60)}..." has ${words.length} words; keep ELC sentences to ${ELC_MAX_WORDS} words or fewer (N48).` });
        for (const w of words) if (w.length >= 10 && !ELC_LONG_WORDS.has(w.toLowerCase()) && !taught.has(w.toLowerCase())) warnings.push({ check: "E3", where, message: `"${w}" is a long word for an Entry Level reader: use a shorter one, or teach it as a key word (N48).` });
      }
      // E4: no letters standing for numbers (maths letters such as *x*, or "n = 4"); "p" after a number is pence.
      if (/(^|[^*])\*[a-z]\*(?!\*)/.test(raw) || /(^|[^A-Za-z0-9£])(?!p\b)[a-z]\s*[=+×÷]\s*\d/.test(strip(cardText(c))))
        findings.push({ check: "E4", where, message: "ELC booklets use no letters for numbers (N48): write the number, or use a box for a missing number." });
    }),
  );
  // E5: fewer questions a side.
  const perPage = new Map<number, number>();
  for (const c of cards) if (label(c.section, c.card)?.kind === "q") perPage.set(c.page, (perPage.get(c.page) ?? 0) + 1);
  for (const [page, k] of perPage) if (k > ELC_MAX_QUESTIONS) warnings.push({ check: "E5", where: `side ${page}`, message: `${k} numbered questions on one side; an ELC side holds at most ${ELC_MAX_QUESTIONS} (N48).` });
  return { findings, warnings };
}
