// Çalıştır: node tests/ozellik.test.mjs
// Fotoğraftan model / yazıyla düzenle: standart delik, kama kanalı, dış diş — sunucu temizleyicisi ve uygulamaya açılması.
import assert from 'node:assert/strict';
import * as DLK from '../delik.js';
import { delikParcalari, kamaParcasi, disEkle } from '../scan/ozellik-ac.js';
import { photoToParts } from '../scan/photo-parts.js';
import { DELIK_OLCULERI, ozellikTemizle, disTemizle } from '../supabase/functions/_shared/ozellik.ts';
import { ilkelTemizle } from '../supabase/functions/_shared/duzen.ts';

const tests = [];
const t = (name, fn) => tests.push([name, fn]);
const yakin = (a, b, msg) => assert.ok(Math.abs(a - b) < 2e-3, (msg || '') + ' beklenen ' + b + ', bulunan ' + a);

t('sunucu ölçü listesi uygulamadaki delik tablosuyla aynı', () => {
  assert.deepEqual(DELIK_OLCULERI, DLK.OLCULER);
});

t('sunucu temizleyicisi: ölçü yazımı (m8x1.25 → M8), bilinmeyen tür düz, derinlik ya da boydan şart, standart dışı çaplı delik, kama yönü eksene dik', () => {
  const h = ozellikTemizle({ type: 'hole', kind: 'roket', std: 'm8x1.25', axis: 'y', dir: -1, x: 5, y: 20, z: 0, depth: 16, evil: 1 });
  assert.deepEqual(h, { type: 'hole', op: 'sub', kind: 'duz', axis: 'y', dir: -1, x: 5, y: 20, z: 0, through: false, std: 'M8', depth: 16 });
  assert.equal(ozellikTemizle({ type: 'hole', std: 'M8', axis: 'y' }), null, 'derinliksiz kör delik');
  assert.equal(ozellikTemizle({ type: 'hole', std: 'M7', through: true }), null, 'standart dışı ölçü, çap yok');
  assert.deepEqual(ozellikTemizle({ type: 'hole', d: 7.5, through: true, kind: 'havsa' }), { type: 'hole', op: 'sub', kind: 'duz', axis: 'y', dir: 1, x: 0, y: 0, z: 0, through: true, d: 7.5 });
  assert.equal(ozellikTemizle({ type: 'keyway', d: 25, l: 30, axis: 'y', side: '-y' }).side, '+x');
  assert.equal(ozellikTemizle({ type: 'keyway', d: 25, l: 30, axis: 'x', side: '+x' }).side, '+y');
  assert.equal(ozellikTemizle({ type: 'keyway', d: 200, l: 30 }).d, 150);
  assert.equal(ozellikTemizle({ type: 'box', w: 1 }), undefined, 'başka tür: çağıran devam eder');
  assert.equal(disTemizle('M12x1,5'), 'M12'); assert.equal(disTemizle('G1/2'), null);
  // yazıyla düzenle de aynı özellikleri kabul eder; silindirdeki diş alanı
  assert.equal(ilkelTemizle({ type: 'hole', kind: 'klavuz', std: 'M6', through: true }).std, 'M6');
  assert.equal(ilkelTemizle({ type: 'cylinder', d: 12, h: 30, thread: 'M12' }).thread, 'M12');
  assert.equal(ilkelTemizle({ type: 'cylinder', op: 'sub', d: 12, h: 30, thread: 'M12' }).thread, undefined);
});

t('M8 kademeli delik üst yüzeyden aşağı: gövde Ø9 (ISO 273 orta), kademe Ø14,25 × 8, 118° uç; parçalar malzemeden dışarı bakar', () => {
  const r = delikParcalari({ kind: 'kademe', std: 'M8', axis: 'y', dir: -1 }, [10, 20, 0], 16, 200);
  const [g, kd, uc] = r.parts;
  assert.deepEqual([g.type, g.d, g.y, g.h, g.rx, g.x], ['cylinder', 9, 4, 17, undefined, 10]);
  assert.deepEqual([kd.d, kd.y, kd.h], [14.25, 12, 9]);
  assert.equal(uc.type, 'cone'); assert.equal(uc.d, 0); assert.equal(uc.d2, 9); yakin(uc.y, 20 - 16 - DLK.ucBoyu(9), 'uç dipte'); yakin(uc.y + uc.h, 4, 'uç gövdeye değer');
  assert.ok(g.hole && g.hole.kademe.d === 14.25 && g.name.startsWith('M8 kademeli'));
  assert.equal(kd.name, g.name + ' · kademe');
});

