// Exam records' command line (docs/content/EXAM-RECORDS.md). Records live in the private bank
// (public/bank/assets/exam-records/<paper>/Q<nn>.json, or BANK_DIR); makers in
// the bank too: exam-records/makers/<paper>/q<nn>.ts (they hold exam values).
//
//   node scripts/exam-records/records.mjs check <question|paper> [--samples 2000]
//        faithful copy against the official answers, then the variants: no failures, the exam's features kept, variety,
//        every card valid and rendered at print size with no renderer issue
//   node scripts/exam-records/records.mjs render <question> <outDir> [--variants 5]
//        PNGs at print size: copy.png, copy-answers.png, v1.png ... (picture check beside the exam crop)
//   node scripts/exam-records/records.mjs paper <paper> <outDir> [--pupils 36] [--seed S]
//        copy.pdf (+ -answers, -mark-scheme), pupils/paper-NN.pdf (+ -answers, -mark-scheme), class-set.pdf
//        (+ -answers, -mark-schemes) merged for printing, set.json. No two pupils get the same variant of a question
//        while its maker has enough; a smaller pool repeats evenly and the run says so.
//   node scripts/exam-records/records.mjs blind <paper> <outDir> [--seed S]
//        one variant paper for a blind solver: solver/questions.pdf + solver-key.json (kept out of solver/)
import { build } from "esbuild";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const bank = resolve(process.env.BANK_DIR || join(root, "public/bank/assets"));
const makersDir = join(bank, "exam-records/makers");
const makerFiles = !existsSync(makersDir) ? [] : readdirSync(makersDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .flatMap((d) => readdirSync(join(makersDir, d.name)).filter((f) => /^q\d+\.ts$/.test(f)).map((f) => join(makersDir, d.name, f)));

const outfile = join(root, `node_modules/.tmp/exam-records-cli-${process.pid}.cjs`);
mkdirSync(dirname(outfile), { recursive: true });
await build({
  stdin: {
    contents: [
      'export * from "./packages/resource-core/src/exam-records/record.ts";',
      'export { cardPicture } from "./packages/resource-core/src/bank-shadow.ts";',
      'export { paperHtml as paperPagesHtml } from "./packages/resource-core/src/exam-records/paper-html.ts";',
      'export { sampleFamily } from "./packages/resource-core/src/engine/family.ts";',
      ...makerFiles.map((f, i) => `import m${i} from "./${relative(root, f).replace(/\\/g, "/")}";`),
      `export const MAKERS = [${makerFiles.map((_, i) => `m${i}`).join(", ")}];`,
    ].join("\n"),
    resolveDir: root,
    loader: "ts",
  },
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  outfile,
  logLevel: "warning",
});
const e = createRequire(join(root, "package.json"))(outfile);
try { unlinkSync(outfile); } catch { /* gone */ }

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : dflt; };
const pos = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
const [cmd, target, outDir] = pos;

const paperOf = (q) => q.replace(/_Q\d+$/, "");
function loadRecords(target) {
  const paper = /_Q\d+$/.test(target) ? paperOf(target) : target;
  const dir = join(bank, "exam-records", paper);
  if (!existsSync(dir)) throw new Error(`No records at ${dir}`);
  return readdirSync(dir).filter((f) => /^Q\d+\.json$/.test(f)).sort()
    .map((f) => e.examRecordSchema.parse(JSON.parse(readFileSync(join(dir, f), "utf8"))))
    .filter((r) => r.question === target || r.paper === target)
    .sort((a, b) => a.number - b.number);
}
const makerFor = (r) => e.MAKERS.find((m) => m.question === r.question);
// paper, blind and render need every question's maker; say which are missing instead of failing inside the engine.
function needMakers(records) {
  const missing = records.filter((r) => !makerFor(r)).map((r) => r.question);
  if (missing.length) throw new Error(`No maker for ${missing.join(", ")} (bank exam-records/makers/<paper>/qNN.ts).`);
}
const positiveInt = (name, v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new Error(`--${name} needs a whole number of at least 1, not ${JSON.stringify(v)}.`);
  return n;
};

