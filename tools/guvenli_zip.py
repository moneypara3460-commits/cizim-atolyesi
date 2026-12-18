"""Telefondan gelen tarama paketleri (ZIP ya da klasör) için güvenli okuma — yalnız standart kütüphane.

Saldırılar: ZIP içinde ../ ya da mutlak yol (dışarı yazma), bilgi.json'daki dosya adıyla klasör dışından okuma,
ZIP bombası (küçük dosya açılınca gigabaytlar), çok sayıda üye. Hepsi açık bir hatayla reddedilir.
"""
import os
import zipfile

EN_COK_UYE = 20000                 # paket başına en çok dosya
EN_COK_ACIK = 4 * 1024 ** 3        # açılmış toplam en çok 4 GB
EN_COK_ORAN = 200                  # tek üyenin sıkıştırma oranı (gerçek JPEG/JSON ~1–20)


class GuvensizPaket(ValueError):
    pass


def ad_denetle(ad):
    """Paket içi göreli ad: mutlak yol, sürücü harfi, '..' ve ters bölü yasak."""
    if not isinstance(ad, str) or not ad or '\x00' in ad:
        raise GuvensizPaket('geçersiz dosya adı')
    n = ad.replace('\\', '/')
    if n.startswith('/') or (len(n) > 1 and n[1] == ':') or '..' in n.split('/'):
        raise GuvensizPaket('güvensiz yol: ' + ad[:80])
    return n


def yol(kok, ad):
    """Klasör paketinde adı kökün içinde kalan gerçek yola çevirir (bağlantılarla dışarı kaçış da engellenir)."""
    n = ad_denetle(ad)
    k = os.path.realpath(kok)
    p = os.path.realpath(os.path.join(k, n))
    if os.path.commonpath([k, p]) != k:
        raise GuvensizPaket('klasör dışına çıkan yol: ' + ad[:80])
    return p


def zip_denetle(z):
    """ZipFile üyelerini açmadan denetler: adlar, sayı, toplam boyut ve sıkıştırma oranı."""
    uyeler = z.infolist()
    if len(uyeler) > EN_COK_UYE:
        raise GuvensizPaket('çok fazla dosya: %d' % len(uyeler))
    top = 0
    for u in uyeler:
        ad_denetle(u.filename)
        top += u.file_size
        if u.file_size > 64 * 1024 and u.compress_size and u.file_size / u.compress_size > EN_COK_ORAN:
            raise GuvensizPaket('aşırı sıkıştırılmış üye (ZIP bombası?): ' + u.filename[:80])
    if top > EN_COK_ACIK:
        raise GuvensizPaket('açılmış boyut çok büyük: %d bayt' % top)
    return z


def ac(paket):
    """ZIP'i denetleyip açar; okuma işlevi döndürür: oku(ad) → bayt."""
    z = zip_denetle(zipfile.ZipFile(paket))
    return lambda ad: z.read(ad_denetle(ad))


def cikar(paket, hedef):
    """ZIP'i denetleyip hedef klasöre çıkarır."""
    with zipfile.ZipFile(paket) as z:
        zip_denetle(z)
        z.extractall(hedef)
