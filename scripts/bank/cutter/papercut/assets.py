"""Bank files for a cut: one vector PDF per unit (a page per segment; content outside the crop or under a
mask removed; blank bands that held another part's lines closed up) and PNG previews rendered from it.
lost_ink() compares each served PDF with the raster cut, so a dropped path or letter is caught at once."""
import os
import numpy as np, pymupdf
from .common import safe
from .render import seg_image, collapse

PNG_ZOOM = 2.0
GAP = 10.0  # pt kept where a blank band is closed up


def bands(P, seg):
    """Vertical bands (pt) of the crop to keep, after closing blank bands that wholly held masked content."""
    c = seg['crop']; z = 2.0
    pix = P.clean[seg['page'] - 1].get_pixmap(matrix=pymupdf.Matrix(z, z), clip=pymupdf.Rect(c), alpha=False, colorspace=pymupdf.csGRAY)
    a = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width).copy()
    for R in seg.get('mask', []):
        x0, y0, x1, y1 = [int(round((R[k] - c[k % 2]) * z)) for k in range(4)]
        a[max(0, y0):max(0, y1), max(0, x0):max(0, x1)] = 255
    white = (a >= 250).all(axis=1); n = len(white)
    spans = [((R[1] - c[1]) * z, (R[3] - c[1]) * z) for R in seg.get('mask', [])]
    cut = []; i = 0
    while i < n:
        if not white[i]: i += 1; continue
        j = i
        while j < n and white[j]: j += 1
        if j - i > 14 * z and 0 < i and j < n and any(y0 >= i - 2 and y1 <= j + 2 for y0, y1 in spans):
            cut.append((c[1] + (i + GAP * z / 2) / z, c[1] + (j - GAP * z / 2) / z))
        i = j
    keep = []; y = c[1]
    for a0, a1 in cut:
        keep.append((y, a0)); y = a1
    keep.append((y, c[3]))
    return keep

def remove_outside(sp, c, masks):
    """Remove what lies outside the crop or inside a mask, and nothing else.
    Earlier versions redacted the outside strips and masks with LINE_ART_REMOVE_IF_TOUCHED and TEXT_REMOVE:
    MuPDF then dropped whole paths that only touched a strip (a parallelogram drawn in one path with its
    angle arc, an equilateral triangle, recurring dots, a circle) and every letter whose box grazed a mask
    (Nov 2020 3H Q11a "singl tra formation"). Now a letter goes only if its centre is outside the crop or
    inside a mask; a path goes only if a strip or mask wholly covers it; the crop clip hides the rest."""
    W, H = sp.rect.width, sp.rect.height
    regions = [pymupdf.Rect(R) for R in ([0, 0, W, c[1]], [0, c[3], W, H], [0, c[1], c[0], c[3]], [c[2], c[1], W, c[3]])]
    regions = [r for r in regions if r.width > 0 and r.height > 0]
    mrects = [pymupdf.Rect(R) for R in masks if R[2] > R[0] and R[3] > R[1]]
    # pass 1: letters, judged by their centre. A thin redaction through the centres of a run of removed
    # letters in one span removes exactly those letters (one annotation per run: per-letter annotations
    # made a paper take a minute).
    n = 0
    for b in sp.get_text('rawdict')['blocks']:
        for l in b.get('lines', []):
            for s_ in l['spans']:
                run = []
                for ch in s_['chars'] + [None]:
                    gone = False
                    if ch is not None:
                        x0, y0, x1, y1 = ch['bbox']
                        p = pymupdf.Point((x0 + x1) / 2, (y0 + y1) / 2)
                        gone = any(p in r for r in regions + mrects)
                    if gone:
                        run.append(p)
                        continue
                    if run:
                        ys = [q.y for q in run]
                        sp.add_redact_annot(pymupdf.Rect(run[0].x - 0.05, min(ys) - 0.05, run[-1].x + 0.05, max(ys) + 0.05))
                        n += 1
                        run = []
    # pass 2: drawings wholly covered by a strip or mask, image pixels under them; masks painted white
    for r in regions + mrects:
        sp.add_redact_annot(r, fill=(1, 1, 1))
    sp.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_PIXELS, graphics=pymupdf.PDF_REDACT_LINE_ART_REMOVE_IF_COVERED,
                        text=pymupdf.PDF_REDACT_TEXT_NONE)

