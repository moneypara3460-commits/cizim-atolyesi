#!/usr/bin/env python3
"""Parça tarama paketini (parca-tarama/1 ZIP) işler: fotogrametri (pycolmap, CPU) + ChArUco ölçek + parça ölçüleri.

Kullanım: python3 -I isle.py PAKET.zip CIKTI_KLASORU [--en-buyuk 1600] [--mod otomatik|sabit|el]

Adımlar
  1. Fotoğraflar EXIF yönüne göre dikleştirilir, en uzun kenar --en-buyuk pikselle sınırlanır; maskeler fotoğraf boyutuna büyütülür.
  2. Kamera konumları: SIFT + tam eşleştirme + artımlı yeniden yapılandırma (pycolmap). Mod:
       sabit: parça masada durur → tüm görüntü (tahta dahil) kullanılır, konumlar en kararlı.
       el:    parça elde döner → yalnız parça maskesi içi kullanılır (arka plan parçayla birlikte dönmez).
       otomatik: tahta fotoğrafların çoğunda görünüyorsa sabit, değilse el.
  3. Ölçek: ChArUco köşeleri her fotoğrafta bulunur, bilinen kamera konumlarıyla üçgenlenir; köşe aralıkları bilinen kare
     kenarıyla karşılaştırılıp ölçek ve ÖLÇEK SAÇILIMI (köşe çiftleri arası tutarlılık) çıkar.
  4. Parça noktaları: gözlendiği fotoğrafların çoğunda parça maskesine düşen seyrek 3B noktalar; tahta düzlemine göre
     yönlendirilmiş sınırlayıcı kutu (mm) ve PLY.
Sonuçlar bir ölçümdür, doğruluk iddiası değildir: rapor.json yöntemi, saçılımı ve uyarıları açıkça yazar.
"""
import argparse, json, math, os, shutil, sys, zipfile
import numpy as np
import cv2
from PIL import Image, ImageOps
import pycolmap


def tahta_olustur(t):
    d = cv2.aruco.getPredefinedDictionary(getattr(cv2.aruco, t.get('sozluk', 'DICT_4X4_50')))
    b = cv2.aruco.CharucoBoard((int(t.get('kareX', 7)), int(t.get('kareY', 5))), float(t['kare_mm']), float(t.get('isaret_mm', t['kare_mm'] * 0.7)), d)
    return b, cv2.aruco.CharucoDetector(b)


def hazirla(paket, cal, en_buyuk):
    if os.path.isdir(paket):
        kok = paket
    else:
        kok = os.path.join(cal, 'paket')
        with zipfile.ZipFile(paket) as z:
            for n in z.namelist():
                if n.startswith('/') or '..' in n.split('/'):
                    raise ValueError('güvensiz ZIP yolu: ' + n)
            z.extractall(kok)
    bilgi = json.load(open(os.path.join(kok, 'bilgi.json'), encoding='utf-8'))
    resim, maske = os.path.join(cal, 'resim'), os.path.join(cal, 'maske')
    os.makedirs(resim, exist_ok=True); os.makedirs(maske, exist_ok=True)
    adlar = []
    for k in bilgi['kareler']:
        im = ImageOps.exif_transpose(Image.open(os.path.join(kok, k['foto']))).convert('RGB')
        s = min(1.0, en_buyuk / max(im.size))
        if s < 1: im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
        ad = os.path.basename(k['foto'])
        im.save(os.path.join(resim, ad), quality=95)
        mp = os.path.join(kok, k['maske'])
        if os.path.exists(mp):
            m = Image.open(mp).convert('L').resize(im.size, Image.NEAREST)
            m.save(os.path.join(maske, ad + '.png'))
        adlar.append(ad)
    return bilgi, adlar, resim, maske


