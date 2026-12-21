#!/usr/bin/env python3
"""Opt-in build-only MobileSAM asset fetch. Exact sizes and SHA-256; no runtime network."""
import hashlib
import pathlib
import sys
import urllib.request
import tempfile
import shutil

MODELS = {
    "mobile-sam-encoder.onnx": (27982937, "bee5fb7c94907c8c43677502d4511cd64c58bd9d18038e1735e45f2cf17f4792"),
    "mobile-sam-decoder.onnx": (16462477, "20b226be3b52997e60f321bc6f84f415aefa4ef2904dbf0d5e41973db154a6b9"),
}
BASE = "https://huggingface.co/comet3d/mobile-sam-onnx/resolve/main/"
def main():
    dst = pathlib.Path(sys.argv[1])
    with tempfile.TemporaryDirectory() as d:
        tmp = pathlib.Path(d)
        for name, (size, sha) in MODELS.items():
            with urllib.request.urlopen(BASE + name, timeout=60) as r, (tmp/name).open("wb") as f:
                h = hashlib.sha256(); n = 0
                while chunk := r.read(1024*1024):
                    n += len(chunk)
                    if n > size: raise ValueError("model too large")
                    h.update(chunk); f.write(chunk)
                if n != size or h.hexdigest() != sha: raise ValueError("model integrity")
            print("verified", name, n)
        dst.mkdir(parents=True, exist_ok=True)
        for name in MODELS: shutil.copyfile(tmp/name,dst/name)
if __name__ == "__main__": main()
