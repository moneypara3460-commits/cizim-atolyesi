import io
import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from PIL import Image
from fotogrametri import hazirla, maskeleri_denetle


class LumenHazirlikTest(unittest.TestCase):
    def paket(self, kok, kotu=False):
        p = kok / 'girdi.zip'
        im = Image.new('RGB', (40, 20), 'green')
        buf = io.BytesIO(); im.save(buf, format='JPEG')
        kareler = []
        with zipfile.ZipFile(p, 'w') as z:
            for i in range(13):
                ad = f'kare/{i}.jpg'
                z.writestr(ad, buf.getvalue())
                kareler.append(dict(dosya=ad, rol='ACIK' if i == 12 else 'GEOMETRI',
                                    genislik=40, yukseklik=20, dondurme=90, flas_durumu=0))
            if kotu: z.writestr('../dis.jpg', b'x')
            z.writestr('bilgi.json', json.dumps(dict(sozlesme='lumen-scan/1', kareler=kareler)))
        return p

    def test_yon_ve_flas(self):
        with tempfile.TemporaryDirectory() as d:
            k = Path(d); r = hazirla(self.paket(k), k / 'cikti')
            self.assertEqual(r['durum'], 'MASKE_BEKLIYOR')
            self.assertEqual(len(r['kabul']), 12)
            self.assertEqual(Image.open(k / 'cikti/resim/k000.jpg').size, (20, 40))
            self.assertEqual(maskeleri_denetle(k / 'cikti', r), [])
            m = Image.new('L', (20,40)); m.paste(255, (4,8,12,30)); m.save(k/'cikti/maske/k000.jpg.png')
            self.assertEqual(maskeleri_denetle(k / 'cikti', r), ['k000.jpg'])
            with self.assertRaises(FileExistsError): hazirla(k/'girdi.zip', k/'cikti')

    def test_guvensiz_zip(self):
        with tempfile.TemporaryDirectory() as d:
            k = Path(d)
            with self.assertRaises(ValueError): hazirla(self.paket(k, True), k/'cikti')


if __name__ == '__main__':
    unittest.main()
