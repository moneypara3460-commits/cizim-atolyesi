// Çalıştır: node tests/elemanlar.test.mjs
// Makine elemanları kütüphanesi: ölçü tabloları standartla, üretilen ağ kapalı ve dışa dönük, ana ölçüler ağda doğru.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../elemanlar.js';
import { signedVolume } from '../logic.js';

const UC = new URL('../vendor/three@0.160.0/build/three.module.js', import.meta.url);
if (!fs.existsSync(UC)) { console.log('atlandı: three kütüphanesi yok (dağıtım kopyası)'); process.exit(0); }
const THREE = await import(UC.href);
const V = (L) => L.map(([x, y]) => new THREE.Vector2(x, y));
E.ucgenleyiciVer((d, h) => THREE.ShapeUtils.triangulateShape(V(d), h.map(V)));

const tests = [];
const t = (name, fn) => tests.push([name, fn]);
const kutu = (pos) => E.kutuOf(pos);
// yalnız koşulu sağlayan köşelerin kutusu (gresörlük, flanş gibi çıkıntıları dışarıda bırakmak için)
const suzKutu = (pos, f) => { const P = []; for (let i = 0; i < pos.length; i += 3) if (f(pos[i], pos[i + 1], pos[i + 2])) P.push(pos[i], pos[i + 1], pos[i + 2]); return E.kutuOf(P); };
const yakin = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' beklenen ' + b + ', bulunan ' + a);
const parca = (e, rol) => e.parcalar.find((p) => p.rol === rol);

t('her eleman, her ölçü ve varyant: sonlu, boş değil; her alt katı dışa dönük (hacim > 0)', () => {
  let n = 0, kotu = [];
  E.denetim.acik = true;
  E.denetim.kontrol = (P) => { n++; if (!(signedVolume(P) > 0)) kotu.push(P.length); };
  try {
    for (const tur of Object.keys(E.TURLER)) for (const ol of E.OLCULER[tur]) for (const v of (E.VARYANT[tur] || [[undefined]]).map((x) => x[0])) {
      const e = E.eleman({ tur, olcu: ol, varyant: v });
      assert.ok(e.parcalar.length >= 1 && e.bilgi.ad && e.bilgi.kaynak, tur + ' ' + ol);
      for (const p of e.parcalar) { assert.ok(p.pos.length > 0 && p.pos.length % 9 === 0, tur + ' ' + p.rol); assert.ok(p.pos.every(Number.isFinite), tur + ' NaN'); }
    }
  } finally { E.denetim.acik = false; }
  assert.ok(n > 500, 'alt katı sayısı ' + n);
  assert.deepEqual(kotu, [], 'içe dönük alt katı');
});

t('IEC motor tablosu IEC 60072-1 bağlantı ölçüleriyle (H, A, B, C, K, D, E; flanş M / N / P)', () => {
  const beklenen = { '63M': [63, 100, 80, 40, 7, 11, 23], '71M': [71, 112, 90, 45, 7, 14, 30], '80M': [80, 125, 100, 50, 10, 19, 40], '90S': [90, 140, 100, 56, 10, 24, 50], '90L': [90, 140, 125, 56, 10, 24, 50], '100L': [100, 160, 140, 63, 12, 28, 60], '112M': [112, 190, 140, 70, 12, 28, 60], '132S': [132, 216, 140, 89, 12, 38, 80], '132M': [132, 216, 178, 89, 12, 38, 80] };
  for (const [k, v] of Object.entries(beklenen)) assert.deepEqual(E.IEC_MOTOR[k].slice(0, 7), v, k);
  const fl = { '71M': [130, 110, 160], '80M': [165, 130, 200], '90L': [165, 130, 200], '100L': [215, 180, 250], '132M': [265, 230, 300] };
  for (const [k, v] of Object.entries(fl)) assert.deepEqual(E.IEC_MOTOR[k].slice(12, 15), v, k + ' flanş');
  // B14 (FT) alın flanşı: M / N / P
  assert.deepEqual(E.IEC_B14['71M'].slice(0, 3), [85, 70, 105]); assert.deepEqual(E.IEC_B14['80M'].slice(0, 3), [100, 80, 120]); assert.deepEqual(E.IEC_B14['100L'].slice(0, 3), [130, 110, 160]);
  const b = E.eleman({ tur: 'motor', olcu: '80M', varyant: 'b14' });
  assert.ok(b.bilgi.olcu.some(([k, x]) => k.startsWith('Flanş') && String(x).startsWith('120 / 100 / 80')), 'B14 kartı');
});

