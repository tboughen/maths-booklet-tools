// @vitest-environment node
// Every teacher note in the Resource library, read back from each current answers PDF as Present reads it, must match the
// note its booklet source asked to print (Tim, 16 December 2026: Present showed "45 × 10 3"). Needs the private bank:
// `git submodule update --init` (public/bank/assets) or MATHSDOCK_LIBRARY=<bank>/library. Run with
// `npx vitest run integration/teacher-notes-library.test.ts`.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { validateBooklet, teacherNoteProblems } from "../packages/resource-core/src/index";
import type { GetDocument } from "../packages/resource-core/src/page-check";

const library = process.env.MATHSDOCK_LIBRARY ?? join(import.meta.dirname, "../public/bank/assets/library");
const read = getDocument as unknown as GetDocument;
type Entry = { id: string; files: { role: string; format: string; path: string }[] };

describe.skipIf(!existsSync(join(library, "library.json")))("teacher notes in the Resource library", () => {
  it("read back from every current answers PDF exactly as their sources print them", async () => {
    const entries = (JSON.parse(readFileSync(join(library, "library.json"), "utf8")) as { resources: Entry[] }).resources;
    const problems: string[] = [];
    let checked = 0;
    for (const e of entries) {
      const answers = e.files.find((f) => f.role === "answers" && f.format === "pdf");
      if (!answers) continue;
      const source = join(library, "files", answers.path.replace(/_answers\.pdf$/, "_source.json"));
      if (!existsSync(source)) continue;
      const saved = JSON.parse(readFileSync(source, "utf8"));
      const booklet = validateBooklet(saved.booklet ?? saved);
      if (booklet.document.kind !== "booklet-a4") continue;
      checked++;
      for (const p of await teacherNoteProblems(read, new Uint8Array(readFileSync(join(library, "files", answers.path))), booklet)) problems.push(`${e.id}: ${p.where}: ${p.message}`);
    }
    expect(checked).toBeGreaterThan(0);
    expect(problems).toEqual([]);
  }, 600000);
});
