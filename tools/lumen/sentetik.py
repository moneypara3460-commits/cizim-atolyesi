#!/usr/bin/env python3
# sentetik LUMEN paketi: lambertian küre + masa, ortam ışığı + kameradaki nokta ışık; küçük kayma; ölçüm üçlüleri
import json, zipfile, numpy as np, cv2
W, H, f = 640, 480, 520.0
def goruntu(isik, kayma, rng):
    u, v = np.meshgrid(np.arange(W) - W / 2 + kayma, np.arange(H) - H / 2)
    d = np.stack([u / f, v / f, np.ones_like(u, float)], -1); d /= np.linalg.norm(d, axis=-1, keepdims=True)
    C = np.array([0, 0, 0.0]); S = np.array([0, 0, 0.30]); R = 0.06
    b = d @ (C - S); c = S @ S - R * R; disk = b * b - c
    t = np.where(disk > 0, -b - np.sqrt(np.maximum(disk, 0)), np.inf)
    P = d * t[..., None]; n = (P - S) / R
    duz = 0.5 + 0.3 * np.sin(u / 17) * np.sin(v / 23)
    alb = np.where(np.isfinite(t), 0.7, 0.35 * duz)
    tt = np.where(np.isfinite(t), t, 0.45)
    nl = np.where(np.isfinite(t), np.clip(np.sum(-n * d, -1), 0, 1), 1.0)
    L = alb * (0.12 + (isik * 0.010 * nl / tt ** 2))
    g = np.clip(L, 0, 1); s = np.where(g <= 0.0031308, 12.92 * g, 1.055 * g ** (1 / 2.4) - 0.055)
    return np.clip(s * 255 + rng.normal(0, 1.5, s.shape), 0, 255).astype(np.uint8)
rng = np.random.default_rng(1); z = zipfile.ZipFile(__import__('sys').argv[1] if len(__import__('sys').argv) > 1 else 'lumen-sentetik.zip', 'w'); K = []
for o in range(3):
    for rol, isik, k in (('KAPALI_ONCE', 0, 0), ('ACIK', 1, 1.2), ('KAPALI_SONRA', 0, 2.0)):
        ad = f'kare/{len(K):05d}_{rol.lower()}.jpg'
        z.writestr(ad, cv2.imencode('.jpg', cv2.cvtColor(goruntu(isik, k + 3 * o, rng), cv2.COLOR_GRAY2BGR), [cv2.IMWRITE_JPEG_QUALITY, 92])[1].tobytes())
        K.append({'dosya': ad, 'rol': rol, 'pozlama_ns': 10000000, 'iso': 400})
z.writestr('bilgi.json', json.dumps({'sozlesme': 'lumen-scan/1', 'cihaz': 'SENTETİK', 'kareler': K})); z.close()
