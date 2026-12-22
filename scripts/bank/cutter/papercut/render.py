"""Raster renders of a cut (previews and checks). The bank's served files come from assets.py."""
import numpy as np, pymupdf
from PIL import Image, ImageDraw


def seg_image(P, s, zoom, gray=False):
    """Render one segment, painting out masked (side-by-side foreign) content."""
    c = s['crop']
    pix = P.clean[s['page'] - 1].get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), clip=pymupdf.Rect(c), alpha=False,
                                            colorspace=pymupdf.csGRAY if gray else pymupdf.csRGB)
    im = Image.frombytes('L' if gray else 'RGB', (pix.width, pix.height), pix.samples)
    if s.get('mask'):
        dr = ImageDraw.Draw(im)
        for R in s['mask']:
            if R[2] <= c[0] or R[0] >= c[2] or R[3] <= c[1] or R[1] >= c[3]:
                continue
            dr.rectangle([(R[0] - c[0]) * zoom, (R[1] - c[1]) * zoom, (R[2] - c[0]) * zoom, (R[3] - c[1]) * zoom],
                         fill=255 if gray else (255, 255, 255))
    return im


def collapse(im, s, zoom):
    """Close up blank bands left where another part's content was painted out."""
    if not s.get('mask'):
        return im
    a = np.asarray(im.convert('L'))
    white = (a >= 250).all(axis=1)
    c = s['crop']
    spans = [((R[1] - c[1]) * zoom, (R[3] - c[1]) * zoom) for R in s['mask']]
    keep = np.ones(len(white), bool)
    i = 0
    n = len(white)
    gapk = int(10 * zoom)
    while i < n:
        if not white[i]:
            i += 1
            continue
        j = i
        while j < n and white[j]:
            j += 1
        if j - i > 14 * zoom and 0 < i and j < n and any(y0 >= i - 2 and y1 <= j + 2 for y0, y1 in spans):
            keep[i + gapk // 2: j - gapk // 2] = False
        i = j
    if keep.all():
        return im
    return Image.fromarray(np.asarray(im)[keep])


def unit_image(P, u, zoom=2):
    """All of a unit's segments stacked, as one preview image."""
    ims = [collapse(seg_image(P, s, zoom), s, zoom) for s in u['segments']]
    if not ims:
        return None
    gap = int(12 * zoom)
    W = max(i.width for i in ims)
    H = sum(i.height for i in ims) + gap * (len(ims) - 1)
    out = Image.new('RGB', (W, H), 'white')
    y = 0
    for i in ims:
        out.paste(i, (0, y))
        y += i.height + gap
    return out