t('kılavuz M6 yandan (+X yönünde delinir): yerel +y dışarı (rz 90), taban derin uçta; boydan boya', () => {
  const r = delikParcalari({ kind: 'klavuz', std: 'M6', axis: 'x', dir: 1, through: true }, [-30, 5, 0], 0, 70);
  assert.equal(r.parts.length, 1, 'boydan boyada uç yok');
  const g = r.parts[0];
  assert.deepEqual([g.d, g.rz, g.x, g.y, g.h], [5, 90, 40, 5, 71]);
  assert.equal(g.hole.thread.olcu, 'M6'); assert.equal(g.hole.thread.boydan, true);
});

t('kama kanalı: Ø25 mile 8 × 4 (DIN 6885), göbeğe 8 × 3,3; kutu eksene ve yöne göre', () => {
  const m = kamaParcasi({ on: 'shaft', axis: 'y', side: '+x' }, [0, 10, 0], 25, 30).part;
  assert.deepEqual([m.w, m.h, m.l, m.x, m.y, m.z], [5, 30, 8, 11, 10, 0]);
  assert.equal(m.name, 'Mil kama kanalı DIN 6885 8 × 4 (Ø25)');
  const g = kamaParcasi({ on: 'hub', axis: 'z', side: '-y' }, [0, 40, -10], 25, 20).part;
  // radyal 11,5 … 15,8 aşağı yönde; eksen z boyunca 20
  assert.deepEqual([g.w, g.h, g.l, g.z], [8, 4.3, 20, 0]);
  yakin(g.y, 40 - 15.8); assert.equal(g.kama.t, 3.3);
  assert.ok(kamaParcasi({ on: 'shaft' }, [0, 0, 0], 5, 10).hata);
});

t('dış diş: Ø12,3 tahmini silindir M12 dış çapına oturur, kozmetik diş (kaba adım 1,75)', () => {
  const o = { type: 'cylinder', d: 12.3, h: 30 };
  assert.equal(disEkle(o, 'M12'), 'M12');
  assert.equal(o.d, 12);
  assert.deepEqual(o.threads, [{ yan: 'dis', olcu: 'M12', d: 12, P: 1.75, bas: 0, boy: 30 }]);
  const kalin = { d: 20, h: 10 }; disEkle(kalin, 'M12'); assert.equal(kalin.d, 20, '%15ten fazla farkta çap değişmez');
});

t('fotoğraftan plaka: bilinen ölçüyle ×2 ölçeklenince konum ve derinlik ölçeklenir, standart delik çapı ölçeklenmez; mil dişi ve kama kanalı', () => {
  const res = { parts: [
    { type: 'box', op: 'add', w: 50, h: 5, l: 30, x: 0, y: 0, z: 0 },
    { type: 'hole', op: 'sub', kind: 'havsa', std: 'M5', axis: 'y', dir: -1, x: 20, y: 5, z: 10, through: true },
    { type: 'cylinder', op: 'add', axis: 'y', d: 6.2, h: 20, x: -15, y: 5, z: 0, thread: 'M6' },
    { type: 'keyway', op: 'sub', on: 'shaft', axis: 'y', d: 6.2, l: 8, x: -15, y: 15, z: 0, side: '+z' },
  ] };
  const m = photoToParts(res, 100, 'x');
  assert.equal(m.scale, 2);
  const g = m.parts.find((p) => p.hole);
  assert.equal(g.d, 5.5, 'M5 geçiş orta seri, ölçeklenmez'); assert.equal(g.x, 40); assert.equal(g.z, 20);
  const hv = m.parts.find((p) => /havşa$/.test(p.name || ''));
  assert.equal(hv.type, 'cone'); assert.ok(hv.d2 > hv.d);
  const mil = m.parts.find((p) => p.threads);
  assert.equal(mil.d, 12.4, 'ölçekli Ø12,4 → M6 ile %15 içinde değil, çap korunur');
  assert.ok(m.notes.some((n) => n.startsWith('Delik: M5 havşa')));
  const kama = m.parts.find((p) => p.kama);
  assert.equal(kama.kama.d, 12.4); assert.equal(kama.kama.b, 5);
  assert.ok(m.ok);
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n', e); }
}
process.exit(fail ? 1 : 0);