// A printed paper page holds 281 mm (A4 less 8 mm margins); the question's padding, its total line and the rule
// under it take about 18 mm. A taller card cannot sit on one page with its total, so the paper would break it.
const TALLEST_CARD_MM = 263;
function renderIssues(cards, columns) {
  return cards.flatMap((card, i) => {
    const pupil = e.cardPicture(card, columns, "pupil"), answers = e.cardPicture(card, columns, "answers");
    if (!pupil || !answers) return [`Card ${i + 1} cannot be drawn at print size (too tall for one page?).`];
    const tall = Math.max(pupil.height, answers.height);
    return tall > TALLEST_CARD_MM ? [`Card ${i + 1} is ${tall.toFixed(0)} mm tall: a printed paper page holds a card of at most ${TALLEST_CARD_MM} mm.`] : [];
  });
}

function check(records, samples) {
  let bad = 0;
  for (const r of records) {
    const m = makerFor(r);
    const out = [];
    if (!m) { console.log(`✗ ${r.question}: no maker`); bad++; continue; }
    out.push(...e.pinnedProblems(m, r));
    if (!out.length) out.push(...renderIssues(e.recordCards(m, r, r.pinned), r.columns).map((s) => `copy: ${s}`));
    let distinct = 0, failures = 0, reasons = [];
    if (!out.length && !m.fixed) {
      const fam = e.recordFamily(m, r);
      const rep = e.sampleFamily(fam, 1, samples, { seedPrefix: "check" });
      distinct = rep.distinct; failures = rep.failed.length;
      if (failures) { out.push(`${failures} of ${samples} seeds made no question`); reasons = rep.failed.slice(0, 3).map((f) => f.reason.slice(0, 600)); }
      if (rep.topAnswer.share > (m.maxAnswerShare ?? 0.2)) out.push(`answers cluster: ${rep.topAnswer.answer} is ${(rep.topAnswer.share * 100).toFixed(0)}% of variants`);
      if (distinct < Math.min(m.minVariants ?? 20, samples)) out.push(`only ${distinct} different variants in ${samples} seeds`);
      for (let i = 0; i < 20 && !failures; i++) {
        const q = e.recordQuestion(m, r, `render-${i}`);
        out.push(...renderIssues(q.cards, r.columns).map((s) => `variant render-${i}: ${s}`));
        if (m.key(q.values) === m.key(r.pinned)) out.push(`variant render-${i} is the exam question itself`);
      }
    }
    if (out.length) bad++;
    console.log(`${out.length ? "✗" : "✓"} ${r.question}${m.fixed ? " (fixed copy)" : ` (${distinct} variants in ${samples})`}`);
    for (const s of [...new Set(out)]) console.log(`    ${s}`);
    for (const s of reasons) console.log(`      reason: ${typeof s === "string" ? s : JSON.stringify(s)}`);
  }
  console.log(`${records.length - bad} of ${records.length} records pass.`);
  return bad;
}

// Fonts as the site loads them (src/styles.css), so pictures and PDFs print with Inter and STIX Two.
const fontDir = join(root, "src/assets/fonts");
const face = (family, file, style = "normal", weight = "100 900") =>
  `@font-face { font-family: "${family}"; font-style: ${style}; font-weight: ${weight}; src: url(data:font/woff2;base64,${readFileSync(join(fontDir, file)).toString("base64")}) format("woff2"); }`;
const FONTS = [
  face("Inter", "Inter-Variable-Latin.woff2"), face("Inter", "Inter-Variable-Latin-Italic.woff2", "italic"),
  face("STIX Two Text", "STIXTwoText-Regular.woff2", "normal", "400"), face("STIX Two Text", "STIXTwoText-Italic.woff2", "italic", "400"),
  face("STIX Two Math", "STIXTwoMath-Regular.woff2", "normal", "400"),
].join("\n");