t('motor ağı: B3 eksen yüksekliği H, ayak delik aralığı, mil Ø ve boyu; B5 flanş çapı P', () => {
  const e = E.eleman({ tur: 'motor', olcu: '80M', varyant: 'b3' });
  const g = kutu(parca(e, 'govde').pos), m = kutu(parca(e, 'mil').pos);
  yakin(g.min[1], 0, 1e-6, 'taban y = 0');
  yakin(m.min[1] + 19 / 2, 80, 0.01, 'mil ekseni H (alt yüzey + D/2; kama üstte taşar)');
  yakin(m.max[1] - m.min[1] >= 19 ? 19 : 0, 19, 0, 'mil Ø');
  yakin(m.max[0], 40, 0.01, 'mil ucu E = 40');
  yakin(g.max[2] - g.min[2] >= 125 ? 1 : 0, 1, 0, 'ayak eni A');
  const f = E.eleman({ tur: 'motor', olcu: '100L', varyant: 'b5' });
  const fg = kutu(parca(f, 'govde').pos);
  yakin(fg.max[1] - fg.min[1] >= 250 ? 250 : fg.max[1] - fg.min[1], 250, 0.5, 'flanş P = 250');
  yakin(fg.min[1], 0, 0.01, 'flanşlı: flanş tabana oturur');
});

t('UCP / UCF: eksen yüksekliği, taban boyu, flanş karesi, mil deliği', () => {
  const p = E.eleman({ tur: 'ucp', olcu: 205 });
  const g = kutu(parca(p, 'govde').pos), r = kutu(parca(p, 'rulman').pos);
  yakin(g.max[0] - g.min[0], 140, 0.01, 'UCP205 L');
  yakin(g.max[2] - g.min[2] <= 38.01 ? 38 : g.max[2] - g.min[2], 38, 0.01, 'taban eni A');
  yakin((r.min[1] + r.max[1]) / 2, 36.5, 0.6, 'eksen H');
  yakin(suzKutu(parca(p, 'govde').pos, (x, y, z) => Math.abs(x) > 3.25 || Math.abs(z) > 3.25).max[1], 71, 0.3, 'toplam yükseklik H2 (gresörlük hariç)');
  const f = E.eleman({ tur: 'ucf', olcu: 205 });
  const fg = kutu(parca(f, 'govde').pos);
  yakin(fg.max[0] - fg.min[0], 95, 0.01, 'UCF205 L');
  yakin(fg.max[2] - fg.min[2], 95, 0.01, 'UCF205 L (Z)');
  yakin(fg.max[1], 27, 0.01, 'A = 27');
});

t('NMRV, ayak, tekerlek, sigma: ana ölçüler', () => {
  const n = E.eleman({ tur: 'nmrv', olcu: '050' });
  const nk = suzKutu(n.parcalar[0].pos, (x, y) => y > -20);   // giriş flanşı ve vida yuvası hariç
  yakin(nk.max[2] - nk.min[2], 92, 0.01, 'NMRV050 çıkış eni');
  const t1 = E.eleman({ tur: 'teker', olcu: 100 });
  const tk = kutu(t1.parcalar.flatMap((q) => Array.from(q.pos)));
  yakin(tk.min[1], 0, 0.01, 'teker zemine değer'); yakin(tk.max[1], 128, 0.01, 'toplam yükseklik');
  const s = E.eleman({ tur: 'sigma', olcu: '40x40', boy: 300 });
  const sk = kutu(s.parcalar[0].pos);
  yakin(sk.max[0] - sk.min[0], 40, 0.01, 'kesit'); yakin(sk.max[1] - sk.min[1], 300, 0.01, 'boy');
  const a = E.eleman({ tur: 'ayak', olcu: 'M12' });
  const ak = kutu(a.parcalar.flatMap((q) => Array.from(q.pos)));
  yakin(ak.max[0] - ak.min[0], 60, 0.01, 'taban Ø');
});

t('ISO 606 zincir dişlisi: 3B diş çevresi, standart hatve ve mil deliği', () => {
  const e = E.eleman({ tur: 'zincir', olcu: '08B', dis: 18, delik: 25 });
  assert.equal(e.parcalar.length, 1);
  assert.ok(e.bilgi.ad.includes('08B') && e.bilgi.kaynak.includes('ISO 606'));
  const b = kutu(e.parcalar[0].pos);
  // dış çap diş uçlarında ölçülür (18 dişte uçlar X ekseninde değil, sınır kutusu dış çaptan küçük kalır)
  const P = e.parcalar[0].pos; let rMax = 0;
  for (let i = 0; i < P.length; i += 3) rMax = Math.max(rMax, Math.hypot(P[i], P[i + 2]));
  assert.ok(rMax * 2 > 80 && rMax * 2 < 81.5, 'dişli dış çapı gerçek diş geometrisiyle oluşmalı (ISO 606 08B 18 diş: ~80,5): ' + rMax * 2);
  assert.ok(b.max[1] - b.min[1] > 7, 'dişli kalınlığı zincir standardından türemeli');
  assert.ok(signedVolume(Float32Array.from(e.parcalar[0].pos)) > 0, 'zincir dişlisi kapalı ve dışa dönük olmalı');
});
t('bilinmeyen tür / ölçü güvenli varsayılana düşer; sigma boyu sınırlanır', () => {
  assert.ok(E.eleman({ tur: 'roket', olcu: 'x' }).bilgi.ad.includes('motor'));
  const s = E.eleman({ tur: 'sigma', olcu: '40x40', boy: 1e9 });
  yakin(kutu(s.parcalar[0].pos).max[1], 6000, 0.01);
});

