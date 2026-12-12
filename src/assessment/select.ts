import { questionIdentity, type BankCatalogue, type BankQuestion } from "../bank/model";
import { originalPaperCount, performanceFor } from "../bank/performance";
import { partRecord } from "../bank/partPerformance";
import { layoutPack } from "./layout";
import { questionLabel } from "./import";
import { packStyle, validateSettings, type AssessmentItem, type ClassPlan, type Pack, type Practice, type Priority, type Profile, type Pupil, type Settings } from "./types";

export const assessmentQuestion = (label: string): string => questionLabel(label).match(/^Q\d+/)?.[0] || questionLabel(label);

/** Position in the original assessment, independent of spreadsheet/part order. */
function assessmentPosition(item: AssessmentItem, items: AssessmentItem[], catalogue?: BankCatalogue): number {
  const number = Number(assessmentQuestion(item.label).match(/^Q(\d+)$/)?.[1]);
  if (!number) return .5;
  const source = catalogue?.questions.find(q => q.id === item.questionId);
  const count = source && (catalogue?.paperQuestionCounts?.[source.paperId] ?? originalPaperCount(source.paperId));
  const maximum = count || Math.max(...items.map(i => Number(assessmentQuestion(i.label).match(/^Q(\d+)$/)?.[1]) || 0));
  return maximum > 1 ? Math.max(0, Math.min(1, (number - 1) / (maximum - 1))) : 0;
}

export function prioritiesFor(items: AssessmentItem[], pupil?: Pupil, catalogue?: BankCatalogue, originalItems = items): Priority[] {
  // Pool marks for one skill within one original question. Splitting 6 marks
  // into 2+1+3 must give the same evidence as a single 6-mark score.
  const groups = new Map<string, { code: string; marks: number; score: number; position: number; references: string[]; ceiling?: number }>();
  for (const item of items) {
    const score = pupil ? pupil.scores[questionLabel(item.label)] : 0;
    if (score === null || score === undefined) continue;
    for (const code of item.codes) {
      const key = `${item.questionId || assessmentQuestion(item.label)}:${code}`;
      const group = groups.get(key) || { code, marks: 0, score: 0, position: assessmentPosition(item, originalItems, catalogue), references: [] };
      group.marks += item.marks / item.codes.length; group.score += score / item.codes.length;
      if (score < item.marks) {
        group.references.push(item.label);
        const rate = sourceRate(item, catalogue);
        if (rate !== undefined) group.ceiling = Math.max(group.ceiling ?? 0, rate);
      }
      groups.set(key, group);
    }
  }
  const byCode = new Map<string, Priority & { marks: number; score: number }>();
  // The ceiling is the national success rate of the easiest failed question
  // on this skill: follow-up practice should be no harder than that.
  for (const group of groups.values()) {
    if (!group.references.length) continue;
    const achieved = group.score / group.marks;
    // A zero on an early question outweighs the same loss late in the paper.
    // The quadratic curve supplies a substantial bias before topic selection.
    const early = .15 + .85 * (1 - group.position) ** 2;
    const weight = (1 - achieved) * (1 + Math.min(group.marks, 6) / 6) * early;
    const old = byCode.get(group.code), marks = group.marks + (old?.marks || 0), score = group.score + (old?.score || 0);
    const ceilings = [old?.ceiling, group.ceiling].filter((c): c is number => c !== undefined);
    byCode.set(group.code, { code: group.code, weight: weight + (old?.weight || 0), achieved: score / marks, marks, score, references: [...new Set([...(old?.references || []), ...group.references])], ...(ceilings.length ? { ceiling: Math.max(...ceilings) } : {}) });
  }
  // Retain lower priorities until availability and physical fit are known.
  return [...byCode.values()].sort((a, b) => b.weight - a.weight || a.code.localeCompare(b.code)).map(({ code, weight, achieved, references, ceiling }) => ({ code, weight, achieved, references: references.sort((a, b) => questionLabel(a).localeCompare(questionLabel(b), "en", { numeric: true })), ...(ceiling !== undefined ? { ceiling } : {}) }));
}
/** Measured national success rate (%) of the whole assessment question an item came from.
 * Estimates from paper position are never used: the ceiling and the class analysis quote
 * these numbers as national results. */
