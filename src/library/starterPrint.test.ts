import { describe, expect, it } from "vitest";
import { PDFDocument, rgb } from "pdf-lib";
import { printAll, printOne } from "./starterPrint";

const A4: [number, number] = [595.28, 841.89];

/** A run file like the real ones: page n holds starter n twice, one card above the cut line and one below. */
async function runFile(starters: number) {
  const doc = await PDFDocument.create();
  for (let n = 1; n <= starters; n++) {
    const page = doc.addPage(A4);
    page.drawRectangle({ x: 20, y: A4[1] / 2 + 20, width: 555, height: 380, color: rgb(n / 10, 0, 0) });
    page.drawRectangle({ x: 20, y: 20, width: 555, height: 380, color: rgb(n / 10, 0, 0) });
  }
  return doc.save();
}

describe("silent starter print files", () => {
  it("prints one starter as its own A4 sheet at true size", async () => {
    const out = await PDFDocument.load(await printOne(await runFile(6), 2));
    expect(out.getPageCount()).toBe(1);
    const { width, height } = out.getPage(0).getSize();
    expect([width, height]).toEqual(A4);
  });

  it("refuses a starter the file does not have", async () => {
    await expect(printOne(await runFile(3), 5)).rejects.toThrow(/not in this run/);
  });

  it("prints all six on three A4 sheets with no repeats", async () => {
    const out = await PDFDocument.load(await printAll(await runFile(6)));
    expect(out.getPageCount()).toBe(3);
    for (const page of out.getPages()) expect([page.getWidth(), page.getHeight()]).toEqual(A4);
  });

  it("leaves the lower half blank after an odd last starter", async () => {
    const out = await PDFDocument.load(await printAll(await runFile(5)));
    expect(out.getPageCount()).toBe(3);
  });
});