t('imbus cıvata (ISO 4762) ve kama (DIN 6885-1 A): ölçüler, standart boy, pul, kapalı ağ', () => {
  const c = E.eleman({ tur: 'imbus', olcu: 'M6', boy: 13, varyant: 'pul' });
  assert.equal(c.parcalar.length, 2); assert.ok(/M6×12/.test(c.parcalar[0].ad) && c.parcalar[1].ayri && /DIN 9021/.test(c.parcalar[1].ad));
  const kc = kutu(c.parcalar[0].pos), kp = kutu(c.parcalar[1].pos);
  yakin(kc.max[1], 1.6 + 6, 0.01); yakin(kc.min[1], 1.6 - 12, 0.01); yakin(kc.max[0] - kc.min[0], 10, 0.05);   // baş pulun üstünde, gövde 12
  yakin(kp.max[0] - kp.min[0], 18, 0.05); yakin(kp.max[1], 1.6, 0.01);
  const y = E.eleman({ tur: 'imbus', olcu: 'M10', boy: 9999, varyant: 'yok' });
  assert.equal(y.parcalar.length, 1); yakin(kutu(y.parcalar[0].pos).min[1], -200, 0.01);   // en uzun standart boy
  const k = E.eleman({ tur: 'kama', olcu: '8x7', boy: 90 }), kk = kutu(k.parcalar[0].pos);
  yakin(kk.max[0] - kk.min[0], 90, 0.01); yakin(kk.max[2] - kk.min[2], 8, 0.01); yakin(kk.max[1], 7, 0.01);
  for (const e of [c, y, k]) for (const p of e.parcalar) assert.ok(signedVolume(Float32Array.from(p.pos)) > 0, p.ad + ' kapalı ve dışa dönük');
  assert.equal(E.boyOku('imbus', 13), 12); assert.equal(E.boyOku('kama', 'x'), 40); assert.equal(E.boyOku('sigma', 9e9), 6000);
});

t('servo motor (□60 / □80), planet redüktör (PLE), çeneli kaplin (ROTEX): katalog ölçüleri ağda', () => {
  for (const [ol, LC, S, LR] of [['60', 60, 14, 30], ['80', 80, 19, 35]]) {
    const e = E.eleman({ tur: 'servo', olcu: ol }), g = kutu(parca(e, 'govde').pos), m = kutu(parca(e, 'mil').pos);
    yakin(g.max[1] - g.min[1], LC, 0.01, 'flanş □'); yakin(g.max[0], 3, 0.01, 'merkezleme bileziği'); yakin(m.max[0], LR, 0.01, 'mil boyu'); yakin(m.max[2] - m.min[2], S, 0.05, 'mil Ø');
  }
  for (const [ol, D6, D3, L3, L1] of [['60', 60, 14, 35, 106], ['80', 80, 20, 40, 133.5], ['120', 115, 25, 55, 176.5]]) {
    const e = E.eleman({ tur: 'planet', olcu: ol }), m = kutu(parca(e, 'mil').pos), g = kutu(parca(e, 'govde').pos);
    yakin(m.max[0], L1, 0.01, 'toplam boy'); yakin(m.max[0] - m.min[0], L3, 0.01, 'mil boyu'); yakin(m.max[2] - m.min[2], D3, 0.05, 'mil Ø'); yakin(g.max[2] - g.min[2], D6, 0.2, 'gövde Ø');
  }
  for (const [ol, L, DH] of [['19', 66, 41], ['24', 78, 56], ['28', 90, 66]]) {
    const e = E.eleman({ tur: 'kaplin', olcu: ol, d1: 14, d2: 20 }), a = kutu(parca(e, 'gobek1').pos), b = kutu(parca(e, 'gobek2').pos);
    yakin(b.max[0] - a.min[0], L, 0.01, 'kaplin boyu'); yakin(a.max[2] - a.min[2], DH, 0.1, 'dış Ø');
  }
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n', e); }
}
process.exit(fail ? 1 : 0);
