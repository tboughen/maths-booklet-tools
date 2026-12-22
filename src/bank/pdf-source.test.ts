// The source line under an exported Question bank image names the qualification (Edexcel GCSE, A level or AS Mathematics).
import { afterEach, describe, expect, it, vi } from "vitest";
import { stackCanvases } from "./pdf";

vi.mock("pdfjs-dist", () => ({ getDocument: vi.fn(), GlobalWorkerOptions: {}, PDFWorker: vi.fn() }));
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({ default: "worker.js" }));

function exportText(source?: string): Promise<string[]> {
  const written: string[] = [];
  const context = { fillStyle: "", font: "", fillRect: vi.fn(), drawImage: vi.fn(), fillText: (text: string) => { written.push(text); } };
  const make = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
    const element = make(tag);
    if (tag === "canvas") Object.assign(element, { getContext: () => context, toBlob: (done: (blob: Blob) => void) => done(new Blob(["png"])) });
    return element;
  }) as typeof document.createElement);
  const page = Object.assign(make("canvas"), { width: 100, height: 50 });
  return stackCanvases([page], "June 2018 AS P1 Q2 · View 1", "left", source).then(() => written);
}

afterEach(() => vi.restoreAllMocks());

describe("exported image source line", () => {
  it("says Edexcel GCSE Mathematics by default", async () => {
    expect(await exportText()).toContain("Edexcel GCSE Mathematics · Original source notation retained");
  });

  it("names the post-16 qualification it is given", async () => {
    const text = await exportText("Edexcel AS Mathematics");
    expect(text).toContain("Edexcel AS Mathematics · Original source notation retained");
    expect(text.join(" ")).not.toContain("GCSE");
  });
});
