import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Blob as NodeBlob } from "node:buffer";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { makeWorkedPdf, type WorkedRenderer } from "./workedExport";
import { verifyCatalogue, type BankQuestion } from "./model";
vi.mock("./pdf",()=>({assetUrl:(p:string)=>p}));
const catalogue=verifyCatalogue(JSON.parse(await readFile("public/bank/assets/data/catalogue.json","utf8")));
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
    const result=await makeWorkedPdf(questions,catalogue.version,()=>undefined,undefined,{render});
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
    const result=await makeWorkedPdf([question],catalogue.version,()=>undefined,undefined,{render:draw});
    expect(draw).not.toHaveBeenCalled();
    expect(result.missing).toEqual([question.source]);
    expect(result.headings).toHaveLength(1);
  });
  it("shows only the served parts' working with Only the matching parts",async()=>{
    const stemmed=catalogue.questions.find(q=>q.id==="1MA1_JUN_2017_1F_Q14")! as BankQuestion;
    const draw=vi.fn(render);
    const result=await makeWorkedPdf([stemmed],catalogue.version,()=>undefined,undefined,{parts:{[stemmed.id]:["14b"]},render:draw});
    const plan=draw.mock.calls[0][1];
    expect(plan.total).toBeUndefined();
    expect(result.headings[0]).toContain(`${stemmed.source} (b) | 1 mark | Worked solution`);
  });
  it("fits on the sides asked for by closing up empty working space, then shrinking only as far as needed",async()=>{
    // Questions whose cuts are in the lite bank CI checks out (scripts/ci/lite-bank.txt).
    const ids=["1MA1_JUN_2017_1F_Q1","1MA1_JUN_2017_1F_Q14","1MA1_JUN_2018_1H_Q4","1MA1_JUN_2018_1H_Q8","1MA1_JUN_2018_2H_Q5","1MA1_JUN_2018_3H_Q10","1MA1_JUN_2019_1H_Q9","1MA1_NOV_2017_1H_Q7","1MA1_NOV_2017_2H_Q12","1MA1_NOV_2018_3H_Q3"];
    const questions=ids.map(id=>catalogue.questions.find(q=>q.id===id)!).filter(q=>q.workedSolution) as BankQuestion[];
    expect(questions.length).toBeGreaterThan(6);
    const roomy:WorkedRenderer=async(q,plan)=>(await render(q,plan)).map(s=>({...s,blank:s.view.height>200?[{from:s.view.height*.3,to:s.view.height*.7}]:[]}));
    const normal=await makeWorkedPdf(questions,catalogue.version,()=>undefined,undefined,{render:roomy});
    const target=normal.pages-2;
    const fitted=await makeWorkedPdf(questions,catalogue.version,()=>undefined,undefined,{render:roomy,fitSides:target});
    expect(fitted.pages).toBeLessThanOrEqual(target);
    expect(fitted.fitted).toMatchObject({sides:target,closed:true});
    expect(fitted.fitted!.scale).toBeGreaterThanOrEqual(.7);
    expect(fitted.headings.filter(h=>!h.includes("(continued)"))).toHaveLength(questions.length);
    // Already short enough: full size, nothing closed up.
    const easy=await makeWorkedPdf(questions,catalogue.version,()=>undefined,undefined,{render:roomy,fitSides:normal.pages});
    expect(easy.fitted).toEqual({sides:normal.pages,scale:1,closed:false});
    expect(easy.pages).toBe(normal.pages);
    // A scale drawing is never closed up, whatever the fit.
    const scaled=questions.map(q=>({...q,scaleSensitive:true}));
    const kept=await makeWorkedPdf(scaled,catalogue.version,()=>undefined,undefined,{render:roomy,fitSides:normal.pages-1}).catch(()=>undefined);
    if(kept?.fitted)expect(kept.fitted.closed).toBe(false);
    await expect(makeWorkedPdf(questions,catalogue.version,()=>undefined,undefined,{render:roomy,fitSides:1})).rejects.toThrow(/do not fit on 1/);
  });
});
