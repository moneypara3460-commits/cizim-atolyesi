// Kontrollü saldırı girdileri: zararlı STL / PLY / OBJ / GLB dosyaları (yalnız test; gerçek kullanıcı verisi yok).
// Her biri ayrı süreçte, kısıtlı bellekle (--max-old-space-size=256, telefondaki WebView'e yakın) ve süre sınırıyla çalıştırılır:
//   node --max-old-space-size=256 tests/saldiri/dosya-girdileri.mjs <ad>   →   "SONUC <ad> red|kabul …"
import * as M from '../../scan/mesh-import.js';
import * as L from '../../ayk/last3d.js';

const te = new TextEncoder();
const birles = (...a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let k = 0; for (const x of a) { o.set(x, k); k += x.length; } return o; };
const plyBas = (fmt, kose, yuz, liste = 'uchar int') => te.encode(`ply\nformat ${fmt} 1.0\nelement vertex ${kose}\nproperty float x\nproperty float y\nproperty float z\nelement face ${yuz}\nproperty list ${liste} vertex_indices\nend_header\n`);
function glb(json, bin = new Uint8Array(12)) {
  const j = te.encode(JSON.stringify(json).padEnd(Math.ceil(JSON.stringify(json).length / 4) * 4, ' '));
  const H = new Uint8Array(12 + 8 + j.length + 8 + bin.length), dv = new DataView(H.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, H.length, true);
  dv.setUint32(12, j.length, true); dv.setUint32(16, 0x4e4f534a, true); H.set(j, 20);
  dv.setUint32(20 + j.length, bin.length, true); dv.setUint32(24 + j.length, 0x004e4942, true); H.set(bin, 28 + j.length);
  return H;
}
const glbTemel = (ek) => ({ asset: { version: '2.0' }, bufferViews: [{ buffer: 0, byteLength: 36 }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }], meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }], ...ek });

