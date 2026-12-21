#!/usr/bin/env python3
"""LUMEN SCAN /1 → mevcut fotogrametri motoru. Bilgisayar içindir, Android entegrasyonu değildir."""
import argparse
import io
import json
import math
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

from PIL import Image
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(HERE))  # -I modunda yerel optik modülünü açıkça ekle
import guvenli_zip as GZ

EN_COK_FOTO = 150
EN_AZ_FOTO = 12
EN_COK_JPEG = 20 * 1024 * 1024
Image.MAX_IMAGE_PIXELS = 20_000_000


def yaz(yol, veri):
    yol.write_text(json.dumps(veri, ensure_ascii=False, indent=2, allow_nan=False), encoding='utf-8')


def hazirla(paket, cikti, optik=False):
    """Yalnız flaşsız GEOMETRI kareleri, CameraX yön bilgisiyle dikleştirilir."""
    cikti = Path(cikti)
    cikti.mkdir(parents=True, exist_ok=False)
    resim = cikti / 'resim'
    resim.mkdir()
    (cikti / 'maske').mkdir()
    kabul, red, gorulen = [], [], set()
    with zipfile.ZipFile(paket) as z:
        GZ.zip_denetle(z)
        if len(z.namelist()) != len(set(z.namelist())): raise ValueError('yinelenen ZIP üyesi')
        if z.getinfo('bilgi.json').file_size > 8 * 1024 * 1024: raise ValueError('bilgi.json çok büyük')
        b = json.loads(z.read('bilgi.json'))
        if b.get('sozlesme') != 'lumen-scan/1': raise ValueError('LUMEN SCAN /1 paketi gerekli')
        for k in b['kareler']:
            if k.get('rol') != 'GEOMETRI': continue
            ad = GZ.ad_denetle(k['dosya'])
            if ad in gorulen: raise ValueError('yinelenen geometri karesi')
            gorulen.add(ad)
            if len(gorulen) > EN_COK_FOTO: raise ValueError('en çok 150 geometri karesi desteklenir')
            try:
                if k.get('flas_durumu') in (3, 4): raise ValueError('flaşlı kare')
                rot = k.get('dondurme', 0)
                if rot not in (0, 90, 180, 270): raise ValueError('geçersiz yön')
                if z.getinfo(ad).file_size > EN_COK_JPEG: raise ValueError('JPEG çok büyük')
                with Image.open(io.BytesIO(z.read(ad))) as im:
                    if im.format != 'JPEG' or im.width * im.height > Image.MAX_IMAGE_PIXELS: raise ValueError('geçersiz JPEG boyutu')
                    if im.size != (k['genislik'], k['yukseklik']): raise ValueError('metadata ile boyut uyuşmuyor')
                    # CameraX getRotationDegrees: görüntüyü saat yönünde döndür.
                    im = im.convert('RGB').rotate(-rot, expand=True)
                    im.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
                    yeni = f'k{len(kabul):03d}.jpg'
                    im.save(resim / yeni, quality=95)
                    kabul.append({'ad': yeni, 'kaynak': ad, 'boyut': list(im.size)})
            except (OSError, ValueError, KeyError) as e:
                red.append({'kaynak': ad, 'sebep': str(e)})
        optik_sonuc = []
        if optik:
            import optik_model
            optik_sonuc = optik_model.hazirla(z, b, cikti, kabul, GZ.ad_denetle, EN_COK_FOTO)
    r = {'sozlesme': 'lumen-fotogrametri-hazirlik/1', 'cihaz': b.get('cihaz'),
         'durum': 'MASKE_BEKLIYOR' if len(kabul) >= EN_AZ_FOTO else 'YETERSIZ_FOTO',
         'geometri': len(gorulen), 'kabul': kabul, 'red': red, 'optik': optik_sonuc,
         'uyari': 'Nesne sabit kalmalı. Sensör bakış yönü kamera konumu veya ölçek değildir.'}
    yaz(cikti / 'hazirlik.json', r)
    return r


def maskeleri_denetle(cikti, haz):
    """Yalnız elle kontrol edilmiş, resimle aynı yön ve boyuttaki ikili maskeler."""
    import numpy as np
    kabul = []
    for k in haz['kabul']:
        ad = k['ad']
        if not (ad.startswith('k') and ad[1:-4].isdigit() and ad.endswith('.jpg')): raise ValueError('geçersiz hazırlık dosya adı')
        mp = cikti / 'maske' / (ad + '.png')
        if not mp.is_file(): continue
        with Image.open(mp) as im:
            if list(im.size) != k['boyut']: raise ValueError('maske boyutu farklı: ' + ad)
            m = np.asarray(im.convert('L'))
            oran = float((m > 127).mean())
            if not 0.002 <= oran <= 0.65: continue
        kabul.append(ad)
    return kabul


