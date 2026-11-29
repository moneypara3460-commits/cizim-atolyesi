// Çalıştır: node tests/sase.test.mjs — serbest şase (çizgi → profil, köşe birleşimleri, kesim listesi)
import assert from 'node:assert/strict';
import { saseUyeler, saseSanitize, saseUyeTris, SASE_HAZIR } from '../sase.js';
import { frameCalc, FRAME_DEFAULTS, frameMembers } from '../logic.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} ≉ ${b}`);
const K40 = { kind: 'rect', w: 40, h: 40, t: 2 };
const hacim = (P) => { let v = 0; for (let o = 0; o < P.length; o += 9) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = P.slice(o, o + 9); v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6; } return Math.abs(v); };
const role = (r, ad) => r.members.filter((m) => m.role === ad);

t('Dikdörtgen çerçeve (alın): dikmeler tam boy ve köşede uzar, yataylar arada; dış ölçü = eksen + profil', () => {
  const r = saseUyeler(SASE_HAZIR.cerceve, K40);
  assert.equal(r.members.length, 4); near(r.W, 1040, 1e-6); near(r.H, 640, 1e-6); near(r.D, 40, 1e-6);
  for (const m of role(r, 'Dikme')) { near(m.L, 640, 1e-6); assert.equal(m.kesim, 'düz/düz'); }
  for (const m of role(r, 'Yatay')) near(m.L, 960, 1e-6);
});
t('Gönye: iki çubuklu köşelerde 45°, kesim boyu dış kenardan', () => {
  const r = saseUyeler({ ...SASE_HAZIR.cerceve, fj: 'miter' }, K40);
  for (const m of r.members) assert.equal(m.kesim, '45°/45°');
  near(role(r, 'Dikme')[0].L, 640, 1e-6); near(role(r, 'Yatay')[0].L, 1040, 1e-6);
  near(r.W, 1040, 1e-6); near(r.H, 640, 1e-6);
});
t('Masa: ön çizim + derinlik → 4 ayak, 2 kuşak, köşelerde 2 derinlik bağlantısı; ayak uçlarına bağlantı yok', () => {
  const r = saseUyeler(SASE_HAZIR.masa, K40);
  assert.equal(role(r, 'Dikme').length, 4); assert.equal(role(r, 'Yatay').length, 2); assert.equal(role(r, 'Derinlik bağlantısı').length, 2);
  near(role(r, 'Dikme')[0].L, 750, 1e-6); near(role(r, 'Yatay')[0].L, 1080, 1e-6); near(role(r, 'Derinlik bağlantısı')[0].L, 580, 1e-6);
  near(r.W, 1160, 1e-6); near(r.D, 660, 1e-6); near(r.H, 750, 1e-6);
  assert.equal(role(saseUyeler({ ...SASE_HAZIR.masa, fb: 'hepsi' }, K40), 'Derinlik bağlantısı').length, 4);
  assert.equal(role(saseUyeler({ ...SASE_HAZIR.masa, fb: 'yok' }, K40), 'Derinlik bağlantısı').length, 0);
});
t('Aynı doğrultudaki çizgiler tek çubuk; T birleşimde ortadaki yatay dikmeye alınla; çaprazda V kesim', () => {
  const r = saseUyeler(SASE_HAZIR.dikmeli, K40);   // üst ve alt yatay ortadaki düğümden geçer
  assert.equal(r.members.length, 5); assert.equal(role(r, 'Yatay').length, 2); near(role(r, 'Yatay')[0].L, 1160, 1e-6);
  const orta = role(r, 'Dikme').find((m) => Math.abs(m.a[0]) < 1); near(orta.L, 760, 1e-6);   // 800 − 2 × 20
  const c = saseUyeler(SASE_HAZIR.capraz, K40), cap = role(c, 'Çapraz')[0];
  assert.equal(cap.kesim, '45°+45°/45°+45°'); assert.ok(cap.L > 1300 && cap.L < 1414);
});
t('Çapraz geçen iki çizgi: düşük öncelikli olan bölünür; 6 m uyarısı; temizleme', () => {
  const r = saseUyeler({ dg: [[-500, 500], [500, 500], [0, 0], [0, 1000], [0, 500]], ck: [[0, 4], [4, 1], [2, 4], [4, 3]], fd: 0 }, K40);
  // dikey geçen tam boy, yatay ikiye bölünür (iki T)
  assert.equal(role(r, 'Dikme').length, 1); assert.equal(role(r, 'Yatay').length, 2); near(role(r, 'Yatay')[0].L, 480, 1e-6);
  const u = saseUyeler({ dg: [[0, 0], [7000, 0]], ck: [[0, 1]] }, K40); assert.ok(u.uyarilar.some((x) => /6 m/.test(x)));
  const s = saseSanitize({ dg: [[0, 0], [0, 0.5], [1, 'a']], ck: [[0, 1], [0, 0], [0, 5]], fd: -3, fb: 'x' });
  assert.deepEqual(s, { dg: [[0, 0], [0, 0.5]], ck: [], fd: 0, fb: 'kose', fj: 'butt' });
});
t('Üçgenler kapalı ve hacim ≈ kesit alanı × eksen boyu; logic.js kesim listesi ve ağırlık', () => {
  const r = saseUyeler(SASE_HAZIR.cerceve, K40), A = 40 * 40 - 36 * 36;
  for (const m of r.members) near(hacim(saseUyeTris(m, K40)), A * m.Lc, A * m.Lc * 1e-6);
  const p = { type: 'frame', ...FRAME_DEFAULTS, fr: 'serbest', ...SASE_HAZIR.masa };
  const c = frameCalc(p);
  assert.deepEqual(c.cut.map((g) => [g.role, g.len, g.qty, g.cut]), [['Yatay', 1080, 2, 'düz/düz'], ['Dikme', 750, 4, 'düz/düz'], ['Derinlik bağlantısı', 580, 2, 'düz/düz']]);
  near(c.h, 750, 1e-6); near(c.kg, A * (2 * 1080 + 4 * 750 + 2 * 580) * 7.85e-6, 0.01);
  assert.equal(frameMembers(p).members.length, 8);
});

