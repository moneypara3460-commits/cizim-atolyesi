#!/usr/bin/env bash
# OpenCV.js (WebAssembly) — kalibrasyon için daraltılmış özel derleme.
# Çıktı: vendor/opencv/opencv.js + vendor/opencv/opencv_js.wasm
# Gereken: git, python3, cmake, make. Emscripten (emsdk) bu betik tarafından kurulur.
# Kullanım: tools/opencv-wasm/derle.sh [çalışma-klasörü]   (varsayılan: /tmp/opencv-wasm)
set -euo pipefail
OPENCV_TAG=4.14.0
EMSDK_VER=${EMSDK_VER:-7.0.5}
SIMD=${SIMD:-}          # SIMD=1 ile -msimd128 (bkz. README: bu sürümlerde kalibrasyonda NaN üretiyor)
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../.." && pwd)
W=${1:-/tmp/opencv-wasm}; mkdir -p "$W"; cd "$W"
[ -d emsdk ] || git clone --depth 1 https://github.com/emscripten-core/emsdk.git
(cd emsdk && ./emsdk install "$EMSDK_VER" && ./emsdk activate "$EMSDK_VER")
# shellcheck disable=SC1091
source emsdk/emsdk_env.sh
[ -d opencv ] || { git clone --depth 1 -b "$OPENCV_TAG" https://github.com/opencv/opencv.git && (cd opencv && git apply "$HERE/opencv-4.14.0-emscripten7.patch"); }
python3 opencv/platforms/js/build_js.py build --build_wasm --disable_single_file ${SIMD:+--simd} \
  --config "$HERE/opencv_js.kalibrasyon.config.py" \
  --build_flags="-Os -sDYNAMIC_EXECUTION=0" \
  --cmake_option=-DCMAKE_CXX_STANDARD=17 \
  --cmake_option=-DBUILD_opencv_dnn=OFF --cmake_option=-DBUILD_opencv_photo=OFF --cmake_option=-DBUILD_opencv_video=OFF \
  --cmake_option=-DBUILD_TESTS=OFF --cmake_option=-DBUILD_PERF_TESTS=OFF --cmake_option=-DBUILD_EXAMPLES=OFF
mkdir -p "$ROOT/vendor/opencv"
cp build/bin/opencv.js build/bin/opencv_js.wasm "$ROOT/vendor/opencv/"
sha256sum "$ROOT/vendor/opencv/opencv.js" "$ROOT/vendor/opencv/opencv_js.wasm"
