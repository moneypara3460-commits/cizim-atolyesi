// Çalıştır: node tests/three-yama.test.mjs — dejenere üçgende Triangle.getInterpolation yaması (CSG ışın hatası)
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three@0.160.0/build/three.module.js';
import { threeYama } from '../three-yama.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const nA = V(0, 0, 1), nB = V(0, 0, 1), nC = V(0, 0, 1);

t('Yamasız three 0.160: sıfır alanlı üçgende null döner (hatanın kaynağı)', () => {
  assert.equal(THREE.Triangle.getInterpolation(V(1, 0, 0), V(0, 0, 0), V(1, 0, 0), V(2, 0, 0), nA, nB, nC, new THREE.Vector3()), null);
});
t('Yamalı: dejenere üçgende sıfır vektör (null değil); normal üçgende sonuç değişmez; iki kez uygulanmaz', () => {
  const p = V(0.25, 0.25, 0), a = V(0, 0, 0), b = V(1, 0, 0), c = V(0, 1, 0);
  const once = THREE.Triangle.getInterpolation(p, a, b, c, V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), new THREE.Vector3()).toArray();
  assert.equal(threeYama(THREE), true); assert.equal(threeYama(THREE), false);
  const r = THREE.Triangle.getInterpolation(V(1, 0, 0), V(0, 0, 0), V(1, 0, 0), V(2, 0, 0), nA, nB, nC, new THREE.Vector3());
  assert.ok(r && r.x === 0 && r.y === 0 && r.z === 0 && r.dot(V(0, 1, 0)) === 0);
  assert.deepEqual(THREE.Triangle.getInterpolation(p, a, b, c, V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), new THREE.Vector3()).toArray(), once);
  // örnek yöntemi de (Triangle.prototype.getInterpolation) yamalı statiği kullanır
  const tri = new THREE.Triangle(V(0, 0, 0), V(1, 1, 1), V(2, 2, 2));
  assert.ok(tri.getInterpolation(V(1, 1, 1), new THREE.Vector2(1, 0), new THREE.Vector2(0, 1), new THREE.Vector2(1, 1), new THREE.Vector2()) !== null);
});

console.log(fail ? `\n${fail} test BAŞARISIZ` : '\nHepsi geçti');
process.exit(fail ? 1 : 0);