t('Çubuk başına profil: farklı profilli çubuk ayrı kesim satırı, birleşim kendi kesitine göre, ağırlık ayrı', () => {
  const PR = { k40: { name: 'Kutu 40×40×2', ...K40 }, k80: { name: 'Kutu 80×80×3', kind: 'rect', w: 80, h: 80, t: 3 } };
  const r = saseUyeler({ ...SASE_HAZIR.cerceve, ck: [[0, 1, 'k80'], [1, 2], [2, 3, 'k80'], [3, 0]] }, PR.k40, PR);
  for (const m of role(r, 'Dikme')) { assert.equal(m.pr.name, 'Kutu 80×80×3'); near(m.L, 640, 1e-6); }   // 600 + 2 × 20 (yataylar 40'lık)
  for (const m of role(r, 'Yatay')) near(m.L, 920, 1e-6);   // 1000 − 2 × 40 (dikme yüzü 80'lik)
  near(r.W, 1080, 1e-6);
  // farklı profilli aynı doğrultudaki çizgiler birleşmez
  assert.equal(saseUyeler({ dg: [[0, 0], [0, 500], [0, 1000]], ck: [[0, 1, 'k80'], [1, 2]] }, PR.k40, PR).members.length, 2);
  const c = frameCalc({ type: 'frame', ...FRAME_DEFAULTS, pf: 'k40', fr: 'serbest', fd: 0, dg: SASE_HAZIR.cerceve.dg, ck: [[0, 1, 'k80'], [1, 2], [2, 3, 'k80'], [3, 0]] });
  assert.deepEqual(c.cut.map((g) => [g.pr.name, g.role, g.qty]), [['Kutu 40×40×2', 'Yatay', 2], ['Kutu 80×80×3', 'Dikme', 2]]);
  near(c.kg, (304 * 2 * 920 + (6400 - 74 * 74) * 2 * 640) * 7.85e-6, 0.01);
  assert.deepEqual(saseSanitize({ dg: [[0, 0], [0, 500]], ck: [[0, 1, 'k80'], [0, 1, 'X Y']] }).ck, [[0, 1, 'k80']]);
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