async function png(svg, file) {
  const page = await newPage();
  await page.setContent(`<!DOCTYPE html><html><head><style>${FONTS} body{margin:0;background:white} svg{display:block}</style></head><body>${svg}</body></html>`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await (await page.$("svg")).screenshot({ path: file });
  await page.close();
}

async function render(records, dir, variants) {
  mkdirSync(dir, { recursive: true });
  for (const r of records) {
    const m = makerFor(r);
    const tag = records.length > 1 ? `Q${String(r.number).padStart(2, "0")}-` : "";
    const copy = e.recordQuestion(m, r, null);
    for (const [ci, card] of copy.cards.entries()) for (const view of ["pupil", "answers"]) {
      const p = e.cardPicture(card, r.columns, view), pg = ci ? `-page${ci + 1}` : "";
      if (p) await png(p.svg, join(dir, `${tag}copy${pg}${view === "answers" ? "-answers" : ""}.png`));
      if (p && view === "pupil") writeFileSync(join(dir, `${tag}copy${pg}.svg`), p.svg);
    }
    if (!m.fixed) for (let i = 1; i <= variants; i++) {
      const q = e.recordQuestion(m, r, `render-${i}`);
      for (const [ci, card] of q.cards.entries()) {
        const p = e.cardPicture(card, r.columns, "answers");
        if (p) await png(p.svg, join(dir, `${tag}v${i}${ci ? `-page${ci + 1}` : ""}.png`));
      }
      writeFileSync(join(dir, `${tag}v${i}.json`), JSON.stringify({ answers: q.answers, scheme: q.scheme }, null, 1));
    }
  }
  console.log(`Wrote ${dir}`);
}

// ---- Papers -------------------------------------------------------------------------------------------------------
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const plain = (s) => esc(String(s).replace(/\{([^{}/]+)\/([^{}]+)\}/g, "$1/$2").replace(/\*([^*]+)\*/g, "$1"));

// The printed pages (cover, cards at print size, total lines, page breaks) are paper-html.ts in resource-core.
function paperHtml(records, made, { title, subtitle, view }) {
  return e.paperPagesHtml(records.map((r, i) => ({
    number: r.number, marks: r.marks, pictures: made[i].cards.map((c) => e.cardPicture(c, r.columns, view)?.svg ?? null),
  })), { title, subtitle });
}

function schemeHtml(records, made, title) {
  const rows = records.map((r, i) => {
    const q = made[i];
    const lines = q.scheme.map((l) => `<tr><td>${esc(r.number)}${esc(l.part)}</td><td>${esc(l.mark)}</td><td>${plain(l.text)}</td></tr>`).join("");
    const ans = Object.entries(q.answers).map(([k, v]) => `${esc(k || "")} ${plain(v)}`).join("; ");
    return `<tr class="head"><td colspan="3">Question ${r.number} (${r.marks} marks). Answer: <b>${ans}</b></td></tr>${lines}`;
  }).join("");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 14mm; } body { font-family: Inter, Arial, sans-serif; font-size: 9.5pt; }
    table { border-collapse: collapse; width: 100%; } td { border: 0.2mm solid #999; padding: 1mm 2mm; vertical-align: top; }
    tr.head td { background: #eef; break-after: avoid; } tr { break-inside: avoid; }
  </style></head><body><h2>${esc(title)}</h2><table>${rows}</table></body></html>`;
}

let browser;
async function newPage() {
  const { chromium } = await import("playwright");
  browser ??= await chromium.launch();
  return browser.newPage({ deviceScaleFactor: 2 });
}
async function pdf(html, file) {
  const page = await newPage();
  await page.setContent(html.replace("<style>", `<style>${FONTS}\n`), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: file, format: "A4", preferCSSPageSize: true, printBackground: true });
  await page.close();
}

async function mergePdfs(files, out) {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  for (const f of files) {
    const src = await PDFDocument.load(readFileSync(f));
    for (const p of await doc.copyPages(src, src.getPageIndices())) doc.addPage(p);
  }
  writeFileSync(out, await doc.save());
}

const paperName = (paper) => paper.replace(/^1MA1_/, "").replace(/_/g, " ");

async function paper(records, dir, pupils, seed) {
  mkdirSync(join(dir, "pupils"), { recursive: true });
  const name = paperName(records[0].paper);
  const copy = records.map((r) => e.recordQuestion(makerFor(r), r, null));
  await pdf(paperHtml(records, copy, { title: `${name}: MathsDock copy`, subtitle: "Faithful copy rebuilt from the exam record", view: "pupil" }), join(dir, "copy.pdf"));
  await pdf(paperHtml(records, copy, { title: `${name}: MathsDock copy (answers)`, subtitle: "Faithful copy with answers", view: "answers" }), join(dir, "copy-answers.pdf"));
  await pdf(schemeHtml(records, copy, `${name}: MathsDock copy, mark scheme`), join(dir, "copy-mark-scheme.pdf"));
  // Each question's variants are chosen across the whole set, so no two pupils get the same one while the maker has
  // enough; set.json keeps the seed each question used (it alone makes that question again).
  const picked = records.map((r) => e.classSetQuestions(makerFor(r), r, pupils, seed));
  const set = [], pupilFiles = [], answerFiles = [], schemeFiles = [];
  for (let p = 1; p <= pupils; p++) {
    const s = `${seed}-${p}`;
    const made = picked.map((x) => x.questions[p - 1]);
    const t = `${name}: shadow paper ${p} of ${pupils}`;
    const f = join(dir, "pupils", `paper-${String(p).padStart(2, "0")}`);
    const from = `Set seed ${seed}, pupil ${p} of ${pupils}`;
    await pdf(paperHtml(records, made, { title: t, subtitle: `Pupil ${p}. Same questions, forms and difficulty as the exam; new values. ${from}.`, view: "pupil" }), `${f}.pdf`);
    await pdf(paperHtml(records, made, { title: `${t} (answers)`, subtitle: from, view: "answers" }), `${f}-answers.pdf`);
    await pdf(schemeHtml(records, made, `${t}: mark scheme (${from.toLowerCase()})`), `${f}-mark-scheme.pdf`);
    pupilFiles.push(`${f}.pdf`); answerFiles.push(`${f}-answers.pdf`); schemeFiles.push(`${f}-mark-scheme.pdf`);
    set.push({ pupil: p, seed: s, questions: made.map((q, i) => ({ question: records[i].question, seed: q.seed, answers: q.answers })) });
  }
  await mergePdfs(pupilFiles, join(dir, "class-set.pdf"));
  await mergePdfs(answerFiles, join(dir, "class-set-answers.pdf"));
  await mergePdfs(schemeFiles, join(dir, "class-set-mark-schemes.pdf"));
  writeFileSync(join(dir, "set.json"), JSON.stringify(set, null, 1));
  for (const { spread: x } of picked) {
    if (x.fixed) console.log(`  ${x.question}: fixed copy, every pupil has the exam's own question.`);
    else if (x.distinct < x.pupils) console.log(`  ${x.question}: only ${x.distinct} different variants for ${x.pupils} pupils; each is used ${x.leastUses === x.mostUses ? x.mostUses : `${x.leastUses} to ${x.mostUses}`} times.`);
  }
  console.log(`Wrote ${dir}`);
}

async function blind(records, dir, seed) {
  mkdirSync(join(dir, "solver"), { recursive: true });
  const made = records.map((r) => e.recordQuestion(makerFor(r), r, `${seed}-Q${r.number}`));
  await pdf(paperHtml(records, made, { title: "Practice paper", subtitle: "Answer every question.", view: "pupil" }), join(dir, "solver", "questions.pdf"));
  writeFileSync(join(dir, "solver-key.json"), JSON.stringify(made.map((q, i) => ({ number: records[i].number, answers: q.answers })), null, 1));
  console.log(`Wrote ${dir}`);
}

try {
  if (!target) throw new Error("Usage: records.mjs <check|render|paper|blind> <question|paper> [outDir] (see the top of this file).");
  if (["render", "paper", "blind"].includes(cmd) && !outDir) throw new Error(`${cmd} needs an output folder.`);
  const records = loadRecords(target);
  if (!records.length) throw new Error(`No records for ${target}`);
  if (cmd !== "check") needMakers(records);
  if (cmd === "check") process.exitCode = check(records, positiveInt("samples", opt("samples", 2000))) ? 1 : 0;
  else if (cmd === "render") await render(records, outDir, positiveInt("variants", opt("variants", 5)));
  else if (cmd === "paper") await paper(records, outDir, positiveInt("pupils", opt("pupils", 36)), opt("seed", "CLASS"));
  else if (cmd === "blind") await blind(records, outDir, opt("seed", "BLIND"));
  else throw new Error(`Unknown command ${cmd}`);
} finally {
  await browser?.close();
}