def isle(cikti, uzunluk_mm=None, motor='colmap', openmvg_bin=None, odak_px=None):
    """Sabit nesne + doğrulanmış maskeler → SIFT kamera konumu → siluet ağı."""
    cikti = Path(cikti).resolve()
    haz = json.loads((cikti / 'hazirlik.json').read_text(encoding='utf-8'))
    if haz.get('sozlesme') != 'lumen-fotogrametri-hazirlik/1' or haz.get('durum') != 'MASKE_BEKLIYOR':
        raise ValueError('geçerli hazırlık gerekli')
    if uzunluk_mm is not None and (not math.isfinite(uzunluk_mm) or not 1 <= uzunluk_mm <= 5000):
        raise ValueError('referans 1–5000 mm olmalı')
    adlar = maskeleri_denetle(cikti, haz)
    if len(adlar) < EN_AZ_FOTO: raise ValueError('en az 12 uygun ve kontrol edilmiş maske gerekli')
    if motor not in ('colmap','openmvg'): raise ValueError('geçersiz motor')
    if motor == 'openmvg' and not openmvg_bin: raise ValueError('--openmvg-bin gerekli')
    cal = cikti / ('hesap-openmvg' if motor == 'openmvg' else 'hesap')
    cal.mkdir(exist_ok=False)  # eski modelin yeni başarı gibi sunulmasını engeller
    r = {'sozlesme': 'lumen-fotogrametri/1', 'durum': 'HESAPLANIYOR', 'foto': len(adlar),
         'dogruluk': 'DOGRULANMADI', 'birim': 'birimsiz', 'motor': motor}
    try:
        sys.path.insert(0, str(HERE.parent / 'fotogrametri'))
        if motor == 'openmvg':
            from openmvg_motor import sfm_openmvg
            rec = sfm_openmvg(cal, cikti / 'resim', adlar, openmvg_bin, odak_px)
        else:
            from isle import sfm
            rec = sfm(str(cal), str(cikti / 'resim'), str(cikti / 'maske'), adlar, False, None, 'tek', False)
        if rec is None: raise ValueError('kamera konumları çözülemedi')
        n = rec.num_reg_images()
        hata = float(rec.compute_mean_reprojection_error())
        r.update(kayitli_foto=n, yeniden_izdusum_px=hata if math.isfinite(hata) else None)
        if n < max(8, math.ceil(0.6 * len(adlar))) or not math.isfinite(hata) or hata > 3:
            raise ValueError('kamera çözümü kalite eşiğini geçemedi')
        model = cal / 'secilen-model'; model.mkdir(); rec.write(str(model))
        for klasor in ('resim', 'maske'):
            (cal / klasor).mkdir()
            for ad in adlar:
                dosya = ad if klasor == 'resim' else ad + '.png'
                shutil.copyfile(cikti / klasor / dosya, cal / klasor / dosya)
        cmd = [sys.executable, '-I', str(HERE.parent / 'fotogrametri' / 'siluet.py'), str(cal),
               '--model', str(model), '--kart-yok', '--ince', '96']
        if uzunluk_mm is not None: cmd += ['--bilinen-mm', f'uzunluk={uzunluk_mm}']
        subprocess.run(cmd, check=True, timeout=1800)
        sr = json.loads((cal / 'siluet-rapor.json').read_text(encoding='utf-8'))
        ply = cal / 'parca-siluet.ply'
        if sr.get('durum') != 'TAMAM' or sr.get('ucgen', 0) < 100 or not ply.is_file():
            raise ValueError('yeterli üçgen ağ üretilemedi')
        if haz.get('optik'):
            try:
                import optik_model
                r['optik'] = optik_model.nokta_haritasi(rec, cikti, cal, sr['model_donusumu'])
                if 'ply' in r['optik']: r['optik']['ply'] = cal.name + '/lumen-optik-noktalar.ply'
            except Exception as exc:
                r['optik'] = {'durum':'BASARISIZ', 'sebep':str(exc), 'geometri_degisti':False}
        r.update(durum='AG_URETILDI', birim=sr['birim'], ucgen=sr['ucgen'], boyut=sr['boyut'],
                 ply=cal.name + '/parca-siluet.ply',
                 uyari='Siluet dış hacim tahminidir; oyuk/delikler dolu çıkabilir. Flaş verisi yalnız optik tanı noktalarıdır, geometriyi değiştirmez. Ölçü doğrulanmadı.')
    except Exception as e:
        r.update(durum='BASARISIZ', sebep=str(e))
        yaz(cal / 'lumen-rapor.json', r)
        raise
    yaz(cal / 'lumen-rapor.json', r)
    return r


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest='komut', required=True)
    h = sub.add_parser('hazirla'); h.add_argument('paket'); h.add_argument('cikti'); h.add_argument('--optik', action='store_true')
    i = sub.add_parser('isle'); i.add_argument('cikti'); i.add_argument('--sabit-onay', action='store_true', required=True)
    i.add_argument('--maske-onay', action='store_true', required=True); i.add_argument('--uzunluk-mm', type=float)
    i.add_argument('--motor', choices=['colmap','openmvg'], default='colmap')
    i.add_argument('--openmvg-bin', help='OpenMVG v2.1 derlenmiş araçlarının dizini')
    i.add_argument('--odak-px', type=float, help='OpenMVG başlangıç odak uzaklığı, piksel; yoksa tahmin')
    a = ap.parse_args()
    r = hazirla(a.paket, a.cikti, a.optik) if a.komut == 'hazirla' else isle(a.cikti, a.uzunluk_mm, a.motor, a.openmvg_bin, a.odak_px)
    print(json.dumps(r, ensure_ascii=False, indent=2))
    if r['durum'] == 'YETERSIZ_FOTO': return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