def tahta_kose(adlar, resim, tahta):
    if not tahta: return {}
    b, det = tahta_olustur(tahta)
    o = {}
    for ad in adlar:
        g = cv2.imread(os.path.join(resim, ad), cv2.IMREAD_GRAYSCALE)
        cc, ci, _, _ = det.detectBoard(g)
        if ci is not None and len(ci) >= 6:
            o[ad] = (ci.reshape(-1).astype(int), cc.reshape(-1, 2).astype(np.float64))
    return o


def sfm(cal, resim, maske, adlar, maske_kullan, bos_maske_dizini, kamera_modu='tek', gevsek=False):
    db = os.path.join(cal, 'db.sqlite')
    if os.path.exists(db): os.remove(db)
    ro = pycolmap.ImageReaderOptions()
    ro.camera_model = 'OPENCV'
    if maske_kullan: ro.mask_path = maske
    eo = pycolmap.FeatureExtractionOptions()
    eo.sift.max_num_features = 8000
    pycolmap.extract_features(db, resim, image_names=adlar, camera_mode=pycolmap.CameraMode.SINGLE if kamera_modu == 'tek' else pycolmap.CameraMode.AUTO, reader_options=ro, extraction_options=eo, device=pycolmap.Device.cpu)
    mo = pycolmap.FeatureMatchingOptions(); mo.guided_matching = gevsek; mo.num_threads = 2
    pycolmap.match_exhaustive(db, matching_options=mo, device=pycolmap.Device.cpu)
    out = os.path.join(cal, 'sfm'); shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
    po = pycolmap.IncrementalPipelineOptions()
    if gevsek:   # desensiz / küçük parça: az sayıda nokta → başlangıç ve kayıt eşiklerini düşür (yanlış kayıt riski artar)
        po.min_num_matches = 12; po.min_model_size = 4
        po.mapper.init_min_num_inliers = 30; po.mapper.abs_pose_min_num_inliers = 15; po.mapper.init_min_tri_angle = 4
    recs = pycolmap.incremental_mapping(db, resim, out, options=po)
    if not recs: return None
    return max(recs.values(), key=lambda r: r.num_reg_images())


def kamera(rec, im):
    cam = rec.cameras[im.camera_id]
    P = cam.calibration_matrix() @ im.cam_from_world().matrix()
    return cam, P


def ucgenle(gozlem):
    """gozlem: [(P 3x4, xy düzeltilmiş piksel)] → DLT 3B nokta ve yeniden izdüşüm hatası"""
    A = []
    for P, (x, y) in gozlem:
        A.append(x * P[2] - P[0]); A.append(y * P[2] - P[1])
    _, _, Vt = np.linalg.svd(np.array(A))
    X = Vt[-1]; X = X[:3] / X[3]
    e = [np.linalg.norm((P @ np.append(X, 1))[:2] / (P @ np.append(X, 1))[2] - np.array(xy)) for P, xy in gozlem]
    return X, float(np.mean(e))


def olcek(rec, koseler, tahta):
    if not koseler or not tahta: return None
    ad2im = {im.name: im for im in rec.images.values() if im.has_pose}
    toplu = {}
    for ad, (ids, xy) in koseler.items():
        im = ad2im.get(ad)
        if im is None: continue
        cam, P = kamera(rec, im)
        # bozulmayı kaldır: kamera modeli piksel → normalize → K ile ideal piksel
        K = cam.calibration_matrix()
        for i, p in zip(ids, xy):
            n = cam.cam_from_img(p)
            if n is None: continue
            q = K @ np.array([n[0], n[1], 1.0])
            toplu.setdefault(int(i), []).append((P, (q[0] / q[2], q[1] / q[2])))
    X = {}
    for i, g in toplu.items():
        if len(g) >= 3:
            p, e = ucgenle(g)
            if e < 3: X[i] = p
    if len(X) < 6: return None
    b, _ = tahta_olustur(tahta)
    gercek = b.getChessboardCorners()
    oranlar = []
    ks = sorted(X)
    for a in range(len(ks)):
        for c in range(a + 1, len(ks)):
            dg = np.linalg.norm(gercek[ks[a]] - gercek[ks[c]])
            if dg < 1.5 * tahta['kare_mm']: continue
            oranlar.append(dg / np.linalg.norm(X[ks[a]] - X[ks[c]]))
    o = np.array(oranlar)
    s = float(np.median(o))
    # tahta düzlemi (ölçeklenmiş dünyada): normal ve nokta
    Y = np.array([X[k] for k in ks]) * s
    c = Y.mean(0); _, _, Vt = np.linalg.svd(Y - c); n = Vt[2]
    return {'olcek': s, 'kose': len(X), 'cift': len(o), 'sacilim_yuzde': float(100 * np.std(o) / s),
            'p95_sapma_yuzde': float(100 * np.percentile(np.abs(o / s - 1), 95)), 'duzlem_merkez': c.tolist(), 'duzlem_normal': n.tolist(),
            'duzlem_rms_mm': float(np.sqrt(np.mean(((Y - c) @ n) ** 2)))}


