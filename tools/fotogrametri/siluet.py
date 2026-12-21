#!/usr/bin/env python3
"""Siluet kesişimi (visual hull) ile parçanın dış geometrisi.

Girdi: isle.py çalışma klasörü (resim/, maske/, sfm/0 — kamera konumları SAHNEDEN, yani desenli zeminden çözülmüş olmalı;
parça çekim boyunca hiç oynatılmamalı). Parçanın kendi yüzey deseni GEREKMEZ: yalnız her fotoğraftaki parça maskesi kullanılır.

Adımlar
  1. Zemin düzlemi: seyrek noktalara RANSAC düzlem (parça bu düzlemin üstünde durur).
  2. Ölçek: banka kartı (ISO/IEC 7810 ID-1, 85,60 × 53,98 mm). Her fotoğrafta parça maskesi dışında dörtgen konturlar aranır,
     köşeleri zemin düzlemine geri izdüşürülür; düzlemde en-boy oranı 1,586 ± %3 olan dörtgen kart sayılır. Uzun kenarın
     ortancası → mm / birim. Kart bulunamazsa --bilinen-mm (parçanın bilinen bir ölçüsü) kullanılabilir; ikisi de yoksa
     sonuç BİRİMSİZ yazılır, mm etiketlenmez.
  3. Hacim: maske ışınlarının zemine değdiği yerin çevresinde voksel ızgarası; voksel, onu gören fotoğrafların en az
     --oran'ında (varsayılan %90) parça maskesine düşüyorsa kalır (birkaç hatalı maskeye dayanıklı). İki aşama: kaba → ince.
  4. Ağ: marching cubes → PLY (mm), zemine göre yönlendirilmiş sınırlayıcı kutu.
Sınır: siluet kesişimi İÇBÜKEY yerleri (delik, oyuk, cep) göremez; bu bölgeler dolu çıkar ve rapor bunu yazar.
Kullanım: python3 -I siluet.py CALISMA_KLASORU [--bilinen-mm uzunluk=68] [--voksel 0.6]
"""
import argparse, glob, json, math, os, sys
import numpy as np
import cv2
import pycolmap

KART = (85.60, 53.98)


def duzlem_ransac(P, esik, tur=2000, rng=np.random.default_rng(0)):
    en, enn = None, -1
    for _ in range(tur):
        a, b, c = P[rng.choice(len(P), 3, replace=False)]
        n = np.cross(b - a, c - a); L = np.linalg.norm(n)
        if L < 1e-12: continue
        n /= L; d = -n @ a
        k = np.abs(P @ n + d) < esik
        if k.sum() > enn: enn, en = k.sum(), (n, d, k)
    n, d, k = en
    Q = P[k]; c0 = Q.mean(0); n = np.linalg.svd(Q - c0, full_matrices=False)[2][2]; d = -n @ c0
    return n, d, np.abs(P @ n + d) < esik


class Kamera:
    def __init__(self, rec, im):
        self.cam = rec.cameras[im.camera_id]
        T = im.cam_from_world().matrix()
        self.R, self.t = T[:, :3], T[:, 3]
        self.C = -self.R.T @ self.t
        self.w, self.h = self.cam.width, self.cam.height

    def izdusum(self, X):        # X: (N,3) → piksel (N,2), derinlik (N,)
        Y = X @ self.R.T + self.t
        z = Y[:, 2]
        uv = np.full((len(X), 2), -1.0)
        on = z > 1e-9
        if on.any():
            uv[on] = np.asarray(self.cam.img_from_cam(np.ascontiguousarray(Y[on]), False))
        return uv, z

    def isin(self, uv):          # piksel → dünya ışın yönü
        n = np.asarray(self.cam.cam_from_img(np.asarray(uv, float).reshape(-1, 2)))
        d = np.c_[n, np.ones(len(n))] @ self.R
        return d / np.linalg.norm(d, axis=1, keepdims=True)


def duzleme(k, uv, n, d):
    r = k.isin(uv)
    t = -(k.C @ n + d) / (r @ n)
    return k.C + r * t[:, None], t


def kose_incelt(q, noktalar):
    """Dörtgen köşelerini kenar piksellerine doğru oturtur: her kenara yakın (≤4 px) Canny pikselleri ile doğru uydurup
    komşu doğruları kesiştirir (çokgen yaklaşımının köşe hatası perspektifte oranı bozar)."""
    doz = []
    for i in range(4):
        a, b = q[i], q[(i + 1) % 4]; v = b - a; L = np.linalg.norm(v)
        if L < 10: return q
        u = v / L; nn = np.array([-u[1], u[0]])
        w = noktalar - a; t = w @ u; s_ = w @ nn
        k = (np.abs(s_) < 4) & (t > 0.1 * L) & (t < 0.9 * L)
        if k.sum() < 10: return q
        vx, vy, x0, y0 = cv2.fitLine(noktalar[k].astype(np.float32), cv2.DIST_HUBER, 0, 0.01, 0.01).ravel()
        doz.append((np.array([x0, y0]), np.array([vx, vy])))
    o = []
    for i in range(4):
        (p1, d1), (p2, d2) = doz[i - 1], doz[i]
        A = np.array([d1, -d2]).T
        if abs(np.linalg.det(A)) < 1e-6: return q
        t = np.linalg.solve(A, p2 - p1); o.append(p1 + t[0] * d1)
    return np.array(o)


