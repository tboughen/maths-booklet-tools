import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { Blob as NodeBlob } from 'node:buffer';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, PDFName } from 'pdf-lib';
import { makePapers } from '../src/bank/export';
import { verifyCatalogue } from '../src/bank/model';
vi.mock('../src/bank/pdf',()=>({assetUrl:(p:string)=>p}));
const root=path.resolve(process.cwd());
const catalogue=verifyCatalogue(JSON.parse(await readFile('public/bank/assets/data/catalogue.json','utf8')));
beforeEach(()=>{vi.stubGlobal('Blob',NodeBlob);vi.stubGlobal('fetch',vi.fn(async(p:string)=>{const bytes=await readFile(path.join('public',p));return{ok:true,arrayBuffer:async()=>new Uint8Array(bytes).buffer};}));});
afterEach(()=>vi.unstubAllGlobals());
// The whole catalogue in one export grew past the release runner's memory (13.5 GB at 5,600+ questions, 23 Dec
// 2026), so every question is exported in both layouts in catalogue-order parts of PART questions each. Each part
// is checked as before, and together they cover every question once with the catalogue's full marks.
const PART=1000;
describe('complete released catalogue integration',()=>{
  it("exports the complete released catalogue in both layouts with aligned answers and full marks",async()=>{
    expect(catalogue.questions).toHaveLength(catalogue.scope.publishedQuestions);
    const dir=process.env.BANK_EXPORT_DIR||path.join(root,"coverage/bank-exports",catalogue.version);
    await mkdir(dir,{recursive:true});
    const evidence=[];
    for(const preset of ["compact","writing"] as const){
      let questionCount=0,marks=0;
      const order:string[]=[];
      for(let start=0,part=1;start<catalogue.questions.length;start+=PART,part++){
        const slice=catalogue.questions.slice(start,start+PART);
        const result=await makePapers(slice,catalogue.version,preset,()=>undefined);
        expect(result.questionCount).toBe(slice.length);
        expect(result.marks).toBe(slice.reduce((n,q)=>n+q.marks,0));
        const qbytes=new Uint8Array(await result.questions.arrayBuffer());
        const mbytes=new Uint8Array(await result.schemes.arrayBuffer());
        const q=await PDFDocument.load(qbytes);
        const m=await PDFDocument.load(mbytes);
        expect(q.getPageCount()).toBeGreaterThan(0);
        expect(m.getPageCount()).toBe(slice.reduce((n,q)=>n+q.schemeViews.length,0));
        expect(q.catalog.getOrCreateViewerPreferences().getPrintScaling()).toBe("None");
        expect(q.getPages().every(p=>p.node.Resources()?.has(PDFName.of("XObject")))).toBe(true);
        await writeFile(path.join(dir,`${preset}-questions-part-${part}.pdf`),qbytes);
        await writeFile(path.join(dir,`${preset}-mark-schemes-part-${part}.pdf`),mbytes);
        evidence.push({preset,part,questionCount:result.questionCount,marks:result.marks,questionPages:q.getPageCount(),schemePages:m.getPageCount()});
        questionCount+=result.questionCount; marks+=result.marks; order.push(...slice.map(q=>q.id));
      }
      expect(questionCount).toBe(catalogue.questions.length);
      expect(marks).toBe(catalogue.questions.reduce((n,q)=>n+q.marks,0));
      expect(order).toEqual(catalogue.questions.map(q=>q.id));
    }
    await writeFile(path.join(dir,"checks.json"),JSON.stringify({version:catalogue.version,questionOrder:catalogue.questions.map(q=>q.id),exports:evidence},null,2));
  // 220 s for 5,330 parts on 22 Dec; the practice papers (#841) took it past 300 s. Room to grow.
  },900000);
});
