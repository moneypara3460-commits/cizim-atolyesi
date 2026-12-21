#!/usr/bin/env python3
"""RTAB-Map 0.22.1 desktop mesh bridge; local files, no network.
Use only trusted, locally captured databases with a trusted installed executable.
"""
import argparse
import json
import math
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile

MAX_DB = 4 * 1024**3
MAX_PLY = 150 * 1024**2
MAX_VERTICES = 600_000
MAX_FACES = 180_000
MARK = "comment cizim-atolyesi rtabmap-ortam/1 mm y-up dogrulanmadi"


def header_check(path):
    if not 0 < path.stat().st_size <= MAX_PLY:
        raise ValueError("PLY boyut sınırı")
    with path.open("rb") as f:
        head = f.read(65536)
    end = head.find(b"end_header\n")
    if end < 0:
        end = head.find(b"end_header\r\n")
    if end < 0:
        raise ValueError("PLY başlığı")
    lines = head[:end].decode("ascii").splitlines()
    if not lines or lines[0] != "ply":
        raise ValueError("PLY gerekli")
    fmt = [x.split() for x in lines if x.startswith("format ")]
    if len(fmt) != 1 or fmt[0][1:] not in (["binary_little_endian","1.0"], ["binary_big_endian","1.0"], ["ascii","1.0"]):
        raise ValueError("PLY biçimi")
    counts = {}
    for line in lines:
        if line.startswith("element "):
            _, name, n = line.split()
            if name not in ("vertex","face") or name in counts:
                raise ValueError("desteklenmeyen PLY elemanı")
            counts[name] = int(n)
    if not 3 <= counts.get("vertex",0) <= MAX_VERTICES or not 1 <= counts.get("face",0) <= MAX_FACES:
        raise ValueError("Yüzlü ağ gerekli; köşe/yüz sınırı aşıldı")
    return counts


def read_mesh(path):
    """Small bounded reader for PCL polygon-mesh PLY; no GPL parser dependency."""
    import numpy as np
    counts=header_check(path)
    scalar={"char":"i1","uchar":"u1","int8":"i1","uint8":"u1","short":"i2","ushort":"u2",
            "int16":"i2","uint16":"u2","int":"i4","uint":"u4","int32":"i4","uint32":"u4",
            "float":"f4","float32":"f4","double":"f8","float64":"f8"}
    with path.open("rb") as f:
        vp=[]; fp=[]; order=[]; el=None;fmt=None
        while True:
            line=f.readline(65536)
            if not line: raise ValueError("PLY header incomplete")
            parts=line.decode("ascii").split()
            if not parts: continue
            if parts[0]=="end_header": break
            if parts[0]=="format":fmt=parts[1]
            elif parts[0]=="element":el=parts[1];order.append(el)
            elif parts[0]=="property":
                if el=="vertex":vp.append(parts[1:])
                elif el=="face":fp.append(parts[1:])
        if order!=["vertex","face"] or len(vp)>32 or any(len(p)!=2 or p[0] not in scalar for p in vp):
            raise ValueError("Desteklenmeyen PCL köşe şeması")
        names=[p[1] for p in vp]
        if len(names)!=len(set(names)) or not all(x in names for x in ("x","y","z")):
            raise ValueError("XYZ şeması")
        if len(fp)!=1 or len(fp[0])!=4 or fp[0][0]!="list" or fp[0][3] not in ("vertex_indices","vertex_index"):
            raise ValueError("Desteklenmeyen yüz şeması")
        _,ct,it,_=fp[0]
        if ct not in scalar or it not in scalar or scalar[ct][0] not in "iu" or scalar[it][0] not in "iu":
            raise ValueError("Yüz indis türü")
        n,m=counts["vertex"],counts["face"]
        if fmt=="ascii":
            V=np.empty((n,3),dtype=np.float64);ix=[names.index(x) for x in ("x","y","z")]
            for i in range(n):
                row=f.readline(4096).split()
                if len(row)!=len(vp):raise ValueError("Köşe satırı")
                V[i]=[float(row[j]) for j in ix]
            F=np.empty((m,3),dtype=np.int64)
            for i in range(m):
                row=f.readline(4096).split()
                if len(row)!=4 or int(row[0])!=3:raise ValueError("Üçgen yüz gerekli")
                F[i]=[int(x) for x in row[1:]]
            if f.read().strip():raise ValueError("Beklenmeyen PLY verisi")
        else:
            endian="<" if fmt=="binary_little_endian" else ">"
            vd=np.dtype([(p[1],endian+scalar[p[0]]) for p in vp])
            fd=np.dtype([("n",endian+scalar[ct]),("i",endian+scalar[it],(3,))])
            if path.stat().st_size-f.tell()!=n*vd.itemsize+m*fd.itemsize:
                raise ValueError("PLY veri uzunluğu / üçgen şeması")
            v=np.fromfile(f,dtype=vd,count=n); rows=np.fromfile(f,dtype=fd,count=m)
            if len(v)!=n or len(rows)!=m or np.any(rows["n"]!=3):raise ValueError("Üçgen yüz gerekli")
            V=np.column_stack([v[k] for k in ("x","y","z")]).astype(np.float64)
            F=rows["i"].astype(np.int64)
    return V,F