export function sourceRate(item: AssessmentItem, catalogue?: BankCatalogue): number | undefined {
  const source = item.questionId ? catalogue?.questions.find(q => q.id === item.questionId) : undefined;
  if (!source || !catalogue) return undefined;
  const performance = source.performance ?? performanceFor(source, catalogue.paperQuestionCounts?.[source.paperId] ?? originalPaperCount(source.paperId));
  return performance?.kind === "measured" ? performance.percentage : undefined;
}
/** Measured national rate for the item itself: its own part's rate when Pearson gives one, else the whole question's. */
export function itemRate(item: AssessmentItem, catalogue?: BankCatalogue): number | undefined {
  const source = item.questionId ? catalogue?.questions.find(q => q.id === item.questionId) : undefined;
  if (!source || !catalogue) return undefined;
  const part = partRecord(catalogue.partPerformance, source.paperId, source.number, item.label, item.marks);
  return part ? part.percentage : sourceRate(item, catalogue);
}
/** Points of national success rate a follow-up may fall below its ceiling. */
export const CEILING_TOLERANCE = 3;
/** Even when a skill has nothing at or below the failed level, never more than this many points harder
 * (e.g. never a 1% final question as follow-up to a 78% one). Fewer questions beat unreachable ones. */
export const MAX_HARDER = 25;
export const ratePercentage = (q: BankQuestion, catalogue: BankCatalogue): number | undefined =>
  (q.performance ?? performanceFor(q, catalogue.paperQuestionCounts?.[q.paperId] ?? originalPaperCount(q.paperId)))?.percentage;
export const preferredRange = (profile: Profile, achieved: number): [number, number] => {
  const ranges = { developing: [70, 100], secure: [55, 80], strong: [0, 65] } as const;
  const base = ranges[profile.strength], yearShift = Math.max(-6, Math.min(12, (10 - profile.year) * 4));
  const support = achieved === 0 ? 10 : achieved < .5 ? 5 : 0;
  return [Math.min(100, Math.max(0, base[0] + yearShift + support)), Math.min(100, base[1] + yearShift + support)];
};
export function accessibility(q: BankQuestion, catalogue: BankCatalogue, profile: Profile, achieved: number, ceiling?: number): number {
  const count = catalogue.paperQuestionCounts?.[q.paperId] ?? originalPaperCount(q.paperId);
  const position = count && count > 1 ? Math.max(0, Math.min(1, (q.number - 1) / (count - 1))) : .5;
  const performance = q.performance ?? performanceFor(q, count);
  const early = 1 - position;
  if (!performance) return .35 + early * .65;
  // Anchor on the failed question when its rate is known: from its level up
  // to 25 points easier. A harder question is a last resort, never preferred.
  const percentage = performance.percentage;
  if (ceiling !== undefined && percentage < ceiling - CEILING_TOLERANCE) return .02 * (1 + percentage / 100);
  const [low, high] = ceiling !== undefined ? [ceiling - CEILING_TOLERANCE, Math.min(100, ceiling + 25)] : preferredRange(profile, achieved);
  const distance = percentage < low ? low - percentage : percentage > high ? percentage - high : 0;
  // Within the preferred band favour its accessible end, then original position.
  const fit = Math.max(0, 1 - distance / 55), progression = .12 * percentage / 100;
  // Estimated questions also use the pupil's support band.
  return performance.kind === "estimated" ? .6 * fit + .28 * early + progression : .55 * fit + .33 * early + progression;
}
/**
 * Foundation rates are measured on Foundation candidates. For a Higher pupil, estimate the Higher
 * rate from the 408 reviewed crossover pairs with both rates measured (Dec 2026 bank): least squares
 * Higher ≈ 40.7 + 0.82 × Foundation (medians: F 10% → H 48%, F 30% → H 69%, F 50% → H 80%).
 */
