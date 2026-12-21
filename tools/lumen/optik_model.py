"""LUMEN optik güven haritası. Geometriyi değiştirmez; kayıtlı 3B gözlemleri sınıflandırır."""
import io
import math
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from analiz import dogrusal, hizala

ROLLER = ('KAPALI_ONCE', 'ACIK', 'KAPALI_SONRA')
# 0: bilinmiyor, 1: güvenilir, 2: doygun, 3: parlama adayı, 4: hareket
RENK = np.array([[130,130,130],[50,210,90],[255,255,255],[255,180,20],[235,60,60]], dtype=np.uint8)


def ucluler(kareler):
    for i in range(len(kareler) - 2):
        k = kareler[i:i+3]
        if tuple(x.get('rol') for x in k) != ROLLER: continue
        a, b, c = [x.get('olcum') for x in k]
        if all(x is not None for x in (a,b,c)) and not (a == b and c in (a, a+1)): continue
        yield k


def pozlama(k, bilgi):
    p, iso = k.get('pozlama_ns'), k.get('iso')
    tahmin = False
    if p is None or iso is None:
        if not bilgi.get('pozlama_kilidi'): raise ValueError('pozlama bilgisi yok')
        p = bilgi.get('kilit_pozlama_ns') if p is None else p
        iso = bilgi.get('kilit_iso') if iso is None else iso
        tahmin = True
    if not all(isinstance(x, (float,int)) and math.isfinite(x) and x > 0 for x in (p,iso)):
        raise ValueError('geçersiz pozlama')
    return p*iso, tahmin


def sinifla(a, b, c, oran_b=1., oran_c=1.):
    """Hizalanmış 8 bit gri görüntüler; ölçülen ışık katkısı derinlik değildir."""
    A, B, C = dogrusal(a), dogrusal(b)*oran_b, dogrusal(c)*oran_c
    D = B - (A+C)/2
    hareket = np.abs(A-C)
    sigma = cv2.GaussianBlur(hareket, (0,0), 3)/1.128 + 1e-4
    guven = D/(sigma*np.sqrt(1.5))
    yerel = cv2.GaussianBlur(D, (0,0), 15)
    doygun = (a >= 250) | (b >= 250) | (c >= 250)
    parlama = (D > 4*np.maximum(yerel, 1e-3)) & (b > 200)
    m = np.zeros(a.shape, np.uint8)
    m[(guven > 3) & (D > 0.01)] = 1
    m[parlama] = 3
    m[doygun] = 2
    m[hareket >= 0.05] = 4
    return m


def yukle(z, k, denetle):
    ad = denetle(k['dosya'])
    if z.getinfo(ad).file_size > 20*1024*1024: raise ValueError('JPEG çok büyük')
    rot = k.get('dondurme', 0)
    if rot not in (0,90,180,270): raise ValueError('geçersiz yön')
    with Image.open(io.BytesIO(z.read(ad))) as im:
        if im.format != 'JPEG' or im.size != (k['genislik'],k['yukseklik']) or im.width*im.height > 20_000_000:
            raise ValueError('geçersiz JPEG')
        im = im.convert('RGB').rotate(-rot, expand=True)
        im.thumbnail((1600,1600), Image.Resampling.LANCZOS)
        return im


