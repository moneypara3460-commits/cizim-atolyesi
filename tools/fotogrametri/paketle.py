#!/usr/bin/env python3
"""Telefon kamerasıyla elle çekilmiş fotoğraf / video karelerini + maskele.py maskelerini parca-tarama/1 paketine
(klasör) çevirir. Maske kalitesi denetimi: maskenin içinde ten rengine benzeyen piksel oranı --esik'ten büyükse
(maske parça yerine eli tutmuşsa) kare atılır. (Renk histogramı karşılaştırması denendi: ışık ve açı değişince iyi
maskeleri de atıyordu.)
Kullanım: python3 -I paketle.py RESIM_KLASORU MASKE_KLASORU CIKIS_KLASORU [--esik 0.15]"""
import argparse, glob, json, os, shutil
import numpy as np
import cv2
from maskele import ten


def hist(b, m):
    h = cv2.calcHist([cv2.cvtColor(b, cv2.COLOR_BGR2HSV)], [0, 1], m, [18, 8], [0, 180, 0, 256]).ravel()
    return h / max(h.sum(), 1)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('resim'); ap.add_argument('maske'); ap.add_argument('cikis')
    ap.add_argument('--esik', type=float, default=0.15)
    a = ap.parse_args()
    os.makedirs(os.path.join(a.cikis, 'foto'), exist_ok=True); os.makedirs(os.path.join(a.cikis, 'maske'), exist_ok=True)
    adlar, H = [], []
    for f in sorted(glob.glob(os.path.join(a.resim, '*.jpg'))):
        mp = os.path.join(a.maske, os.path.basename(f) + '.png')
        if not os.path.exists(mp): continue
        b = cv2.imread(f); m = cv2.imread(mp, 0)
        if b is None or m is None or m.shape[:2] != b.shape[:2] or (m > 0).mean() < 0.002: continue
        k = cv2.resize(b, None, fx=0.25, fy=0.25); mk = cv2.resize(m, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_NEAREST) > 0
        adlar.append(f); H.append(float((ten(k) > 0)[mk].mean()) if mk.any() else 1.0)
    uz = np.array(H)   # maske içindeki ten oranı
    kareler, atilan = [], []
    for f, u in zip(adlar, uz):
        ad = os.path.basename(f)
        if u > a.esik: atilan.append({'foto': ad, 'uzaklik': round(float(u), 3)}); continue
        shutil.copy(f, os.path.join(a.cikis, 'foto', ad))
        shutil.copy(os.path.join(a.maske, ad + '.png'), os.path.join(a.cikis, 'maske', ad + '.png'))
        kareler.append({'foto': 'foto/' + ad, 'maske': 'maske/' + ad + '.png', 'maske_ten_orani': round(float(u), 3)})
    json.dump({'sozlesme': 'parca-tarama/1', 'cihaz': 'elle çekim (uygulama dışı)', 'adet': len(kareler), 'kareler': kareler,
               'atilan_maske': atilan, 'maske_yontem': 'rembg isnet-general-use + ten çıkarma (maskele.py)'},
              open(os.path.join(a.cikis, 'bilgi.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print(len(kareler), 'kare,', len(atilan), 'atıldı:', ' '.join(f"{x['foto']}({x['uzaklik']})" for x in atilan))


if __name__ == '__main__':
    main()
