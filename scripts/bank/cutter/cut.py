#!/usr/bin/env python3
"""Cut exam papers into question-bank files: code first, a model only for flagged questions.

  python3 -I cut.py SRC.pdf --id PAPER_ID --out DIR [--pages 9-16] [--codes codes.json] [--answer answer.json]
  python3 -I cut.py --jobs jobs.json --out DIR [--workers 4]      # many papers in parallel
  add --catalogue public/bank/assets/data/catalogue.json for a paper already in the bank (codes and marks)

jobs.json: [{"src": "...pdf", "id": "ELC_SAM_E1_TEST", "pages": "9-16",
             "overrides": {"2": {"context": ["Q1"]}}, "answer": "review-answer.json"}, ...]

For each paper it writes DIR/<id>/:
  units.json       every unit's crop, mask, context and flags (the review record)
  bank/            <id>_Q<n>/question.pdf, part-<label>.pdf, stem.pdf, PNG views, and <id>.units.json,
                   the manifest scripts/bank/apply-recut.py reads
  sheet.html       contact sheet, flagged cuts first
  review/          only when something is flagged: TASK.md and one small picture + lines per question
                   for the model reviewer. Put its answer.json back with --answer and run again.
Originals and cuts never go into either repository. See docs/content/PAPER-CUTTER.md.
"""
import argparse, json, os, re, shutil, sys, tempfile, time
from concurrent.futures import ProcessPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pymupdf
from papercut.common import write_json
pymupdf.TOOLS.mupdf_display_errors(False)
from papercut.extract import extract
from papercut.segment import cut as segment, drop_lead_rule
from papercut.tails import trim as trim_tails
from papercut.geometry import Paper
from papercut.checks import check
from papercut.assets import write_unit
from papercut.layers import strip
from papercut.review import write_packet, apply_answer
from papercut.sheet import write_sheet
from papercut import catalogue as catmod


ID_RE = re.compile(r'[A-Za-z0-9_-]+')


def parse_pages(s, n):
    if not s:
        return list(range(n))
    out = []
    for part in s.split(','):
        a, _, b = part.partition('-')
        out += list(range(int(a) - 1, int(b or a)))
    return out


def prepare(src, pages, work):
    """Strip hidden layers, keep only the paper's pages. Returns the working PDF path."""
    os.makedirs(work, exist_ok=True)
    clean = os.path.join(work, 'clean.pdf')
    strip(src, clean)
    doc = pymupdf.open(clean)
    sel = parse_pages(pages, len(doc))
    if len(sel) != len(doc):
        doc.select(sel)
        path = os.path.join(work, 'paper.pdf')
        doc.save(path)
        return path
    return clean