def normalize_mesh(src, dst, up, max_faces=MAX_FACES):
    """Preserve triangles; explicitly convert metres to mm and optional Z-up to Y-up.
    Reject point-only meshes, n-gons, invalid indices/coordinates and degenerate triangles.
    No texture, no filling holes, no claim of measurement accuracy.
    """
    import numpy as np
    src,dst=Path(src),Path(dst)
    if up not in ("y","z") or not 1 <= max_faces <= MAX_FACES:
        raise ValueError("eksen/yüz sınırı")
    counts=header_check(src)
    if counts["face"]>max_faces:
        raise ValueError("Ağ cihaz bütçesini aşıyor; RTAB-Map'te daha düşük poligon seç")
    V,F=read_mesh(src)
    if len(V)!=counts["vertex"] or not np.isfinite(V).all() or np.max(np.abs(V))>10000:
        raise ValueError("Geçersiz veya aşırı büyük koordinat")
    if up=="z":
        V=V[:,[0,2,1]]*np.array([1,1,-1])
    V*=1000
    if np.any(F<0) or np.any(F>=len(V)) or np.any(F[:,0]==F[:,1]) or np.any(F[:,1]==F[:,2]) or np.any(F[:,0]==F[:,2]):
        raise ValueError("Geçersiz yüz")
    # Compact unreferenced vertices, preserving original geometry for used vertices.
    used, inv=np.unique(F,return_inverse=True)
    V=V[used];F=inv.reshape(-1,3)
    area2=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1)
    if np.any(area2<=1e-10) or not np.isfinite(area2).all():
        raise ValueError("Sıfır alanlı/geçersiz üçgen")
    # Keep a local origin to avoid Float32 loss on large world translations.
    origin=V.min(axis=0)
    local=V-origin
    v32=local.astype("<f4")
    if np.max(np.abs(v32.astype(np.float64)-local))>.05:
        raise ValueError("Sayısal aktarım hassasiyeti yetersiz")
    if np.any(np.linalg.norm(np.cross(v32[F[:,1]]-v32[F[:,0]],v32[F[:,2]]-v32[F[:,0]]),axis=1)<=1e-10):
        raise ValueError("Float32 dönüşümü üçgeni bozdu")
    header=(f"ply\nformat binary_little_endian 1.0\n{MARK}\n"
            f"element vertex {len(v32)}\nproperty float x\nproperty float y\nproperty float z\n"
            f"element face {len(F)}\nproperty list uchar int vertex_indices\nend_header\n")
    with dst.open("xb") as f:
        f.write(header.encode("ascii"))
        f.write(v32.tobytes())
        rows=np.empty(len(F),dtype=np.dtype([("n","u1"),("i","<i4",(3,))]))
        rows["n"]=3;rows["i"]=F;f.write(rows.tobytes())
    return {"sozlesme":"rtabmap-ortam/1","durum":"AG_URETILDI","birim":"mm","yukari":"y",
            "kaynak_yukari":up,"kose":len(v32),"ucgen":len(F),"boyut_mm":np.ptp(local,axis=0).tolist(),
            "dunya_konum_farki_mm":origin.tolist(),"dogruluk":"DOGRULANMADI",
            "uyari":"Ortam ağıdır, gerçek ölçüm doğrulanmadı. Kaynak koordinatları metre kabul edildi. Yerel orijin kullanıldı; renk/doku aktarılmadı."}


