"""Self-test of the cutter on a paper drawn here (no exam content in the repository).

python3 -I scripts/bank/cutter/test_cutter.py   (needs pymupdf, pikepdf, numpy, pillow)"""
import json, os, sys, tempfile, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pymupdf
import cut

GREY = (0.6, 0.6, 0.6)


def make_paper(path, task=False):
    """Cover + two question pages in the Pearson layout: frame, bold numbers, grey marks, Total lines."""
    doc = pymupdf.open()
    doc.new_page(width=595, height=842).insert_text((60, 100), 'Cover page')
    for q in (1, 2):
        pg = doc.new_page(width=595, height=842)
        pg.draw_rect(pymupdf.Rect(30, 30, 565, 812), color=(0, 0, 0), width=1)
        y = 80
        pg.insert_text((43, y), f'{q}', fontname='hebo', fontsize=11)
        pg.insert_text((61, y), f'Question {q} sets the scene with a picture.', fontsize=11)
        pg.draw_rect(pymupdf.Rect(150, y + 15, 300, y + 90), color=(0, 0, 0), width=1)
        y += 120
        for i, part in enumerate('ab'):
            line = f'({part}) Work out the answer to part {part}.' if part == 'a' else '(b) Hence work out the total.'
            pg.insert_text((61, y), line, fontsize=11)
            pg.insert_text((400, y + 50), '.' * 40, fontsize=11)
            pg.insert_text((500, y + 70), '(2)', fontname='hebo', fontsize=11, color=GREY)
            y += 110
        if task:
            pg.insert_text((340, y + 20), f'(Total for Part {q} is 4 marks)', fontname='hebo', fontsize=11)
        else:
            pg.insert_text((340, y + 20), f'(Total for Question {q} is 4 marks)', fontname='hebo', fontsize=11)
    doc.save(path)


class CutterTest(unittest.TestCase):
    def run_cut(self, task=False):
        d = tempfile.mkdtemp()
        src = os.path.join(d, 'paper.pdf')
        make_paper(src, task)
        s = cut.run({'src': src, 'id': 'TEST'}, os.path.join(d, 'out'))
        return s, json.load(open(os.path.join(d, 'out', 'TEST', 'units.json'))), d

    def test_questions_parts_and_stem(self):
        s, u, d = self.run_cut()
        self.assertEqual(s['questions'], 2)
        self.assertEqual(s['parts'], 4)
        self.assertEqual(s['stems'], 2)
        keys = [x['key'] for x in u['units']]
        self.assertEqual(keys, ['Q1', 'Q1-stem', 'Q1a', 'Q1b', 'Q2', 'Q2-stem', 'Q2a', 'Q2b'])
        b = next(x for x in u['units'] if x['key'] == 'Q1b')
        self.assertEqual(b['context'], ['a', 'stem'])  # "Hence" links the part before
        man = json.load(open(os.path.join(d, 'out', 'TEST', 'bank', 'TEST.units.json')))
        self.assertEqual(len(man), 8)
        for m in man:
            self.assertTrue(os.path.exists(os.path.join(d, 'out', 'TEST', 'bank', m['pdf'])))
        self.assertEqual(s['flagged_questions'], [])

    def test_whole_question_keeps_total_and_part_does_not(self):
        s, u, d = self.run_cut()
        doc = pymupdf.open(os.path.join(d, 'out', 'TEST', 'bank', 'TEST_Q1', 'question.pdf'))
        self.assertIn('Total for Question 1', doc[0].get_text())
        doc = pymupdf.open(os.path.join(d, 'out', 'TEST', 'bank', 'TEST_Q1', 'part-b.pdf'))
        self.assertNotIn('Total for Question', doc[0].get_text())
        self.assertIn('(2)', doc[0].get_text())

    def test_task_without_question_totals(self):
        s, u, d = self.run_cut(task=True)
        self.assertEqual(s['questions'], 2)
        q1 = next(x for x in u['units'] if x['key'] == 'Q1')
        self.assertEqual(len(q1['segments']), 1)


