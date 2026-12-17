#!/usr/bin/env python3
"""Parça maskesi (sunucu tarafı): genel amaçlı nesne ayırma (rembg isnet-general-use) + el / ten çıkarma.
Telefondaki ML Kit, birbirine değen nesneleri (parça + onu tutan el) tek nesne sayar; burada ten rengi pikselleri
(YCrCb) maskeden çıkarılır, en büyük bağlı parça kalır. Ten rengine benzeyen parçalarda (ahşap, bakır) el çıkarma
parçayı da kesebilir: --ten-yok ile kapatılır.
Kullanım: python3 -I maskele.py GIRIS_KLASORU MASKE_KLASORU [--ten-yok] [--onizleme ozet.jpg]"""
import argparse, glob, os
import numpy as np
import cv2
from PIL import Image, ImageOps


def ten(bgr):
    y = cv2.cvtColor(bgr, cv2.COLOR_BGR2YCrCb)
    m = cv2.inRange(y, (40, 136, 80), (255, 175, 130))
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    m &= cv2.inRange(hsv, (0, 25, 40), (25, 200, 255)) | cv2.inRange(hsv, (165, 25, 40), (180, 200, 255))
    return cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))


def maske(oturum, im, ten_cikar=True):
    from rembg import remove
    w, h = im.size
    s = min(1.0, 1024 / max(w, h))
    k = im.resize((round(w * s), round(h * s)), Image.LANCZOS) if s < 1 else im
    m = np.array(remove(k, session=oturum, only_mask=True)) > 127
    bgr = cv2.cvtColor(np.array(k), cv2.COLOR_RGB2BGR)
    if ten_cikar:
        t = cv2.dilate(ten(bgr), np.ones((7, 7), np.uint8)) > 0
        m &= ~t
    m = cv2.morphologyEx(m.astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    if n > 1:
        en = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        m = (lab == en).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    return cv2.resize(m, (w, h), interpolation=cv2.INTER_NEAREST)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('giris'); ap.add_argument('cikis')
    ap.add_argument('--ten-yok', action='store_true'); ap.add_argument('--onizleme')
    a = ap.parse_args()
    from rembg import new_session
    o = new_session('isnet-general-use')
    os.makedirs(a.cikis, exist_ok=True)
    kucuk = []
    for f in sorted(glob.glob(os.path.join(a.giris, '*.jpg'))):
        im = ImageOps.exif_transpose(Image.open(f)).convert('RGB')
        m = maske(o, im, not a.ten_yok)
        cv2.imwrite(os.path.join(a.cikis, os.path.basename(f) + '.png'), m)
        if a.onizleme:
            b = cv2.cvtColor(np.array(im), cv2.COLOR_RGB2BGR); b[m == 0] = (b[m == 0] * 0.25).astype(np.uint8)
            kucuk.append(cv2.resize(b, (180, round(180 * b.shape[0] / b.shape[1]))))
    if a.onizleme and kucuk:
        H = max(k.shape[0] for k in kucuk)
        kucuk = [cv2.copyMakeBorder(k, 0, H - k.shape[0], 0, 0, cv2.BORDER_CONSTANT) for k in kucuk]
        satir = [np.hstack(kucuk[i:i + 10] + [np.zeros_like(kucuk[0])] * (10 - len(kucuk[i:i + 10]))) for i in range(0, len(kucuk), 10)]
        cv2.imwrite(a.onizleme, np.vstack(satir), [cv2.IMWRITE_JPEG_QUALITY, 80])


if __name__ == '__main__':
    main()
