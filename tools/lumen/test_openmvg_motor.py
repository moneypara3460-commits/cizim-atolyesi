import tempfile
import unittest
from pathlib import Path
from openmvg_motor import izleri_duzelt

class OpenMVGTest(unittest.TestCase):
    def veri(self,k):
        (k/'cameras.txt').write_text('0 SIMPLE_RADIAL 100 80 90 50 40 0\n')
        (k/'images.txt').write_text('0 1 0 0 0 0 0 0 0 k000.jpg\n10 20 0 30 40 7\n1 1 0 0 0 1 0 0 0 k001.jpg\n12 20 0\n')
        # Invalid original feature indices deliberately included; point 7 only one observation.
        (k/'points3D.txt').write_text('0 0 0 1 255 0 0 0 0 92 1 81\n7 1 0 1 0 255 0 0 0 65\n')

    def test_iz_indisi(self):
        with tempfile.TemporaryDirectory() as d:
            k=Path(d);self.veri(k)
            out=k/'fixed'
            self.assertEqual(izleri_duzelt(k,out,{'k000.jpg','k001.jpg'}),{'kayitli':2,'nokta':1})
            self.assertEqual((out/'points3D.txt').read_text().strip(),'1 0 0 1 255 0 0 0 1 0 2 0')
            self.assertIn('10 20 1 30 40 -1',(out/'images.txt').read_text())
            self.assertTrue((out/'cameras.txt').read_text().startswith('1 SIMPLE_RADIAL'))

    def test_bilinmeyen_foto(self):
        with tempfile.TemporaryDirectory() as d:
            k=Path(d);self.veri(k)
            with self.assertRaises(ValueError): izleri_duzelt(k,k/'fixed',{'k000.jpg'})

    def test_bozuk_iz(self):
        with tempfile.TemporaryDirectory() as d:
            k=Path(d);self.veri(k)
            (k/'images.txt').write_text('0 1 0 0 0 0 0 0 0 k000.jpg\n10 20 999\n')
            with self.assertRaises(ValueError): izleri_duzelt(k,k/'fixed',{'k000.jpg'})

if __name__=='__main__': unittest.main()
