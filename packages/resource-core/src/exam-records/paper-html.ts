/**
 * The printed paper that `scripts/exam-records/records.mjs paper` and `blind` send to Chromium: a cover, then each
 * question's cards at print size with its "(Total for Question n is m marks)" line. Pure HTML, so a test can check the
 * page-break rules without the bank.
 */

export type PaperQuestion = {
  number: number;
  marks: number;
  /** Each card's SVG at print size, or null when the card cannot be drawn. */
  pictures: (string | null)[];
};

const esc = (s: unknown) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Every picture keeps its own ids: two SVGs on one HTML page that share an id (a clip path, a pattern) would draw with
 * the first one's, so a later diagram could lose a shape.
 */
function idPrefixer() {
  let n = 0;
  return (svg: string) => {
    const p = `s${++n}-`;
    return svg.replace(/\bid="([^"]+)"/g, `id="${p}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${p}$1)`).replace(/href="#([^"]+)"/g, `href="#${p}$1"`);
  };
}

export const totalLine = (number: number, marks: number) => `(Total for Question ${number} is ${marks} mark${marks === 1 ? "" : "s"})`;

/**
 * Page breaks: a card never splits; a question's second and later cards start a new page (the record's page split);
 * the question number sits inside the first card, and the total line, the gap under it and the rule sit inside the
 * last card's block, so neither can be left alone at the top of the next page. Nothing is scaled to fit.
 */
export function paperHtml(questions: PaperQuestion[], { title, subtitle }: { title: string; subtitle: string }): string {
  const ownIds = idPrefixer();
  const qs = questions.map((q) => {
    const last = q.pictures.length - 1;
    const body = q.pictures.map((pic, j) => {
      const num = j ? "" : `<div class="num">${q.number}</div>`;
      const card = `<div class="card${j ? " next" : ""}">${num}${pic ? ownIds(pic) : "<p>[cannot draw]</p>"}${j === last ? `<div class="total">${esc(totalLine(q.number, q.marks))}</div>` : ""}</div>`;
      return card;
    }).join("");
    return `<section class="q">${body}</section>`;
  }).join("\n");
  const total = questions.reduce((s, q) => s + q.marks, 0);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 8mm 5mm 8mm 5mm; }
    body { font-family: Inter, Arial, sans-serif; margin: 0; }
    .cover { break-after: page; padding: 40mm 10mm 0; } .cover h1 { font-size: 22pt; margin: 0 0 4mm; } .cover p { font-size: 12pt; }
    .q { position: relative; padding: 2mm 0 0 8mm; margin-bottom: 4mm; }
    .card { position: relative; break-inside: avoid; } .card.next { break-before: page; }
    .card:last-child { padding-bottom: 4mm; border-bottom: 0.3mm solid #000; }
    .num { position: absolute; left: -8mm; top: 0; font-weight: 700; font-size: 12pt; border: 0.3mm solid #000; padding: 0 1.4mm; }
    .card svg { display: block; } .total { text-align: right; font-weight: 700; font-size: 10pt; margin-top: 1mm; }
  </style></head><body><div class="cover"><h1>${esc(title)}</h1><p>${esc(subtitle)}</p><p>Total marks: ${total}</p></div>${qs}</body></html>`;
}
