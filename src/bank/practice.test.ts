import {readFileSync} from "node:fs";
import {describe,it,expect} from "vitest";
import {verifyCatalogue,verifyQuestionDetail,emptyRoute,filterQuestions,bankPapers,paperName,paperShortName,matchPapers,levelLabel,readRoute,routeQuery,collectionKind} from "./model";
import {verifyPartPerformance} from "./partPerformance";
import {questionTypicalGrades} from "./typicalGrade";
const bank=verifyCatalogue(JSON.parse(readFileSync("public/bank/assets/data/catalogue.json","utf8")));
const rates=verifyPartPerformance(JSON.parse(readFileSync("public/bank/assets/data/performance-parts.json","utf8")));
const questions=bank.questions.filter(q=>q.collection==="practice");
const byId=new Map(questions.map(q=>[q.id,q]));
const SETS=["12","13A","13B","14","15","16","17","18","19","20","21","22","23","24"];
// Source faults that change the answer, and repeats of questions already in the bank (Dec 2026).
const LEFT_OUT=[
  "1MA1_PS_SET_01_H_Q2","1MA1_PS_SET_02_F_Q15","1MA1_PS_SET_02_H_Q1","1MA1_PT_SET_14_1F_Q25","1MA1_PT_SET_21_1F_Q6","1MA1_PT_SET_21_1F_Q30",
  "1MA1_PT_SET_21_1H_Q9","1MA1_PT_SET_21_1H_Q10","1MA1_PT_SET_22_1H_Q1","1MA1_PT_SET_22_1H_Q16","1MA1_PT_SET_22_2F3F_Q11","1MA1_PT_SET_23_1H_Q4",
  "1MA1_PT_SET_23_2F3F_Q5","1MA1_PT_SET_23_2H3H_Q11","1MA1_PT_SET_24_1H_Q10",
  "1MA1_PT_SET_14_1F_Q4","1MA1_PT_SET_14_1F_Q5","1MA1_PT_SET_15_2F3F_Q4","1MA1_PT_SET_20_1F_Q3","1MA1_PT_SET_20_1H_Q10","1MA1_PT_SET_21_1F_Q4","1MA1_PT_SET_22_1F_Q2",
];
describe("Pearson GCSE practice tests and problem-solving sets",()=>{
  it("keeps 1316 questions and 1954 parts from 64 papers",()=>{
    expect(questions).toHaveLength(1316);
    expect(questions.reduce((n,q)=>n+q.parts.length,0)).toBe(1954);
    expect(new Set(questions.map(q=>q.paperId)).size).toBe(64);
    for(const id of LEFT_OUT) expect(byId.has(id),id).toBe(false);
    for(const q of questions){
      verifyQuestionDetail(q);
      const m=/^1MA1_(PT|PS)_SET_\d{2}[AB]?_(1F|2F3F|1H|2H3H|F|H)$/.exec(q.paperId);
      expect(m,q.id).not.toBeNull();
      expect(q.id).toBe(`${q.paperId}_Q${q.number}`);
      expect(q.tier).toBe(m![2].slice(-1));
      if(m![1]==="PT") expect(q.calculator,q.id).toBe(m![2].startsWith("2"));
      expect(q.paperTitle).toBeTruthy();
      expect(q.questionPdf.startsWith(`bank/assets/practice-2026-12/${q.id}/`)).toBe(true);
      expect(q.parts.reduce((n,p)=>n+p.marks,0)).toBe(q.marks);
      expect(q.workedSolution).toBeUndefined();
      for(const p of q.parts){
        expect(p.label.startsWith(String(q.number))).toBe(true);
        expect(p.codes.length).toBeGreaterThan(0);
        expect(p.sourceCodes).toEqual([]);
        for(const code of p.codes) expect(q.codes).toContain(code);
      }
    }
  });
  it("files parts under GCSE topics and keeps stems, cuts and needs-answer links",()=>{
    const q=byId.get("1MA1_PT_SET_18_2F3F_Q3")!;
    expect(q.parts.map(p=>[p.label,p.codes,p.marks])).toEqual([["3a",["U585"],2],["3b",["U585","U325"],3],["3c",["U870"],3]]);
    expect(q.cuts?.map(c=>[c.id,c.label,c.parts])).toEqual([["stem","Stem",[]],["a","(a)",["3a"]],["b","(b)",["3b"]],["c","(c)",["3c"]]]);
    const roman=byId.get("1MA1_PT_SET_18_1H_Q3")!;
    expect(roman.cuts?.map(c=>[c.id,c.label,c.requiresAnswerTo])).toEqual([["a","(a)",[]],["bi","(b)(i)",[]],["bii","(b)(ii)",["bi"]]]);
    expect(filterQuestions(bank,{...emptyRoute,code:"U870"}).some(x=>x.id===q.id)).toBe(true);
    expect(filterQuestions(bank,{...emptyRoute,code:"U870",collection:"past"}).some(x=>x.id===q.id)).toBe(false);
    expect(filterQuestions(bank,{...emptyRoute,code:"U870",collection:"practice"}).every(x=>x.collection==="practice")).toBe(true);
    expect(filterQuestions(bank,{...emptyRoute,code:"U870",collection:"practice"}).some(x=>x.id===q.id)).toBe(true);
    expect(levelLabel(q)).toBe("Foundation");
    expect(levelLabel(roman)).toBe("Higher");
    expect(collectionKind(q)).toBe("practice");
  });
  it("marks calculator use question by question in the problem-solving sets",()=>{
    expect(byId.get("1MA1_PS_SET_02_H_Q5")?.calculator).toBe(true);
    expect(byId.get("1MA1_PS_SET_02_H_Q17")?.calculator).toBe(false);
    expect(byId.get("1MA1_PS_SET_04_H_Q2")?.calculator).toBe(false);
    expect(byId.get("1MA1_PS_SET_04_H_Q4")?.calculator).toBe(true);
    expect(byId.get("1MA1_PS_SET_03_F_Q11")?.calculator).toBe(true);
  });
  it("reads a typical grade from the averages printed with the practice tests",()=>{
    const q=byId.get("1MA1_PT_SET_18_1H_Q3")!;
    expect(q.gradeRates).toEqual({"3":16.2,"4":33.5,"5":55.5,"6":71.8,"7":86.2,"8":92.2,"9":99});
    expect(questionTypicalGrades(rates,q).map(p=>[p.label,p.typical.grade])).toEqual([["3a",5],["3bi",5],["3bii",5]]);
    expect(byId.get("1MA1_PT_SET_22_1F_Q1")?.gradeRates).toBeDefined();
    expect(questions.filter(q=>q.paperId==="1MA1_PT_SET_18_2F3F").some(q=>q.gradeRates)).toBe(false);
    expect(questions.filter(q=>q.paperId.includes("_PS_")).some(q=>q.gradeRates)).toBe(false);
    expect(questions.filter(q=>q.gradeRates)).toHaveLength(1140);
    const five=filterQuestions({...bank,questions:bank.questions.map(q=>({...q,typicalGrades:questionTypicalGrades(rates,q)}))},{...emptyRoute,collection:"practice",gradeMin:5,gradeMax:5});
    expect(five.length).toBeGreaterThan(50);
  });
  it("names, orders, finds and links the practice papers",()=>{
    const papers=bankPapers(bank);
    const practice=papers.filter(p=>p.practice);
    expect(practice).toHaveLength(64);
    expect([...new Set(practice.map(p=>p.set))]).toEqual([...SETS.map(s=>`Practice set ${s}`),"Problem-solving set 1","Problem-solving set 2","Problem-solving set 3","Problem-solving set 4"]);
    expect(practice.slice(0,4).map(paperName)).toEqual(["Practice set 12, Paper 1F","Practice set 12, Paper 2F/3F","Practice set 12, Paper 1H","Practice set 12, Paper 2H/3H"]);
    expect(practice.slice(-2).map(paperName)).toEqual(["Problem-solving set 4, Foundation","Problem-solving set 4, Higher"]);
    expect(practice.slice(0,4).map(paperShortName)).toEqual(["1F","2F/3F","1H","2H/3H"]);
    expect(paperShortName(practice[practice.length-1])).toBe("Higher");
    expect(practice.filter(p=>p.id.includes("_PT_")).map(p=>p.paper)).toEqual(Array.from({length:14},()=>["1","2","1","2"]).flat());
    const ids=(text:string)=>matchPapers(papers,text).map(p=>p.id).sort();
    expect(ids("practice set 18 2f")).toEqual(["1MA1_PT_SET_18_2F3F"]);
    expect(ids("practice set 18 3f")).toEqual(["1MA1_PT_SET_18_2F3F"]);
    expect(ids("1MA1_PT_SET_18_2F3F")).toEqual(["1MA1_PT_SET_18_2F3F"]);
    expect(ids("PT13B 1H")).toEqual(["1MA1_PT_SET_13B_1H"]);
    expect(ids("practice set 13")).toHaveLength(8);
    expect(ids("practice tests")).toHaveLength(56);
    expect(ids("problem solving set 2 higher")).toEqual(["1MA1_PS_SET_02_H"]);
    expect(ids("PS2 F")).toEqual(["1MA1_PS_SET_02_F"]);
    expect(ids("problem solving")).toHaveLength(8);
    expect(matchPapers(papers,"nov 2023 2h").some(p=>p.practice)).toBe(false);
    expect(matchPapers(papers,"mock set 6 2h").some(p=>p.practice)).toBe(false);
    const route={...emptyRoute,code:"U870",collection:"practice" as const};
    expect(readRoute(routeQuery(route),bank).collection).toBe("practice");
  });
});
