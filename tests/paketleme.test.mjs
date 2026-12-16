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
  const rol = bul(/makarası .*Ø79,8/).map((p) => {   // kroki (kamalı delikli halka): merkez ve yarıçap dış konturdan
    const cx = p.pts.reduce((a, q) => a + q[0], 0) / p.pts.length, cz = p.pts.reduce((a, q) => a + q[1], 0) / p.pts.length;
    return { cx, cz, r: Math.max(...p.pts.map((q) => Math.hypot(q[0] - cx, q[1] - cz))) };
  });
  assert.equal(rol.length, 6);
  for (const x of [-330, -200, -70]) {
    const c = rol.filter((p) => Math.abs(p.cx - x) < 0.01);
    assert.equal(c.length, 2); assert.ok(Math.abs(Math.abs(c[0].cz - c[1].cz) - 80) < 0.01 && Math.abs(c[0].r - 39.9) < 0.01);
  }
  assert.equal(bul(/^Eksantrik ayar burcu/).filter((p) => p.z === -40).length, 3);
  // genel oyuklar (tabla delikleri vb.) millerden önce; millerden sonra yalnız mil kama kanalları ve köprü cıvata delikleri
  const ilkMil = m.parts.findIndex((p) => /^Makara mili Ø20/.test(p.name));
  const sonGenel = m.parts.map((p) => (p.op === 'sub' && !(p.kanal && p.kanal.tur === 'kama-mil') && !/^Köprü cıvata deliği/.test(p.name) ? 1 : 0)).lastIndexOf(1);
  assert.ok(ilkMil > sonGenel, 'genel oyuklar milleri kesmez (miller oyuklardan sonra)');
  // her mil kama kanalı, kamalandığı göbekten (makara / dişli / rotor / kasnak) önce gelir: göbeği kesmez, göbek kanalı krokide
  const kanallar = m.parts.filter((p) => p.kanal && p.kanal.tur === 'kama-mil');
  assert.equal(kanallar.length, 19);
  for (const k of kanallar) assert.ok(k.rv === k.w / 2, 'A biçimi: uçlar yuvarlak');
});

t('Döner çeneler: uçları kaynak düzleminde buluşur (rotor eksenleri ±80, uç yarıçapı 80), senkron dişlileri eksen arası 160', () => {
  const mrk = (p) => ({ y: -p.pts.reduce((a, q) => a + q[1], 0) / p.pts.length });   // kroki halka (rx 90: v = −Y)
  const ust = mrk(bul(/^Üst çene rotoru/)[0]), alt = mrk(bul(/^Alt çene rotoru/)[0]);
  assert.ok(Math.abs(ust.y - alt.y - 160) < 1e-6);
  const Ys = Math.round((ust.y + alt.y) / 2 * 1e6) / 1e6;
  assert.equal(Ys, 910, 'kaynak düzlemi ürünün orta yüksekliği (900 + 20/2)');
  // çene kesiti krokide: yüz (tırtık tepeleri) yarıçap 80; üst çenede bıçak 3 mm çıkık (83), alt çenede oluk 5 derin (75)
  for (const j of bul(/kaynak çenesi/)) {
    const yc = /^Üst/.test(j.name) ? ust.y : alt.y, P = j.pts.map((q) => [q[0] - 380, -q[1] - yc]);
    const g = P.reduce((a, q) => [a[0] + q[0], a[1] + q[1]], [0, 0]), gl = Math.hypot(g[0], g[1]), e = [g[0] / gl, g[1] / gl];
    const R = P.map((q) => Math.round((q[0] * e[0] + q[1] * e[1]) * 1e6) / 1e6);   // çene ekseni boyunca (radyal) uzaklık
    assert.equal(j.h, 260);
    assert.ok(Math.abs(Math.max(...R) - (/^Üst/.test(j.name) ? 83 : 80)) < 0.01, j.name + ' uç ' + Math.max(...R));
    assert.ok(R.filter((r) => Math.abs(r - 80) < 0.01).length > 10 && Math.min(...R) === 50, 'tırtık tepeleri r 80, taban r 50');
  }
  const s = bul(/^Rotor senkron dişlisi/);
  assert.equal(s.length, 2); assert.equal(Math.abs(s[0].y - s[1].y), 4 * 40);
  // baskı silindirlerinin rotu kızağın üst yüzüne değer
  const rot = bul(/Baskı silindiri rot/), kiz = bul(/Üst rotor kızağı/)[0];
  assert.equal(rot.length, 2);
  const kizUst = Math.max(...kiz.pts.map((q) => -q[1]));   // kızak krokisi (XY, Z kalınlığı)
  for (const r of rot) assert.ok(Math.abs(r.y - r.h - kizUst) < 1e-6, 'rot ucu ' + (r.y - r.h));
});

