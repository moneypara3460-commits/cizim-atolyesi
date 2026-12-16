// Çalıştır: node tests/paketleme.test.mjs
// Örnek yatay paketleme makinesi (ornek-paketleme.js): dişli kavramaları (eksen arası, diş–boşluk karşılığı), makara
// çiftlerinin teması, çenelerin kaynak düzleminde buluşması, oyuk sırası (mil / makara oyuklardan sonra), hazır elemanlar.
import assert from 'node:assert/strict';
import { paketlemeMakinesi, disMi, bosMu } from '../ornek-paketleme.js';
import { buildExample } from '../examples.js';
import { newPart } from '../logic.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);
let id = 1;
const P = (type, op, o = {}) => Object.assign(newPart(id++, type, op, null), o);
const m = paketlemeMakinesi(P);
const bul = (re) => m.parts.filter((p) => re.test(p.name || ''));

t('Boyuna kaynak dişlileri: eksen arası m(z1+z2)/2, her kavramada bir yanda diş öbür yanda boşluk', () => {
  const G = m.disliler, ad = (s) => G.find((g) => g.ad === s);
  const ciftler = [];
  for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) {
    const a = G[i], b = G[j], d = Math.hypot(a.x - b.x, a.zz - b.zz), aa = (2 * (a.z + b.z)) / 2;
    if (d < aa + 4) {   // tepe dairesi (+m) değiyor: kavrama olmalı
      assert.ok(Math.abs(d - aa) < 1e-9, a.ad + ' – ' + b.ad + ': eksen arası ' + d + ' ≠ ' + aa);
      const ab = Math.atan2(b.zz - a.zz, b.x - a.x) * 180 / Math.PI;
      assert.ok((disMi(a, ab) && bosMu(b, ab + 180)) || (bosMu(a, ab) && disMi(b, ab + 180)), a.ad + ' – ' + b.ad + ' diş / boşluk');
      ciftler.push([a.ad, b.ad]);
    }
  }
  assert.equal(ciftler.length, 8, 'kavrama sayısı: ' + JSON.stringify(ciftler));
  assert.ok(ad('Ara dişli m2 z25') && G.filter((g) => g.z === 40).length === 6);
  // çift dişlileri ters, ara dişliyle çiftler aynı yönde döner (çift sayıda kavrama)
});

t('Makara çiftleri: Ø79,8 makaralar eksen arası 80 (0,2 mm film aralığı), eksantrik burç arka milde, mil tabla deliğinden geçer', () => {
  const rol = bul(/makarası .*Ø79,8/);
  assert.equal(rol.length, 6);
  for (const x of [-330, -200, -70]) {
    const c = rol.filter((p) => p.x === x);
    assert.equal(c.length, 2); assert.ok(Math.abs(Math.abs(c[0].z - c[1].z) - 80) < 1e-9 && c[0].d === 79.8);
  }
  assert.equal(bul(/^Eksantrik ayar burcu/).filter((p) => p.z === -40).length, 3);
  const ilkMil = m.parts.findIndex((p) => /^Makara mili Ø20/.test(p.name)), sonOyuk = m.parts.map((p) => p.op).lastIndexOf('sub');
  assert.ok(ilkMil > sonOyuk, 'oyuklar milleri kesmez (miller oyuklardan sonra)');
});

t('Döner çeneler: uçları kaynak düzleminde buluşur (rotor eksenleri ±80, uç yarıçapı 80), senkron dişlileri eksen arası 160', () => {
  const ust = bul(/^Üst çene rotoru/)[0], alt = bul(/^Alt çene rotoru/)[0];
  assert.equal(ust.y - alt.y, 160);
  const Ys = (ust.y + alt.y) / 2;
  assert.equal(Ys, 910, 'kaynak düzlemi ürünün orta yüksekliği (900 + 20/2)');
  for (const j of bul(/kaynak çenesi/)) assert.equal(j.h + 50, 80, 'çene ucu yarıçapı');
  const s = bul(/senkron dişlisi/);
  assert.equal(s.length, 2); assert.equal(Math.abs(s[0].y - s[1].y), 4 * 40);
  // baskı silindirlerinin rotu kızağın üst yüzüne değer
  const rot = bul(/Baskı silindiri rot/), kiz = bul(/Üst rotor kızağı/)[0];
  assert.equal(rot.length, 2);
  for (const r of rot) assert.ok(Math.abs(r.y - r.h - (kiz.y + kiz.h)) < 1e-6, 'rot ucu ' + (r.y - r.h));
});

t('Hazır elemanlar ve örnek kaydı: motorlar, redüktörler, UCF yataklar, ayaklar; örnek listede', () => {
  const tur = (x) => m.elemanlar.filter((e) => e.o.tur === x).length;
  assert.equal(tur('motor'), 4); assert.equal(tur('nmrv'), 2); assert.equal(tur('ucf'), 12); assert.equal(tur('ayak'), 10);
  const ex = buildExample('paketleme');
  assert.ok(ex && ex.parts.length > 250 && ex.elemanlar.length === m.elemanlar.length && /flow-pack/.test(ex.tip));
  assert.ok(!JSON.stringify(ex.parts).match(/desapak|DP-250/i), 'marka yok');
});

let fail = 0;
for (const [n, f] of tests) { try { await f(); console.log('ok   ' + n); } catch (e) { fail++; console.log('FAIL ' + n + '\n     ' + e.message); } }
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
