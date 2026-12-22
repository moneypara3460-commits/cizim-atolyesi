#!/usr/bin/env python3
"""Optional build assets. No user image, no runtime network. Run from repo root."""
import hashlib
import json
import pathlib
import shutil
import subprocess
import tarfile
import tempfile
import urllib.request

SIZE=27258801
SHA="fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d"
URL="https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model_quantized.onnx"
VERSION="1.23.2"
FILES=("dist/ort.wasm.min.mjs","dist/ort-wasm-simd-threaded.mjs","dist/ort-wasm-simd-threaded.wasm")
# npm paketinde ayrı lisans dosyası yok (package.json: MIT); lisans metni burada yazılır.
ORT_MIT="""MIT License

Copyright (c) Microsoft Corporation

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
"""
def main():
    dest=pathlib.Path("vendor/depth-anything")
    dest.mkdir(parents=True,exist_ok=True)
    (dest/"manifest.json").unlink(missing_ok=True)
    with tempfile.TemporaryDirectory() as td:
        tmp=pathlib.Path(td)
        p=subprocess.run(["npm","pack","--ignore-scripts","--json","--fetch-retries=3","--registry=https://registry.npmjs.org","onnxruntime-web@"+VERSION],cwd=tmp,capture_output=True,text=True,timeout=300)
        if p.returncode: raise RuntimeError("npm pack failed: "+p.stderr[-4000:])
        info=json.loads(p.stdout)[0]
        if info["version"]!=VERSION or info["name"]!="onnxruntime-web":raise ValueError("runtime version")
        with tarfile.open(tmp/info["filename"],"r:gz") as t:
            for name in FILES:
                m=t.getmember("package/"+name)
                if not m.isfile() or not 0<m.size<100*1024*1024:raise ValueError(name)
                with t.extractfile(m) as src,(tmp/pathlib.Path(name).name).open("wb") as out:shutil.copyfileobj(src,out)
        h=hashlib.sha256();n=0
        with urllib.request.urlopen(URL,timeout=60) as r,(tmp/"model_quantized.onnx").open("wb") as f:
            while chunk:=r.read(1024*1024):
                n+=len(chunk)
                if n>SIZE:raise ValueError("model too large")
                h.update(chunk);f.write(chunk)
        if n!=SIZE or h.hexdigest()!=SHA:raise ValueError("model SHA256")
        for name in FILES:shutil.copyfile(tmp/pathlib.Path(name).name,dest/pathlib.Path(name).name)
        (dest/"LICENSE").write_text(ORT_MIT,encoding="utf-8")
        shutil.copyfile(tmp/"model_quantized.onnx",dest/"model_quantized.onnx")
        (dest/"manifest.json").write_text(json.dumps({"contract":"depth-anything-local/1","ort":VERSION,"sha256":SHA}),encoding="utf-8")
        flag=pathlib.Path("scan/depth-local-paket.js")
        flag.write_text(flag.read_text(encoding="utf-8").replace("DERINLIK_PAKETI = false","DERINLIK_PAKETI = true"),encoding="utf-8")
        print("Verified model and npm version; optional local assets prepared.")
if __name__=="__main__":main()
