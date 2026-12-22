"""Read the text rows, drawings and pictures of a Pearson question paper (no page images: fast).

extract(doc) -> {'pages', 'rows', 'drawings', 'images'} in PDF points. Each row knows whether it is a
grey part mark "(2)", a "Total for Question N is M marks" line or a "Total for Part N" line (ELC tasks).
"""
import re
import pymupdf

MARK_RE = re.compile(r'^\(\s*\d+\s*\)$')
TOTAL_RE = re.compile(r'\(?\s*Total\s+for\s+Question\s+(\d+)\s+is\s+(\d+)\s+marks?\s*\)?', re.I)
PART_TOTAL_RE = re.compile(r'\(\s*Total\s+for\s+Part\s+(\d+)\s+is\s+(\d+)\s+marks?\s*\)', re.I)
PAPER_TOTAL_RE = re.compile(r'^\s*TOTAL\s+FOR\s+(PAPER|TASK|[A-Z ]+\s+IS\s+\d+\s+MARKS)', re.I)

def decode(t):
    if any(ord(ch) < 32 and ch not in '\t\n' for ch in t):
        t = ''.join(chr(ord(ch) + 29) if (ord(ch) < 0x60 and ch != ' ') else ch for ch in t)
    return t.replace('\u00ed', '\u2212')

def is_grey(col):
    r, g, b = (col >> 16) & 255, (col >> 8) & 255, col & 255
    return abs(r - g) < 20 and abs(g - b) < 20 and 120 < r < 220

def frame_of(page):
    best = None
    for d in page.get_drawings():
        r = d['rect']
        on_page = r.x0 >= page.rect.x0 - 5 and r.x1 <= page.rect.x1 + 5 and r.y0 >= page.rect.y0 - 5 and r.y1 <= page.rect.y1 + 5
        # (a page cut from a printed spread can carry its neighbour's frame off the page: ignore it)
        if on_page and r.width > 0.75 * page.rect.width and r.height > 0.75 * page.rect.height and (d.get('color') or d.get('fill')):
            if best is None or r.width * r.height > best.width * best.height:
                best = r
    if best is None:
        best = pymupdf.Rect(30, 30, page.rect.width - 30, page.rect.height - 45)
    else:
        best = _widen_column(page, best)
    return best

def _widen_column(page, r):
    """Papers with a separate answer book (AS Decision 2018-2021) draw no grey frame: their biggest drawing is
    an unstroked white text-column box whose edges touch the text, so cutting inside it clips the question
    numbers and the "(n)" marks. Treat such a box as the frame it stands for: 7.5 pt outside the column at the
    sides, the margin a drawn frame keeps round its text, and far enough above and below the column that the
    11 pt corner squares the crops ignore (frame corner marks) hold none of its text."""
    ws = page.get_text('words')
    touch = [w for w in ws if r.y0 < w[1] < r.y1 and (w[0] < r.x0 + 2.5 or w[2] > r.x1 - 2.5)]
    if len(touch) < 2:
        return r
    for d in page.get_drawings():
        if d['rect'] == r and d.get('color') is None and d.get('fill') and min(d['fill']) > 0.95:
            return pymupdf.Rect(r.x0 - 7.5, r.y0 - 18, r.x1 + 7.5, r.y1 + 15) & page.rect
    return r

