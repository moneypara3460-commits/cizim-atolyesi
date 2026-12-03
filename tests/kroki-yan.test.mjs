// Çalıştır: node tests/kroki-yan.test.mjs
// Yan düzlemde (Z-Y) kroki: parçaya çevirme, geri çizime çevirme, yükseklik ve aynalama.
import assert from 'node:assert/strict';
import { sketchFromDraw, sketchToDraw, sketchHeight, mirrorPart } from '../logic.js';

const tests = [];
const t = (name, fn) => tests.push([name, fn]);
const draw = { mode: 'extrude', plane: 'right', h: 12, pts: [[10, 5], [50, 5], [50, 35], [10, 35]] };

t('yan kroki: u → Z merkezi, v tabanı → Y, X = 0; noktalar göreli', () => {
  const p = sketchFromDraw(draw);
  assert.equal(p.plane, 'right'); assert.equal(p.x, 0); assert.equal(p.y, 5); assert.equal(p.z, 30); assert.equal(p.h, 12);
  assert.deepEqual(p.pts, [[-20, 0], [20, 0], [20, 30], [-20, 30]]);
  assert.equal(sketchHeight(p), 30);
});
t('yan kroki geri çizime döner (mutlak u, v)', () => {
  const p = sketchFromDraw(draw);
  const d = sketchToDraw(p);
  assert.equal(d.plane, 'right'); assert.deepEqual(d.pts, draw.pts);
});
t("aynalama: X'e göre kroki değişmez (kalınlık X boyunca), Z'ye göre u ters döner", () => {
  const p = { id: 1, type: 'sketch', ...sketchFromDraw(draw) };
  const mx = mirrorPart(p, 2, 'x', 100, 0);
  assert.deepEqual(mx.pts, p.pts); assert.equal(mx.x, 200);
  const mz = mirrorPart(p, 3, 'z', 0, 0);
  assert.deepEqual(mz.pts, p.pts.map(([u, v]) => [-u, v])); assert.equal(mz.z, -30);
});

let fail = 0;
for (const [name, fn] of tests) { try { await fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n', e); } }
process.exit(fail ? 1 : 0);
