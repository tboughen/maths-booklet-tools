"""Turn a cut spec (line ranges) into crop boxes, masks and page renders.

units(): question / stem / part units with Tim's rules (cut every letter; (i)/(ii) kept together only
when the caller's codes say they share a code). geometry(): per unit, one segment per page with a crop
box and the side-by-side foreign content to paint out (a non-rectangular cut).
"""
import re
import numpy as np, pymupdf
from .common import index_paper, expand_ranges, split_label

PAD = 6.0
JOIN_GAP = 30.0  # side-by-side rows further apart than this are separate (masked, not joined)
TOUCH = 1.0     # drawings this close form one graphic
INK = 235  # grey level below which a pixel counts as ink
Z = 4      # zoom for ink detection

class Paper:
    """paper: extract() output. doc: the (hidden-layer-stripped) PDF it came from.
    codes: optional {question number: {printed label: [codes]}} used to keep (i)/(ii) together."""

    claims = {}  # job overrides: {question: {part label: [[page, top y of a graphic]]}}

    def __init__(self, paper, doc, codes=None):
        self.p = index_paper(paper)
        self._split_rows()
        self.orig = doc if not isinstance(doc, str) else pymupdf.open(doc)
        self.clean = pymupdf.open()
        self.clean.insert_pdf(self.orig)
        self.codes = codes or {}
        # remove grey rules under Total lines (Tim: rule stays out of crops)
        for d in self.p['drawings']:
            if d['kind'] == 'rule':
                pg = self.clean[d['page'] - 1]
                w_ = (d.get('width') or 1) / 2 + 0.8
                r = pymupdf.Rect(d['rect']); r.x0 -= w_; r.x1 += w_; r.y0 -= w_; r.y1 += w_
                pg.add_redact_annot(r)
        # printed-to-PDF papers: the rule(s) under a Total line can arrive as one wide 'content' drawing
        tots = [r for r in self.p['rows'] if r.get('total') or r.get('part_total') or r.get('paper_total')]
        for d in self.p['drawings']:
            R = d['rect']
            if d['kind'] == 'content' and R[2] - R[0] > 400 and R[3] - R[1] < 20 and any(
                    t['page'] == d['page'] and 0 <= R[1] - t['bbox'][3] < 6 for t in tots):
                d['kind'] = 'rule'
                self.clean[d['page'] - 1].add_redact_annot(pymupdf.Rect(R[0] - 1, R[1] - 1, R[2] + 1, R[3] + 1))
        for pg in self.clean:
            pg.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE,
                                graphics=pymupdf.PDF_REDACT_LINE_ART_REMOVE_IF_COVERED,
                                text=pymupdf.PDF_REDACT_TEXT_NONE)
        # a rule the redaction could not take out (Word-made papers draw it inside a form): paint it white
        frameless = sum(list(q['frame'][:3]) == [30, 30, q['w'] - 30] for q in self.p['pages']) * 2 > len(self.p['pages'])
        for d in (self.p['drawings'] if frameless else []):
            if d['kind'] == 'rule':
                pg = self.clean[d['page'] - 1]
                R = pymupdf.Rect(d['rect'])
                if any(abs(e['rect'].y0 - R.y0) < 1 and abs(e['rect'].x0 - R.x0) < 1 and abs(e['rect'].x1 - R.x1) < 1
                       for e in pg.get_drawings()):
                    w_ = (d.get('width') or 1) / 2 + 0.8
                    pg.draw_rect(pymupdf.Rect(R.x0 - w_ - 1, R.y0 - w_, R.x1 + w_ + 1, R.y1 + w_), color=None, fill=(1, 1, 1), overlay=True)
        # paint out the page border so a crop near it never shows a sliver of it
        for i, pg in enumerate(self.clean):
            f = self.p['pages'][i]['frame']
            x0, y0, x1, y1 = f
            for r in ([x0-2.5, y0-2.5, x0+2.2, y1+2.5], [x1-2.2, y0-2.5, x1+2.5, y1+2.5],
                      [x0-2.5, y0-2.5, x1+2.5, y0+2.2], [x0-2.5, y1-2.2, x1+2.5, y1+2.5],
                      [x0-2.5, y0-2.5, x0+9.5, y0+9.5], [x1-9.5, y0-2.5, x1+2.5, y0+9.5],
                      [x0-2.5, y1-9.5, x0+9.5, y1+2.5], [x1-9.5, y1-9.5, x1+2.5, y1+2.5]):
                pg.draw_rect(pymupdf.Rect(r), color=None, fill=(1, 1, 1), overlay=True)
        self._pix = {}

    def _split_rows(self):
        """A text row whose spans are far apart (text beside a formula box, a mark beside the next part)
        is split into pieces; each piece follows its parent line's owner unless it sits in another unit's diagram."""
        rows = []
        for r in self.p['rows']:
            sp = sorted([x for x in r['spans'] if x[4].strip()], key=lambda x: x[0])
            groups = []
            for x in sp:
                if groups and x[0] - max(y[2] for y in groups[-1]) <= JOIN_GAP: groups[-1].append(x)
                else: groups.append([x])
            if len(groups) < 2:
                rows.append(r); continue
            for k, g in enumerate(groups):
                bb = [min(x[0] for x in g), min(x[1] for x in g), max(x[2] for x in g), max(x[3] for x in g)]
                txt = ' '.join(x[4].strip() for x in g)
                if k == 0:
                    q = dict(r); q['spans'] = g; q['bbox'] = bb; q['text'] = txt; rows.append(q)
                else:
                    q = dict(r); q['id'] = f"{r['id']}~{k}"; q['parent'] = r['id']; q['spans'] = g; q['bbox'] = bb; q['text'] = txt
                    q['mark'] = None; q['total'] = None
                    rows.append(q)
        self.p['rows'] = rows
        self.p['byid'] = {r['id']: r for r in rows}
        self.p['index'] = {r['id']: i for i, r in enumerate(rows)}

    def inner(self, page):
        f = self.p['pages'][page - 1]['frame']
        return [f[0] + 2.5, f[1] + 2.5, f[2] - 2.5, f[3] - 2.5]

    def gray(self, page, clean=True):
        k = (page, clean)
        if k not in self._pix:
            doc = self.clean if clean else self.orig
            pix = doc[page - 1].get_pixmap(matrix=pymupdf.Matrix(Z, Z), colorspace=pymupdf.csGRAY, alpha=False)
            self._pix[k] = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width)
        return self._pix[k]

    # ---------- units ----------
    def units(self, spec):
        out = []
        for q in spec['questions']:
            num = q['number']
            qcodes = self.codes.get(num) or {}
            from .catalogue import resolve
            figs = q.get('figures') or []  # tails.trim: figures kept from the pages after the last mark
            out.append({'key': f'Q{num}', 'kind': 'question', 'q': num, 'label': '', 'ranges': q['ranges'],
                        'context': list(q.get('context', [])), 'figures': figs})
            parts = q.get('parts') or []
            if len(parts) < 2:
                continue
            if q.get('stem'):
                out.append({'key': f'Q{num}-stem', 'kind': 'stem', 'q': num, 'label': 'stem', 'ranges': q['stem'], 'context': [],
                            'figures': [f for f in figs if 'stem' in f['to']]})
            # group (i)/(ii) under one letter when codes match
            groups = []
            for p in parts:
                let, rom = split_label(p['label'])
                if rom and groups and groups[-1]['letter'] == let and groups[-1]['rom']:
                    groups[-1]['members'].append(p)
                else:
                    groups.append({'letter': let, 'rom': bool(rom), 'members': [p]})
            for g in groups:
                mem = g['members']
                def code_of(lab):
                    k = resolve(qcodes, lab)
                    if k is None:
                        k = resolve(qcodes, split_label(lab)[0])
                    return tuple(sorted(qcodes[k])) if k is not None else None
                cs = [code_of(m['label']) for m in mem]
                same = len(mem) > 1 and ((None not in cs and len(set(cs)) == 1) or all(m.get('shared_mark') for m in mem[:-1]))
                if same:
                    lab = g['letter'] or 'i-' + mem[-1]['label']
                    if not g['letter']:
                        lab = '+'.join(m['label'] for m in mem)
                    ctx = []
                    for m in mem:
                        ctx += [x for x in m.get('context', []) if x not in [mm['label'] for mm in mem]]
                    out.append({'key': f'Q{num}{lab}', 'kind': 'part', 'q': num, 'label': lab,
                                'members': [m['label'] for m in mem],
                                'ranges': [r for m in mem for r in m['ranges']], 'context': sorted(set(ctx)),
                                'requires': sorted({x for m in mem for x in m.get('requires', [])} - {mm['label'] for mm in mem}),
                                'figures': [f for f in figs if set(f['to']) & {m['label'] for m in mem}]})
                else:
                    for m in mem:
                        out.append({'key': f"Q{num}{m['label']}", 'kind': 'part', 'q': num, 'label': m['label'],
                                    'members': [m['label']], 'ranges': m['ranges'], 'context': sorted(set(m.get('context', []))),
                                    'requires': sorted(set(m.get('requires', []))),
                                    'figures': [f for f in figs if m['label'] in f['to']]})
        # map context labels to unit labels (a member of a merged group -> group label)
        for u in out:
            if u['kind'] != 'part': continue
            qparts = [x for x in out if x['q'] == u['q'] and x['kind'] == 'part']
            def to_units(labels):
                res = []
                for cx in labels:
                    if cx == 'stem' or cx.startswith('Q'):
                        res.append(cx); continue
                    tgt = [x['label'] for x in qparts if cx in x['members'] or cx == x['label']]
                    if not tgt:
                        tgt = [x['label'] for x in qparts if split_label(x['label'])[0] == cx]
                    res += tgt
                return sorted(set(res) - {u['label']})
            req = to_units(u.get('requires', []))
            u['requires_answer_to'] = req
            u['context'] = sorted(set(to_units(u['context'])) | set(req))
        return out

    # ---------- geometry ----------
    def owned(self, unit, drop_total=False):
        """Per page: the band between the nearest rows that belong to someone else, and the objects in it."""
        ids = []
        for rg in unit['ranges']:
            ids += expand_ranges(self.p, [rg])
        if drop_total:
            ids = [i for i in ids if not self.p['byid'][i]['total']]
        U = set(ids)
        U |= {r['id'] for r in self.p['rows'] if r.get('parent') in U}
        ids = [r['id'] for r in self.p['rows'] if r['id'] in U]
        pages = sorted({self.p['byid'][i]['page'] for i in ids})
        segs = []
        for pg in pages:
            prow = [r for r in self.p['rows'] if r['page'] == pg]
            # a drawing belongs wholly to the unit whose band holds its top edge
            graphics = [('drw', k, d['rect']) for k, d in enumerate(self.p['drawings']) if d['page'] == pg and d['kind'] == 'content']
            graphics += [('img', k, im['rect']) for k, im in enumerate(self.p['images']) if im['page'] == pg and im['content']]
            # touching or nested graphics (grid lines, a cross in a circle) form one graphic
            par = list(range(len(graphics)))
            def find(i):
                while par[i] != i: par[i] = par[par[i]]; i = par[i]
                return i
            for i in range(len(graphics)):
                A = graphics[i][2]
                for j in range(i + 1, len(graphics)):
                    B = graphics[j][2]
                    if A[0] - TOUCH <= B[2] and B[0] - TOUCH <= A[2] and A[1] - TOUCH <= B[3] and B[1] - TOUCH <= A[3]:
                        par[find(i)] = find(j)
            grp = {}
            for i, o in enumerate(graphics):
                R = o[2]; g_ = grp.setdefault(find(i), list(R))
                g_[0] = min(g_[0], R[0]); g_[1] = min(g_[1], R[1]); g_[2] = max(g_[2], R[2]); g_[3] = max(g_[3], R[3])
            graphics = [(o[0], o[1], grp[find(i)], o[2]) for i, o in enumerate(graphics)]
            # a short label (r, h, x) sitting inside a diagram that holds another unit's text belongs with that diagram
            def _tight(r):
                sp = [x for x in r['spans'] if x[4].strip()]
                return [min(x[0] for x in sp), min(x[1] for x in sp), max(x[2] for x in sp), max(x[3] for x in sp)] if sp else r['bbox']
            def _inside(R, G): return G[0] - 1 <= R[0] and G[1] - 1 <= R[1] and R[2] <= G[2] + 1 and R[3] <= G[3] + 1
            for G in {tuple(o[2]) for o in graphics}:
                inside = [r for r in prow if _inside(_tight(r), G)]
                if any(r['id'] not in U and len(r['text'].replace(' ', '')) > 3 for r in inside) and \
                   not any(r['id'] in U and len(r['text'].replace(' ', '')) > 3 for r in inside):
                    drop = {r['id'] for r in inside if r['id'] in U and len(r['text'].replace(' ', '')) <= 3}
                    if any(r['id'] in U and r['id'] not in drop for r in prow): U -= drop
            def _core(r):
                sp = [x for x in r['spans'] if x[4].strip()]
                if not sp: return r['bbox']
                hs = sorted(x[3] - x[1] for x in sp); med = hs[len(hs) // 2]
                sp = [x for x in sp if x[3] - x[1] <= 1.4 * med] or sp
                return [min(x[0] for x in sp), min(x[1] for x in sp), max(x[2] for x in sp), max(x[3] for x in sp)]
            def _short(r): return len(r['text'].replace(' ', '')) <= 3 and not r.get('mark') and not re.fullmatch(r'\(\d+\)', r['text'].strip())
            def _stacked_on(r, f):
                a, b_ = _tight(r), _tight(f)
                vg = max(a[1] - b_[3], b_[1] - a[3])
                return vg < 3 and any(min(a[2], x[2]) - max(a[0], x[0]) > 0.5 * (a[2] - a[0]) for x in f['spans'] if x[4].strip())
            for r in [r for r in prow if r['id'] in U and _short(r)]:
                if any(f['id'] not in U and _stacked_on(r, f) for f in prow) and \
                   not any(m['id'] in U and m is not r and _stacked_on(r, m) for m in prow) and \
                   any(m['id'] in U and m is not r and not _short(m) for m in prow):
                    U.discard(r['id'])
            mine = [r for r in prow if r['id'] in U]
            # rows that overlap mine vertically join (stacked fractions, roots)
            changed = True
            while changed:
                changed = False
                for r in prow:
                    if r['id'] in U or (drop_total and r['total']): continue
                    rb = _tight(r); rc = _core(r); rh = rc[3] - rc[1]
                    for m in mine:
                        mb = _tight(m); mc = _core(m)
                        ov = min(mc[3], rc[3]) - max(mc[1], rc[1])
                        gap = max(rb[0] - mb[2], mb[0] - rb[2])
                        vgap = max(rb[1] - mb[3], mb[1] - rb[3])
                        stacked = not r.get('mark') and not re.fullmatch(r'\(\d+\)', r['text'].strip()) and len(r['text'].replace(' ', '')) <= 3 and vgap < 3 and any(
                            min(rb[2], x[2]) - max(rb[0], x[0]) > 0.5 * (rb[2] - rb[0]) for x in m['spans'] if x[4].strip())
                        if stacked:
                            # a short piece goes with the nearest line: skip if another unit's line is nearer
                            for f in prow:
                                if f['id'] in U or f is r: continue
                                fb = _tight(f)
                                fv = max(rb[1] - fb[3], fb[1] - rb[3])
                                if fv < vgap and min(rb[2], fb[2]) - max(rb[0], fb[0]) > 0:
                                    stacked = False; break
                        if (ov > 0.5 * min(rh, mc[3] - mc[1]) and gap < JOIN_GAP) or stacked:
                            U.add(r['id']); mine.append(r); changed = True; break
            t = min(r['bbox'][1] for r in mine); b = max(r['bbox'][3] for r in mine)
            inn = self.inner(pg)
            foreign = [r for r in prow if r['id'] not in U]
            above = [r['bbox'][3] for r in foreign if r['bbox'][3] <= t + 1.5]
            below = [r['bbox'][1] for r in foreign if r['bbox'][1] >= b - 1.5]
            y0 = (max(above) + t) / 2 if above else inn[1]
            y1 = (min(below) + b) / 2 if below else inn[3]
            objs = [('row', r['id'], r['bbox']) for r in mine]
            yy0, yy1 = y0, y1
            def row_owner(o):
                gy0, gy1 = o[2][1], o[2][3]; gh = max(gy1 - gy0, 0.5)
                best = None
                for r in prow:
                    ov = min(gy1, r['bbox'][3]) - max(gy0, r['bbox'][1])
                    if ov > 0.5 * gh and (min(o[2][2], r['bbox'][2]) - max(o[2][0], r['bbox'][0])) > -30:
                        best = r['id'] in U
                        if best: break
                if best is None and gh < 40:
                    cand = []
                    for r in prow:
                        ov = min(gy1, r['bbox'][3]) - max(gy0, r['bbox'][1])
                        if ov > 0.3 * gh and min(o[2][2], r['bbox'][2]) - max(o[2][0], r['bbox'][0]) > -10:
                            cand.append((ov, r['id'] in U))
                    if cand: best = max(cand)[1]
                return best
            foreign_g = []
            # a job can give a graphic to one part ("graphics": {"b": [[page, top y]]}): a diagram printed just
            # above its part's first line, nearer the part before (set 21 2F/3F Q6(b))
            claims = {} if unit['kind'] != 'part' else \
                {(pg_, round(y_)): lab for lab, at in (self.claims.get(unit['q']) or {}).items() for pg_, y_ in at if pg_ == pg}
            for o in graphics:
                gy0, gy1 = o[2][1], o[2][3]
                own = row_owner(o)
                cl = [lab for (pg_, y_), lab in claims.items() if abs(y_ - gy0) < 2]
                if cl:
                    own = cl[0] == unit['label']
                    if own:
                        objs.append((o[0], o[1], o[3])); yy0 = min(yy0, gy0 - 0.25); yy1 = max(yy1, gy1 + 0.25); continue
                if own is True:
                    objs.append((o[0], o[1], o[3])); yy0 = min(yy0, gy0 - 0.25); yy1 = max(yy1, gy1 + 0.25); continue
                if own is False:
                    foreign_g.append(o[3])
                    if gy1 < t + 2 and gy1 > y0 - 3: yy0 = max(yy0, gy1 + 1.5)
                    if gy0 > b - 2 and gy0 < y1 + 3: yy1 = min(yy1, gy0 - 1.5)
                    continue
                if y0 <= gy0 + 0.5 <= y1 and not (gy0 > y1 - 10 and gy1 > y1 + 20 and below):
                    objs.append((o[0], o[1], o[3])); yy1 = max(yy1, gy1 + 0.25)
                elif y0 - 10 <= gy0 < y0 and gy1 > y0 + 20 and above:
                    # a big diagram whose tip pokes just above my band is mine
                    objs.append((o[0], o[1], o[3])); yy0 = min(yy0, gy0 - 0.25); yy1 = max(yy1, gy1 + 0.25)
                elif gy0 < y0 and gy1 > y0 and gy1 < t - 0.5:
                    yy0 = max(yy0, gy1 + 1.5)   # tail of the unit above's drawing
                else:
                    foreign_g.append(o[2])     # someone else's graphic reaching into my band
            y0, y1 = yy0, yy1
            # side-by-side foreign content inside the band is painted out (a non-rectangular cut)
            def tight(r):
                sp = [x for x in r['spans'] if x[4].strip()]
                if not sp: return r['bbox']
                return [min(x[0] for x in sp), min(x[1] for x in sp), max(x[2] for x in sp), max(x[3] for x in sp)]
            def meets(R, M):
                return R[0] < M[2] and M[0] < R[2] and R[1] < M[3] and M[1] < R[3]
            def shrunk(r):
                out = []
                for x in r['spans']:
                    if not x[4].strip(): continue
                    h = (x[3] - x[1]) * 0.12
                    out.append([x[0], x[1] + h, x[2], x[3] - h])
                return out or [r['bbox']]
            mine_rows = [b_ for r in mine for b_ in shrunk(r)]
            mine_g = [o[2] for o in objs if o[0] != 'row']
            full = self.gray(pg) < INK
            def strip_ink(x0, ya, x1, yb):
                return full[max(0, int(ya * Z)):int(yb * Z) + 1, max(0, int(x0 * Z)):int(x1 * Z) + 1].any()
            mask = []
            yt = min(tight(r)[1] for r in mine); yb = max(tight(r)[3] for r in mine)
            y0 = min(y0, yt - 0.5); y1 = max(y1, yb + 0.5)
            def spans_of(r):
                return [(x[:4], [x[0], x[1] + (x[3] - x[1]) * 0.12, x[2], x[3] - (x[3] - x[1]) * 0.12]) for x in r['spans'] if x[4].strip()]
            for (R, is_row, test) in [(full_, True, sh_) for r in foreign for full_, sh_ in spans_of(r)] + [(g_, False, g_) for g_ in foreign_g]:
                if not (R[3] > y0 and R[1] < y1) or any(meets(test, M) for M in mine_rows): continue
                if any(meets(test, M) for M in mine_g):
                    # my graphic's box covers it; mask only if the graphic's ink does not actually reach it
                    if not is_row or strip_ink(R[0], R[1] - 2.5, R[2], R[1] - 0.6) or strip_ink(R[0], R[3] + 0.6, R[2], R[3] + 2.5):
                        continue
                if is_row and any(meets([R[0], R[1] - 0.8, R[2], R[3]], x[:4]) for r in mine for x in r['spans'] if x[4].strip()):
                    # a ruled answer line just under my last line (a denominator): its ink is at the foot of
                    # its box, so only that is painted out
                    ya_, xa_ = max(0, int(R[1] * Z)), max(0, int(R[0] * Z))
                    blk = full[ya_:int(R[3] * Z) + 1, xa_:int(R[2] * Z) + 1].copy()
                    for r in mine:  # the line's own ink, not my glyphs that reach into its box
                        for x in r['spans']:
                            if x[4].strip():
                                blk[:, max(0, int(x[0] * Z) - 2 - xa_):max(0, int(x[2] * Z) + 3 - xa_)] = False
                    ink_rows = np.nonzero(blk.any(axis=1))[0]
                    if len(ink_rows) and any(ch == '_' for ch in ''.join(x[4] for r in foreign for x in r['spans'] if x[:4] == R)):
                        R = [R[0], (ya_ + ink_rows.min()) / Z, R[2], R[3]]
                mask.append([R[0] - 0.8, R[1] - 0.8, R[2] + 0.8, R[3] + 0.8])
            segs.append({'page': pg, 'band': [y0, y1], 'objs': objs, 'mask': mask})
        return segs

    def _row_is_foreign(self, r, unit):
        return False

    def crop_for(self, seg, excl_rows=()):
        pg = seg['page']; inn = self.inner(pg)
        g = self.gray(pg)
        H, W = g.shape
        def px(v): return int(round(v * Z))
        y0, y1 = seg['band']
        # mask out rows that must not show (e.g. Total line in a part image)
        sub = g[max(0, px(y0) - 2):min(H, px(y1) + 2), px(inn[0]):px(inn[2])].copy()
        oy = max(0, px(y0) - 2); ox = px(inn[0])
        ink = sub < INK
        full = g < INK
        if seg.get('mask'):
            full = full.copy()
            for R in seg['mask']:
                full[max(0, px(R[1])):px(R[3]) + 1, max(0, px(R[0])):px(R[2]) + 1] = False
            ink = full[oy:oy + sub.shape[0], ox:ox + sub.shape[1]].copy()
        fr = self.p['pages'][pg - 1]['frame']
        for cx in (fr[0], fr[2] - 11):
            for cy in (fr[1], fr[3] - 11):
                xa, xb = px(cx) - ox, px(cx + 11) - ox; ya, yb = px(cy) - oy, px(cy + 11) - oy
                ink[max(0, ya):max(0, yb), max(0, xa):max(0, xb)] = False
        # a full-width rule that the band's bottom edge runs through (the rule under the last Total line, with
        # the paper's TOTAL line just below it: AS Decision 2018-2021) belongs to the page, not the question
        yb = px(y1) - oy
        if 0 < yb < ink.shape[0] and ink[yb - 1].mean() > 0.8 and full[px(y1), px(inn[0]):px(inn[2])].mean() > 0.8:
            k = yb - 1
            while k > 0 and ink[k - 1].mean() > 0.8:
                k -= 1
            ink[k:] = False
        ys, xs = np.nonzero(ink)
        if len(ys) == 0:
            return None
        ix0, ix1 = (xs.min() + ox) / Z, (xs.max() + 1 + ox) / Z
        iy0, iy1 = (ys.min() + oy) / Z, (ys.max() + 1 + oy) / Z
        c = [max(inn[0], ix0 - PAD), max(inn[1], iy0 - PAD), min(inn[2], ix1 + PAD), min(inn[3], iy1 + PAD)]
        # shrink any edge whose padding strip holds foreign ink
        def strip_has(x0, y0_, x1, y1_):
            a = full[max(0, px(y0_)):px(y1_), max(0, px(x0)):px(x1)]
            return a.any(), a
        has, a = strip_has(c[0], c[1], c[2], iy0)
        if has:
            r = np.nonzero(a.any(axis=1))[0].max(); edge = c[1] + (r + 1) / Z
            c[1] = (edge + iy0) / 2
        has, a = strip_has(c[0], iy1, c[2], c[3])
        if has:
            r = np.nonzero(a.any(axis=1))[0].min(); edge = iy1 + r / Z
            c[3] = (edge + iy1) / 2
        has, a = strip_has(c[0], c[1], ix0, c[3])
        if has:
            r = np.nonzero(a.any(axis=0))[0].max(); edge = c[0] + (r + 1) / Z
            c[0] = (edge + ix0) / 2
        has, a = strip_has(ix1, c[1], c[2], c[3])
        if has:
            r = np.nonzero(a.any(axis=0))[0].min(); edge = ix1 + r / Z
            c[2] = (edge + ix1) / 2
        return [round(float(v), 2) for v in c]

    def figure_segment(self, f):
        """A figure kept from a page after the question's last mark: a crop of that region alone. Ink
        outside the figure's box does not set the crop; text rows of the page that are not the figure's
        (the "Question N continued" heading beside its top) are painted out where the crop meets them,
        and other ink in the padding (a spare copy beside it, answer lines below) narrows the padding."""
        pg = f['page']; R = f['rect']; inn = self.inner(pg)
        def px(v): return int(round(v * Z))
        mine = set(f['rows'])
        foreign = [sp for r in self.p['rows'] if r['page'] == pg and r['id'] not in mine
                   for sp in r['spans'] if sp[4].strip()]
        full = (self.gray(pg) < INK).copy()
        H, W = full.shape
        near_ = [sp for sp in foreign if sp[2] > R[0] - 2 * PAD and sp[0] < R[2] + 2 * PAD
                 and sp[3] > R[1] - 2 * PAD and sp[1] < R[3] + 2 * PAD]
        for sp in near_:
            full[max(0, px(sp[1] - 0.8)):px(sp[3] + 0.8) + 1, max(0, px(sp[0] - 0.8)):px(sp[2] + 0.8) + 1] = False
        y0, y1, x0, x1 = max(0, px(R[1] - 2)), min(H, px(R[3] + 2)), max(0, px(R[0] - 2)), min(W, px(R[2] + 2))
        ys, xs = np.nonzero(full[y0:y1, x0:x1])
        if len(ys) == 0:
            return None
        y0, y1, x0, x1 = y0 + ys.min(), y0 + ys.max() + 1, x0 + xs.min(), x0 + xs.max() + 1
        # a line of the figure that is not an object of its own (a floor drawn past the labels) goes on
        # beyond the box: follow ink that touches the edge
        lo = [px(inn[0]), px(inn[1])]; hi = [px(inn[2]), px(inn[3])]
        def touch(a, b):
            return (a & (b | np.roll(b, 1) | np.roll(b, -1))).any()
        grew = True
        while grew:
            grew = False
            if x0 > lo[0] and touch(full[y0:y1, x0 - 1], full[y0:y1, x0]): x0 -= 1; grew = True
            if x1 < hi[0] and touch(full[y0:y1, x1], full[y0:y1, x1 - 1]): x1 += 1; grew = True
            if y0 > lo[1] and touch(full[y0 - 1, x0:x1], full[y0, x0:x1]): y0 -= 1; grew = True
            if y1 < hi[1] and touch(full[y1, x0:x1], full[y1 - 1, x0:x1]): y1 += 1; grew = True
        ix0, ix1, iy0, iy1 = x0 / Z, x1 / Z, y0 / Z, y1 / Z
        c = [max(inn[0], ix0 - PAD), max(inn[1], iy0 - PAD), min(inn[2], ix1 + PAD), min(inn[3], iy1 + PAD)]
        def strip(a0, b0, a1, b1):
            return full[max(0, px(b0)):px(b1), max(0, px(a0)):px(a1)]
        a = strip(c[0], c[1], c[2], iy0)
        if a.any(): c[1] = (c[1] + (np.nonzero(a.any(axis=1))[0].max() + 1) / Z + iy0) / 2
        a = strip(c[0], iy1, c[2], c[3])
        if a.any(): c[3] = (iy1 + np.nonzero(a.any(axis=1))[0].min() / Z + iy1) / 2
        a = strip(c[0], c[1], ix0, c[3])
        if a.any(): c[0] = (c[0] + (np.nonzero(a.any(axis=0))[0].max() + 1) / Z + ix0) / 2
        a = strip(ix1, c[1], c[2], c[3])
        if a.any(): c[2] = (ix1 + np.nonzero(a.any(axis=0))[0].min() / Z + ix1) / 2
        c = [round(float(v), 2) for v in c]
        mask = [[sp[0] - 0.8, sp[1] - 0.8, sp[2] + 0.8, sp[3] + 0.8] for sp in near_
                if sp[2] > c[0] and sp[0] < c[2] and sp[3] > c[1] and sp[1] < c[3]]
        rows = [self.p['byid'][i] for i in f['rows'] if i in self.p['byid']]
        return {'page': pg, 'band': [c[1], c[3]], 'objs': [('row', r['id'], r['bbox']) for r in rows], 'mask': mask,
                'crop': c, 'figure': True}

    def geometry(self, spec):
        res = []
        # a question whose printed working space is blank paper (no answer line under it) keeps that space when a
        # job sets "keep_space": [labels] ('' = the whole question): crops reach the band's edges, not the ink's
        keep = {q['number']: set(q.get('keep_space') or []) for q in spec['questions']}
        self.claims = {q['number']: q.get('graphics') for q in spec['questions'] if q.get('graphics')}
        for u in self.units(spec):
            segs = self.owned(u, drop_total=(u['kind'] != 'question'))
            for s in segs:
                s['crop'] = self.crop_for(s)
            if (u['label'] if u['kind'] == 'part' else '') in keep.get(u['q'], ()) and u['kind'] in ('question', 'part'):
                for i, s in enumerate(segs):
                    if not s['crop']:
                        continue
                    inn = self.inner(s['page'])
                    if i < len(segs) - 1 or u['kind'] == 'part':
                        s['crop'][3] = round(max(s['crop'][3], min(s['band'][1], inn[3])), 2)
                    if i > 0:
                        s['crop'][1] = round(min(s['crop'][1], max(s['band'][0], inn[1])), 2)
            for f in u.get('figures') or []:
                s = self.figure_segment(f)
                if s:
                    segs.append(s)
            segs.sort(key=lambda s: s['page'])
            u['segments'] = [s for s in segs if s['crop']]
            res.append(u)
        return res
