// Çalıştır: node tests/tesisat.test.mjs
// Ürün Kataloğu — Valf ve rakor (katalog/tesisat.js): EN 10242 A1 / B1 ölçüleri, ISO 7-1 diş, ISO 5599-1 altlık adımı;
// tarif geometrisi (yana yatık kollar, ağız yuvaları), hacim (bağımsız Monte Carlo ile), arama.
import assert from 'node:assert/strict';
import * as V from '../katalog/tesisat.js';
import * as T from '../katalog/tum.js';
import { ara } from '../katalog/ara.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);

t('Doğrulanmış ölçüler: A1 a, B1 a, ISO 7-1 diş, kavrama boyu, ISO 5599-1 adım ve vida', () => {
  assert.deepEqual(V.olculer('a1').map((k) => V.A1[k]), [19, 21, 25, 28, 33, 38, 45, 50, 58]);
  assert.deepEqual(V.B1, { '1/2': 28, '3/4': 33, '1': 38 });
  for (const k of Object.keys(V.B1)) assert.equal(V.B1[k], V.A1[k], 'te ile dirsek a eşit ' + k);
  assert.deepEqual(V.BORU_DIS['1/2'], [20.955, 18.631, 14, 15]);
  assert.deepEqual(V.BORU_DIS['1'], [33.249, 30.291, 11, 25]);
  assert.deepEqual(V.BORU_DIS['2'], [59.614, 56.656, 11, 50]);
  assert.deepEqual(V.olculer('a1').map((k) => V.KAVRAMA[k]), [7, 10, 10, 13, 15, 17, 19, 19, 24]);
  assert.deepEqual(V.ISO5599, { 1: [43, 'M5'], 2: [56, 'M6'], 3: [71, 'M8'] });
});

t('Tablo tutarlılığı: inç sırası, çap ve a büyür, diş dibi < dış çap, ağız yuvası kol içinde', () => {
  assert.deepEqual(V.olculer('a1'), ['1/8', '1/4', '3/8', '1/2', '3/4', '1', '1 1/4', '1 1/2', '2']);
  assert.deepEqual(V.olculer('b1'), ['1/2', '3/4', '1']);
  assert.deepEqual(V.olculer('iso5599'), ['1', '2', '3']);
  const ol = V.olculer('a1');
  for (let i = 1; i < ol.length; i++) {
    assert.ok(V.A1[ol[i]] > V.A1[ol[i - 1]] && V.BORU_DIS[ol[i]][0] > V.BORU_DIS[ol[i - 1]][0] && V.KAVRAMA[ol[i]] >= V.KAVRAMA[ol[i - 1]], ol[i]);
  }
  for (const o of ol) {
    const g = V.geometri({ aile: 'a1', olcu: o });
    assert.ok(g.db < g.D && g.dpv < g.dph && g.dph < g.db && g.Dv < g.D, o + ' çaplar');
    assert.ok(g.a - g.k + 1 > g.dph / 2, o + ' yuva geçişin ötesinde başlar');
    assert.ok(g.gp > 0 && g.gp < g.a, o);
  }
});

t('Tarif: dirsek yatay kol +x (rz −90), dik kol yukarı, ağız yüzleri merkezden a uzakta; te üç ağızlı', () => {
  for (const id of ['a1', 'b1']) for (const o of V.olculer(id)) {
    const tr = T.tarif({ aile: id, olcu: o }), P = tr.parcalar, g = V.geometri({ aile: id, olcu: o });
    const [ana, dik] = P;
    assert.ok(ana.tip === 'cylinder' && ana.op === 'add' && ana.rz === -90 && !ana.yardimci && ana.d === g.D && ana.taban === r3(g.C));
    assert.ok(Math.abs(ana.x + ana.h - g.a) < 1e-9, id + o + ' sağ ağız x = a');
    if (id === 'b1') assert.ok(Math.abs(ana.x + g.a) < 1e-9, 'sol ağız x = −a');
    assert.ok(dik.op === 'add' && !dik.rz && Math.abs(dik.taban + dik.h - (g.C + g.a)) < 1e-9, 'üst ağız');
    const sub = P.filter((p) => p.op === 'sub');
    assert.equal(sub.length, id === 'b1' ? 5 : 4);
    assert.ok(P.slice(1).every((p) => p.yardimci));
    assert.equal(tr.std.standart, id === 'a1' ? 'EN 10242 A1' : 'EN 10242 B1');
    assert.ok(Math.min(...P.map((p) => (p.rz ? p.taban - p.d / 2 : p.taban))) === 0, 'en alt nokta zeminde');
  }
  const v = T.tarif({ aile: 'iso5599', olcu: '2' });
  assert.equal(v.parcalar.length, 1);
  const xs = v.parcalar[0].pts.map((p) => p[1]);
  assert.equal(Math.max(...xs) - Math.min(...xs), 56, 'valf genişliği altlık adımı');
});
const r3 = (x) => Math.round(x * 1000) / 1000;

