// SurfaceCraft işçisi (modül işçisi): bölgeleme, ızgara örnekleme, parçalara bölme, hizalama, gürültü.
// vendor/surfacecraft: SurfaceCraft geom / fit / align crate'lerinin WebAssembly derlemesi (tools/surfacecraft-wasm).
// Ağır hesaplar ana iş parçacığını kilitlemesin diye burada; NURBS / OCCT işi occt-worker.js'te.
// Mesaj: { id, op, args } → { id, ok, res } | { id, ok: false, err }
import init, * as SC from '../vendor/surfacecraft/surfacecraft.js';

let hazir = null;
const yukle = () => (hazir ||= init({ module_or_path: new URL('../vendor/surfacecraft/surfacecraft_bg.wasm', import.meta.url) }));
const coz = (s) => { const r = JSON.parse(s); if (r && r.hata) throw new Error(r.hata); return r; };

self.onmessage = async (e) => {
  const { id, op, args: a = {} } = e.data || {};
  try {
    await yukle();
    let res;
    if (op === 'surum') res = coz(SC.surum());
    else if (op === 'gurultu') res = coz(SC.gurultu(a.V, a.F));
    else if (op === 'bolgele') res = coz(SC.bolgele(a.V, a.F, a.secenek ? JSON.stringify(a.secenek) : ''));
    else if (op === 'izgara') res = coz(SC.izgara(a.V, a.F, a.bolge, a.nu, a.nv, a.sinirTol ?? 0.1));
    else if (op === 'parcala') res = coz(SC.parcala(a.V, a.F, a.bolge, a.aci ?? 45, a.enCok ?? 16));
    else if (op === 'hizala') res = coz(SC.hizala(a.hV, a.hF, a.sV, a.sF, a.baslangic || new Float64Array(0), a.tolerans ?? 0));
    else throw new Error('bilinmeyen işlem: ' + op);
    self.postMessage({ id, ok: true, res });
  } catch (err) {
    self.postMessage({ id, ok: false, err: String((err && err.message) || err) });
  }
};