def extract(doc):
    if isinstance(doc, str):
        doc = pymupdf.open(doc)
    pages, rows, drawings, images = [], [], [], []
    frames = [frame_of(page) for page in doc]
    fallback = [pymupdf.Rect(30, 30, p.rect.width - 30, p.rect.height - 45) for p in doc]
    # Word-made papers (Emporium practice tests) draw no page frame: where most pages have none, a large
    # diagram or grid on another page is content, not a frame
    frameless = sum(a == b for a, b in zip(frames, fallback)) * 2 > len(frames)
    if frameless:
        frames = fallback
        # their running footer ("Edexcel GCSE Mathematics (9-1) Practice Tests Set 23: Paper 1F ... 16") can sit
        # inside the fallback frame: end every frame above a line printed at the same height on most pages
        feet = {}
        for p in doc:
            for b in p.get_text('dict')['blocks']:
                for l in b.get('lines', []):
                    y0 = l['bbox'][1]
                    lt = ''.join(sp['text'] for sp in l['spans']).strip()
                    # a question's Total line and the rule under it can sit this low on most pages (problem-solving set 1
                    # Higher): not a footer
                    if y0 > p.rect.height - 90 and lt and not re.match(r'\(?\s*Total\s+for\s+question|_+$', lt, re.I):
                        feet.setdefault(round(y0), set()).add(p.number)
        common = [y for y, pg in feet.items() if len(pg) * 2 > len(frames)]
        if common:
            top = min(common) - 2
            frames = [pymupdf.Rect(f.x0, f.y0, f.x1, min(f.y1, top)) for f in frames]
    for pno, page in enumerate(doc):
        fr = frames[pno]
        inner = pymupdf.Rect(fr.x0 + 2, fr.y0 + 2, fr.x1 - 2, fr.y1 - 2)
        pages.append({'n': pno + 1, 'w': page.rect.width, 'h': page.rect.height, 'frame': list(fr)})
        spans = []
        td = page.get_text('dict')
        for b in td['blocks']:
            if b['type'] == 1:
                r = pymupdf.Rect(b['bbox'])
                images.append({'page': pno + 1, 'rect': list(r), 'content': inner.contains(r.tl + (r.br - r.tl) * 0.5) and r.x0 >= inner.x0 - 1 and r.x1 <= inner.x1 + 1})
                continue
            for l in b['lines']:
                if abs(l['dir'][0] - 1) > 0.01:
                    continue  # rotated margin text
                for s in l['spans']:
                    t = decode(s['text'])
                    if not t.strip():
                        continue
                    r = pymupdf.Rect(s['bbox'])
                    c = r.tl + (r.br - r.tl) * 0.5
                    if not inner.contains(c):
                        continue
                    spans.append({'r': r, 't': t, 'bold': 'Bold' in s['font'] or 'Bo' in s['font'][-6:],
                                  'grey': is_grey(s['color']), 'size': s['size']})
        # cluster spans into rows by vertical overlap
        spans.sort(key=lambda s: (s['r'].y0, s['r'].x0))
        cur = []
        def flush():
            if not cur: return
            cur.sort(key=lambda s: s['r'].x0)
            r = pymupdf.Rect(cur[0]['r'])
            for s in cur[1:]: r |= s['r']
            txt = ''
            last = None
            for i, s in enumerate(cur):
                if last is not None and s['r'].x0 - last > 2: txt += ' '
                elif frameless and i == 1 and cur[0]['bold'] and re.fullmatch(r'\d{1,2}\.?', cur[0]['t'].strip()) \
                        and (re.match(r'[A-Z(]', s['t']) or not s['bold']):
                    txt += ' '  # Word papers through LibreOffice: '1' + tab + 'The ...' printed with no gap
                txt += s['t'].replace('\t', ' ')
                last = s['r'].x1
            txt = re.sub(r'\s+', ' ', txt).strip()
            rows.append({'page': pno + 1, 'bbox': [round(v, 2) for v in r], 'text': txt,
                         'x0first': round(cur[0]['r'].x0, 2), 'boldfirst': cur[0]['bold'] or (frameless and any(
                             x['bold'] for x in cur[1:2]) and bool(re.fullmatch(r'[*\u02e0\s]+', cur[0]['t']))),
                         'grey': all(s['grey'] for s in cur), 'spans': [[round(v, 2) for v in s['r']] + [s['t']] for s in cur]})
            cur.clear()
        for s in spans:
            if cur:
                ry0 = min(x['r'].y0 for x in cur); ry1 = max(x['r'].y1 for x in cur)
                ov = min(ry1, s['r'].y1) - max(ry0, s['r'].y0)
                if ov < 0.5 * min(ry1 - ry0, s['r'].height):
                    flush()
            cur.append(s)
        flush()
        draws = []
        for d in page.get_drawings():
            # printed-to-PDF papers merge several grey rules into one path: split them
            its = d.get('items') or []
            if len(its) > 1 and all(it[0] == 're' and it[1].height <= 2.5 and it[1].width > 200 for it in its):
                for it in its:
                    dd = dict(d); dd['rect'] = pymupdf.Rect(it[1]); dd['items'] = [it]; draws.append(dd)
            else:
                draws.append(d)
        for d in draws:
            r = d['rect']
            kind = 'content'
            if r.width > 0.75 * page.rect.width and r.height > 0.75 * page.rect.height:
                kind = 'frame'
            elif not inner.contains(r.tl + (r.br - r.tl) * 0.5) or r.x0 < inner.x0 - 1 or r.x1 > inner.x1 + 1:
                kind = 'outside'
            col = d.get('color') or d.get('fill') or (0, 0, 0)
            drawings.append({'page': pno + 1, 'rect': [round(v, 2) for v in r], 'kind': kind,
                             'grey': bool(col and abs(col[0]-col[1]) < .05 and 0.5 < col[0] < 0.9),
                             'width': d.get('width'), 'seqno': d.get('seqno')})
    # mark grey rules directly under Total lines
    for i, row in enumerate(rows):
        row['id'] = f'L{i+1:03d}'
        m = TOTAL_RE.search(row['text'])
        row['total'] = [int(m.group(1)), int(m.group(2))] if m else None
        m = PART_TOTAL_RE.search(row['text'])
        row['part_total'] = [int(m.group(1)), int(m.group(2))] if m else None
        row['paper_total'] = bool(PAPER_TOTAL_RE.match(row['text']))
        row['mark'] = int(re.sub(r'\D', '', row['text'])) if (MARK_RE.match(row['text'].split(' ')[-1] if row['text'] else '') and row['grey']) else None
        if row['mark'] is None:
            # GCSE and ELC print part marks in grey; A level prints them in black bold at the right,
            # sometimes on the same row as a fraction's denominator or the part's own text
            fr = pages[row['page'] - 1]['frame']
            last = row['spans'][-1] if row['spans'] else None
            mm = re.match(r'^\(\s*(\d+)\s*\)$', last[4].strip()) if last else None
            if mm and (row['grey'] or last[0] > fr[0] + 0.8 * (fr[2] - fr[0])):
                row['mark'] = int(mm.group(1))
            elif frameless and row['spans']:
                # Word papers through LibreOffice print part marks in black, split into spans '(' + '2)'
                tail = ''
                for sp in reversed(row['spans']):
                    tail = sp[4] + tail
                    if '(' in sp[4]:
                        break
                mm = re.match(r'^\s*\(\s*(\d+)\s*\)\s*$', tail)
                if mm and sp[0] > fr[0] + 0.8 * (fr[2] - fr[0]):
                    row['mark'] = int(mm.group(1))
    for d in drawings:
        if d['kind'] != 'content' or not (d['grey'] or frameless): continue  # Word-made papers rule it in black
        x0, y0, x1, y1 = d['rect']
        if y1 - y0 > (3.5 if frameless else 2) or x1 - x0 < 300: continue
        for row in rows:
            if row['page'] == d['page'] and (row['total'] or row['part_total'] or row['paper_total']) and -3 <= y0 - row['bbox'][3] <= 10:
                d['kind'] = 'rule'
    if frameless:
        # Word-made papers also rule off the end of the paper a little further from the Total line (set 16 1F:
        # 16 pt, a 3 pt rule above 'TOTAL FOR PAPER'), and a rule under a page's last Total line can fall to the
        # top of the next page: neither is a question's content
        for d in drawings:
            if d['kind'] != 'content':
                continue
            x0, y0, x1, y1 = d['rect']
            if y1 - y0 > 3.5 or x1 - x0 < 300:
                continue
            prow = [r for r in rows if r['page'] == d['page']]
            above = [r for r in prow if r['bbox'][3] <= y0 + 1]
            below = [r for r in prow if r['bbox'][1] >= y1 - 1]
            if len(above) + len(below) < len(prow):
                continue  # a row beside the rule: part of a figure or table
            la = max(above, key=lambda r: r['bbox'][3]) if above else None
            fb = min(below, key=lambda r: r['bbox'][1]) if below else None
            prev = [r for r in rows if r['page'] == d['page'] - 1]
            if (la and (la['total'] or la['paper_total']) and y0 - la['bbox'][3] <= 25) or \
                    (fb and fb['paper_total'] and fb['bbox'][1] - y1 <= 30 and (not la or la['total'])) or \
                    (not above and prev and max(prev, key=lambda r: r['bbox'][3])['total'] and
                     (not fb or fb['bbox'][1] - y1 > 3)):
                d['kind'] = 'rule'
    return {'pages': pages, 'rows': rows, 'drawings': drawings, 'images': images}


def lines_text(p, rows=None):
    """The numbered text lines a reviewer reads (tab-separated)."""
    out = ['id\tpage\ty_top\ty_bottom\tx_left\tflags\ttext']
    for r in rows or p['rows']:
        fl = [f for f, on in (('grey', r['grey']), ('bold', r['boldfirst'])) if on]
        out.append(f"{r['id']}\t{r['page']}\t{r['bbox'][1]:.0f}\t{r['bbox'][3]:.0f}\t{r['bbox'][0]:.0f}\t{','.join(fl)}\t{r['text']}")
    return '\n'.join(out) + '\n'
