"""Claude bağımsız denetim testleri (17 Aralık 2026). Çalıştır: tools/kalibrasyon-v0 içinde `python -m unittest -v`.
Sentetik veriyle algoritma ve eleme davranışını sınar; fiziksel doğruluk kanıtı değildir."""
import unittest, math
import cv2 as cv
import numpy as np
from calibrate import board_create, calibrate_observations, detect

B = board_create(20, 14); SIZE = (1280, 960)
K = np.array([[1000., 0, 640], [0, 1020, 480], [0, 0, 1]]); D = np.array([-.08, .02, .001, -.001, 0.])
IDS = np.arange(len(B.getChessboardCorners()), dtype=np.int32)

def gozlem(n, seed=0, noise=0.0, fronto=False):
    rng = np.random.default_rng(seed); out = []
    for i in range(n):
        r = np.array([0, 0, .05 * np.sin(i)]) if fronto else np.array([.32 * np.sin(i), .32 * np.cos(i), .08 * np.sin(i * 2)])
        t = np.array([-65. + 100 * np.sin(i * 1.7), -45. + 80 * np.cos(i * 1.2), 420. + 45 * np.cos(i)])
        p, _ = cv.projectPoints(B.getChessboardCorners(), r, t, K, D)
        out.append((p + rng.normal(0, noise, p.shape) if noise else p, IDS))
    return out

def cal(o): return calibrate_observations(B, o, SIZE, 'synthetic', 'main', 'fixed')

class Denetim(unittest.TestCase):
    def test_gurultu_0_3px(self):
        r = cal(gozlem(20, seed=1, noise=.3)); k = np.array(r['cameraMatrix'])
        self.assertLess(abs(k[0, 0] - 1000) / 1000, .01); self.assertLess(abs(k[0, 2] - 640), 10); self.assertTrue(r['screeningPassed'], r['screeningReasons'])
    def test_kotu_kosullu_set_elenir(self):
        # 11 eğimsiz + 1 eğik: eski kuralla geçiyordu (fx %10 yanlış)
        r = cal(gozlem(11, seed=4, noise=.3, fronto=True) + gozlem(1, seed=5, noise=.3))
        self.assertFalse(r['screeningPassed']); self.assertIn('FOCAL_UNCERTAINTY_ABOVE_2_PERCENT', r['screeningReasons'])
    def test_belirsizlik_ve_tahta_ciktida(self):
        r = cal(gozlem(20, seed=6, noise=.3))
        self.assertEqual(set(r['intrinsicsStd']), {'fx', 'fy', 'cx', 'cy', 'k1', 'k2', 'p1', 'p2', 'k3'})
        self.assertTrue(all(v >= 0 and math.isfinite(v) for v in r['intrinsicsStd'].values()))
        self.assertEqual(r['board'], {'type': 'charuco', 'squaresX': 7, 'squaresY': 5, 'squareMm': 20.0, 'markerMm': 14.0, 'dictionary': 'DICT_4X4_50'})
    def test_ayrilmis_goruntulerde_hata_tutarli(self):
        o = gozlem(20, seed=2, noise=.3); r = cal(o[:15]); Kc = np.array(r['cameraMatrix']); Dc = np.array(r['distortion'])
        for p, i in o[15:]:
            obj, img = B.matchImagePoints(np.asarray(p, np.float32).reshape(-1, 1, 2), i.reshape(-1, 1))
            _, rv, tv = cv.solvePnP(obj, img, Kc, Dc); pr, _ = cv.projectPoints(obj, rv, tv, Kc, Dc)
            self.assertLess(float(np.sqrt(np.mean(np.sum((pr.reshape(-1, 2) - img.reshape(-1, 2)) ** 2, axis=1)))), .6)
    def test_goruntuden_uctan_uca(self):
        # perspektifle çizilmiş 16 görüntü (iğne deliği, bozulmasız) → detect → calibrate
        Kp = np.array([[900., 0, 640], [0, 900, 480], [0, 0, 1]]); img_b = B.generateImage((1400, 1000), marginSize=0); ims = []
        for i in range(16):
            r = np.array([.4 * np.sin(i * 1.3), .4 * np.cos(i * 0.9), .15 * np.sin(i)]); t = np.array([-70 + 75 * np.sin(i * 2.1), -50 + 55 * np.cos(i * 1.7), 380 + 50 * np.sin(i * .7)])
            R, _ = cv.Rodrigues(r); H = Kp @ np.column_stack([R[:, 0], R[:, 1], t]) @ np.diag([.1, .1, 1])
            ims.append(cv.warpPerspective(img_b, H, SIZE, flags=cv.INTER_AREA, borderValue=255))
        obs, sz = detect(B, ims); self.assertEqual(len(obs), 16)
        r = calibrate_observations(B, obs, sz, 'render', 'pinhole', 'fixed'); k = np.array(r['cameraMatrix'])
        self.assertLess(abs(k[0, 0] - 900) / 900, .02); self.assertLess(abs(k[0, 2] - 640), 10); self.assertLess(abs(k[1, 2] - 480), 10)

if __name__ == '__main__': unittest.main(verbosity=2)
