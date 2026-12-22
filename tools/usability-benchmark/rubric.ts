/**
 * Turns the benchmark's raw measurements into named pass/fail checks and an automated PROXY score
 * on the audit rubric (research/usability-science.md §9, R1-R13). The proxy covers only what a script
 * can measure. R4 (edit what you see), R8 (teacher's language) and R13 (delight) are judged by people
 * and are left out of the proxy; the indicators shown for them are information only.
 */

export const weights = { R1: 14, R2: 9, R3: 12, R4: 10, R5: 7, R6: 9, R7: 7, R8: 6, R9: 7, R10: 6, R11: 5, R12: 3, R13: 5 } as const;
export type Criterion = keyof typeof weights;
/** Judged by people only: not in the proxy. */
export const humanOnly: Criterion[] = ["R4", "R8", "R13"];

/** Thresholds a check uses. Change them here, and say so in docs/tools/USABILITY-BENCHMARK.md. */
export const thresholds = {
  /** Settings controls visible above the fold (change 3 asks for 3-5 first controls plus What pupils see). */
  maxControlsAboveFold: 12,
  /** The settings column at 1366x768 may be at most this many screens tall. */
  maxColumnScreens1366: 1.5,
  /** Share of task steps whose control was already on screen (no scrolling or unfolding). */
  minStepsInView: 0.8,
  /** Distinct printed words or numbers for a default diagram to count as a real example, not an empty frame. */
  minDefaultTokens: 4,
  /** Share of typing steps whose text shows on the drawing before Enter (change 2: live edits). */
  minLiveTyping: 0.75,
  /** Largest printed size that fits an A4 portrait question area, in cm (A4 minus 15 mm margins). */
  a4: { width: 18, height: 26.7 },
  /** A picture-only default (no printed text at all) counts as content with at least this many drawn shapes. */
  minPictureShapes: 6,
  minExamples: 4,
};

/** The human audit's totals (22 Dec 2026, audit/<strand>/scores.md), shown beside the proxy for reference. */
export const auditScores: Record<string, number> = {
  "bar-model": 51, "ratio-table": 60, "fraction-shapes": 81, "factor-tree": 76, "written-method": 84, "calculator-display": 69,
  "number-line": 69, "early-number": 74, money: 75, graph: 65, "value-table-graph": 50, "expanding-factorising": 65,
  "function-machine": 50, "bubble-method": 71, "algebra-tiles": 68, patterns: 62, measures: 79, angles: 75, triangle: 70,
  nets: 69, area: 68, figures: 66, cuboids: 62, solids: 55, construction: 54, elevations: 50, map: 50, "probability-tree": 77,
  "frequency-tree": 81, "probability-objects": 77, "sample-space": 76, "two-way-table": 68, venn: 53, charts: 52,
};
export const flagships = ["bar-model", "graph", "charts", "venn"];

// ---------- Raw result shape (written by e2e/usability/novice.bench.ts) ----------

type ExportSide = { printed: string[]; meta: string[]; shapes: number; via?: string | null; identical?: boolean } | null;
type ExportSummary = { menu: string[]; menuText: string; error?: string; pupil: ExportSide; answers: ExportSide };
type Step = { n: number; kind: string; note: string; inView: boolean; locked: boolean; live?: boolean };
export type Raw = {
  tool: string;
  viewport: "1920" | "1366";
  loadMs: number;
  measuredAt: string;
  firstScreen: {
    exportsEnabled: boolean; controlsAboveFold: number; cardHeadersAboveFold: number; columnScreens: number; startFromStrip: boolean;
    moreOptionsCard: boolean; typeTheMathsCard: boolean; whatPupilsSeeCard: boolean; showAnswersSwitch: boolean;
    statusLine: string | null; printSizeText: string | null; tipLine: boolean; diagramTargets: number; jargon: string[];
  };
  defaultExports?: ExportSummary;
  task?: {
    card: string; source: string; budget: number; auditActions: number | null; hiddenAnswer: string | null; hasHidden?: boolean; pupilHas: string[];
    pupilLacks: string[]; error: string | null; actions: number; steps: Step[]; confirms: string[]; ms: number;
  };
  undo?: { enabled: boolean; label: string };
  printSizeAfterTask?: string | null;
  taskExports?: ExportSummary;
  examples?: { galleryOpens: boolean; examples: number; verbs: string[]; confirmVerb: string | null; undoNotice: boolean; error?: string };
};

export type Check = { id: string; criterion: Criterion; pass: boolean | null; detail: string };

// ---------- Helpers ----------