def hazirla(z, bilgi, cikti, kabul, denetle, en_cok):
    """Tamamlanmış üçlülerin ilk kapalı karesi doğrudan SfM girdisi olur.
    Harita o karenin kendi koordinatındadır; yanlış kamera eşlemesi yapılmaz."""
    kok = cikti / 'optik'; kok.mkdir()
    sonuc = []
    for k in ucluler(bilgi['kareler']):
        r = {'kaynak': [x['dosya'] for x in k], 'durum':'RED'}
        sonuc.append(r)
        try:
            if len(kabul) >= en_cok: raise ValueError('fotoğraf sınırı')
            # Açık kareden önce ve sonra kapalı; bilinen ters flaş durumlarını reddet.
            # Camera2 FLASH_STATE FIRED=3, PARTIAL=4; TORCH durumunda metadata eksik olabilir.
            if k[0].get('flas_durumu') in (3,4) or k[2].get('flas_durumu') in (3,4):
                raise ValueError('kapalı karede flaş işareti')
            p = [pozlama(x,bilgi) for x in k]
            r['pozlama_tahmini'] = any(x[1] for x in p)
            im = [yukle(z,x,denetle) for x in k]
            if len({x.size for x in im}) != 1: raise ValueError('kare boyutları farklı')
            a,b,c = [cv2.cvtColor(np.asarray(x),cv2.COLOR_RGB2GRAY) for x in im]
            if min(a.shape) < 64: raise ValueError('kare çok küçük')
            bh, ab = hizala(a,b); ch, ac = hizala(a,c)
            if not all(math.isfinite(x) for x in (ab,ac)) or bh is None or ch is None or ab < 0.85 or ac < 0.95:
                raise ValueError('optik hizalama yetersiz')
            m = sinifla(a,bh,ch,p[0][0]/p[1][0],p[0][0]/p[2][0])
            # ECC kenar doldurması gerçek gözlem değildir.
            e = max(2, int(0.03*min(m.shape)))
            m[:e,:]=0; m[-e:,:]=0; m[:,:e]=0; m[:,-e:]=0
            if not np.any(m==1): raise ValueError('güvenilir ışık farkı yok')
            ad = f'k{len(kabul):03d}.jpg'
            im[0].save(cikti/'resim'/ad,quality=95)
            Image.fromarray(m).save(kok/(ad+'.png'))
            Image.fromarray(RENK[m]).save(kok/(ad+'.renk.png'))
            kabul.append({'ad':ad,'kaynak':k[0]['dosya'],'boyut':list(im[0].size),'optik':True})
            r.update(durum='KABUL',ad=ad,hizalama_acik=float(ab),hizalama_kapali=float(ac),
                     sinif_oran=[float((m==i).mean()) for i in range(5)])
        except (ValueError, OSError, KeyError, cv2.error) as exc:
            r['sebep']=str(exc)
    return sonuc


def gozlem_sinifi(siniflar):
    """En az iki tutarlı optik gözlem; tek görüş veya çelişki = bilinmiyor."""
    say = np.bincount(siniflar,minlength=5)
    n = int(say[1:].sum())
    if n < 2: return 0
    i = int(np.argmax(say[1:]))+1
    return i if say[i] >= 2 and say[i] >= 0.75*n else 0


def nokta_haritasi(rec, cikti, cal, donusum):
    """Seyrek SfM noktalarına gerçek track gözlemlerinden optik sınıf aktar.
    Aynı koordinat sistemi/ölçek; yüzey ağını değiştirmez, mesh görünürlüğü iddiası yok."""
    merkez=np.asarray(donusum['merkez'],float)
    eksen=np.asarray(donusum['eksen'],float)
    olcek=float(donusum['olcek'])
    if merkez.shape!=(3,) or eksen.shape!=(3,3) or not math.isfinite(olcek) or olcek<=0: raise ValueError('geçersiz model dönüşümü')
    cache={}
    P=[]; C=[]; say=[0]*5
    for p in rec.points3D.values():
        sinif=[]; ic=dis=0
        for el in p.track.elements:
            im=rec.images[el.image_id]; ad=im.name
            if ad not in cache:
                mp=cikti/'maske'/(ad+'.png'); op=cikti/'optik'/(ad+'.png')
                cache[ad]=(cv2.imread(str(mp),0) if mp.is_file() else None,
                           cv2.imread(str(op),0) if op.is_file() else None)
            m,o=cache[ad]
            if m is None: continue
            x,y=map(lambda v:int(round(v)), im.points2D[el.point2D_idx].xy)
            if not (0<=y<m.shape[0] and 0<=x<m.shape[1]): continue
            if m[y,x]<=127: dis+=1; continue
            ic+=1
            if o is not None and o.shape==m.shape: sinif.append(int(o[y,x]))
        if ic<2 or ic<0.7*(ic+dis) or not sinif: continue
        q=(np.asarray(p.xyz)-merkez)@eksen.T*olcek
        if not np.isfinite(q).all(): continue
        i=gozlem_sinifi(sinif); say[i]+=1; P.append(q); C.append(RENK[i])
    r={'durum':'YETERSIZ_OPTIK_GOZLEM' if not sum(say[1:]) else 'OPTIK_NOKTALAR',
       'nokta':len(P),'sinif_sayilari':say,'geometri_degisti':False,
       'uyari':'Seyrek optik tanı noktalarıdır, yoğun yüzey haritası veya derinlik değildir.'}
    if P:
        yol=cal/'lumen-optik-noktalar.ply'
        arr=np.zeros(len(P),dtype=[('p','<f4',3),('c','u1',3)]); arr['p']=P; arr['c']=C
        with yol.open('wb') as out:
            out.write(f'ply\nformat binary_little_endian 1.0\ncomment optical diagnostic points, not mesh\nelement vertex {len(P)}\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n'.encode())
            out.write(arr.tobytes())
        r['ply']='hesap/lumen-optik-noktalar.ply'
    return r
