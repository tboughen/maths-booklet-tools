#!/usr/bin/env python3
"""Adds Pearson GCSE (1MA1) practice-test and problem-solving questions to the GCSE catalogue as collection
"practice". Modelled on add-elc.py.

Usage: python3 -I scripts/bank/add-practice.py <practice-questions.json> <bank-checkout> [catalogue.json]

<practice-questions.json> lists:
  {"folder": "practice-2026-12",
   "questions": [{"id", "paperId", "number", "set", "paperTitle", "tier": "F" | "H", "calculator", "source", "marks",
                  "description", "scaleSensitive", "sourcePage", "gradeRates": {"<grade>": percent},
                  "parts": [{"label", "marks", "codes": [GCSE topic codes]}],
                  "cuts": [{"id", "kind", "label", "parts", "context", "requiresAnswerTo"}]}]}

Practice tests (sets 12 to 24, set 13 in versions A and B) have paper ids such as 1MA1_PT_SET_18_2F3F and titles
such as "Practice set 18, Paper 2F/3F"; problem-solving sets have ids such as 1MA1_PS_SET_02_H and titles such
as "Problem-solving set 2, Higher". Each part's `codes` are GCSE topic codes two blind taggers gave and a third
pass settled; every one must be a catalogue topic. There are no Sparx source codes, national averages or AOs.

`gradeRates` (optional) is the whole question's success rate at each grade of its tier, in per cent: the mean
mark of the grade's candidates in the averages table printed with the practice paper's mark scheme, over the
question's marks. The Question Bank reads a typical grade from it by the same rule as Pearson's part rates
(src/bank/typicalGrade.ts). Problem-solving sets print no averages.

Files come from bank-checkout/<folder>/<id>/ in the QUESTION-CUTS.md layout. Topic counts, the scope, the
publication note and the version are recomputed for the whole catalogue.

It fails, writing nothing, if an id is already in the catalogue, a file is missing, marks do not add up, a part
has no code or a code is not a catalogue topic, the tier or calculator is missing, grade rates are not
percentages for the tier's grades, or a cut does not cover the parts exactly once.
"""
import hashlib
import json
import os
import sys

import pymupdf

MAPPING_STATUS = "GCSE topic codes; two blind taggers, settled 22 Dec 2026"
TIER_GRADES = {"F": {"1", "2", "3", "4", "5"}, "H": {"3", "4", "5", "6", "7", "8", "9"}}


def fail(message):
    sys.exit(f"add-practice: {message}")


def pages(path):
    with pymupdf.open(path) as doc:
        return [{"width": round(p.rect.width, 2), "height": round(p.rect.height, 2)} for p in doc]