const norm = (s: string) => s.replace(/[−–]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();
export function hasToken(texts: string[], token: string) {
  const t = norm(token).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(^|[^0-9a-z.])${t}($|[^0-9a-z])`, "i");
  return texts.some((x) => re.test(norm(x)));
}
/** A value prints: as a whole token, or (3+ characters) inside the run of printed text with spaces removed, for digit-by-digit layouts such as written methods. */
export function hasValue(texts: string[], value: string, minRun = 3) {
  if (hasToken(texts, value)) return true;
  const v = norm(value).replace(/\s+/g, "");
  return v.length >= minRun && norm(texts.join("")).replace(/\s+/g, "").includes(v);
}
const distinctTokens = (printed: string[]) => new Set(printed.flatMap((s) => s.split(/\s+/)).filter((w) => /[\p{L}\p{N}]/u.test(w))).size;
const EDITOR_TEXT = /double-click|pupil space|teacher (only|view|note)|click (a|to|the)|drag (a|to|the)|unapplied|apply or cancel/i;

/** Whether the task's result is right on the pupil copy: done without a script error, expected values printed, hidden answer kept off. */
function taskCorrect(r: Raw | undefined): { pass: boolean | null; detail: string } {
  if (!r?.task) return { pass: null, detail: "no task script" };
  const t = r.task;
  if (t.error) return { pass: false, detail: t.error };
  const printed = r.taskExports?.pupil?.printed;
  if (!printed) return { pass: false, detail: "no pupil SVG after the task" };
  const missing = t.pupilHas.filter((v) => !hasValue(printed, v, 2));
  const leaked = [...t.pupilLacks, ...(t.hiddenAnswer ? [t.hiddenAnswer] : [])].filter((v) => hasValue(printed, v));
  if (missing.length || leaked.length)
    return { pass: false, detail: [missing.length && `missing on pupil copy: ${missing.join(", ")}`, leaked.length && `printed but should not: ${leaked.join(", ")}`].filter(Boolean).join("; ") };
  return { pass: true, detail: `${t.actions} actions` };
}

/** Share of steps whose control was on screen and not inside a folded card (opening a fold is a search). */
const share = (steps: Step[]) => (steps.length ? steps.filter((s) => s.inView && s.kind !== "fold").length / steps.length : 1);
const pct = (x: number) => `${Math.round(x * 100)}%`;

// ---------- Checks ----------

export function checksFor(big?: Raw, small?: Raw): Check[] {
  const c: Check[] = [];
  const add = (id: string, criterion: Criterion, pass: boolean | null, detail: string) => c.push({ id, criterion, pass, detail });
  const fs = big?.firstScreen;
  const fsS = small?.firstScreen;

  // R1 time to first great result
  const done = taskCorrect(big);
  const doneS = taskCorrect(small);
  add("R1.task-done-1920", "R1", done.pass, done.detail);
  add("R1.task-done-1366", "R1", doneS.pass, doneS.detail);
  if (big?.task) add("R1.within-budget", "R1", done.pass === true && big.task.actions <= big.task.budget, `${big.task.actions} actions, budget ${big.task.budget}${big.task.auditActions != null ? `, audit ${big.task.auditActions}` : ""}`);

  // R2 never a blank page
  const dp = big?.defaultExports?.pupil;
  add("R2.default-printable", "R2", !!fs && fs.exportsEnabled && !!dp && dp.shapes >= 3, fs ? `exports ${fs.exportsEnabled ? "on" : "OFF"} at load; ${dp ? `${dp.shapes} shapes` : "no SVG"}` : "not measured");
  const tokens = dp ? distinctTokens(dp.printed) : 0;
  const picture = tokens === 0 && (dp?.shapes ?? 0) >= thresholds.minPictureShapes;
  add("R2.default-has-content", "R2", tokens >= thresholds.minDefaultTokens || picture, picture ? `a picture of ${dp!.shapes} shapes` : `${tokens} distinct printed words/numbers (≥ ${thresholds.minDefaultTokens}), ${dp?.shapes ?? 0} shapes`);
  add("R2.start-from-strip", "R2", fs ? fs.startFromStrip : null, fs?.startFromStrip ? "visible" : "no visible Start from strip");
  const ex = big?.examples;
  add("R2.examples-gallery", "R2", ex ? ex.galleryOpens && ex.examples >= thresholds.minExamples : null, ex ? `${ex.examples} examples${ex.error ? `; ${ex.error}` : ""}` : "not measured");

  // R3 default path correct and print-ready
  add("R3.pupil-copy-downloads", "R3", !!dp, dp ? `${dp.shapes} shapes` : big?.defaultExports?.error ?? "no SVG");
  const hidden = big?.task?.hiddenAnswer;
  const tp = big?.taskExports?.pupil;
  const ta = big?.taskExports?.answers;
  if (hidden && !big?.task?.error) {
    const leakedPrinted = tp ? hasValue(tp.printed, hidden) : null;
    const leakedMeta = tp ? hasToken(tp.meta, hidden) : null;
    add("R3.no-answer-on-pupil-copy", "R3", tp ? !leakedPrinted && !leakedMeta : false, tp ? (leakedPrinted ? `"${hidden}" prints on the pupil copy` : leakedMeta ? `"${hidden}" is in the pupil SVG's hidden text (title/aria-label)` : `"${hidden}" kept off`) : "no pupil SVG");
    add("R3.answers-copy-has-answer", "R3", !!ta && hasValue(ta.printed, hidden), ta ? (hasValue(ta.printed, hidden) ? `"${hidden}" on the answers copy (${ta.via})` : `answers copy (${ta.via}) lacks "${hidden}"`) : "no answers copy to download");
    add("R3.answers-copy-differs", "R3", !!ta && !ta.identical, ta ? (ta.identical ? "answers SVG identical to pupil SVG" : "differs") : "no answers copy to download");
  } else if (hidden) {
    add("R3.no-answer-on-pupil-copy", "R3", null, "task did not finish");
  } else if (big?.task?.hasHidden && !big.task.error) {
    add("R3.answers-copy-differs", "R3", !!ta && !ta.identical, ta ? (ta.identical ? "answers SVG identical to pupil SVG" : "differs") : "no answers copy to download");
  }
  const sizes = [fs?.printSizeText, big?.printSizeAfterTask].filter(Boolean) as string[];
  const parsed = sizes.map((t) => t.match(/([\d.]+)\s*×\s*([\d.]+)\s*cm/)).filter(Boolean).map((m) => [Number(m![1]), Number(m![2])]);
  const tooBig = parsed.filter(([w, h]) => w > thresholds.a4.width || h > thresholds.a4.height);
  add("R3.fits-a4-portrait", "R3", parsed.length ? tooBig.length === 0 : null, parsed.length ? (tooBig.length ? `prints ${tooBig.map(([w, h]) => `${w} × ${h} cm`).join(", ")}: wider or taller than an A4 portrait page (${thresholds.a4.width} × ${thresholds.a4.height} cm)` : parsed.map(([w, h]) => `${w} × ${h} cm`).join(", ")) : "no print size shown");
  const editorText = [...(dp?.printed ?? []), ...(tp?.printed ?? [])].filter((s) => EDITOR_TEXT.test(s));
  add("R3.no-editor-text-in-export", "R3", !!dp && editorText.length === 0, editorText.length ? `export prints: ${editorText.slice(0, 3).join(" | ")}` : "clean");

  // R5 liveness and feedback
  add("R5.status-line", "R5", fs ? !!fs.statusLine : null, fs?.statusLine ?? "no \"Pupil copy · … · prints …\" status line");
  const typeSteps = [...(big?.task?.steps ?? []), ...(small?.task?.steps ?? [])].filter((s) => s.kind === "type");
  const lockedTyping = typeSteps.filter((s) => s.locked);
  const liveSteps = typeSteps.filter((s) => s.live !== undefined);
  const liveShare = liveSteps.length ? liveSteps.filter((s) => s.live).length / liveSteps.length : 1;
  add("R5.typing-shows-on-drawing", "R5", liveSteps.length ? liveShare >= thresholds.minLiveTyping : null, liveSteps.length ? `${pct(liveShare)} of typing steps changed the drawing before Enter${liveShare < 1 ? `; not live: ${liveSteps.filter((s) => !s.live).map((s) => s.note).slice(0, 3).join("; ")}` : ""}` : "task types nothing");
  add("R5.typing-keeps-toolbar", "R5", typeSteps.length ? lockedTyping.length === 0 : null, typeSteps.length ? (lockedTyping.length ? `toolbar locked while typing: ${lockedTyping.map((s) => s.note).slice(0, 3).join("; ")}` : `${typeSteps.length} typing steps, toolbar stayed on`) : "task types nothing");

  // R6 findability
  for (const [r, label] of [[big, "1920"], [small, "1366"]] as const) {
    const steps = r?.task?.error ? null : r?.task?.steps;
    add(`R6.controls-in-view-${label}`, "R6", steps ? share(steps) >= thresholds.minStepsInView : null, steps ? `${pct(share(steps))} of steps on screen without scrolling or unfolding${steps.some((s) => s.kind === "fold" || !s.inView) ? ` (searched: ${steps.filter((s) => s.kind === "fold" || !s.inView).map((s) => s.note).slice(0, 3).join("; ")})` : ""}` : "task did not finish");
  }

  // R7 focused controls
  add("R7.few-controls-1920", "R7", fs ? fs.controlsAboveFold <= thresholds.maxControlsAboveFold : null, fs ? `${fs.controlsAboveFold} controls above the fold (≤ ${thresholds.maxControlsAboveFold})` : "");
  add("R7.few-controls-1366", "R7", fsS ? fsS.controlsAboveFold <= thresholds.maxControlsAboveFold : null, fsS ? `${fsS.controlsAboveFold} controls above the fold` : "");
  add("R7.more-options-card", "R7", fs ? fs.moreOptionsCard : null, fs?.moreOptionsCard ? "present" : "no folded More options card");
  add("R7.column-fits-1366", "R7", fsS ? fsS.columnScreens <= thresholds.maxColumnScreens1366 : null, fsS ? `settings column ${fsS.columnScreens} screens tall` : "");

  // R9 error prevention and recovery
  for (const [r, label] of [[big, "1920"], [small, "1366"]] as const) {
    const locked = r?.task?.steps.filter((s) => s.locked) ?? [];
    const ok = !!r?.firstScreen.exportsEnabled && locked.length === 0;
    add(`R9.no-page-lock-${label}`, "R9", r ? ok : null, r ? (ok ? "toolbar and exports stayed on" : `locked after: ${locked.map((s) => `#${s.n} ${s.note}`).slice(0, 3).join("; ") || "load"}`) : "");
  }

  // R10 forgiveness
  if (big?.undo) {
    add("R10.undo-after-task", "R10", big.task?.error ? null : big.undo.enabled, big.undo.enabled ? "Undo is on" : "Undo is off after the task");
    const named = big.undo.label.split(" | ").some((s) => /^Undo\s+\S/.test(s.trim()) && !/^Undo\s*\((Ctrl|⌘|Cmd)/.test(s.trim()));
    add("R10.undo-labelled", "R10", big.task?.error ? null : named, big.undo.label || "no label");
  }
  const confirms = [...(big?.task?.confirms ?? []), ...(ex?.confirmVerb ? [`example: ${ex.confirmVerb}`] : [])];
  add("R10.no-confirm-dialogs", "R10", confirms.length === 0, confirms.length ? `confirms: ${confirms.join("; ")}` : "none");

  // R11 consistency
  add("R11.what-pupils-see-card", "R11", fs ? fs.whatPupilsSeeCard : null, fs?.whatPupilsSeeCard ? "present" : "no What pupils see card");
  add("R11.single-example-verb", "R11", ex ? ex.verbs.length === 1 && !ex.confirmVerb : null, ex ? `gallery: ${ex.verbs.join(" / ") || "none"}${ex.confirmVerb ? `; then confirm "${ex.confirmVerb}"` : ""}` : "");
  add("R11.show-answers-switch", "R11", fs ? fs.showAnswersSwitch : null, fs?.showAnswersSwitch ? "present" : "no Show answers switch");
  const menu = big?.defaultExports?.menuText ?? "";
  const shared = /Pupil copy/i.test(menu) && /Answers? copy/i.test(menu) && /\bBoth\b/i.test(menu);
  add("R11.download-pupil-answers-both", "R11", !!menu && shared, menu ? (shared ? "Pupil copy / Answers copy / Both" : `menu: ${big!.defaultExports!.menu.join(" / ")}`) : "no menu");

  // R12 help in context
  add("R12.tip-line", "R12", fs ? fs.tipLine : null, fs?.tipLine ? "hint under the preview" : "no hint line");

  return c;
}

/** Information shown for the human-judged criteria; never scored. */
export function indicators(big?: Raw) {
  return {
    R4: big ? `${big.firstScreen.diagramTargets} click targets on the diagram` : "",
    R8: big ? (big.firstScreen.jargon.length ? `developer words: ${big.firstScreen.jargon.join(", ")}` : "none seen") : "",
    R13: "judged by people",
    typeTheMaths: !!big?.firstScreen.typeTheMathsCard,
  };
}

export type ToolScore = { tool: string; proxy: number; gated: boolean; criteria: Partial<Record<Criterion, number>>; checks: Check[] };

/** 1 + 4 × (share of applicable checks passed) per criterion; weighted over the scored criteria to 0-100; R3 < 3 caps it at 50. */
export function score(tool: string, checks: Check[]): ToolScore {
  const criteria: Partial<Record<Criterion, number>> = {};
  let sum = 0;
  let max = 0;
  for (const k of Object.keys(weights) as Criterion[]) {
    if (humanOnly.includes(k)) continue;
    const mine = checks.filter((x) => x.criterion === k && x.pass !== null);
    if (!mine.length) continue;
    const s = 1 + (4 * mine.filter((x) => x.pass).length) / mine.length;
    criteria[k] = Math.round(s * 10) / 10;
    sum += s * weights[k];
    max += 5 * weights[k];
  }
  let proxy = max ? Math.round((100 * sum) / max) : 0;
  const gated = (criteria.R3 ?? 5) < 3;
  if (gated) proxy = Math.min(proxy, 50);
  return { tool, proxy, gated, criteria, checks };
}
