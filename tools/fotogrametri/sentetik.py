#!/usr/bin/env python3
"""Sentetik parça tarama paketi (parca-tarama/1) üretir: ChArUco tahtası (7×5, kare 30 mm) üstünde desenli kutu
(70 × 45 × 30 mm) ve yanında maskelenmesi gereken ikinci bir nesne ("tornavida"). Işın izleme ile 1600×1200 fotoğraflar,
telefondaki gibi düşük çözünürlüklü (360×480 değil, dik 480×360) parça maskeleri. isle.py'nin ölçek ve ölçü hattını
bilinen bir cisimle denemek içindir; sonuç fiziksel tarama hassasiyeti DEĞİLDİR (gerçek kamera, ışık, yansıma yok).
Kullanım: python3 -I sentetik.py CIKTI.zip [--adet 36] [--gurultu 3]"""
import argparse, io, json, math, zipfile
import numpy as np
import cv2

KUTU = np.array([[-35, -22.5, 0], [35, 22.5, 30]], float)
TORNAVIDA = np.array([[75, -8, 0], [125, 8, 14]], float)
KARE = 30.0
KART_M = (-20.0, -85.0)   # kart merkezi (mm), sahne=kart


def doku(seed, n=512):
    r = np.random.default_rng(seed)
    a = r.random((n, n)).astype(np.float32)
    a = cv2.GaussianBlur(a, (0, 0), 0.7) * 0.9 + cv2.GaussianBlur(r.random((n, n)).astype(np.float32), (0, 0), 4) * 0.6
    a = (a - a.min()) / (a.max() - a.min())
    return (40 + 190 * a).astype(np.uint8)