def kart_bul(kams, resimler, maskeler, n, d):
    e1 = np.cross(n, [1, 0, 0] if abs(n[0]) < 0.9 else [0, 1, 0]); e1 /= np.linalg.norm(e1); e2 = np.cross(n, e1)
    adaylar = []; sayac = {'kose': 0, 'parca': 0, 'aci': 0, 'oran': 0}
    for k, ad in zip(kams, resimler):
        g = cv2.imread(ad, cv2.IMREAD_GRAYSCALE)
        m = maskeler[ad]
        s = 1600 / max(g.shape)
        gk = cv2.resize(g, None, fx=s, fy=s) if s < 1 else g; s = min(s, 1)
        ince = cv2.Canny(cv2.GaussianBlur(gk, (5, 5), 0), 40, 120)
        kp = np.argwhere(ince > 0)[:, ::-1].astype(float)
        kenar = cv2.dilate(ince, np.ones((3, 3), np.uint8))
        cs, _ = cv2.findContours(kenar, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
        for c in cs:
            c = cv2.convexHull(c)   # kartın üstündeki yazı / şerit konturu bölmesin: dış zarf
            A = cv2.contourArea(c)
            if A < 0.002 * gk.size or A > 0.4 * gk.size: continue
            q = cv2.approxPolyDP(c, 0.03 * cv2.arcLength(c, True), True)
            if len(q) != 4 and hasattr(cv2, 'approxPolyN'):   # kart köşeleri yuvarlak: dış zarfa tam 4 kenarlı çokgen oturt
                q = cv2.approxPolyN(c, 4, epsilon_percentage=-1.0, ensure_convex=True)
                if cv2.contourArea(q) > 1.06 * A: sayac['kose'] += 1; continue   # zarfı iyi kaplamıyor: dörtgen değil
            if len(q) != 4 or not cv2.isContourConvex(q): sayac['kose'] += 1; continue
            q = kose_incelt(q.reshape(4, 2).astype(float), kp) / s
            if m is not None:   # parçaya değen / parçanın kendi yüzü olan dörtgenler kart sayılmaz
                if 'md' not in locals() or md_ad != ad:
                    md = cv2.dilate(m, np.ones((max(3, m.shape[1] // 40),) * 2, np.uint8)); md_ad = ad
                orta = q.mean(0)
                ornek = np.vstack([q, orta, (q + np.roll(q, -1, 0)) / 2]).astype(int)
                ornek = np.clip(ornek, 0, [m.shape[1] - 1, m.shape[0] - 1])
                if (md[ornek[:, 1], ornek[:, 0]] > 0).any(): sayac['parca'] += 1; continue
            X, t = duzleme(k, q, n, d)
            if (t <= 0).any(): continue
            kenarlar = [np.linalg.norm(X[i] - X[(i + 1) % 4]) for i in range(4)]
            L = (kenarlar[0] + kenarlar[2]) / 2; S = (kenarlar[1] + kenarlar[3]) / 2
            if L < S: L, S = S, L
            ac = [abs(np.dot((X[(i + 1) % 4] - X[i]) / kenarlar[i], (X[(i + 3) % 4] - X[i]) / kenarlar[(i + 3) % 4])) for i in range(4)]
            if max(ac) > 0.15: sayac['aci'] += 1; continue          # dik açılı olmalı (eğik bakışta köşe hatası payı)
            if abs(L / S / (KART[0] / KART[1]) - 1) > 0.08: sayac['oran'] += 1; continue
            adaylar.append({'foto': os.path.basename(ad), 'uzun': L, 'kisa': S, 'merkez': X.mean(0)})
    print('kart elemeleri', sayac, 'aday', len(adaylar), file=sys.stderr)
    if len(adaylar) < 2: return None, adaylar
    M = np.array([a['merkez'] for a in adaylar]); L = np.array([a['uzun'] for a in adaylar])
    # aynı yerde (tek kart) en çok adayın toplandığı küme
    kume = [np.linalg.norm(M - M[i], axis=1) < 0.3 * L[i] for i in range(len(M))]
    k = max(kume, key=lambda x: x.sum()); med = M[k].mean(0)
    if k.sum() < 2: return None, adaylar
    olcek = KART[0] / np.median(L[k])
    return {'mm_birim': float(olcek), 'foto': int(k.sum()), 'sacilim_yuzde': float(100 * np.std(L[k]) / np.median(L[k])),
            'kisa_kenar_mm': float(np.median(np.array([a['kisa'] for a in adaylar])[k]) * olcek), 'merkez': med.tolist()}, adaylar


def oy(kams, maskeler, adlar, merkez, yaricap, n, d, N, oran, en_az_gor):
    e1 = np.cross(n, [1, 0, 0] if abs(n[0]) < 0.9 else [0, 1, 0]); e1 /= np.linalg.norm(e1); e2 = np.cross(n, e1)
    g = np.linspace(-1, 1, N) * yaricap
    a, b, c = np.meshgrid(g, g, np.linspace(0, 2 * yaricap, N), indexing='ij')
    X = merkez + a.reshape(-1, 1) * e1 + b.reshape(-1, 1) * e2 + c.reshape(-1, 1) * n
    gor = np.zeros(len(X), int); ic = np.zeros(len(X), int)
    for k, ad in zip(kams, adlar):
        m = maskeler[ad]
        uv, z = k.izdusum(X)
        x, y = np.round(uv[:, 0]).astype(int), np.round(uv[:, 1]).astype(int)
        v = (z > 0) & (x >= 0) & (y >= 0) & (x < m.shape[1]) & (y < m.shape[0])
        gor += v
        ic[v] += m[y[v], x[v]] > 0
    tut = (gor >= en_az_gor) & (ic >= oran * gor)
    return tut.reshape(N, N, N), (merkez, e1, e2, n, g, c[0, 0])


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('calisma')
    ap.add_argument('--oran', type=float, default=0.9); ap.add_argument('--ince', type=int, default=160)
    ap.add_argument('--bilinen-mm', help='kart yoksa: uzunluk=68 (parçanın en uzun ölçüsü, mm)')
    ap.add_argument('--model', help='seçilmiş kamera çözümü klasörü')
    ap.add_argument('--kart-yok', action='store_true', help='otomatik kart tahmini yapma; yalnız açık referans ölçüsü kullan')
    a = ap.parse_args()
    if not 0.5 <= a.oran <= 1 or not 32 <= a.ince <= 160: ap.error('oran 0,5–1; ince 32–160 olmalı')
    rec = pycolmap.Reconstruction(a.model or os.path.join(a.calisma, 'sfm', '0'))
    imgs = [im for im in rec.images.values() if im.has_pose]
    kams, adlar, maskeler = [], [], {}
    for im in imgs:
        ad = os.path.join(a.calisma, 'resim', im.name); mp = os.path.join(a.calisma, 'maske', im.name + '.png')
        if not os.path.exists(mp): continue
        kams.append(Kamera(rec, im)); adlar.append(ad); maskeler[ad] = cv2.imread(mp, cv2.IMREAD_GRAYSCALE)
    if len(kams) < 8 or any(m is None for m in maskeler.values()): raise ValueError('en az 8 okunabilir kayıtlı maske gerekli')
    P = np.array([p.xyz for p in rec.points3D.values()])
    if len(P) < 30 or not np.isfinite(P).all(): raise ValueError('zemin için yeterli seyrek nokta yok')
    olc = np.median(np.linalg.norm(P - np.median(P, 0), axis=1))
    n, d, ici = duzlem_ransac(P, 0.004 * olc)
    Cm = np.mean([k.C for k in kams], 0)
    if Cm @ n + d < 0: n, d = -n, -d                     # normal kameralara (yukarı) baksın
    r = {'sozlesme': 'siluet-kesisimi/1', 'foto': len(kams), 'zemin_nokta_orani': float(ici.mean())}
    kart, adaylar = (None, []) if a.kart_yok else kart_bul(kams, adlar, maskeler, n, d)
    r['kart'] = kart; r['kart_aday'] = len(adaylar)
    # parça konumu: maske tabanının (en alt piksellerin) zemine düştüğü yer, fotoğraflar üstünden ortanca
    yer = []
    for k, ad in zip(kams, adlar):
        m = maskeler[ad]; ys, xs = np.nonzero(m)
        if len(xs) < 50: continue
        X, t = duzleme(k, np.array([[xs.mean(), ys.mean()]]), n, d)
        if t[0] > 0: yer.append(X[0])
    if len(yer) < 4: raise ValueError('zemine geçerli nesne izdüşümü yetersiz')
    merkez = np.median(np.array(yer), 0); merkez = merkez - (merkez @ n + d) * n
    # kaba oyma: geniş alan, sonra dolu bölgeye daralt
    R0 = 0.25 * np.median([np.linalg.norm(k.C - merkez) for k in kams])
    en_az = max(3, int(0.3 * len(kams)))
    V, (o, e1, e2, nn, g, _) = oy(kams, maskeler, adlar, merkez, R0, n, d, 64, a.oran, en_az)
    ii = np.argwhere(V)
    if len(ii) == 0:
        raise ValueError('HACIM_BOS: maskeler ortak bir hacim oluşturmuyor')
    ad_ = (2 * R0) / 63
    lo, hi = ii.min(0), ii.max(0)
    pa = lambda i: -R0 + i * ad_
    cx, cy = (pa(lo[0]) + pa(hi[0])) / 2, (pa(lo[1]) + pa(hi[1])) / 2
    R1 = 0.6 * max(pa(hi[0]) - pa(lo[0]), pa(hi[1]) - pa(lo[1]), (hi[2] - lo[2]) * ad_) + 2 * ad_
    m1 = merkez + cx * e1 + cy * e2
    N = a.ince
    V, _ = oy(kams, maskeler, adlar, m1, R1, n, d, N, a.oran, en_az)
    if not V.any() or V.all(): raise ValueError('ince hacim boş veya bütünüyle dolu')
    vok = 2 * R1 / (N - 1)
    # zemine yapışık ilk katmanlar: zemin üstündeki gölge/maske taşmaları yerine parçanın tabanı — dokunma
    from skimage import measure
    Vp = np.pad(V, 1).astype(np.float32)
    ver, yuz, _, _ = measure.marching_cubes(Vp, 0.5)
    ver = ver - 1
    # ızgara → dünya
    X = m1 + (-R1 + ver[:, 0:1] * vok) * e1 + (-R1 + ver[:, 1:2] * vok) * e2 + (ver[:, 2:3] * vok) * n
    s = None; birim = 'birimsiz'
    if kart:
        s = kart['mm_birim']; birim = 'mm (banka kartı)'
    # boyutlar (zemin eksenlerinde, en küçük alanlı dikdörtgen)
    Q = X - m1
    h = Q @ n; ab = np.c_[Q @ e1, Q @ e2].astype(np.float32)
    (_, _), (w1, w2), _ = cv2.minAreaRect(ab)
    boy = sorted([w1, w2], reverse=True) + [float(h.max())]
    if s is None and a.bilinen_mm:
        anahtar, deger = a.bilinen_mm.split('=')
        if anahtar != 'uzunluk' or not math.isfinite(float(deger)) or float(deger) <= 0 or max(boy) <= 0: raise ValueError('geçerli uzunluk referansı gerekli')
        s = float(deger) / max(boy); birim = f'mm (bilinen ölçü: en uzun kenar = {deger} mm)'
    sk = s if s else 1.0
    r.update({'durum': 'TAMAM', 'birim': birim, 'voksel': vok * sk, 'voksel_sayisi': int(V.sum()),
              'boyut': {'uzunluk': boy[0] * sk, 'genislik': boy[1] * sk, 'yukseklik': boy[2] * sk},
              'ucgen': int(len(yuz)), 'oran_esigi': a.oran,
              'uyari': 'Siluet kesişimi dış hacimdir: delik, oyuk, cep gibi içbükey yerler DOLU çıkar. Doğruluk iddiası değildir.'})
    r['model_donusumu'] = {'merkez': m1.tolist(), 'eksen': [e1.tolist(), n.tolist(), e2.tolist()], 'olcek': float(sk)}
    Xm = (X - m1) * sk
    ply = os.path.join(a.calisma, 'parca-siluet.ply')
    with open(ply, 'wb') as f:
        f.write(f'ply\nformat binary_little_endian 1.0\ncomment Cizim Atolyesi siluet kesisimi, birim {"mm" if s else "birimsiz"}\nelement vertex {len(Xm)}\nproperty float x\nproperty float y\nproperty float z\nelement face {len(yuz)}\nproperty list uchar int vertex_indices\nend_header\n'.encode())
        # zemin eksenlerine çevir: x = e1, y = n (yukarı, uygulama Y-yukarı), z = e2
        Y = np.c_[Xm @ e1, Xm @ n, Xm @ e2].astype('<f4')
        f.write(Y.tobytes())
        F = np.zeros(len(yuz), dtype=[('n', 'u1'), ('i', '<i4', 3)]); F['n'] = 3; F['i'] = yuz[:, [0, 2, 1]]
        f.write(F.tobytes())
    r['ply'] = ply
    json.dump(r, open(os.path.join(a.calisma, 'siluet-rapor.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2, default=float)
    print(json.dumps({k: v for k, v in r.items() if k != 'kart' or True}, ensure_ascii=False, indent=2, default=float))


if __name__ == '__main__':
    main()