export const GIRDILER = {
  // küçük dosyada dev sayılar → bellek ayırma / sonsuz döngü
  ply_ikili_dev_kose_sayisi: () => M.parseMesh(plyBas('binary_little_endian', 400000000, 1), 'a.ply'),
  ply_metin_dev_kose_sayisi: () => M.parseMesh(birles(plyBas('ascii', 300000000, 1), te.encode('0 0 0\n')), 'a.ply'),
  ply_metin_dev_liste: () => M.parseMesh(birles(plyBas('ascii', 3, 1, 'uint int'), te.encode('0 0 0\n1 0 0\n0 1 0\n1000000000 0 1 2\n')), 'a.ply'),
  ply_eksi_sayi: () => M.parseMesh(birles(plyBas('ascii', -5, 1), te.encode('3 0 1 2\n')), 'a.ply'),
  ply_kesirli_sayi: () => M.parseMesh(birles(plyBas('ascii', 2.5, 1), te.encode('0 0 0\n')), 'a.ply'),
  // az yüz, her yüzde 255 köşe → yelpazeyle 15 milyon üçgen
  ply_yelpaze_bombasi: () => {
    const f = new Uint8Array(60000 * (1 + 255 * 4)); for (let i = 0; i < 60000; i++) f[i * 1021] = 255;
    return M.parseMesh(birles(plyBas('binary_little_endian', 3, 60000), new Uint8Array(36), f), 'a.ply');
  },
  ply_ikili_dev_liste: () => { const f = new Uint8Array(1 + 4 * 3); new DataView(f.buffer).setUint32(0, 0xffffffff, true); return M.parseMesh(birles(plyBas('binary_little_endian', 3, 1, 'uint int'), new Uint8Array(36), f), 'a.ply'); },
  ply_bilinmeyen_tur: () => M.parseMesh(te.encode('ply\nformat binary_little_endian 1.0\nelement vertex 1\nproperty int128 x\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n' + '\0'.repeat(64)), 'a.ply'),
  // tek satırda milyonlarca köşe
  obj_dev_satir: () => M.parseMesh(te.encode('v 0 0 0\nv 1 0 0\nv 0 1 0\nf ' + '1 2 3 '.repeat(2_000_000) + '\n'), 'a.obj'),
  obj_yelpaze_bombasi: () => M.parseMesh(te.encode('v 0 0 0\nv 1 0 0\nv 0 1 0\n' + ('f ' + '1 2 3 '.repeat(40000) + '\n').repeat(120)), 'a.obj'),
  obj_gecersiz_indis: () => M.parseMesh(te.encode('v 0 0 0\nf 1 2 99999999\n'), 'a.obj'),
  stl_ikili_sayi_yalan: () => { const b = new Uint8Array(84 + 50); new DataView(b.buffer).setUint32(80, 0xfffffff0, true); return M.parseMesh(b, 'a.stl'); },
  stl_nan_sonsuz: () => { const b = new Uint8Array(84 + 50 * 2), d = new DataView(b.buffer); d.setUint32(80, 2, true); for (let k = 0; k < 9; k++) d.setFloat32(84 + 12 + 4 * k, NaN, true); for (let k = 0; k < 9; k++) d.setFloat32(134 + 12 + 4 * k, k, true); return M.parseMesh(b, 'a.stl'); },
  glb_dev_accessor: () => M.parseMesh(glb(glbTemel({ accessors: [{ bufferView: 0, componentType: 5126, count: 1e9, type: 'VEC3' }], nodes: [{ mesh: 0 }], scenes: [{ nodes: [0] }] }), new Uint8Array(36)), 'a.glb'),
  // paylaşılan çocuklarla üstel düğüm ağacı: 0→[1,1], 1→[2,2] … 60 kat = 2^60 ziyaret
  glb_ustel_dugum: () => M.parseMesh(glb(glbTemel({ nodes: Array.from({ length: 61 }, (_, i) => (i < 60 ? { children: [i + 1, i + 1] } : { mesh: 0 })), scenes: [{ nodes: [0] }] }), new Uint8Array(36)), 'a.glb'),
  glb_eksik_accessor: () => M.parseMesh(glb(glbTemel({ meshes: [{ primitives: [{ attributes: { POSITION: 7 } }] }], nodes: [{ mesh: 0 }], scenes: [{ nodes: [0] }] })), 'a.glb'),
  ayk_obj_dev_satir: () => L.parseMeshFile('a.obj', te.encode('v 0 0 0\nv 1 0 0\nv 0 1 0\nf ' + '1 2 3 '.repeat(2_000_000) + '\n')),
  // sağlam dosyalar hâlâ açılmalı (önlemler gerçek dosyayı reddetmemeli)
  saglam_ply: () => M.parseMesh(birles(plyBas('ascii', 4, 2), te.encode('0 0 0\n1 0 0\n0 1 0\n1 1 0\n3 0 1 2\n4 0 1 3 2\n')), 'a.ply'),
  saglam_obj: () => M.parseMesh(te.encode('v 0 0 0\nv 1 0 0\nv 0 1 0\nv 1 1 0\nf 1 2 4 3\n'), 'a.obj'),
  saglam_glb: () => { const b = new Uint8Array(36), d = new DataView(b.buffer); [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((v, i) => d.setFloat32(i * 4, v, true)); return M.parseMesh(glb(glbTemel({ nodes: [{ mesh: 0 }], scenes: [{ nodes: [0] }] }), b), 'a.glb'); },
};

if (process.argv[2]) {
  const ad = process.argv[2];
  try { const r = GIRDILER[ad](); const n = r && r.tris ? r.tris.length / 9 : r && r.length ? r.length / 9 : 0; console.log(`SONUC ${ad} kabul ${n}`); }
  catch (e) { console.log(`SONUC ${ad} red ${/allocation|Invalid typed array|Maximum call stack/i.test(e.message) ? 'ham' : 'acik'} ${String(e.message).slice(0, 120).replace(/\s+/g, ' ')}`); }
}
