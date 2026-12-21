"""OpenMVG v2.1 desktop SfM adapter for the LUMEN reconstruction pipeline.
External binaries must be installed by the operator. No shell or automatic download.
"""
import math
import os
import shutil
import subprocess
import time
from pathlib import Path
from PIL import Image

KOMUTLAR = ("SfMInit_ImageListing", "ComputeFeatures", "PairGenerator", "ComputeMatches",
            "GeometricFilter", "SfM", "openMVG2Colmap")


def satirlar(p):
    return [x for x in p.read_text(encoding="utf-8").splitlines() if not x.lstrip().startswith("#")]


def izleri_duzelt(kaynak, hedef, adlar):
    """v2.1 exporter writes original feature IDs into POINT2D_IDX and zero errors.
    Rebuild tracks from actual exported image observations; use positive IDs.
    The caller MUST recompute errors after loading the repaired text model.
    """
    kaynak, hedef = Path(kaynak), Path(hedef)
    kameralar = {}
    for l in satirlar(kaynak / "cameras.txt"):
        if not l.strip(): continue
        a = l.split()
        i = int(a[0])
        if i < 0 or i in kameralar or a[1] not in ("SIMPLE_PINHOLE", "SIMPLE_RADIAL", "FULL_OPENCV"):
            raise ValueError("desteklenmeyen veya yinelenen kamera")
        boyut = tuple(map(int, a[2:4]))
        p = list(map(float, a[4:]))
        n = {"SIMPLE_PINHOLE":3,"SIMPLE_RADIAL":4,"FULL_OPENCV":12}[a[1]]
        if len(p)!=n or min(boyut)<=0 or not all(map(math.isfinite,p)) or p[0]<=0:
            raise ValueError("geçersiz kamera parametresi")
        kameralar[i] = a
    noktalar = {}
    for l in satirlar(kaynak / "points3D.txt"):
        if not l.strip(): continue
        a = l.split(); i = int(a[0])
        if i<0 or i in noktalar or len(a)<8 or not all(math.isfinite(float(x)) for x in a[1:4]):
            raise ValueError("geçersiz 3B nokta")
        if not all(0<=int(x)<=255 for x in a[4:7]): raise ValueError("geçersiz renk")
        noktalar[i] = a[:7]
    lines = satirlar(kaynak / "images.txt")
    imgs=[]; ids=set(); names=set(); tracks={}
    k=0
    while k<len(lines):
        if not lines[k].strip(): k+=1; continue
        a=lines[k].split(); k+=1
        if len(a)!=10 or k>=len(lines): raise ValueError("geçersiz görüntü kaydı")
        obs=lines[k].split(); k+=1
        i,c=int(a[0]),int(a[8]); name=a[9]
        pose=list(map(float,a[1:8]))
        if i<0 or i in ids or c not in kameralar or name not in adlar or name in names or len(obs)%3 or not all(map(math.isfinite,pose)):
            raise ValueError("geçersiz görüntü/poz")
        if abs(sum(x*x for x in pose[:4])-1)>1e-3: raise ValueError("geçersiz kuaterniyon")
        ids.add(i); names.add(name); seen=set(); new=[]
        for j in range(0,len(obs),3):
            x,y,p=float(obs[j]),float(obs[j+1]),int(obs[j+2])
            if not all(map(math.isfinite,(x,y))): raise ValueError("geçersiz 2B nokta")
            if p!=-1 and (p not in noktalar or p in seen): raise ValueError("geçersiz nokta bağlantısı")
            if p!=-1:
                seen.add(p); tracks.setdefault(p,[]).append((i+1,j//3))
            new.append((obs[j],obs[j+1],p))
        a[0]=str(i+1);a[8]=str(c+1);imgs.append((a,new))
    keep={p for p,tr in tracks.items() if len(tr)>=2}
    if not keep or not imgs: raise ValueError("iki görüntüde gözlenen ortak nokta yok")
    hedef.mkdir(exist_ok=False)
    (hedef/"cameras.txt").write_text("\n".join(str(i+1)+" "+" ".join(a[1:]) for i,a in kameralar.items())+"\n",encoding="utf-8")
    with (hedef/"images.txt").open("w",encoding="utf-8") as f:
        for a,obs in imgs:
            f.write(" ".join(a)+"\n")
            f.write(" ".join(f"{x} {y} {p+1 if p in keep else -1}" for x,y,p in obs)+"\n")
    with (hedef/"points3D.txt").open("w",encoding="utf-8") as f:
        for p in sorted(keep):
            a=noktalar[p]
            f.write(str(p+1)+" "+" ".join(a[1:])+" 0 "+" ".join(f"{i} {j}" for i,j in tracks[p])+"\n")
    return {"kayitli":len(imgs),"nokta":len(keep)}


def sfm_openmvg(cal,resim,adlar,bin_dizin,odak_px=None):
    """Solve using explicit v2.1 binaries and import corrected COLMAP model."""
    import pycolmap
    cal,resim=Path(cal).resolve(),Path(resim).resolve()
    bin_dizin=Path(bin_dizin).resolve()
    exe={}
    for k in KOMUTLAR:
        p=bin_dizin/("openMVG_main_"+k+(".exe" if os.name=="nt" else ""))
        if not p.is_file(): raise FileNotFoundError(str(p))
        exe[k]=str(p)
    if not 12<=len(adlar)<=150 or len(set(adlar))!=len(adlar): raise ValueError("12–150 benzersiz fotoğraf gerekli")
    root=cal/"openmvg";root.mkdir(exist_ok=False)
    imgs=root/"images";imgs.mkdir()
    dims=set()
    for ad in adlar:
        if Path(ad).name!=ad or not ad.startswith("k") or not ad.endswith(".jpg") or not ad[1:-4].isdigit(): raise ValueError("geçersiz fotoğraf adı")
        with Image.open(resim/ad) as im: dims.add(im.size)
        shutil.copyfile(resim/ad,imgs/ad)
    if len(dims)!=1: raise ValueError("OpenMVG denemesi aynı boyut ve yönde fotoğraflar gerektirir")
    w,h=dims.pop()
    if odak_px is None: odak_px=1.2*max(w,h) # initial guess, refined by SfM
    if not math.isfinite(odak_px) or not .25*max(w,h)<=odak_px<=5*max(w,h): raise ValueError("geçersiz başlangıç odak uzaklığı")
    matches=root/"matches";matches.mkdir()
    out=root/"reconstruction";out.mkdir()
    exp=root/"export";exp.mkdir()
    listing=matches/"sfm_data.json";pairs=matches/"pairs.bin";put=matches/"matches.putative.bin";geo=matches/"matches.f.bin"
    model=out/"sfm_data.bin"
    adimlar=[
        ("SfMInit_ImageListing",["-i",imgs,"-o",matches,"-f",str(odak_px),"-c","3"]),
        ("ComputeFeatures",["-i",listing,"-o",matches,"-m","SIFT"]),
        ("PairGenerator",["-i",listing,"-o",pairs]),
        ("ComputeMatches",["-i",listing,"-p",pairs,"-o",put]),
        ("GeometricFilter",["-i",listing,"-m",put,"-g","f","-o",geo]),
        ("SfM",["--sfm_engine","INCREMENTAL","--input_file",listing,"--match_dir",matches,"--output_dir",out]),
        ("openMVG2Colmap",["-i",model,"-o",exp]),
    ]
    bas=time.monotonic()
    env={**os.environ,"OMP_NUM_THREADS":"2","OPENBLAS_NUM_THREADS":"2"}
    for k,args in adimlar:
        kalan=1800-(time.monotonic()-bas)
        if kalan<=0: raise TimeoutError("OpenMVG toplam süre sınırı")
        with (root/(k+".log")).open("wb") as log:
            subprocess.run([exe[k],*map(str,args)],check=True,timeout=kalan,stdout=log,stderr=subprocess.STDOUT,env=env)
    fixed=root/"colmap-fixed"
    izleri_duzelt(exp,fixed,set(adlar))
    rec=pycolmap.Reconstruction(str(fixed))
    if len(rec.points3D)<30 or rec.num_reg_images()<8: raise ValueError("OpenMVG yetersiz rekonstrüksiyon")
    for im in rec.images.values():
        cam=rec.cameras[im.camera_id]
        if (cam.width,cam.height)!=(w,h): raise ValueError("kamera ve fotoğraf boyutu uyuşmuyor")
    # Exporter's zero is NOT a measurement.
    rec.update_point_3d_errors()
    hata=float(rec.compute_mean_reprojection_error())
    if not math.isfinite(hata): raise ValueError("yeniden izdüşüm hatası hesaplanamadı")
    return rec
