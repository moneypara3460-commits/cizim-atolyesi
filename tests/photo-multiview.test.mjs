// Çalıştır: node tests/photo-multiview.test.mjs — çoklu görünüş fotoğraftan model: görünüş seti, referans ölçü, eksene göre ölçekleme
import assert from 'node:assert/strict';
import { PHOTO_VIEWS, validatePhotoSet, validateReferenceDimension } from '../scan/photo-multiview.js';
import { photoToParts, partsBounds } from '../scan/photo-parts.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const file = (name = 'x.jpg', size = 100, type = 'image/jpeg') => ({ name, size, type });
const four = PHOTO_VIEWS.map((v) => ({ view: v.id, file: file() }));

t('Görünüş seti: dört zorunlu görünüş, isteğe bağlı fazlası, en fazla sekiz, boyut sınırı', () => {
  assert.equal(validatePhotoSet(four).ok, true, 'four required views pass');
  assert.equal(validatePhotoSet(four.slice(0, 3)).ok, false, 'three views rejected');
  assert.ok(validatePhotoSet(four.slice(0, 3)).errors.some((x) => x.includes('perspective')), 'missing perspective reported');
  assert.equal(validatePhotoSet([...four, { view: 'back', file: file() }]).ok, true, 'optional fifth view accepted');
  assert.equal(validatePhotoSet([...four, ...Array.from({ length: 5 }, (_, i) => ({ view: 'detail' + i, file: file() }))]).ok, false, 'more than eight rejected');
  assert.equal(validatePhotoSet(four.map((p, i) => (i === 0 ? { ...p, file: file('large.jpg', 61 * 1024 * 1024) } : p))).ok, false, 'oversized image rejected');
  // telefon fotoğrafları büyük olur; göndermeden önce 1600 px'e küçültüldüğü için ham toplam boyut sınır değildir
  const big = [...four, { view: 'back' }, { view: 'bottom' }].map((p) => ({ view: p.view, file: file(p.view + '.jpg', 9 * 1024 * 1024) }));
  assert.equal(validatePhotoSet(big).ok, true, '6 × 9 MB telefon fotoğrafı kabul edilir: ' + validatePhotoSet(big).errors.join(','));
});

t('Referans ölçü: geçerli eksen ve pozitif değer', () => {
  assert.equal(validateReferenceDimension('diameter', '95').ok, true);
  assert.equal(validateReferenceDimension('x', '0').ok, false);
  assert.equal(validateReferenceDimension('unknown', '20').ok, false);
  assert.equal(validateReferenceDimension('y', '42.5').mm, 42.5);
});

t('Ölçekleme seçilen eksene göre, oranlar korunur (kutu)', () => {
  const geometry = { confidence: 'medium', parts: [{ type: 'box', op: 'add', w: 100, h: 50, l: 20, x: 0, y: 0, z: 0 }] };
  const sx = partsBounds(photoToParts(geometry, 200, 'x').parts).size;
  assert.equal(Math.round(sx[0]), 200); assert.equal(Math.round(sx[1]), 100);
  const sy = partsBounds(photoToParts(geometry, 150, 'y').parts).size;
  assert.equal(Math.round(sy[1]), 150); assert.equal(Math.round(sy[0]), 300);
});

t('Delikli burç: X genişliği 90 mm → Ø40×60 gövde Ø90×135, Ø20×64 delik Ø45×144 (e2e C-Foto ile aynı veri)', () => {
  const res = { confidence: 'medium', parts: [{ type: 'cylinder', op: 'add', axis: 'y', d: 40, h: 60, x: 0, y: 0, z: 0 }, { type: 'cylinder', op: 'sub', axis: 'y', d: 20, h: 64, x: 0, y: -2, z: 0 }] };
  const r = photoToParts(res, 90, 'x');
  assert.equal(r.scale, 2.25);
  assert.deepEqual([r.parts[0].d, r.parts[0].h], [90, 135]);
  assert.deepEqual([r.parts[1].op, r.parts[1].d, r.parts[1].h], ['sub', 45, 144]);
  const ry = photoToParts(res, 90, 'y');   // aynı ölçü Y'ye verilirse boy 90 olur
  assert.deepEqual([ry.parts[0].d, ry.parts[0].h], [60, 90]);
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