def export_db(db, output, exe, up, voxel=.02, max_faces=60000):
    db,output,exe=Path(db).resolve(),Path(output).resolve(),Path(exe).resolve()
    if not db.is_file() or not 0<db.stat().st_size<=MAX_DB:
        raise ValueError("Yerel DB boyut sınırı (4 GiB)")
    if any(Path(str(db)+s).exists() for s in ("-wal","-shm","-journal")):
        raise ValueError("RTAB-Map'i kapat ve kayıtlı DB'nin tam kopyasını seç")
    with db.open("rb") as f:
        if f.read(16)!=b"SQLite format 3\x00": raise ValueError("SQLite RTAB-Map DB gerekli")
    if not exe.is_file() or up not in ("y","z") or not math.isfinite(voxel) or not .01<=voxel<=.20 or not 1000<=max_faces<=MAX_FACES:
        raise ValueError("Geçersiz araç veya profil")
    output.mkdir(exist_ok=False)
    try:
        # Original DB never passed to native program. Native parser is not a sandbox.
        with tempfile.TemporaryDirectory(dir=output) as t:
            tmp=Path(t)
            shutil.copyfile(db,tmp/"source.db")
            cmd=[str(exe),"--mesh","--voxel",str(voxel),"--max_polygons",str(max_faces),
                 "--output","ortam","--output_dir",str(tmp),str(tmp/"source.db")]
            with (output/"rtabmap.log").open("wb") as log:
                subprocess.run(cmd,check=True,timeout=1800,stdout=log,stderr=subprocess.STDOUT,cwd=tmp)
            raw=tmp/"ortam_mesh.ply"
            if not raw.is_file(): raise ValueError("RTAB-Map üçgen ağı üretmedi")
            result=normalize_mesh(raw,output/"ortam-mm.ply",up,max_faces)
        result.update(voxel_m=voxel,hedef_ucgen=max_faces,ply="ortam-mm.ply",motor="RTAB-Map CLI (0.22.1 hedef)")
    except Exception as exc:
        (output/"ortam-mm.ply").unlink(missing_ok=True)
        result={"sozlesme":"rtabmap-ortam/1","durum":"BASARISIZ","sebep":str(exc),"dogruluk":"DOGRULANMADI"}
        (output/"rapor.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
        raise
    (output/"rapor.json").write_text(json.dumps(result,ensure_ascii=False,indent=2,allow_nan=False),encoding="utf-8")
    return result


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("db");p.add_argument("output")
    p.add_argument("--exe",required=True,help="Güvenilir kurulu rtabmap-export tam yolu")
    p.add_argument("--up",choices=["y","z"],required=True,help="Kaynak haritanın yukarı ekseni")
    p.add_argument("--voxel",type=float,default=.02)
    p.add_argument("--max-faces",type=int,default=60000)
    p.add_argument("--trusted-local-db",action="store_true",required=True)
    a=p.parse_args()
    print(json.dumps(export_db(a.db,a.output,a.exe,a.up,a.voxel,a.max_faces),ensure_ascii=False,indent=2))

if __name__=="__main__": main()
