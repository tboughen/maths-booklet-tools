"""Remove the content of PDF layers (optional content groups) that are switched off by default.

python3 -m papercut.layers SRC.pdf OUT.pdf

Some Edexcel papers (Mock Sets 5, 6 and 8; November 2019 2F and 2H) carry InDesign layers that are hidden
when the paper is opened: "Guides and Grids" (pink ruled lines), "OMR grids", "Exemplar" and "DRAFT"
(large stray letters). Copying a page into a new PDF drops the document's layer settings, so the hidden
layers became visible in the cut files. This writes a copy whose hidden-layer content is gone, so any
later copy looks like the paper as opened. The original is never changed.
"""
import sys
import pikepdf


def hidden_set(pdf):
    ocp = pdf.Root.get('/OCProperties')
    if ocp is None:
        return set(), set()
    d = ocp.get('/D', {})
    all_ocgs = {o.objgen for o in ocp.get('/OCGs', [])}
    off = {o.objgen for o in d.get('/OFF', [])}
    on = {o.objgen for o in d.get('/ON', [])}
    if str(d.get('/BaseState', '/ON')) == '/OFF':
        off = all_ocgs - on
    return off, all_ocgs


def is_hidden(oc, off):
    """True when an OCG or OCMD reference is off in the default view."""
    if oc is None:
        return False
    t = str(oc.get('/Type', ''))
    if t == '/OCG':
        return oc.objgen in off
    if t == '/OCMD':
        ocgs = oc.get('/OCGs')
        if ocgs is None:
            return False
        if isinstance(ocgs, pikepdf.Dictionary):
            ocgs = [ocgs]
        states = [g.objgen not in off for g in ocgs]  # True = on
        policy = str(oc.get('/P', '/AnyOn'))
        visible = {'/AnyOn': any(states), '/AllOn': all(states), '/AnyOff': not all(states),
                   '/AllOff': not any(states)}.get(policy, any(states))
        return not visible
    return False


def strip_stream(owner, resources, off, seen, removed):
    props = resources.get('/Properties', {}) if resources is not None else {}
    xobjs = resources.get('/XObject', {}) if resources is not None else {}
    if isinstance(owner, pikepdf.Page):
        owner.contents_coalesce()
    out = []
    skip = 0  # depth inside a hidden marked-content block
    for operands, op in pikepdf.parse_content_stream(owner):
        name = str(op)
        if skip:
            if name in ('BDC', 'BMC'):
                skip += 1
            elif name == 'EMC':
                skip -= 1
            removed[0] += 1
            continue
        if name == 'BDC' and len(operands) == 2 and str(operands[0]) == '/OC':
            prop = operands[1]
            oc = props.get(str(prop)) if isinstance(prop, pikepdf.Name) else prop
            if is_hidden(oc, off):
                skip = 1
                removed[0] += 1
                continue
        if name == 'Do' and operands:
            x = xobjs.get(str(operands[0]))
            if x is not None and is_hidden(x.get('/OC'), off):
                removed[0] += 1
                continue
        out.append((operands, op))
    # recurse into form XObjects used here
    for key in list(xobjs.keys()):
        x = xobjs[key]
        if str(x.get('/Subtype', '')) == '/Form' and x.objgen not in seen:
            seen.add(x.objgen)
            strip_stream(x, x.get('/Resources', resources), off, seen, removed)
    data = pikepdf.unparse_content_stream(out)
    if isinstance(owner, pikepdf.Page):
        owner.obj.Contents.write(data)
    else:
        owner.write(data)


def strip(src, dst):
    """Write dst: src without its hidden-layer content. Returns (hidden layers, operators removed)."""
    with pikepdf.open(src) as pdf:
        off, _ = hidden_set(pdf)
        removed = [0]
        if off:
            seen = set()
            for page in pdf.pages:
                strip_stream(page, page.obj.get('/Resources'), off, seen, removed)
                annots = page.obj.get('/Annots')
                if annots is not None:
                    keep = [a for a in annots if not is_hidden(a.get('/OC'), off)]
                    if len(keep) != len(annots):
                        page.obj.Annots = pikepdf.Array(keep)
        pdf.save(dst)
    return len(off), removed[0]


if __name__ == '__main__':
    print(strip(sys.argv[1], sys.argv[2]))
