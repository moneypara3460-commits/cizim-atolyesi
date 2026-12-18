#!/usr/bin/env python3
"""LUMEN SCAN 2. aşama — optik fark analizi (lumen-scan/1 paketi).

Her ölçüm üçlüsü (KAPALI_ONCE → ACIK → KAPALI_SONRA, dosya sırasıyla ardışık) için:
  1. Hizalama: açık ve sonraki kapalı kare, önceki kapalıya ECC (homografi) ile oturtulur (ECC parlaklık farkına dayanıklı).
  2. Doğrusallaştırma: JPEG sRGB → yaklaşık doğrusal ışık (ters gama). Gerçek ham (RAW) veri değildir: yaklaşıktır.
  3. Pozlama düzeltmesi: kareler arasında pozlama × ISO farklıysa oranla ölçeklenir (pozlama kilitliyse 1).
  4. D = I_açık − (I_kapalı_önce + I_kapalı_sonra) / 2   (flaşın kattığı ışık)
  5. Haritalar: doygun (açık karede ≥ 0,98), hareket (iki kapalı kare farkı), gürültü σ (iki kapalı kare farkından),
     güvenilirlik = D / σ; parlama adayı (D, komşuluğunun çok üstünde ve açık kare çok parlak).
D doğrudan derinlik DEĞİLDİR: yüzey yansıtıcılığı, ışık yönü ve uzaklığın çarpımıdır (normal tahmini ayrı adım).
Çıktı: CIKTI/olcumNN_fark.png, _guven.png, _maske.png ve ozet.json.
Kullanım: python3 -I analiz.py PAKET.zip|KLASOR CIKTI
"""
import json, os, sys, zipfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import guvenli_zip as GZ  # noqa: E402
import numpy as np
import cv2


def dogrusal(g):
    x = g.astype(np.float32) / 255.0
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def hizala(sabit, hareketli, olcek=0.25):
    a = cv2.resize(sabit, None, fx=olcek, fy=olcek).astype(np.float32)
    b = cv2.resize(hareketli, None, fx=olcek, fy=olcek).astype(np.float32)
    W = np.eye(3, dtype=np.float32)
    try:
        cc, W = cv2.findTransformECC(a, b, W, cv2.MOTION_HOMOGRAPHY, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 100, 1e-5), None, 5)
    except cv2.error:
        return None, 0.0
    S = np.diag([olcek, olcek, 1]).astype(np.float32)
    Wt = np.linalg.inv(S) @ W @ S
    h, w = sabit.shape[:2]
    return cv2.warpPerspective(hareketli, Wt, (w, h), flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE), float(cc)


def isi(x, en):
    v = np.clip(x / max(en, 1e-9), 0, 1)
    return cv2.applyColorMap((v * 255).astype(np.uint8), cv2.COLORMAP_INFERNO)


def main():
    kaynak, cikti = sys.argv[1], sys.argv[2]
    os.makedirs(cikti, exist_ok=True)
    # paket telefondan gelir: adlar ve boyutlar denetlenir (klasör dışı okuma, ZIP bombası)
    if os.path.isdir(kaynak): oku = lambda n: open(GZ.yol(kaynak, n), 'rb').read()
    else: oku = GZ.ac(kaynak)
    b = json.loads(oku('bilgi.json'))
    K = b['kareler']
    uclu = [(K[i], K[i + 1], K[i + 2]) for i in range(len(K) - 2)
            if (K[i]['rol'], K[i + 1]['rol'], K[i + 2]['rol']) == ('KAPALI_ONCE', 'ACIK', 'KAPALI_SONRA')]
    ozet = {'sozlesme': 'lumen-analiz/1', 'cihaz': b.get('cihaz'), 'olcum': len(uclu), 'sonuc': [],
            'uyari': 'D (flaş katkısı) derinlik değildir; JPEG doğrusal değildir (ters gama yaklaşıktır).'}
    for no, (o1, ac, o2) in enumerate(uclu):
        yuk = lambda k: cv2.imdecode(np.frombuffer(oku(k['dosya']), np.uint8), cv2.IMREAD_GRAYSCALE)
        g1, ga, g2 = yuk(o1), yuk(ac), yuk(o2)
        ga_h, cc_a = hizala(g1, ga); g2_h, cc_2 = hizala(g1, g2)
        r = {'no': no, 'dosya': [o1['dosya'], ac['dosya'], o2['dosya']], 'hizalama_acik': cc_a, 'hizalama_kapali': cc_2}
        if ga_h is None or g2_h is None or cc_2 < 0.95:
            r['durum'] = 'HIZALANAMADI'; ozet['sonuc'].append(r); continue
        poz = lambda k: (k.get('pozlama_ns') or 1) * (k.get('iso') or 1)
        L1, La, L2 = dogrusal(g1), dogrusal(ga_h) * poz(o1) / poz(ac), dogrusal(g2_h) * poz(o1) / poz(o2)
        off = (L1 + L2) / 2
        D = La - off
        hareket = np.abs(L1 - L2)
        sig = cv2.GaussianBlur(hareket, (0, 0), 3) / 1.128 + 1e-4       # iki karenin farkından gürültü (|N1−N2| ort. ≈ 1,128 σ)
        guven = D / (sig * np.sqrt(1.5))
        doygun = ga_h >= 250
        yerel = cv2.GaussianBlur(D, (0, 0), 15)
        parlama = (D > 4 * np.maximum(yerel, 1e-3)) & (ga_h > 200)
        gecerli = (~doygun) & (hareket < 0.05) & (guven > 3)
        r.update({'durum': 'TAMAM', 'D_ortanca_merkez': float(np.median(D[D.shape[0] // 4:3 * D.shape[0] // 4, D.shape[1] // 4:3 * D.shape[1] // 4])),
                  'guvenilir_oran': float(gecerli.mean()), 'doygun_oran': float(doygun.mean()), 'parlama_oran': float(parlama.mean()),
                  'hareket_oran': float((hareket >= 0.05).mean())})
        en = np.percentile(D[gecerli], 99) if gecerli.any() else max(D.max(), 1e-3)
        cv2.imwrite(os.path.join(cikti, f'olcum{no:02d}_fark.png'), isi(np.maximum(D, 0), en))
        cv2.imwrite(os.path.join(cikti, f'olcum{no:02d}_guven.png'), isi(np.clip(guven, 0, 20), 20))
        m = np.zeros(g1.shape + (3,), np.uint8); m[gecerli] = (60, 200, 60); m[doygun] = (255, 255, 255); m[parlama] = (0, 200, 255); m[hareket >= 0.05] = (40, 40, 220)
        cv2.imwrite(os.path.join(cikti, f'olcum{no:02d}_maske.png'), m)
        ozet['sonuc'].append(r)
    json.dump(ozet, open(os.path.join(cikti, 'ozet.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print(json.dumps({k: v for k, v in ozet.items() if k != 'sonuc'}, ensure_ascii=False), '\n', json.dumps(ozet['sonuc'][:3], ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
