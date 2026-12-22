"""Model review, kept small: only flagged questions go to a reviewer, each as one low-resolution picture
of the question's own page area plus the numbered lines in and around it, never the whole paper."""
import os, re
import pymupdf
from PIL import Image
from .common import write_json, write_text
from .extract import lines_text

# flags a line-range answer cannot fix: a person looks at these on the contact sheet
GEOMETRY_ONLY = re.compile(r'uneven margin|dark line on|served PDF lost|drawing cut by edge|page furniture inside')

PROMPT = '''# Check the cut of flagged questions

Code has already cut this paper. The questions below were flagged (reasons in `flags`). For each one, look
at `Q<n>.png` (its page area) and `Q<n>.lines.txt` (its numbered text lines) and decide the line ranges.

Write `answer.json`: {"questions": [<question>, ...]} with one entry per flagged question, in the same shape
as `Q<n>.spec.json` (number, ranges, stem, parts[label, ranges, context, requires]). Copy the spec when it is
already right. A range ["L059", "L062"] is every line from L059 to L062 inclusive.

Rules (Tim's): a whole question runs from its number line to its "Total for Question N" line (or its last
grey mark when the paper has none). Cut at every letter; (i) and (ii) are separate parts. The stem is
everything before the first part label. A part runs from the line after the previous part's grey mark to
its own grey mark, and never includes the Total line. An answer prefix ("P = ....") belongs to the last
part. Answer space printed elsewhere (a grid opposite, the next page) is an extra range on its part.
`context` lists "stem" and any earlier part the part refers to; `requires` lists earlier parts whose
ANSWER it needs ("use your graph", "your answer to (a)", "hence"). Use "Q<k>" for an earlier question.
Ignore flags that are wrong; say so in a "note" field. Reply with one line: done and the count.
'''


def write_packet(P, spec, flags, outdir, zoom=1.0):
    """One folder for the reviewer; returns the flagged question numbers (empty: nothing to review)."""
    def qnum(k):
        m = re.match(r'^Q(\d+)', k)
        return int(m.group(1)) if m else None
    reviewed = {q['number'] for q in spec['questions'] if q.get('reviewed')}
    nums = sorted({qnum(k) for k, v in flags.items() if qnum(k) is not None and qnum(k) not in reviewed
                   and any(not GEOMETRY_ONLY.search(f) for f in v)})
    if not nums:
        return []
    os.makedirs(outdir, exist_ok=True)
    rows = P.p['rows']
    byq = {q['number']: q for q in spec['questions']}
    for n in nums:
        q = byq.get(n)
        if q is None:
            continue
        i0 = P.p['index'][q['ranges'][0][0]]
        i1 = P.p['index'][q['ranges'][-1][1]]
        # ruled answer lines (rows of dots or underscores) cost tokens and say nothing: leave them out
        sel = [r for r in rows[max(0, i0 - 4): i1 + 5] if r['text'].strip(' ._')]
        write_text(os.path.join(outdir, f'Q{n}.lines.txt'), lines_text(P.p, sel))
        write_json(os.path.join(outdir, f'Q{n}.spec.json'),
                   {**q, 'flags': [f for k, v in flags.items() if qnum(k) == n for f in v]})
        # the question's page area, page by page, stacked
        ims = []
        for pg in sorted({r['page'] for r in rows[i0:i1 + 1]}):
            rr = [r for r in rows[i0:i1 + 1] if r['page'] == pg]
            inn = P.inner(pg)
            y0 = max(inn[1], min(r['bbox'][1] for r in rr) - 30)
            y1 = min(inn[3], max(r['bbox'][3] for r in rr) + 30)
            pix = P.orig[pg - 1].get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), clip=pymupdf.Rect(inn[0], y0, inn[2], y1))
            ims.append(Image.frombytes('RGB', (pix.width, pix.height), pix.samples))
        W = max(i.width for i in ims)
        out = Image.new('RGB', (W, sum(i.height for i in ims) + 8 * (len(ims) - 1)), 'white')
        y = 0
        for im in ims:
            out.paste(im, (0, y))
            y += im.height + 8
        out.save(os.path.join(outdir, f'Q{n}.png'))
    write_text(os.path.join(outdir, 'TASK.md'), PROMPT)
    return nums


def apply_answer(spec, answer):
    """Replace the flagged questions' segmentation with the reviewer's (or a person's) answer."""
    rep = {q['number']: q for q in answer.get('questions', [])}
    out = []
    for q in spec['questions']:
        r = rep.pop(q['number'], None)
        out.append({**r, 'flags': [], 'reviewed': True} if r else q)
    out += [{**r, 'flags': [], 'reviewed': True} for r in rep.values()]
    return {**spec, 'questions': sorted(out, key=lambda q: q['number'])}