export const higherEquivalent = (foundation: number): number => Math.min(99, Math.round(40.7 + .82 * foundation));
/** A Foundation-only question offered to a Higher pupil carries its estimated Higher rate. */
type Offered = BankQuestion & { foundationRate?: number };
function forProfile(q: BankQuestion, catalogue: BankCatalogue, profile: Profile): Offered {
  if (q.tier === profile.tier || profile.tier !== "H") return q;
  const rate = ratePercentage(q, catalogue);
  return { ...q, performance: rate === undefined ? undefined : { percentage: higherEquivalent(rate), kind: "estimated" }, foundationRate: rate };
}
const foundationNote = (q: Offered) => { const rate = q.foundationRate; return rate === undefined ? "" : `; Foundation question (${Math.round(rate)}% of Foundation candidates)`; };
interface Candidate { practice: Practice; score: number }
function candidates(catalogue: BankCatalogue, items: AssessmentItem[], priorities: Priority[], profile: Profile, settings: Settings): Candidate[] {
  const excluded = new Set(items.filter(i => settings.excludedQuestions?.includes(assessmentQuestion(i.label))).flatMap(i => i.codes));
  const source = new Set(items.flatMap(item => {
    const q = catalogue.questions.find(q => q.id === item.questionId);
    return [...(item.questionId ? [item.questionId] : []), ...(q ? [questionIdentity(q)] : [])];
  }));
  const groups = new Map<string, BankQuestion>();
  const foundationToo = profile.tier === "H" && settings.foundation === "include";
  const sameTier = new Set(foundationToo ? catalogue.questions.filter(q => q.tier === profile.tier && q.review === "reviewed").map(q => q.id) : []);
  for (const original of catalogue.questions) {
    if (original.review !== "reviewed" || (original.tier !== profile.tier && !(foundationToo && original.tier === "F"))) continue;
    // KS2 SATs questions are Year 7 evidence (rule N27), never GCSE follow-up from Year 9 up.
    if (original.collection === "ks2" && profile.year >= 9) continue;
    // A crossover question keeps its Higher version and Higher rate.
    if (original.tier !== profile.tier && original.equivalentId && sameTier.has(original.equivalentId)) continue;
    const q = forProfile(original, catalogue, profile);
    if (source.has(q.id) || source.has(q.equivalentId || "") || source.has(questionIdentity(q)) || (settings.calculator !== "all" && q.calculator !== (settings.calculator === "yes")) || (q.revisionUse && settings.revision !== "include")) continue;
    if (q.codes.some(code => excluded.has(code)) || !priorities.some(p => q.codes.includes(p.code))) continue;
    groups.set(questionIdentity(q), q);
  }
  // A question harder than a skill's ceiling is used for that skill only when the bank has
  // no question at or below the failed level for it (fitting the limits on its own).
  const harder = (q: BankQuestion, p: Priority) => { const rate = ratePercentage(q, catalogue); return p.ceiling !== undefined && rate !== undefined && rate < p.ceiling - CEILING_TOLERANCE; };
  const atLevel = new Set(priorities.filter(p => p.ceiling !== undefined && [...groups.values()].some(q => q.codes.includes(p.code) && !harder(q, p) && fits([{ question: q, codes: [p.code], references: [], reason: "" }], settings))).map(p => p.code));
  return [...groups.values()].flatMap(q => {
    const tooHard = (p: Priority) => { const rate = ratePercentage(q, catalogue); return p.ceiling !== undefined && rate !== undefined && rate < p.ceiling - MAX_HARDER; };
    const matching = priorities.filter(p => q.codes.includes(p.code) && !(atLevel.has(p.code) && harder(q, p)) && !tooHard(p));
    if (!matching.length) return [];
    const targetedMarks = q.parts.filter(p => p.codes.some(code => matching.some(priority => priority.code === code))).reduce((sum, p) => sum + p.marks, 0);
    const relevance = Math.min(1, targetedMarks / Math.max(1, q.marks));
    const score = matching.reduce((sum, p) => sum + p.weight * accessibility(q, catalogue, profile, p.achieved, p.ceiling), 0) * (.35 + .65 * relevance);
    const ceilings = matching.map(p => p.ceiling).filter((c): c is number => c !== undefined), anchor = ceilings.length ? Math.max(...ceilings) : undefined;
    const anchorNote = anchor === undefined ? "" : `; failed question ${Math.round(anchor)}% nationally`;
    return [{ score, practice: { question: q, codes: matching.map(p => p.code), references: [...new Set(matching.flatMap(p => p.references))], reason: `${Math.round(relevance * 100)}% of marks match priorities; ${q.performance ? `${Math.round(q.performance.percentage)}% ${q.performance.kind === "measured" ? "exam average" : "estimated accessibility"}` : "original paper position"}${foundationNote(q)}${anchorNote}` } }];
  }).sort((a, b) => b.score - a.score || a.practice.question.order - b.practice.question.order || a.practice.question.id.localeCompare(b.practice.question.id));
}
function fits(entries: Practice[], settings: Settings): boolean {
  return (settings.marksLimit === null || entries.reduce((sum, entry) => sum + entry.question.marks, 0) <= settings.marksLimit) && layoutPack(entries, settings.pageLimit, packStyle(settings)).valid;
}
function focusedCandidates(catalogue: BankCatalogue, items: AssessmentItem[], priorities: Priority[], profile: Profile, settings: Settings): Candidate[] {
  const available = candidates(catalogue, items, priorities, profile, settings).filter(c => fits([c.practice], settings));
  const focus = priorities.filter(p => available.some(c => c.practice.codes.includes(p.code))).slice(0, 3);
  return candidates(catalogue, items, focus, profile, settings);
}
/** Within each skill, easier questions first so practice builds up to the failed level. Topics keep their first-appearance order. */
function bySkill(entries: Practice[], catalogue: BankCatalogue): Practice[] {
  const firstSeen = new Map<string, number>();
  entries.forEach((entry, i) => { const code = entry.codes[0] ?? ""; if (!firstSeen.has(code)) firstSeen.set(code, i); });
  return entries.map((entry, i) => ({ entry, i })).sort((a, b) =>
    firstSeen.get(a.entry.codes[0] ?? "")! - firstSeen.get(b.entry.codes[0] ?? "")! ||
    (ratePercentage(b.entry.question, catalogue) ?? -1) - (ratePercentage(a.entry.question, catalogue) ?? -1) || a.i - b.i).map(x => x.entry);
}
function ladder(entries: Practice[], catalogue: BankCatalogue, settings: Settings): Practice[] {
  // Skill order matters more than the last question added: drop from the end until the skill-ordered pack fits.
  for (let keep = entries.length; keep > 0; keep--) { const ordered = bySkill(entries.slice(0, keep), catalogue); if (fits(ordered, settings)) return ordered; }
  return entries;
}
function fill(ranked: Candidate[], settings: Settings, initial: Practice[] = [], diversify = true): Practice[] {
  const result = [...initial], identities = new Set(result.map(p => questionIdentity(p.question))), coverage = new Map<string, number>();
  for (const entry of result) for (const code of entry.codes) coverage.set(code, (coverage.get(code) || 0) + 1);
  const remaining = ranked.filter(c => !identities.has(questionIdentity(c.practice.question)));
  while (remaining.length && result.length < 60) {
    remaining.sort((a, b) => {
      const fresh = (c: Candidate) => Number(c.practice.codes.some(code => !coverage.has(code)));
      const adjusted = (c: Candidate) => c.score / (1 + (diversify ? Math.min(...c.practice.codes.map(code => coverage.get(code) || 0)) * .8 : 0));
      return (diversify ? fresh(b) - fresh(a) : 0) || adjusted(b) - adjusted(a) || a.practice.question.order - b.practice.question.order || a.practice.question.id.localeCompare(b.practice.question.id);
    });
    const next = remaining.shift()!;
    if (!fits([...result, next.practice], settings)) continue;
    result.push(next.practice); identities.add(questionIdentity(next.practice.question));
    for (const code of next.practice.codes) coverage.set(code, (coverage.get(code) || 0) + 1);
  }
  // Keep each topic together and its accessible starting question first.
  return result;
}
export function generateClass(catalogue: BankCatalogue, items: AssessmentItem[], pupils: Pupil[], settings: Settings): ClassPlan {
  validateSettings(settings);
  if (!items.length || !pupils.length) throw new Error("Import assessment mappings and at least one pupil first.");
  const excluded = new Set(items.filter(i => settings.excludedQuestions?.includes(assessmentQuestion(i.label))).flatMap(i => i.codes));
  const activeItems = items.filter(i => !settings.excludedQuestions?.includes(assessmentQuestion(i.label))).map(i => ({ ...i, codes: i.codes.filter(code => !excluded.has(code)) })).filter(i => i.codes.length);
  const allPriorities = prioritiesFor(activeItems, undefined, catalogue, items), classProfile: Profile = { year: settings.year, tier: settings.tier, strength: settings.strength };
  const packs: Pack[] = pupils.map(pupil => {
    const profile = { ...classProfile, ...pupil.profile }, hasScores = items.some(item => pupil.scores[questionLabel(item.label)] !== null && pupil.scores[questionLabel(item.label)] !== undefined);
    const priorities = prioritiesFor(activeItems, pupil, catalogue, items);
    // The three focus skills first; when their questions run out (small pools, the harder cap), room
    // left over goes to the pupil's next skills in priority order rather than staying blank.
    const focused = hasScores ? fill(focusedCandidates(catalogue, items, priorities, profile, settings), settings) : [];
    return { pupil, profile, fallback: !hasScores, warnings: [], entries: hasScores ? fill(candidates(catalogue, items, priorities, profile, settings), settings, focused) : [] };
  });
  const frequency = new Map<string, number>();
  for (const pack of packs.filter(p => !p.fallback)) for (const entry of pack.entries) frequency.set(questionIdentity(entry.question), (frequency.get(questionIdentity(entry.question)) || 0) + 1);
  // Common candidates use class defaults. Frequency outranks difficulty; ties keep
  // deterministic accessible ordering. All topics remain available as a fallback.
  const classCandidates = focusedCandidates(catalogue, items, allPriorities, classProfile, settings);
  // Missing pupils should see common selections even from topics outside the
  // three default priorities, provided they match the assessment and class tier.
  const allCodes = [...new Set(activeItems.flatMap(item => item.codes))];
  const fullPriorities = allCodes.map(code => ({ code, weight: 1, achieved: 0, references: activeItems.filter(i => i.codes.includes(code)).map(i => i.label) }));
  const fullCandidates = candidates(catalogue, items, fullPriorities, classProfile, settings);
  const commonRanked = fullCandidates.map(c => ({ ...c, score: (frequency.get(questionIdentity(c.practice.question)) || 0) * 1000 + c.score }));
  const commonEntries = fill(frequency.size ? commonRanked.filter(c => frequency.has(questionIdentity(c.practice.question))) : classCandidates, settings, [], false);
  for (const pack of packs) {
    if (settings.common) { pack.entries = commonEntries; pack.profile = classProfile; }
    else if (pack.fallback) {
      if (JSON.stringify(pack.profile) === JSON.stringify(classProfile)) { pack.entries = commonEntries; }
      else {
      const eligible = candidates(catalogue, items, fullPriorities, pack.profile, settings);
      pack.entries = fill(eligible.map(c => ({ ...c, score: (frequency.get(questionIdentity(c.practice.question)) || 0) * 1000 + c.score })), settings, [], false);
      }
    } else if (items.some(item => pack.pupil.scores[questionLabel(item.label)] == null)) {
      // Supplement only unrecorded topics; a class-common question must not
      // replace the pupil's evidence of success on a fully recorded topic.
      const missingPriorities = fullPriorities.filter(p => activeItems.some(i => i.codes.includes(p.code) && pack.pupil.scores[questionLabel(i.label)] == null));
      const eligible = candidates(catalogue, items, missingPriorities, pack.profile, settings).filter(c => frequency.has(questionIdentity(c.practice.question)));
      pack.entries = fill(eligible.map(c => ({ ...c, score: frequency.get(questionIdentity(c.practice.question))! * 1000 + c.score })), settings, pack.entries);
    }
    if (!settings.common && !pack.fallback) {
      const ceilings = new Map(prioritiesFor(activeItems, pack.pupil, catalogue, items).filter(p => p.ceiling !== undefined).map(p => [p.code, p.ceiling!]));
      pack.entries = ladder(pack.entries, catalogue, settings);
      for (const entry of pack.entries) {
        const rate = ratePercentage(entry.question, catalogue), anchor = Math.max(...entry.codes.map(code => ceilings.get(code) ?? -1));
        if (rate !== undefined && anchor >= 0 && rate < anchor - CEILING_TOLERANCE) pack.warnings.push(`${entry.question.source} is harder than the failed question (${Math.round(rate)}% against ${Math.round(anchor)}% nationally): no easier question for this skill fits these limits.`);
      }
    }
    if (!pack.entries.length) pack.warnings.push("No suitable complete question and scheme fit these limits.");
    const marks = pack.entries.reduce((sum, entry) => sum + entry.question.marks, 0);
    if (settings.marksLimit !== null && marks < settings.marksLimit) pack.warnings.push(`Selected ${marks} of at most ${settings.marksLimit} marks.`);
  }
  return { packs, commonEntries, warnings: [], topicTitles: Object.fromEntries((catalogue.topics || []).map(t => [t.code, t.title])), maxMarks: items.reduce((n, i) => n + i.marks, 0) };
}