def kutu_kes(o, d, B):
    with np.errstate(divide='ignore', invalid='ignore'):
        t1 = (B[0] - o) / d; t2 = (B[1] - o) / d
    tmin = np.nanmax(np.minimum(t1, t2), axis=1); tmax = np.nanmin(np.maximum(t1, t2), axis=1)
    ok = (tmax >= tmin) & (tmax > 0)
    return np.where(ok, tmin, np.inf)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('cikti'); ap.add_argument('--adet', type=int, default=36); ap.add_argument('--gurultu', type=float, default=3)
    ap.add_argument('--sahne', default='tahta', choices=['tahta', 'kart'], help='kart: tahta yok, yanında banka kartı (85,60 × 53,98 mm), kutu DESENSİZ (tek renk)')
    a = ap.parse_args()
    W, H, f = 1600, 1200, 1300.0
    sozluk = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
    tahta = cv2.aruco.CharucoBoard((7, 5), KARE, KARE * 0.7, sozluk)
    PXMM = 8
    timg = tahta.generateImage((int(7 * KARE * PXMM), int(5 * KARE * PXMM)), marginSize=0)
    masa, dk, dt = doku(1, 1024), doku(2), doku(3)
    rng = np.random.default_rng(7)
    z = zipfile.ZipFile(a.cikti, 'w', zipfile.ZIP_STORED)
    kareler = []
    u, v = np.meshgrid(np.arange(W) + 0.5, np.arange(H) + 0.5)
    for i in range(a.adet):
        az = 2 * math.pi * i / a.adet + 0.3 * math.sin(i)
        el = math.radians([38, 52, 66][i % 3] if a.sahne == 'tahta' else [10, 24, 42, 68][i % 4])
        R0 = 380
        c = np.array([R0 * math.cos(el) * math.cos(az), R0 * math.cos(el) * math.sin(az), R0 * math.sin(el)])
        hedef = np.array([0, 0, 12.0]) if a.sahne == 'tahta' else np.array([-5, -25, 10.0])
        zf = hedef - c; zf /= np.linalg.norm(zf)
        xr = np.cross(zf, [0, 0, 1.0]); xr /= np.linalg.norm(xr); yd = np.cross(zf, xr)
        Rcw = np.stack([xr, yd, zf], 1)               # kamera → dünya (sütunlar)
        d = np.stack([(u - W / 2) / f, (v - H / 2) / f, np.ones_like(u)], -1).reshape(-1, 3) @ Rcw.T
        o = np.broadcast_to(c, d.shape)
        tp = np.where(d[:, 2] < 0, -c[2] / d[:, 2], np.inf)
        tk = kutu_kes(o, d, KUTU); tt = kutu_kes(o, d, TORNAVIDA)
        t = np.minimum(np.minimum(tp, tk), tt)
        P = o + d * t[:, None]
        img = np.full(len(t), 30, np.float32)
        # masa / tahta
        m = (t == tp) & np.isfinite(tp)
        x, y = P[m, 0], P[m, 1]
        tah = (np.abs(x) < 3.5 * KARE) & (np.abs(y) < 2.5 * KARE) if a.sahne == 'tahta' else np.zeros(len(x), bool)
        val = masa[(np.floor(y * 2).astype(int)) % 1024, (np.floor(x * 2).astype(int)) % 1024].astype(np.float32) * 0.7 + 50
        tx = ((x + 3.5 * KARE) * PXMM).astype(int).clip(0, timg.shape[1] - 1); ty = ((2.5 * KARE - y) * PXMM).astype(int).clip(0, timg.shape[0] - 1)
        val[tah] = timg[ty[tah], tx[tah]].astype(np.float32) * 0.85 + 20
        if a.sahne == 'kart':   # banka kartı: masada, 25° döndürülmüş; gövde açık gri, kenarı koyu çerçeve, üstünde koyu şerit
            ca, sa = math.cos(math.radians(25)), math.sin(math.radians(25))
            u2, v2 = (x - KART_M[0]) * ca + (y - KART_M[1]) * sa, -(x - KART_M[0]) * sa + (y - KART_M[1]) * ca
            kk = (np.abs(u2) < 42.8) & (np.abs(v2) < 26.99)
            kv = np.full(kk.sum(), 235.0)
            kv[np.abs(v2[kk] - 12) < 5] = 60
            val[~kk] = val[~kk] * 0.7          # masa biraz koyu (ahşap gibi), kart açık renk
            val[kk] = kv
        img[m] = val
        # kutular: yüz normaline göre doku ve gölgeleme
        for B, tex, tsel in ((KUTU, dk, tk), (TORNAVIDA, dt, tt)):
            mk = (t == tsel) & np.isfinite(tsel)
            Q = P[mk]; n = np.zeros_like(Q)
            e = 1e-3
            for ax in range(3):
                n[np.abs(Q[:, ax] - B[0, ax]) < e, ax] = -1; n[np.abs(Q[:, ax] - B[1, ax]) < e, ax] = 1
            aci = np.abs(n @ np.array([0.3, -0.4, 0.86]))
            ax2 = np.argmax(np.abs(n), 1)
            s1 = np.where(ax2 == 0, Q[:, 1], Q[:, 0]); s2 = np.where(ax2 == 2, Q[:, 1], Q[:, 2])
            g = tex[(np.floor(s2 * 1.5).astype(int)) % 512, (np.floor(s1 * 1.5).astype(int)) % 512].astype(np.float32)
            img[mk] = (g if not (a.sahne == 'kart' and B is KUTU) else 175.0) * (0.55 + 0.45 * aci)
        img = img.reshape(H, W) + rng.normal(0, a.gurultu, (H, W))
        rgb = cv2.cvtColor(np.clip(img, 0, 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)
        ok, jpg = cv2.imencode('.jpg', rgb, [cv2.IMWRITE_JPEG_QUALITY, 92])
        maske = ((t == tk) & np.isfinite(tk)).reshape(H, W).astype(np.uint8) * 255
        if a.sahne == 'tahta':   # telefondaki gibi: düşük çözünürlük, genişletilmiş
            maske = cv2.dilate(cv2.resize(maske, (480, 360), interpolation=cv2.INTER_NEAREST), np.ones((9, 9), np.uint8))
        ok2, png = cv2.imencode('.png', maske)
        ad = f'k{i:03d}'
        z.writestr(f'foto/{ad}.jpg', jpg.tobytes()); z.writestr(f'maske/{ad}.png', png.tobytes())
        kareler.append({'foto': f'foto/{ad}.jpg', 'maske': f'maske/{ad}.png'})
    bilgi = {'sozlesme': 'parca-tarama/1', 'cihaz': 'SENTETİK', 'adet': a.adet, 'kareler': kareler,
             **({'olcek_tahtasi': {'tur': 'charuco', 'kareX': 7, 'kareY': 5, 'sozluk': 'DICT_4X4_50', 'kare_mm': KARE, 'isaret_mm': KARE * 0.7}} if a.sahne == 'tahta' else {'olcek_nesnesi': 'banka kartı ISO/IEC 7810 ID-1'}),
             'gercek': {'kutu_mm': [70, 45, 30], 'not': 'sentetik: bilinen cisim'}}
    z.writestr('bilgi.json', json.dumps(bilgi, ensure_ascii=False, indent=2)); z.close()


if __name__ == '__main__':
    main()
