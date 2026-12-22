import { getDocument, GlobalWorkerOptions, PDFWorker, type PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { BankQuestion, BankView, ViewRole } from "./model";
import { resolveBankAssetUrl } from "./assetUrl";
import { questionResource } from "./resources";
import { GCSE_SOURCE } from "./qualifications";

GlobalWorkerOptions.workerSrc = workerUrl;
const documents = new Map<string, Promise<PDFDocumentProxy>>();
/** One pdf.js worker thread for every bank and library PDF. Without it each document starts its own
 * worker (1.2 MB of script to parse, and its own memory) and, as documents stay cached, never stops:
 * nine questions in the Question Bank meant 18 worker threads on a school laptop.
 * The thread is started here, not by pdf.js: when pdf.js fails to start a worker even once (a network
 * drop, an expired sign-in) it turns workers off for the whole page, so every later PDF fails until a
 * reload. Ours is dropped if its script fails to start, with the documents it holds, and the next load
 * starts afresh. Once it has said "ready", a later error is left to pdf.js, which reports it per document. */
type Shared = { pdf: PDFWorker; urls: Set<string>; failed: Promise<never> };
let shared: Shared | undefined;
function sharedWorker(): Shared {
  if (shared && !shared.pdf.destroyed) return shared;
  const port = new Worker(workerUrl, { type: "module" });
  const pdf = new PDFWorker({ port } as unknown as ConstructorParameters<typeof PDFWorker>[0]);
  let started = false;
  port.addEventListener("message", () => { started = true; }, { once: true });
  const entry: Shared = { pdf, urls: new Set(), failed: new Promise<never>((_, reject) => {
    port.addEventListener("error", function failedToStart() {
      if (started) return;
      port.removeEventListener("error", failedToStart);
      if (shared === entry) shared = undefined;
      for (const url of entry.urls) documents.delete(url);
      void pdf.destroy();
      port.terminate();
      reject(new Error("The PDF reader could not start. Check the connection and try again."));
    });
  }) };
  entry.failed.catch(() => undefined);
  shared = entry;
  return entry;
}
export const assetUrl = (path: string) => resolveBankAssetUrl(path, import.meta.env.BASE_URL, import.meta.env.VITE_BANK_ASSET_ORIGIN);

export function loadPdf(path: string, retry = false): Promise<PDFDocumentProxy> {
  return loadPdfUrl(assetUrl(path), retry);
}

/** Any PDF by its address (a Resource library file, say), sharing the bank's cache and pdf.js data. */
export function loadPdfUrl(url: string, retry = false): Promise<PDFDocumentProxy> {
  if (retry) documents.delete(url);
  let pending = documents.get(url);
  if (!pending) {
    const worker = sharedWorker();
    worker.urls.add(url);
    pending = Promise.race([getDocument({
      url, worker: worker.pdf,
      cMapUrl: assetUrl("bank/pdfjs/cmaps/"), cMapPacked: true,
      standardFontDataUrl: assetUrl("bank/pdfjs/standard_fonts/"),
      wasmUrl: assetUrl("bank/pdfjs/wasm/"),
      isEvalSupported: false,
    }).promise, worker.failed]).catch(error => { documents.delete(url); worker.urls.delete(url); throw error; });
    documents.set(url, pending);
  }
  return pending;
}

export async function renderPage(path: string, pageNumber: number, scale: number, signal?: AbortSignal): Promise<HTMLCanvasElement> {
  return renderPdfPage(await loadPdf(path), pageNumber, scale, signal);
}

export async function renderPdfPage(pdf: PDFDocumentProxy, pageNumber: number, scale: number, signal?: AbortSignal): Promise<HTMLCanvasElement> {
  const page = await pdf.getPage(pageNumber);
  if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
  const natural = page.getViewport({scale: 1});
  const boundedScale = Math.min(scale, Math.sqrt(24_000_000 / (natural.width * natural.height)), 16000 / Math.max(natural.width, natural.height));
  const viewport = page.getViewport({scale: boundedScale});
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
  const context = canvas.getContext("2d", {alpha: false});
  if (!context) throw new Error("This browser could not draw the PDF. Use the downloadable PDF instead.");
  const task = page.render({canvas, canvasContext: context, viewport, background: "rgb(255,255,255)"});
  const abort = () => task.cancel();
  signal?.addEventListener("abort", abort, {once: true});
  try { await task.promise; } finally { signal?.removeEventListener("abort", abort); }
  return canvas;
}

export async function preloadQuestion(question: BankQuestion): Promise<void> {
  const pdf = await loadPdf(question.questionPdf);
  await pdf.getPage(1);
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = name; anchor.style.display = "none";
  document.body.append(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function questionImage(question: BankQuestion, role: ViewRole, view: BankView, wholeQuestion: boolean, source = GCSE_SOURCE): Promise<Blob> {
  const resource = questionResource(question, role);
  const path = wholeQuestion && role === "question" ? question.printPdf : resource.pdf;
  const pageNumbers = wholeQuestion ? Array.from({length: (await loadPdf(path)).numPages}, (_, i) => i + 1) : [view.page];
  return stackImage(pageNumbers.map(page => ({pdf: path, view: {page}})), `${question.source} · ${role !== "question" ? resource.label : wholeQuestion ? "Whole question" : view.label}`, "centre", source);
}

/** A PNG of the given pages stacked in order, with the source caption underneath. */
export async function stackImage(items: {pdf: string; view: {page: number}}[], caption: string, align: "left" | "centre" = "left", source = GCSE_SOURCE): Promise<Blob> {
  const pages: HTMLCanvasElement[] = [];
  for (const item of items) pages.push(await renderPage(item.pdf, item.view.page, 300 / 72));
  return stackCanvases(pages, caption, align, source);
}

/** Pictures stacked in order on white, 40 px apart, with the source caption and qualification underneath, as a PNG. */
export function stackCanvases(pages: HTMLCanvasElement[], caption: string, align: "left" | "centre" = "left", source = GCSE_SOURCE): Promise<Blob> {
  const width = Math.max(...pages.map(p => p.width));
  const gap = 40;
  const footer = 104;
  const height = pages.reduce((n, p) => n + p.height, 0) + gap * (pages.length - 1) + footer;
  if (width * height > 48_000_000 || height > 16000) throw new Error("This whole-question image is too large for a browser canvas. Download its PDF or export one view at a time.");
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image export is unavailable. Download the PDF instead.");
  context.fillStyle = "#fff"; context.fillRect(0, 0, width, height);
  let y = 0;
  // Stacked cuts are trimmed to their ink and line up on the left, as in the viewer and printed paper.
  for (const page of pages) {context.drawImage(page, align === "left" ? 0 : (width - page.width) / 2, y); y += page.height + gap;}
  context.fillStyle = "#253e59"; context.font = "28px Arial";
  context.fillText(caption, 24, height - 50, width - 48);
  context.fillStyle = "#536579"; context.font = "23px Arial";
  context.fillText(`${source} · Original source notation retained`, 24, height - 18, width - 48);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("The image could not be exported.")), "image/png"));
}