def parca_noktalari(rec, maske, oran=0.7):
    mcache = {}
    def m(ad):
        if ad not in mcache:
            p = os.path.join(maske, ad + '.png')
            mcache[ad] = cv2.imread(p, cv2.IMREAD_GRAYSCALE) if os.path.exists(p) else None
        return mcache[ad]
    pts, renk = [], []
    for pid, p3 in rec.points3D.items():
        ic = dis = 0
        for el in p3.track.elements:
            im = rec.images[el.image_id]
            mm = m(im.name)
            if mm is None: continue
            x, y = im.points2D[el.point2D_idx].xy
            xi, yi = int(round(x)), int(round(y))
            if 0 <= yi < mm.shape[0] and 0 <= xi < mm.shape[1]:
                if mm[yi, xi] > 127: ic += 1
                else: dis += 1
        if ic >= 2 and ic >= oran * (ic + dis):
            pts.append(p3.xyz); renk.append(p3.color)
    return np.array(pts), np.array(renk)


def kutu(P, dz=None):
    """Sağlam (%1–99) yönlendirilmiş sınırlayıcı kutu. dz verilirse (tahta normali) yükseklik o eksende, taban o düzlemde."""
    if len(P) < 20: return None
    if dz is not None:
        n = np.array(dz['duzlem_normal']); c0 = np.array(dz['duzlem_merkez'])
        h = (P - c0) @ n
        if np.median(h) < 0: n = -n; h = -h
        Q = P - np.outer(h, n)
        u = np.linalg.svd(Q - Q.mean(0))[2][0]; u -= n * (u @ n); u /= np.linalg.norm(u); v = np.cross(n, u)
        a, bb = (P - c0) @ u, (P - c0) @ v
        r = lambda z: float(np.percentile(z, 99.7) - np.percentile(z, 0.3))
        return {'uzunluk_mm': max(r(a), r(bb)), 'genislik_mm': min(r(a), r(bb)), 'yukseklik_mm': float(np.percentile(h, 99)), 'eksen': 'tahta düzlemine göre'}
    c = P.mean(0); Vt = np.linalg.svd(P - c)[2]
    q = (P - c) @ Vt.T
    d = sorted([float(np.percentile(q[:, i], 99) - np.percentile(q[:, i], 1)) for i in range(3)], reverse=True)
    return {'uzunluk_mm': d[0], 'genislik_mm': d[1], 'yukseklik_mm': d[2], 'eksen': 'temel bileşen (tahta yok)'}


