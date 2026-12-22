import {readFileSync} from "node:fs";
import {describe,it,expect} from "vitest";
import {verifyCatalogue,verifyQuestionDetail,emptyRoute,filterQuestions,bankPapers,paperName,matchPapers,levelLabel,readRoute,routeQuery,collectionKind} from "./model";
const bank=verifyCatalogue(JSON.parse(readFileSync("public/bank/assets/data/catalogue.json","utf8")));
const questions=bank.questions.filter(q=>q.collection==="elc");
const PAPERS=[
  ["ELC_SPEC_E1_TEST",12],["ELC_SPEC_E2_TEST",16],["ELC_SPEC_E3_NONCALC",17],["ELC_SPEC_E3_CALC",10],["ELC_SPEC_TASK",5],
  ["ELC_SAM_E1_TEST",12],["ELC_SAM_E2_TEST",16],["ELC_SAM_E3_NONCALC",17],["ELC_SAM_E3_CALC",10],["ELC_SAM_E3_TASK",5],
] as const;
describe("Entry Level Certificate specimen and sample papers",()=>{
  it("keeps all 120 questions and 130 parts of the ten papers",()=>{
    expect(questions).toHaveLength(120);
    expect(questions.reduce((n,q)=>n+q.parts.length,0)).toBe(130);
    for(const [paper,count] of PAPERS){
      const qs=questions.filter(q=>q.paperId===paper);
      expect(qs.map(q=>q.number).sort((a,b)=>a-b),paper).toEqual(Array.from({length:count},(_,i)=>i+1));
    }
    for(const q of questions){
      verifyQuestionDetail(q);
      expect(q.tier).toBe("F");
      expect(q.paperTitle).toBeTruthy();
      expect(q.calculator).toBe(/_CALC$/.test(q.paperId));
      expect(q.questionPdf.startsWith(`bank/assets/elc-2026-12/${q.id}/`)).toBe(true);
      expect(q.parts.reduce((n,p)=>n+p.marks,0)).toBe(q.marks);
      for(const p of q.parts){
        expect(p.label.startsWith(String(q.number))).toBe(true);
        expect(p.sourceCodes.length).toBeGreaterThan(0);
        expect([1,2,3]).toContain(p.entryLevel);
        expect(p.objectives).toEqual([]);
        expect(p.needsUpTo).toEqual([]);
        for(const code of p.codes) expect(q.codes).toContain(code);
      }
    }
  });
  it("files parts under GCSE topics and keeps cuts and whole-question context",()=>{
    const q=questions.find(q=>q.id==="ELC_SPEC_E2_TEST_Q15")!;
    expect(q.parts.map(p=>[p.label,p.codes,p.sourceCodes,p.entryLevel])).toEqual([["15a",["M597"],["17.4"],2],["15b",["M597"],["17.4"],2]]);
    expect(q.cuts?.map(c=>[c.id,c.parts])).toEqual([["stem",[]],["a",["15a"]],["b",["15b"]]]);
    expect(questions.find(q=>q.id==="ELC_SPEC_TASK_Q2")?.contextQuestions).toEqual(["ELC_SPEC_TASK_Q1"]);
    expect(filterQuestions(bank,{...emptyRoute,code:"M597"}).some(x=>x.id===q.id)).toBe(true);
    expect(filterQuestions(bank,{...emptyRoute,code:"M597",collection:"past"}).some(x=>x.id===q.id)).toBe(false);
    expect(filterQuestions(bank,{...emptyRoute,code:"M597",collection:"elc"}).every(x=>x.collection==="elc")).toBe(true);
    expect(filterQuestions(bank,{...emptyRoute,code:"M597",collection:"ks2"}).some(x=>x.collection==="elc")).toBe(false);
    expect(levelLabel(q)).toBe("ELC");
    expect(collectionKind(q)).toBe("elc");
  });
  it("names, orders, finds and links the ELC papers",()=>{
    const papers=bankPapers(bank);
    const elc=papers.filter(p=>p.elc);
    expect(papers.slice(-10)).toEqual(elc);
    expect(elc.map(paperName)).toEqual([
      "ELC Specimen Entry 1 test","ELC Specimen Entry 2 test","ELC Specimen Entry 3 non-calculator test","ELC Specimen Entry 3 calculator test","ELC Specimen Task",
      "ELC SAMs Entry 1 test","ELC SAMs Entry 2 test","ELC SAMs Entry 3 non-calculator test","ELC SAMs Entry 3 calculator test","ELC SAMs Task",
    ]);
    expect(matchPapers(papers,"elc").map(p=>p.id).sort()).toEqual(PAPERS.map(([id])=>id).sort());
    expect(matchPapers(papers,"Entry level").length).toBe(10);
    expect(matchPapers(papers,"ELC specimen entry 1").map(p=>p.id)).toEqual(["ELC_SPEC_E1_TEST"]);
    expect(matchPapers(papers,"elc sams entry 3 calculator").map(p=>p.id)).toEqual(["ELC_SAM_E3_CALC"]);
    expect(matchPapers(papers,"elc entry 3 non-calculator").map(p=>p.id).sort()).toEqual(["ELC_SAM_E3_NONCALC","ELC_SPEC_E3_NONCALC"]);
    expect(matchPapers(papers,"ELC SAMs Task").map(p=>p.id)).toEqual(["ELC_SAM_E3_TASK"]);
    expect(matchPapers(papers,"ks2").some(p=>p.elc)).toBe(false);
    expect(matchPapers(papers,"nov 2023 2h").some(p=>p.elc)).toBe(false);
    const route={...emptyRoute,code:"M597",collection:"elc" as const};
    expect(readRoute(routeQuery(route),bank).collection).toBe("elc");
  });
});
