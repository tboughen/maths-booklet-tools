"""Key-free checks on a cut paper. Every flag names a unit (or 'paper') and a reason a person or the
model reviewer can act on. Nothing here needs an answer key, so it runs on any new paper."""
import re
import numpy as np
from .common import shrink_row, contains, inter_area
from .render import seg_image

PAPER_FURNITURE = re.compile(
    r'(DO NOT WRITE IN THIS AREA|\.+|_+|Turn over|TOTAL FOR .*|Question \d+ continued\.?|\*?[PS]\d+.*|Answer ALL questions.*|Answer ALL [A-Z -]+ questions\.?|TOTAL MARKS? FOR (THIS )?PAPER IS \d+|'
    r'Write your answers in the spaces provided\.?|You must (write down all the stages in|show all) your working\.?|'
    r'You are not allowed to use a calculator\.?|You can use a calculator\.?|Do NOT write on this page.*|BLANK PAGE|'
    r'\(Total for Part \d+ is \d+ marks?\)|Part \d+( \([^)]*\))?|TASK:.*|Task\s*[–-].*|Section [A-Z0-9]+.*)', re.I)


def furniture(P, pg):
    """Text outside the content area (margin text, barcode, page number, Turn over)."""
    page = P.orig[pg - 1]
    inn = P.inner(pg)
    out = []
    for b in page.get_text('dict')['blocks']:
        r = b['bbox']
        cx, cy = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
        if not (inn[0] <= cx <= inn[2] and inn[1] <= cy <= inn[3]):
            out.append(list(r))
    return out


def masked(s, b):
    return any(R[0] <= b[0] + 0.5 and R[1] <= b[1] + 0.5 and R[2] >= b[2] - 0.5 and R[3] >= b[3] - 0.5
               for R in s.get('mask', []))


def masked_line(s, row):
    """A ruled answer line (underscores) whose ink, at the foot of its box, is painted out."""
    b = row['bbox']
    return bool(re.fullmatch(r'_+', row['text'].replace(' ', ''))) and \
        any(R[0] <= b[0] + 0.5 and R[2] >= b[2] - 0.5 and R[3] >= b[3] - 0.5 and R[1] < b[3] for R in s.get('mask', []))


def check(P, U, spec, expected=None):
    """U: geometry() units. spec: the segmentation (its per-question flags are carried over).
    expected: optional {question number: {printed label: marks}} from a catalogue or mark scheme."""
    flags = {}

    def flag(k, why):
        flags.setdefault(k, []).append(why)

    for q in spec['questions']:
        for f in q.get('flags', []):
            flag(f"Q{q['number']}", f)
    for n in spec.get('missing', []):
        flag(f'Q{n}', 'question start not found (a Total line names it)')
    owned_rows = set()
    for u in U:
        if not u['segments']:
            flag(u['key'], 'empty cut')
            continue
        if u['kind'] == 'question':
            owned_rows |= {o[1] for s in u['segments'] for o in s['objs'] if o[0] == 'row'}
        marks = []
        for s in u['segments']:
            c = s['crop']
            pg = s['page']
            for o in s['objs']:
                if o[0] != 'row':
                    continue
                row = P.p['byid'][o[1]]
                vis = [sp for sp in row['spans'] if sp[4].strip(' .') or (sp[2] - sp[0]) > 6]
                if any(not contains(c, shrink_row(sp[:4]), 1.0) for sp in vis):
                    flag(u['key'], f'p{pg} text cut off: {row["text"][:30]}')
                if row['mark']:
                    marks.append(row['mark'])
                if u['kind'] == 'question' and row['total'] and not contains(c, row['bbox'], 1.5):
                    flag(u['key'], 'total line cut off')
            if u['kind'] != 'question':
                for row in P.p['rows']:
                    if row['page'] == pg and row['total'] and inter_area(c, shrink_row(row['bbox'])) > 0:
                        flag(u['key'], 'question total shows in part')
            for row in P.p['rows']:
                if row['page'] != pg or any(o[0] == 'row' and o[1] == row['id'] for o in s['objs']) or masked(s, row['bbox']) or masked_line(s, row):
                    continue
                b = shrink_row(row['bbox'])
                if re.fullmatch(r'_+', row['text'].replace(' ', '')):
                    # a rule typed as underscores (Word-made papers print one under each Total line): its ink
                    # is the foot of its box, so only that band counts
                    b = [b[0], max(b[1], row['bbox'][3] - 3), b[2], row['bbox'][3]]
                a = (b[2] - b[0]) * (b[3] - b[1])
                if a > 0 and inter_area(c, b) > 0.2 * a:
                    flag(u['key'], f'p{pg} other text inside: {row["text"][:30]}')
                    break
            for b in furniture(P, pg):
                a = (b[2] - b[0]) * (b[3] - b[1])
                if a > 0 and inter_area(c, b) > 0.1 * a:
                    flag(u['key'], f'p{pg} page furniture inside')
                    break
            for d in P.p['drawings']:
                if d['page'] != pg or d['kind'] != 'content' or masked(s, d['rect']):
                    continue
                b = d['rect']
                bb = [b[0] - .3, b[1] - .3, b[2] + .3, b[3] + .3]
                touches = min(c[2], bb[2]) - max(c[0], bb[0]) > 0 and min(c[3], bb[3]) - max(c[1], bb[1]) > 0
                if touches and not contains(c, b, 0.6):
                    flag(u['key'], f'p{pg} drawing cut by edge')
                    break
            a = np.array(seg_image(P, s, 2, gray=True))
            dark = a < 170
            for name, band in [('top', dark[:3, :]), ('bottom', dark[-3:, :]), ('left', dark[:, :3]), ('right', dark[:, -3:])]:
                run_ = band.any(axis=0 if name in ('top', 'bottom') else 1)
                if len(run_) > 20 and run_.mean() > 0.4:
                    flag(u['key'], f'p{pg} dark line on {name} edge')
                    break
            ys, xs = np.nonzero(a < 235)
            if len(ys):
                m = [xs.min() / 2, ys.min() / 2, (a.shape[1] - 1 - xs.max()) / 2, (a.shape[0] - 1 - ys.max()) / 2]
                if min(m) < 1.0 or max(m) > 12.5:
                    flag(u['key'], f'p{pg} uneven margin {[round(x, 1) for x in m]}')
        u['marks_seen'] = marks
        if expected and u['kind'] == 'part' and u['q'] in expected:
            exp = sum(v or 0 for k, v in expected[u['q']].items() if k in u['members'])
            if exp and sum(marks) != exp:
                flag(u['key'], f'grey marks {marks} but expected {exp}')
    # coverage: every content row on question pages belongs to a whole question
    qpages = {s['page'] for u in U if u['kind'] == 'question' for s in u['segments'] if not s.get('figure')}
    left_out = {i for q in spec['questions'] for i in q.get('left_out', [])}  # tails.trim: on purpose
    for row in P.p['rows']:
        if row['page'] not in qpages or row['id'] in owned_rows or row.get('parent') in owned_rows \
                or (row.get('parent') or row['id']) in left_out:
            continue
        inn = P.inner(row['page'])
        b = row['bbox']
        if not (inn[0] <= (b[0] + b[2]) / 2 <= inn[2] and inn[1] <= (b[1] + b[3]) / 2 <= inn[3]):
            continue
        t = row['text'].strip()
        if PAPER_FURNITURE.fullmatch(t):
            continue
        flag('paper', f'p{row["page"]} line not in any question: {t[:40]}')
    return flags
