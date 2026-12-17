"""Kalibrasyon altın sonuçları: Python prototipi (tools/kalibrasyon-v0/calibrate.py) ile aynı sentetik gözlemleri
üretir, Python sonucunu kaydeder. JS/WASM testi (tests/kalibrasyon.test.mjs) aynı gözlemlerle K, D, σ ve elemeyi
karşılaştırır. Çalıştır: python3 tools/opencv-wasm/altin_uret.py  → tests/fixtures/kalibrasyon-altin.json"""
import base64, json, os, sys, zlib
import numpy as np, cv2 as cv
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'kalibrasyon-v0'))
from calibrate import board_create, calibrate_observations, detect  # noqa: E402

B = board_create(20, 14); SIZE = (1280, 960)
K = np.array([[1000., 0, 640], [0, 1020, 480], [0, 0, 1]]); D = np.array([-.08, .02, .001, -.001, 0.])
IDS = np.arange(len(B.getChessboardCorners()), dtype=np.int32)

def gozlem(n, seed=0, noise=0.0, fronto=False):   # test_denetim.py ile aynı
    rng = np.random.default_rng(seed); out = []
    for i in range(n):
        r = np.array([0, 0, .05 * np.sin(i)]) if fronto else np.array([.32 * np.sin(i), .32 * np.cos(i), .08 * np.sin(i * 2)])
        t = np.array([-65. + 100 * np.sin(i * 1.7), -45. + 80 * np.cos(i * 1.2), 420. + 45 * np.cos(i)])
        p, _ = cv.projectPoints(B.getChessboardCorners(), r, t, K, D)
        out.append((p + rng.normal(0, noise, p.shape) if noise else p, IDS))
    return out

def kayit(ad, obs, beklenen_hata=None):
    o = {'name': ad, 'observations': [{'corners': np.asarray(c, np.float64).reshape(-1, 2).round(6).tolist(), 'ids': np.asarray(i).ravel().tolist()} for c, i in obs]}
    # Python sonucu da yuvarlanmış gözlemlerden hesaplanır (JS aynı sayıları okur)
    obs_r = [(np.array(x['corners'], np.float32), np.array(x['ids'], np.int32)) for x in o['observations']]
    try: o['python'] = calibrate_observations(B, obs_r, SIZE, 'synthetic', 'main', 'fixed')
    except ValueError as e: o['pythonError'] = str(e)
    return o

# Görüntüden uçtan uca: test_denetim.py ile aynı 16 perspektif (JS aynı H ile aynı görüntüyü çizer)
Kp = np.array([[900., 0, 640], [0, 900, 480], [0, 0, 1]]); img_b = B.generateImage((1400, 1000), marginSize=0); Hs = []; ims = []
for i in range(16):
    r = np.array([.4 * np.sin(i * 1.3), .4 * np.cos(i * 0.9), .15 * np.sin(i)]); t = np.array([-70 + 75 * np.sin(i * 2.1), -50 + 55 * np.cos(i * 1.7), 380 + 50 * np.sin(i * .7)])
    R, _ = cv.Rodrigues(r); H = Kp @ np.column_stack([R[:, 0], R[:, 1], t]) @ np.diag([.1, .1, 1]); Hs.append(H.tolist())
    ims.append(cv.warpPerspective(img_b, H, SIZE, flags=cv.INTER_AREA, borderValue=255))
obs, sz = detect(B, ims)
det = [{'corners': np.asarray(c).reshape(-1, 2).tolist(), 'ids': np.asarray(i).ravel().tolist()} for c, i in obs]

out = {
  'generator': 'tools/opencv-wasm/altin_uret.py', 'opencvPython': cv.__version__, 'numpy': np.__version__,
  'board': {'squaresX': 7, 'squaresY': 5, 'squareMm': 20, 'markerMm': 14, 'dictionary': 'DICT_4X4_50'},
  'imageSize': list(SIZE), 'trueK': K.tolist(), 'trueD': D.tolist(),
  'cases': [
    kayit('gurultusuz_20', gozlem(20)),
    kayit('gurultu_0_3_20', gozlem(20, seed=1, noise=.3)),
    kayit('gurultu_0_5_20', gozlem(20, seed=3, noise=.5)),
    kayit('kotu_kosullu_11_1', gozlem(11, seed=4, noise=.3, fronto=True) + gozlem(1, seed=5, noise=.3)),
    kayit('egik_12', gozlem(12, seed=7, noise=.3)),
    kayit('az_goruntu_11', gozlem(11, seed=8, noise=.3)),
  ],
  'render': {'boardImageSize': [1400, 1000], 'trueK': Kp.tolist(), 'homographies': Hs, 'detections': det,
             # Python'un çizdiği görüntülerin kendisi (8 bit gri, zlib, base64): JS tespiti AYNI pikseller üzerinde sınanır.
             # (warpPerspective INTER_AREA çıktısı OpenCV sürümleri arasında ±4 gri düzeyi farklı; bu, köşelerde ~0,1 px fark yapar.)
             'imagesZlibB64': [base64.b64encode(zlib.compress(im.tobytes(), 9)).decode() for im in ims],
             'python': calibrate_observations(B, obs, sz, 'render', 'pinhole', 'fixed')},
}
p = os.path.join(ROOT, 'tests', 'fixtures', 'kalibrasyon-altin.json')
with open(p, 'w') as f: json.dump(out, f, separators=(',', ':'))
print(p, os.path.getsize(p), 'bayt;', [(c['name'], c.get('python', {}).get('screeningPassed', c.get('pythonError'))) for c in out['cases']])