t('Zincir, kayış, film: zincir 360 bakla ve dişlilere oturur; kayış 147 diş; film şeridi makaraları sarar; tüp içi boş', () => {
  const mk = bul(/^Zincir makaraları 08B/)[0];
  assert.equal(1 + mk.more.length, 360);
  // baklalar: iç 180 + dış 180 (her yanda), asker sayısı 14 (12 hatvede bir, K1 kulaklı)
  for (const p of bul(/^Zincir dış lamaları/)) assert.equal(1 + p.more.length, 180);
  for (const p of bul(/^Zincir iç lamaları/)) assert.equal(p.more.length, 1, 'iç lama sırası: dış ve iç kenar');
  assert.equal(bul(/^Asker itici plakası/).length, 14);
  // tahrik dişlisi (x −790): üst teğet noktasında makara var (dişlinin tepesinde yuva)
  const merk = [mk.pts, ...mk.more].map((l) => [l.reduce((a, q) => a + q[0], 0) / l.length, -l.reduce((a, q) => a + q[1], 0) / l.length]);
  const rp = 12.7 / Math.sin(Math.PI / 19) / 2;
  assert.ok(merk.some(([x, y]) => Math.abs(x + 790) < 0.01 && Math.abs(y - (831.4 + rp)) < 0.01));
  // düz kollarda ardışık makaralar arası tam hatve
  const ust = merk.filter(([, y]) => Math.abs(y - (831.4 + rp)) < 0.01).map(([x]) => x).sort((a, b) => a - b);
  for (let i = 1; i < ust.length; i++) assert.ok(Math.abs(ust[i] - ust[i - 1] - 12.7) < 0.01);
  const sp = bul(/zincir dişlisi 08B z19/);
  assert.equal(sp.length, 2); assert.equal(sp.find((p) => p.x === -790).ry, 90);
  assert.ok(bul(/^Triger kayışı HTD 8M-1176-30 \(147 diş\)/).length === 1 && bul(/^Triger kasnağı HTD 8M z32/).length === 2);
  assert.equal(bul(/^Film şeridi 140 mm/).length, 1);
  const tup = bul(/^Film tüpü/);
  assert.equal(tup.length, 2); for (const p of tup) assert.equal(p.more.length, 1, 'içi boş');
  assert.equal(bul(/^Gofret .*film tüpünde/).length, 8);   // 8.: çenenin ötesinde, henüz kesilmemiş ön pakette
  assert.equal(bul(/^Fin \(yatırılıyor/).length, 5);
});

t('Kapılar, menteşe, pano; kamalar ve köprü cıvataları eleman olarak', () => {
  assert.equal(bul(/^Dolap kapısı/).length, 3); assert.equal(bul(/^Kapı menteşesi/).length, 6); assert.equal(bul(/^Kapı kolu Ø12/).length, 3);
  assert.equal(bul(/^Pano montaj plakası/).length, 1); assert.equal(bul(/^DIN rayı/).length, 3);
  const tur = (x) => m.elemanlar.filter((e) => e.o.tur === x).length;
  assert.equal(tur('kama'), 19); assert.equal(tur('imbus'), 8 + 2 * 14);   // köprü + asker (K1) cıvataları
});

t('Hazır elemanlar ve örnek kaydı: motorlar, redüktörler, UCF yataklar, ayaklar; örnek listede', () => {
  const tur = (x) => m.elemanlar.filter((e) => e.o.tur === x).length;
  // senkron eksenler servo + planet redüktör (çene, boyuna kaynak, besleme); çıkış bandı asenkron + NMRV
  assert.equal(tur('servo'), 3); assert.equal(tur('planet'), 3); assert.equal(tur('kaplin'), 1);
  assert.equal(tur('motor'), 1); assert.equal(tur('nmrv'), 1); assert.equal(tur('ucf'), 12); assert.equal(tur('ayak'), 10);
  const ex = buildExample('paketleme');
  assert.ok(ex && ex.parts.length > 250 && ex.elemanlar.length === m.elemanlar.length && /flow-pack/.test(ex.tip));
  assert.ok(!JSON.stringify(ex.parts).match(/desapak|DP-250/i), 'marka yok');
});

let fail = 0;
for (const [n, f] of tests) { try { await f(); console.log('ok   ' + n); } catch (e) { fail++; console.log('FAIL ' + n + '\n     ' + e.message); } }
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