def ply_yaz(yol, P, C):
    with open(yol, 'wb') as f:
        f.write(f'ply\nformat binary_little_endian 1.0\ncomment Cizim Atolyesi parca tarama seyrek nokta, mm\nelement vertex {len(P)}\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n'.encode())
        a = np.zeros(len(P), dtype=[('p', '<f4', 3), ('c', 'u1', 3)]); a['p'] = P; a['c'] = C
        f.write(a.tobytes())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('paket'); ap.add_argument('cikti')
    ap.add_argument('--en-buyuk', type=int, default=1600)
    ap.add_argument('--mod', default='otomatik', choices=['otomatik', 'sabit', 'el'])
    ap.add_argument('--kamera', default='tek', choices=['tek', 'otomatik'], help='otomatik: farklı boyuttaki fotoğraflar ayrı kamera')
    ap.add_argument('--gevsek', action='store_true', help='az noktalı parça için gevşek kayıt eşikleri')
    ap.add_argument('--yeniden', action='store_true', help='önceki kamera çözümünü kullan (yalnız ölçek / ölçü adımları)')
    ap.add_argument('--kare-mm', type=float, default=0, help='bilgi.json ölçek tahtası yoksa kare kenarı')
    a = ap.parse_args()
    os.makedirs(a.cikti, exist_ok=True)
    bilgi, adlar, resim, maske = hazirla(a.paket, a.cikti, a.en_buyuk)
    tahta = bilgi.get('olcek_tahtasi') or ({'tur': 'charuco', 'kareX': 7, 'kareY': 5, 'sozluk': 'DICT_4X4_50', 'kare_mm': a.kare_mm, 'isaret_mm': a.kare_mm * 0.7} if a.kare_mm > 0 else None)
    koseler = tahta_kose(adlar, resim, tahta)
    mod = a.mod if a.mod != 'otomatik' else ('sabit' if len(koseler) >= 0.6 * len(adlar) else 'el')
    eski = os.path.join(a.cikti, 'sfm', '0')
    if a.yeniden and os.path.isdir(eski):
        rec = pycolmap.Reconstruction(eski)
    else:
        rec = sfm(a.cikti, resim, maske, adlar, mod == 'el', None, a.kamera, a.gevsek)
    r = {'sozlesme': 'parca-tarama-isleme/1', 'cihaz': bilgi.get('cihaz'), 'foto': len(adlar), 'mod': mod, 'tahta_goruldugu_foto': len(koseler)}
    if rec is None:
        r['durum'] = 'KONUM_COZULEMEDI'
    else:
        r['kayitli_foto'] = rec.num_reg_images()
        r['seyrek_nokta'] = len(rec.points3D)
        r['yeniden_izdusum_px'] = float(rec.compute_mean_reprojection_error())
        cam = next(iter(rec.cameras.values())); r['kamera'] = {'model': str(cam.model), 'parametre': [float(x) for x in cam.params], 'boyut': [cam.width, cam.height]}
        o = olcek(rec, koseler, tahta)
        r['olcek'] = o
        P, C = parca_noktalari(rec, maske)
        r['parca_nokta'] = len(P)
        if len(P):
            s = o['olcek'] if o else 1.0
            Pm = P * s
            if o:   # parça tahtanın üstünde: tahta düzlemindeki (maske kenarına taşan) noktalar parçaya sayılmaz
                n = np.array(o['duzlem_normal']); c0 = np.array(o['duzlem_merkez'])
                h = (Pm - c0) @ n
                if np.median(h) < 0: h = -h
                k = h > 1.5
                r['tahta_duzlemi_atilan'] = int((~k).sum())
                Pm, C = Pm[k], C[k]
            r['parca_nokta'] = len(Pm)
            r['kutu'] = kutu(Pm, o)
            ply_yaz(os.path.join(a.cikti, 'parca-seyrek.ply'), Pm, C)
        r['durum'] = 'TAMAM' if o else 'OLCEKSIZ'
    r['uyari'] = 'Seyrek noktalardan ölçüm: kutu ölçüleri görülen yüzeylere dayanır; yoğun yüzey ve doğrulama ayrı adımdır. Doğruluk iddiası değildir.'
    json.dump(r, open(os.path.join(a.cikti, 'rapor.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print(json.dumps(r, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
