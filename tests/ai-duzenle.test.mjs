// Çalıştır: node tests/ai-duzenle.test.mjs
// Yazıyla model düzenleme: model özeti, sunucu temizleyicisi ve değişikliklerin parçalara uygulanması.
import assert from 'node:assert/strict';
import { modelOzeti, duzenUygula, duzenOzeti } from '../scan/ai-duzenle.js';
import { duzenTemizle, ozetTemizle, ilkelTemizle, duzenIstegi } from '../supabase/functions/_shared/duzen.ts';
import { DEFAULTS } from '../logic.js';

const tests = [];
const t = (name, fn) => tests.push([name, fn]);

// fotoğraftaki gibi bir şişe: gövde kutu + boyun silindir
const sise = () => [
  { ...DEFAULTS, id: 1, type: 'box', op: 'add', name: 'Gövde', w: 40, h: 70, l: 25, x: 0, y: 0, z: 0 },
  { ...DEFAULTS, id: 2, type: 'cylinder', op: 'add', name: 'Boyun', d: 14, h: 15, x: 0, y: 69, z: 0 },
  { ...DEFAULTS, id: 3, type: 'cylinder', op: 'sub', name: 'Delik', d: 2, h: 90, x: 0, y: -1, z: 0 },
  { ...DEFAULTS, id: 4, type: 'cylinder', op: 'sub', name: 'kademe', aux: true, parent: 3, d: 4, h: 2, x: 0, y: 82, z: 0 },
];

t('modelOzeti: gizli ve yardımcı parçalar yok, temel şekillerin ölçüleri ve dünya sınır kutusu var, sıfır alan yazılmaz', () => {
  const p = sise(); p.push({ ...DEFAULTS, id: 5, type: 'box', op: 'add', hidden: true });
  const o = modelOzeti(p, new Map([[2, { min: [-7, 69, -7], max: [7, 84, 7] }]]));
  assert.deepEqual(o.map((q) => q.id), [1, 2, 3]);
  assert.deepEqual(o[1], { id: 2, name: 'Boyun', type: 'cylinder', op: 'add', d: 14, h: 15, y: 69, box: [[-7, 69, -7], [7, 84, 7]] });
  assert.equal(o[0].x, undefined);
});
t('sunucu özeti: kimliksiz / bilinmeyen alan atılır, sayılar sınırlı, ad kısaltılır', () => {
  const o = ozetTemizle([{ id: 1, name: '<b>Gövde</b>' + 'x'.repeat(80), type: 'box<script>', w: 40, evil: 'x', box: [[0, 0, 0], [1, 1, 1]] }, { name: 'kimliksiz' }, { id: 2.5 }]);
  assert.equal(o.length, 1);
  assert.equal(o[0].name.length, 50); assert.ok(!o[0].name.includes('<'));
  assert.equal(o[0].type, 'boxscript'); assert.equal(o[0].evil, undefined); assert.deepEqual(o[0].box, [[0, 0, 0], [1, 1, 1]]);
  assert.deepEqual(ozetTemizle('x'), []);
});
t('sunucu temizleyicisi: bilinmeyen kimlik ve işlem atılır, ilkel şekil fotoğraftaki kurallarla, ayarlar sınırlı', () => {
  const r = duzenTemizle({ notes: 'Kapak eklendi <x>', ops: [
    { action: 'add', name: 'Kapak', part: { type: 'revolve', op: 'add', axis: 'y', prof: [[0, 0], [9, 0], [9, 12], [0, 12]], x: 0, y: 78, z: 0 } },
    { action: 'add', part: { type: 'box', w: 0, h: 5, l: 5 } },
    { action: 'add', part: { type: 'bomb' } },
    { action: 'delete', id: 99 },
    { action: 'delete', id: 3 },
    { action: 'move', id: 1, dx: 5 },
    { action: 'move', id: 1 },
    { action: 'set', id: 2, set: { h: 25, d: -4, rz: 900, evil: 1 } },
    { action: 'rm', id: 1 },
  ] }, new Set([1, 2, 3]));
  assert.equal(r.notes, 'Kapak eklendi x');
  assert.deepEqual(r.ops.map((o) => o.action), ['add', 'delete', 'move', 'set']);
  assert.deepEqual(r.ops[3].set, { h: 25, rz: 360 });
  assert.equal(ilkelTemizle({ type: 'sphere', d: 0 }), null);
  assert.ok(duzenIstegi('üstüne kapak ekle', [{ id: 1 }]).includes('üstüne kapak ekle'));
});
t('duzenUygula: döndürme kapağı dünya koordinatında eklenir (ölçek / ortalama yok), delik ve yardımcısı silinir, taşıma ve ölçü', () => {
  const eski = sise();
  let id = 10;
  const r = duzenUygula(eski, { ops: [
    { action: 'add', name: 'Kapak', part: { type: 'revolve', op: 'add', axis: 'y', prof: [[0, 0], [9, 0], [9, 12], [0, 12]], x: 0, y: 78, z: 0 } },
    { action: 'add', name: 'Yan delik', part: { type: 'cylinder', op: 'sub', axis: 'x', d: 6, h: 44, x: -22, y: 30, z: 0 } },
    { action: 'delete', id: 3 },
    { action: 'move', id: 1, dx: 5, dz: -2 },
    { action: 'set', id: 2, set: { h: 25 } },
    { action: 'delete', id: 42 },
  ] }, () => id++, DEFAULTS);
  assert.equal(eski.length, 4, 'girdi değişmez'); assert.equal(eski[0].x, 0);
  assert.deepEqual(r.eklenen, [10, 11]);
  const kapak = r.parts.find((q) => q.id === 10);
  assert.equal(kapak.type, 'sketch'); assert.equal(kapak.mode, 'revolve'); assert.equal(kapak.y, 78); assert.equal(kapak.x, 0); assert.equal(kapak.name, 'Kapak');
  assert.equal(kapak.rx, 0, 'varsayılanlar konur');
  const delik = r.parts.find((q) => q.id === 11);
  assert.deepEqual([delik.op, delik.rz, delik.x, delik.y], ['sub', -90, -22, 30]);
  assert.ok(!r.parts.some((q) => q.id === 3 || q.id === 4), 'delik ve kademesi gitti');
  assert.deepEqual([r.parts[0].x, r.parts[0].z], [5, -2]);
  assert.equal(r.parts.find((q) => q.id === 2).h, 25);
  assert.deepEqual([r.silinen, r.degisen, r.atlanan], [1, 2, 1]);
  assert.equal(duzenOzeti(r), '2 parça eklendi · 2 parça değişti · 1 parça silindi');
  assert.equal(duzenOzeti(duzenUygula(eski, { ops: [] }, () => 1)), 'Değişiklik yok');
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n', e); }
}
process.exit(fail ? 1 : 0);