t('Kesişim: eşit çapta Steinmetz 8r³/3; hacim bağımsız Monte Carlo ile ±%1', () => {
  assert.ok(Math.abs(V.kesisim(5, 5) - (8 * 125) / 3) < 1e-6);
  let s = 0x9e3779b9;
  const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const ic = (p, [x, y, z]) => {
    const r = p.d / 2, x0 = p.x || 0;
    return p.rz === -90 ? x >= x0 && x <= x0 + p.h && (y - p.taban) ** 2 + z * z <= r * r : y >= p.taban && y <= p.taban + p.h && (x - x0) ** 2 + z * z <= r * r;
  };
  for (const [id, o] of [['a1', '1/2'], ['a1', '2'], ['b1', '3/4']]) {
    const P = T.tarif({ aile: id, olcu: o }).parcalar, g = V.geometri({ aile: id, olcu: o });
    const lo = [id === 'b1' ? -g.a - 1 : -g.R, 0, -g.R], hi = [g.a + 1, g.C + g.a + 1, g.R];
    const N = 300000; let c = 0;
    for (let i = 0; i < N; i++) {
      const q = [0, 1, 2].map((k) => lo[k] + rnd() * (hi[k] - lo[k]));
      if (P.some((p) => p.op === 'add' && ic(p, q)) && !P.some((p) => p.op === 'sub' && ic(p, q))) c++;
    }
    const Vmc = ((hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]) * c) / N, H = T.hacim({ aile: id, olcu: o });
    assert.ok(Math.abs(Vmc - H) / H < 0.01, id + ' ' + o + ': ' + H + ' / ' + Vmc);
  }
  assert.equal(T.hacim({ aile: 'iso5599', olcu: '1' }), 43 * 129 * r3(1.2 * 43));
});

t('Bilgi: diş, a, kavrama, boru boyu formülü; kaynak iki kaynaklı; görsel ölçüler etiketli; fiyat yok', () => {
  const b = T.bilgi({ aile: 'a1', olcu: '3/4' });
  const S = Object.fromEntries(b.satirlar);
  assert.equal(S['Merkez → ağız a'], '33 mm'); assert.equal(S['Boru ucu kavrama boyu'], '15 mm');
  assert.equal(S['Diş'], 'Rp 3/4 (ISO 7-1), 14 diş/inç'); assert.equal(S['Boyut'], '3/4" (DN20)');
  assert.ok(/görsel/.test(Object.keys(S).join(' ')));
  const v = Object.fromEntries(T.bilgi({ aile: 'iso5599', olcu: '3' }).satirlar);
  assert.equal(v['Altlık / manifold adımı'], '71 mm'); assert.equal(v['Bağlantı vidası'], 'M8');
  for (const a of V.AILELER) assert.ok(/karşılaştırıldı/.test(a.kaynak) && a.not.length > 50, a.id);
  assert.ok(!JSON.stringify(V.AILELER).match(/₺|\bTL\b|fiyat/i));
  assert.equal(T.ad({ aile: 'a1', olcu: '1 1/4' }), 'Dirsek 90° 1 1/4"');
});

t('Arama: "dirsek 1/2", "te 3/4", "dirsek dn25", "valf boyut 2", "5/2 valf"; öteki bölümler bozulmaz', () => {
  const k = (q) => { const r = ara(q); return [r.sonuc[0] && r.sonuc[0].aile, r.olcu]; };
  assert.deepEqual(k('dirsek 1/2'), ['a1', '1/2']);
  assert.deepEqual(k('galvaniz dirsek 1 1/4'), ['a1', '1 1/4']);
  assert.deepEqual(k('te 3/4'), ['b1', '3/4']);
  assert.deepEqual(k('dirsek dn25'), ['a1', '1']);
  assert.deepEqual(k('valf boyut 2'), ['iso5599', '2']);
  assert.deepEqual(k('iso 5599 3'), ['iso5599', '3']);
  assert.equal(k('5/2 valf')[0], 'iso5599');
  assert.equal(ara('te 1/4').sonuc.length, 0, 'tede 1/4 yok (doğrulanmadı)');
  assert.deepEqual(k('silindir 50x100'), ['iso15552', '50']);
  assert.equal(k('m8 alyan 30')[0], 'iso4762');
  assert.equal(ara('pompa motoru 5 kw').sonuc.length, 0);
  assert.ok(T.BOLUMLER.some(([b]) => b === 'tesisat'));
});

let fail = 0;
for (const [n, f] of tests) { try { await f(); console.log('ok   ' + n); } catch (e) { fail++; console.log('FAIL ' + n + '\n     ' + e.message); } }
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