def unit_pdf(P, unit):
    out = pymupdf.open()
    for seg in unit['segments']:
        c = seg['crop']; pg = seg['page']
        # a scratch copy of the page with everything outside the crop and inside the masks removed
        src = pymupdf.open(); src.insert_pdf(P.clean, from_page=pg - 1, to_page=pg - 1); sp = src[0]
        remove_outside(sp, c, seg.get('mask', []))
        keep = bands(P, seg)
        w = c[2] - c[0]; h = sum(b - a for a, b in keep)
        page = out.new_page(width=w, height=h); y = 0
        for a, b in keep:
            page.show_pdf_page(pymupdf.Rect(0, y, w, y + (b - a)), src, 0, clip=pymupdf.Rect(c[0], a, c[2], b)); y += b - a
        src.close()
    return out

def write_unit(P, u, outroot, pid):
    """Write <outroot>/<pid>_Q<n>/<base>.pdf and -N.png; return the manifest entry (apply-recut format)."""
    qid = f"{pid}_Q{u['q']}"
    od = os.path.join(outroot, qid)
    os.makedirs(od, exist_ok=True)
    base = 'question' if u['kind'] == 'question' else ('stem' if u['kind'] == 'stem' else 'part-' + safe(u['label']))
    doc = unit_pdf(P, u)
    doc.subset_fonts()
    doc.save(os.path.join(od, base + '.pdf'), garbage=4, deflate=True, clean=True)
    views = []
    lost = []
    for i, pg in enumerate(doc):
        pix = pg.get_pixmap(matrix=pymupdf.Matrix(PNG_ZOOM, PNG_ZOOM), alpha=False)
        fn = f'{base}-{i + 1}.png'
        pix.save(os.path.join(od, fn))
        views.append({'png': f'{qid}/{fn}', 'width': round(pg.rect.width, 2), 'height': round(pg.rect.height, 2),
                      'sourcePage': u['segments'][i]['page']})
        lost += lost_ink(P, u['segments'][i], pg)
    doc.close()
    return {'key': u['key'], 'kind': u['kind'], 'q': u['q'], 'label': u['label'], 'members': u.get('members'),
            'context': u['context'], 'requires_answer_to': u.get('requires_answer_to', []),
            'pdf': f'{qid}/{base}.pdf', 'views': views}, lost


def lost_ink(P, seg, pdf_page, zoom=2.0):
    """Ink the raster cut shows but the served PDF does not (dropped paths, letters, outlines)."""
    a = np.asarray(collapse(seg_image(P, seg, zoom, gray=True), seg, zoom))
    pix = pdf_page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False, colorspace=pymupdf.csGRAY)
    b = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width)
    h, w = min(a.shape[0], b.shape[0]), min(a.shape[1], b.shape[1])
    # ignore a 3 px border: a sliver of a neighbour's line at the crop edge shows in the raster only
    a, b = a[3:h - 3, 3:w - 3].astype(int), b[3:h - 3, 3:w - 3].astype(int)
    out = []
    # ink the raster shows (A) must have some ink, even faint, near it in the PDF (B): anti-aliasing of
    # thin grid lines differs between the two renders, a dropped path leaves white paper
    for name, thr, thr_b in (('dark', 170, 225), ('grey', 235, 250)):
        ia, ib = a < thr, grow(b < thr_b, 2)
        lost = int((ia & ~ib).sum())
        if lost > 40 and lost > 0.003 * ia.sum():
            out.append(f'p{seg["page"]} served PDF lost {lost} px of {name} ink')
    return out


def grow(m, r):
    """Binary dilation by r pixels (square), numpy only."""
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            sh = np.zeros_like(m)
            ys = slice(max(dy, 0), m.shape[0] + min(dy, 0)); yd = slice(max(-dy, 0), m.shape[0] + min(-dy, 0))
            xs = slice(max(dx, 0), m.shape[1] + min(dx, 0)); xd = slice(max(-dx, 0), m.shape[1] + min(-dx, 0))
            sh[ys, xs] = m[yd, xd]
            out |= sh
    return out
