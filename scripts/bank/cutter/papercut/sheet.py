"""Contact sheet: every cut of one paper on one page, flagged cuts first, for a quick human look."""
import html, os
from .common import write_text


def write_sheet(od, summary, units, manifest):
    views = {m['key']: m['views'] for m in manifest}
    rows = []
    order = sorted(units, key=lambda u: (not u['flags'], u['q'], u['kind'] != 'question', u['key']))
    for u in order:
        imgs = ''.join(f'<img src="bank/{html.escape(v["png"])}" style="width:{v["width"] * 1.25:.0f}px">'
                       for v in views.get(u['key'], []))
        fl = ''.join(f'<li>{html.escape(f)}</li>' for f in u['flags'])
        ctx = ', '.join(u['context'])
        req = ', '.join(u['requires_answer_to'])
        rows.append(f'<section class="{"flag" if u["flags"] else ""}"><h3>{html.escape(u["key"])} '
                    f'<small>{u["kind"]}{" · context " + html.escape(ctx) if ctx else ""}'
                    f'{" · needs answer to " + html.escape(req) if req else ""}</small></h3>'
                    f'{"<ul>" + fl + "</ul>" if fl else ""}{imgs}</section>')
    pf = ''.join(f'<li>{html.escape(f)}</li>' for f in summary['paper_flags'])
    doc = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><title>{html.escape(summary["paper"])} cuts</title>
<style>body{{font:14px system-ui;margin:20px;background:#f4f5f7}}section{{background:#fff;margin:12px 0;padding:10px;
border-radius:6px}}section.flag{{border-left:5px solid #c00}}img{{display:block;border:1px solid #ddd;margin:4px 0}}
h3{{margin:0 0 6px}}small{{color:#666;font-weight:normal}}ul{{color:#a00;margin:4px 0}}</style></head><body>
<h1>{html.escape(summary["paper"])}</h1><p>{summary["questions"]} questions, {summary["parts"]} parts,
{summary["stems"]} stems. Flagged questions: {summary["flagged_questions"] or "none"}.</p>
{"<ul>" + pf + "</ul>" if pf else ""}{"".join(rows)}</body></html>'''
    write_text(os.path.join(od, 'sheet.html'), doc)
