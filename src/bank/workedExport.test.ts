import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Blob as NodeBlob } from "node:buffer";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { makeWorkedPdf, type WorkedRenderer } from "./workedExport";
import { verifyCatalogue, type BankQuestion } from "./model";
vi.mock("./pdf",()=>({assetUrl:(p:string)=>p}));
const catalogue=verifyCatalogue(JSON.parse(await readFile("public/bank/catalogue.json","utf8")));
// A 1 × 1 transparent PNG stands in for the drawn working: the browser draws the real one.
const PNG=Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="),c=>c.charCodeAt(0));
const render:WorkedRenderer=async(_q,plan)=>plan.items.map((item,i)=>({...item,bands:i===0?[{at:Math.round(item.view.height/2),size:60}]:[],footer:plan.total&&i===plan.items.length-1?20:0,png:PNG}));
beforeEach(()=>{
  vi.stubGlobal("Blob",NodeBlob);
  vi.stubGlobal("fetch",vi.fn(async(p:string)=>{const bytes=await readFile(path.join("public",p));return{ok:true,arrayBuffer:async()=>new Uint8Array(bytes).buffer};}));
});
afterEach(()=>vi.unstubAllGlobals());
describe("worked solutions PDF",()=>{
  it("prints each question's working in order under its own heading, on A4",async()=>{
    const ids=["1MA1_JUN_2017_1F_Q1","1MA1_JUN_2017_1F_Q14"];
    const questions=ids.map(id=>catalogue.questions.find(q=>q.id===id)!) as BankQuestion[];
    const result=await makeWorkedPdf(questions,catalogue.version,()=>undefined,undefined,{},render);
    expect(result.missing).toEqual([]);
    expect(result.headings[0]).toBe(`1. ${questions[0].source} | ${questions[0].marks} mark${questions[0].marks===1?"":"s"} | Worked solution`);
    expect(result.headings.some(h=>h.startsWith(`2. ${questions[1].source}`))).toBe(true);
    const pdf=await PDFDocument.load(new Uint8Array(await result.pdf.arrayBuffer()));
    expect(pdf.getTitle()).toBe("Maths question bank - Worked solutions");
    for(const page of pdf.getPages()){const {width,height}=page.getSize();expect(width).toBeCloseTo(595.276,1);expect(height).toBeCloseTo(841.89,1);}
  });
  it("says so under the heading when a question has no worked solution, and never draws it blank",async()=>{
    const question={...catalogue.questions.find(q=>q.id==="1MA1_JUN_2017_1F_Q1")!,workedSolution:undefined} as BankQuestion;
    const draw=vi.fn(render);
    const result=await makeWorkedPdf([question],catalogue.version,()=>undefined,undefined,{},draw);
    expect(draw).not.toHaveBeenCalled();
    expect(result.missing).toEqual([question.source]);
    expect(result.headings).toHaveLength(1);
  });
  it("shows only the served parts' working with Only the matching parts",async()=>{
    const stemmed=catalogue.questions.find(q=>q.id==="1MA1_JUN_2017_1F_Q14")! as BankQuestion;
    const draw=vi.fn(render);
    const result=await makeWorkedPdf([stemmed],catalogue.version,()=>undefined,undefined,{[stemmed.id]:["14b"]},draw);
    const plan=draw.mock.calls[0][1];
    expect(plan.total).toBeUndefined();
    expect(result.headings[0]).toContain(`${stemmed.source} (b) | 1 mark | Worked solution`);
  });
});
