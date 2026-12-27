import csv
import runpy
import tempfile
import unittest
from pathlib import Path

app = runpy.run_path(str(Path(__file__).with_name('compare-catalogue.py')))


class ComparisonTest(unittest.TestCase):
    def test_date_precision(self):
        card = dict(year=2003, released='2003-04-18', setInfo='Japan, 18 April 2003')
        compare = app['compare']
        self.assertEqual(compare('2003-03', card), 'candidate earlier')
        self.assertEqual(compare('2003-04', card), 'overlap')
        self.assertEqual(compare('2004', card), 'FRC earlier')
        self.assertEqual(compare('2002-11 to spring 2003', card), 'uncertain date')
        self.assertEqual(compare('2003-03', dict(card, setInfo='Japan')), 'overlap')
        self.assertEqual(compare('2003-03', dict(card, estimatedYear=True)), 'uncertain date')

    def test_input_matching(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            source = folder / 'test.csv'
            source.write_text('Character,Franchise,Date,Set,Source,FRC ID\n'
                              'Tails,Sonic the Hedgehog,1992,test,fixture,\n'
                              'Tails,Unrelated,1992,test,fixture,\n'
                              'Miles Prower,,1992,test,fixture,tails-1993-topps\n')
            app['run'](source, folder)
            with (folder / 'comparisons.csv').open() as f:
                rows = list(csv.DictReader(f))
            self.assertEqual([r['FRC ID'] for r in rows], ['tails-1993-topps', '', 'tails-1993-topps'])


if __name__ == '__main__':
    unittest.main()