def run(job, out, assets=True):
    t0 = time.time()
    pid = job['id']
    od = os.path.join(out, pid)
    if not ID_RE.fullmatch(pid) or os.path.dirname(os.path.realpath(od)) != os.path.realpath(out):
        raise ValueError(f'paper id {pid!r}: use letters, digits, _ and - only')
    os.makedirs(od, exist_ok=True)
    with tempfile.TemporaryDirectory() as work:
        path = prepare(job['src'], job.get('pages'), work)
        doc = pymupdf.open(path)
        paper = extract(doc)
        spec = segment(paper, first_page=job.get('first_page'))
        if job.get('answer'):
            with open(job['answer']) as f:  # a given answer that is missing is an error, not skipped
                spec = apply_answer(spec, json.load(f))
        for n, extra in (job.get('overrides') or {}).items():
            for q in spec['questions']:
                if q['number'] == int(n):
                    q.update(extra)
                    q['flags'] = []  # a person or reviewer has decided this question
                    q['reviewed'] = True
        spec = drop_lead_rule(paper, spec)  # a page-top rule left from the question before
        spec = trim_tails(paper, spec)  # A level: answer lines and Total after the last mark out, figures kept
        codes = {int(k): v for k, v in (job.get('codes') or {}).items()}
        cat = catmod.load(job['catalogue'], pid) if job.get('catalogue') else {}
        if cat:
            codes = codes or catmod.codes_for(cat)
        P = Paper(paper, doc, codes)
        U = P.geometry(spec)
        if cat:
            for u in U:
                if u['kind'] == 'part' and u['q'] in cat:
                    u['members'] = [catmod.resolve(cat[u['q']], m) or m for m in u['members']]
        flags = check(P, U, spec, catmod.expected_marks(cat) if cat else None)
        if cat:
            for n, parts in cat.items():
                cut_parts = {m for u in U if u['q'] == n and u['kind'] == 'part' for m in u['members']}
                if len(parts) > 1 and not cut_parts:
                    flags.setdefault(f'Q{n}', []).append(f'catalogue has parts {sorted(parts)} but no part labels were found')
                elif cut_parts and cut_parts != set(parts):
                    flags.setdefault(f'Q{n}', []).append(f'parts {sorted(cut_parts)} do not match the catalogue {sorted(parts)}')
        man = []
        if assets:
            bank = os.path.join(od, 'bank')
            shutil.rmtree(bank, ignore_errors=True)
            for u in U:
                if not u['segments']:
                    continue
                m, lost = write_unit(P, u, bank, pid)
                for f in lost:
                    flags.setdefault(u['key'], []).append(f)
                man.append(m)
            write_json(os.path.join(bank, f'{pid}.units.json'), man)
        rev = os.path.join(od, 'review')
        shutil.rmtree(rev, ignore_errors=True)
        nums = write_packet(P, spec, flags, rev)
        units = [{'key': u['key'], 'kind': u['kind'], 'q': u['q'], 'label': u['label'], 'members': u.get('members'),
                  'context': u['context'], 'requires_answer_to': u.get('requires_answer_to', []),
                  'segments': [{'page': s['page'], 'crop': s['crop'], **({'mask': s['mask']} if s.get('mask') else {})}
                               for s in u['segments']],
                  'flags': flags.get(u['key'], [])} for u in U]
        summary = {'paper': pid, 'source': os.path.basename(job['src']), 'pages': job.get('pages'),
                   'questions': sum(u['kind'] == 'question' for u in U), 'parts': sum(u['kind'] == 'part' for u in U),
                   'stems': sum(u['kind'] == 'stem' for u in U), 'flagged_questions': nums,
                   'paper_flags': flags.get('paper', []), 'seconds': round(time.time() - t0, 1)}
        write_json(os.path.join(od, 'units.json'), {'summary': summary, 'spec': spec, 'units': units})
        write_sheet(od, summary, units, man)
    return summary


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src', nargs='?')
    ap.add_argument('--id')
    ap.add_argument('--pages')
    ap.add_argument('--first-page', type=int)
    ap.add_argument('--codes', help='JSON {question: {printed label: [codes]}}')
    ap.add_argument('--catalogue', help='bank catalogue.json: Sparx codes keep (i)/(ii) together, marks checked')
    ap.add_argument('--answer', help="reviewer's answer.json for flagged questions")
    ap.add_argument('--jobs')
    ap.add_argument('--out', required=True)
    ap.add_argument('--workers', type=int, default=os.cpu_count() or 2)
    ap.add_argument('--no-assets', action='store_true', help='crops and checks only (fastest)')
    a = ap.parse_args()
    if a.jobs:
        with open(a.jobs) as f:
            jobs = json.load(f)
        base = os.path.dirname(os.path.abspath(a.jobs))
        for j in jobs:
            j.setdefault('catalogue', a.catalogue)
            for k in ('src', 'answer', 'catalogue'):  # paths in jobs.json are relative to it
                if j.get(k) and not os.path.isabs(j[k]):
                    j[k] = os.path.join(base, j[k]) if k != 'catalogue' or j[k] != a.catalogue else j[k]
    else:
        if not (a.src and a.id):
            ap.error('give SRC.pdf and --id, or --jobs')
        jobs = [{'src': a.src, 'id': a.id, 'pages': a.pages, 'first_page': a.first_page, 'answer': a.answer, 'catalogue': a.catalogue,
                 'codes': json.load(open(a.codes)) if a.codes else None}]
    ids = [j['id'] for j in jobs]
    dup = sorted({i for i in ids if ids.count(i) > 1})
    if dup:
        ap.error(f'paper ids used twice: {dup}')
    for j in jobs:
        if j.get('answer') and not os.path.exists(j['answer']):
            ap.error(f"{j['id']}: answer file not found: {j['answer']}")
    os.makedirs(a.out, exist_ok=True)
    failed = 0
    with ProcessPoolExecutor(max_workers=min(a.workers, len(jobs))) as ex:
        futs = [(j['id'], ex.submit(run, j, a.out, not a.no_assets)) for j in jobs]
        for pid, f in futs:
            try:
                s = f.result()
            except Exception as e:  # one bad paper does not stop the batch
                failed += 1
                print(f'{pid}: FAILED {e!r}')
                continue
            print(f"{s['paper']}: {s['questions']} questions, {s['parts']} parts, {s['stems']} stems; "
                  f"review {s['flagged_questions'] or 'none'}; paper flags {len(s['paper_flags'])}; {s['seconds']} s")
    if failed:
        sys.exit(1)


if __name__ == '__main__':
    main()