def main():
    spec = json.load(open(sys.argv[1]))
    bank = sys.argv[2]
    catalogue_path = sys.argv[3] if len(sys.argv) > 3 else os.path.join(bank, "data", "catalogue.json")
    catalogue = json.load(open(catalogue_path))
    questions = catalogue["questions"]
    known = {q["id"] for q in questions}
    topics = {t["code"] for t in catalogue["topics"]}
    folder = spec["folder"]

    def asset(qid, name):
        full = os.path.join(bank, folder, qid, name)
        if not os.path.isfile(full):
            fail(f"missing bank file {folder}/{qid}/{name}")
        return f"bank/assets/{folder}/{qid}/{name}", full

    def views(qid, stem, role_label, id_prefix, sizes, source, description, source_pages):
        out = []
        for i, size in enumerate(sizes, start=1):
            preview, _ = asset(qid, f"{stem}-{i}.png")
            label = role_label if len(sizes) == 1 else f"{role_label}, page {i} of {len(sizes)}"
            out.append({"description": f"{source}. {label}. {description}", "height": size["height"], "id": f"{id_prefix}-{i}",
                        "label": label, "page": i, "preview": preview, "repeatedContext": "", "sourcePages": source_pages,
                        "width": size["width"]})
        return out

    order = max(q["order"] for q in questions) + 1
    added = []
    for a in spec["questions"]:
        qid, number, source, description = a["id"], a["number"], a["source"], a["description"]
        if qid in known:
            fail(f"{qid} is already in the catalogue")
        if not a.get("paperTitle"):
            fail(f"{qid} has no paper title")
        if a.get("tier") not in ("F", "H"):
            fail(f"{qid} has no tier")
        if not isinstance(a.get("calculator"), bool):
            fail(f"{qid} does not say whether a calculator is allowed")
        if sum(p["marks"] for p in a["parts"]) != a["marks"]:
            fail(f"{qid} part marks do not add up to {a['marks']}")
        rates = a.get("gradeRates")
        if rates is not None and (len(rates) < 2 or not set(rates) <= TIER_GRADES[a["tier"]]
                                  or not all(isinstance(v, (int, float)) and 0 <= v <= 100 for v in rates.values())):
            fail(f"{qid} grade rates are not per cent figures for the {a['tier']} tier's grades")
        parts = []
        for p in a["parts"]:
            name = f"{number}{p['label']}"
            if not p["codes"]:
                fail(f"{qid} part {name} has no topic code")
            unknown = [c for c in p["codes"] if c not in topics]
            if unknown:
                fail(f"{qid} part {name}: {', '.join(unknown)} not in the catalogue topics")
            parts.append({"codes": list(dict.fromkeys(p["codes"])), "label": name, "mappingStatus": MAPPING_STATUS, "marks": p["marks"],
                          "notes": [], "sourceCodes": []})
        question_pdf, question_full = asset(qid, "question.pdf")
        print_pdf, print_full = asset(qid, "print.pdf")
        scheme_pdf, scheme_full = asset(qid, "scheme.pdf")
        page = [a["sourcePage"]]
        q = {
            "calculator": a["calculator"],
            "codes": list(dict.fromkeys(c for p in parts for c in p["codes"])),
            "collection": "practice",
            "description": description,
            "id": qid,
            "marks": a["marks"],
            "number": number,
            "order": order,
            "paperId": a["paperId"],
            "paperTitle": a["paperTitle"],
            "parts": parts,
            "printPages": pages(print_full),
            "printPdf": print_pdf,
            "questionPdf": question_pdf,
            "questionViews": views(qid, "question", f"Question {number}", "question", pages(question_full), source, description, page),
            "review": "reviewed",
            "revision": hashlib.sha256(open(question_full, "rb").read()).hexdigest()[:16],
            "scaleSensitive": bool(a.get("scaleSensitive", False)),
            "schemePdf": scheme_pdf,
            "schemeViews": views(qid, "scheme", f"Mark scheme for question {number}", "scheme", pages(scheme_full), source, description, []),
            "set": a["set"],
            "source": source,
            "tier": a["tier"],
            "writingSpacePolicy": "source",
        }
        if rates is not None:
            q["gradeRates"] = {g: rates[g] for g in sorted(rates, key=int)}
        cuts = []
        labels = [p["label"] for p in parts]
        if len(a["parts"]) > 1 and not a["cuts"]:
            fail(f"{qid} has {len(a['parts'])} parts but no cuts")
        for c in a["cuts"]:
            if (c["kind"] == "stem") != (not c["parts"]):
                fail(f"{qid} cut {c['id']}: a stem has no parts and every other cut has some")
            pdf, pdf_full = asset(qid, f"{'stem' if c['kind'] == 'stem' else 'part-' + c['id']}.pdf")
            stem = "stem" if c["kind"] == "stem" else f"part-{c['id']}"
            role = f"Question {number} stem" if c["kind"] == "stem" else f"Part {c['label']}"
            # A stem is labelled "Stem", as apply-recut.py labels every bank stem; the app rejects an empty label.
            label = c["label"] or ("Stem" if c["kind"] == "stem" else "")
            if not label:
                fail(f"{qid} part cut {c['id']} has no label")
            cuts.append({"id": c["id"], "kind": c["kind"], "label": label, "parts": [f"{number}{x}" for x in c["parts"]], "pdf": pdf,
                         "views": views(qid, stem, role, c["id"], pages(pdf_full), source, description, page),
                         "context": c["context"], "requiresAnswerTo": c["requiresAnswerTo"]})
        if cuts:
            covered = [x for c in cuts for x in c["parts"]]
            ids = {c["id"] for c in cuts}
            if sorted(covered) != sorted(labels):
                fail(f"{qid} cuts cover {sorted(covered)}, parts are {sorted(labels)}")
            if any(r == c["id"] or r not in ids for c in cuts for r in c["context"] + c["requiresAnswerTo"]):
                fail(f"{qid} has a cut link to a cut that does not exist")
            if any(r not in c["context"] for c in cuts for r in c["requiresAnswerTo"]):
                fail(f"{qid} has a cut that needs an answer it does not show as context")
            q["cuts"] = cuts
        questions.append(q)
        added.append(q)
        known.add(qid)
        order += 1

    # Counts as add-papers.py: bankCount counts every paper appearance; availableCount a crossover pair once.
    for t in catalogue["topics"]:
        mapped = [q for q in questions if t["code"] in q["codes"]]
        t["bankCount"] = len(mapped)
        t["availableCount"] = len({"|".join(sorted([q["id"], q["equivalentId"]])) if q.get("equivalentId") else q["id"] for q in mapped})
    papers = {q["paperId"] for q in questions}
    # ELC and practice paper ids do not end in a GCSE paper number, so their set is their `set`.
    sets = {q["set"] if q.get("collection") in ("elc", "practice") else q["paperId"].rsplit("_", 1)[0] for q in questions}
    catalogue["scope"] = {"sets": len(sets), "papers": len(papers), "sourceQuestions": len(questions), "publishedQuestions": len(questions)}
    if catalogue.get("publication"):
        catalogue["publication"]["description"] = f"{len(questions)} reviewed questions are available."
    questions_json = json.dumps(questions, ensure_ascii=False, separators=(",", ":"))
    catalogue["version"] = f"{folder}-" + hashlib.sha256(questions_json.encode()).hexdigest()[:20]
    with open(catalogue_path, "w") as f:
        f.write(json.dumps(catalogue, ensure_ascii=False, separators=(",", ":")))
    print(f"add-practice: added {len(added)} questions ({sum(len(q['parts']) for q in added)} parts) from {len({q['paperId'] for q in added})} papers; "
          f"{sum(1 for q in added if 'gradeRates' in q)} with grade rates; {len(questions)} in all")


if __name__ == "__main__":
    main()