def make_alevel(path):
    """Cover + an A level question: '(a) Find (i) ... (ii) ...' sharing one black bold mark, part (b), then a
    'Question 1 continued' page with Diagram 1 (needed), a spare copy, answer lines and the Total line."""
    doc = pymupdf.open()
    doc.new_page(width=595, height=842).insert_text((60, 100), 'Cover page')
    pg = doc.new_page(width=595, height=842)
    pg.draw_rect(pymupdf.Rect(30, 30, 565, 812), color=(0, 0, 0), width=1)
    pg.insert_text((43, 80), '1.', fontname='hebo', fontsize=11)
    pg.insert_text((61, 80), 'Diagram 1, on the opposite page, shows a sketch of a curve.', fontsize=11)
    pg.insert_text((61, 120), '(a) Find (i) the value of p', fontsize=11)
    pg.insert_text((126, 145), '(ii) the value of q', fontsize=11)
    pg.insert_text((496, 165), '(3)', fontname='hebo', fontsize=11)
    pg.insert_text((61, 200), '(b) Use Diagram 1 to sketch the curve.', fontsize=11)
    pg.insert_text((496, 220), '(2)', fontname='hebo', fontsize=11)
    for y in range(260, 760, 20):
        pg.insert_text((43, y), '_' * 70, fontsize=11)
    pg = doc.new_page(width=595, height=842)
    pg.draw_rect(pymupdf.Rect(30, 30, 565, 812), color=(0, 0, 0), width=1)
    pg.insert_text((43, 70), 'Question 1 continued', fontname='hebo', fontsize=11)
    pg.insert_text((150, 95), 'Only use the copy of Diagram 1 if you need to redraw your answer.', fontsize=11)
    for x0, cap in ((60, 'Diagram 1'), (330, 'copy of Diagram 1')):
        pg.draw_rect(pymupdf.Rect(x0, 110, x0 + 200, 260), color=(0, 0, 0), width=1)
        pg.insert_text((x0 + 95, 185), 'O', fontsize=11)
        pg.insert_text((x0 + 60, 285), cap, fontname='hebo', fontsize=11)
    for y in range(320, 740, 20):
        pg.insert_text((43, y), '_' * 70, fontsize=11)
    pg.insert_text((340, 770), '(Total for Question 1 is 5 marks)', fontname='hebo', fontsize=11)
    doc.save(path)


class ALevelTest(unittest.TestCase):
    def test_tail_left_out_figure_kept_and_shared_mark(self):
        d = tempfile.mkdtemp()
        src = os.path.join(d, 'paper.pdf')
        make_alevel(src)
        cut.run({'src': src, 'id': 'AL'}, os.path.join(d, 'out'))
        u = json.load(open(os.path.join(d, 'out', 'AL', 'units.json')))
        keys = [x['key'] for x in u['units']]
        self.assertEqual(keys, ['Q1', 'Q1-stem', 'Q1a', 'Q1b'])  # (a)(i) and (ii) share the (3): one part 'a'
        self.assertEqual(next(x for x in u['units'] if x['key'] == 'Q1a')['members'], ['a(i)', 'a(ii)'])
        q = u['spec']['questions'][0]
        self.assertEqual([f['caption'] for f in q['figures']], ['Diagram 1'])
        self.assertEqual(q['figures'][0]['to'], ['stem'])  # the stem names it first
        whole = pymupdf.open(os.path.join(d, 'out', 'AL', 'bank', 'AL_Q1', 'question.pdf'))
        text = ''.join(p.get_text() for p in whole)
        self.assertEqual(len(whole), 2)
        self.assertIn('Diagram 1', text)
        for gone in ('Total for Question', 'continued', 'copy of Diagram', 'Only use', '____'):
            self.assertNotIn(gone, text)
        stem = pymupdf.open(os.path.join(d, 'out', 'AL', 'bank', 'AL_Q1', 'stem.pdf'))
        self.assertEqual(len(stem), 2)
        self.assertEqual(u['summary']['paper_flags'], [])


if __name__ == '__main__':
    unittest.main()
