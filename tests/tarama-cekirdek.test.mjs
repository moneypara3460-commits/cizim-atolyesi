// Çalıştır: node tests/tarama-cekirdek.test.mjs
// Canlı tarama (ARCore ham derinlik) çekirdeği: mobil/yerel/tarama/*.java saf Java'dır; burada JVM'de derlenip
// tests/java/TaramaCekirdekTest.java ile sentetik derinlik kareleri (bilinen küre) üzerinde denenir, üretilen PLY de
// uygulamanın tarama hattında (scan/mesh-import.js + mesh-tools.js) okunur. Sonuçlar algoritma doğruluğudur;
// telefonun derinlik ölçümünün fiziksel hassasiyeti DEĞİLDİR. javac yoksa test atlanır (CI'da JDK var).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseMesh } from '../scan/mesh-import.js';
import { prepare } from '../scan/mesh-tools.js';

// Yayın derlemesi testinde testler dist/ içinden çalışır; Java kaynağı (mobil/) dağıtıma girmez, depo kökünde aranır
const kok = [path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')]
  .find((k) => fs.existsSync(path.join(k, 'mobil/yerel/tarama'))) || null;
if (!kok) { console.log('atlandı: mobil/yerel/tarama yok (yayın derlemesi)'); process.exit(0); }
const jv = spawnSync('javac', ['-version'], { encoding: 'utf8' });
if (jv.status !== 0) { console.log('atlandı: javac yok'); process.exit(0); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tarama-'));
const kaynak = fs.readdirSync(path.join(kok, 'mobil/yerel/tarama')).filter((f) => f.endsWith('.java')).map((f) => path.join(kok, 'mobil/yerel/tarama', f));
const testler = fs.readdirSync(path.join(kok, 'tests/java')).filter((f) => f.endsWith('.java')).map((f) => path.join(kok, 'tests/java', f));
const c = spawnSync('javac', ['-encoding', 'UTF-8', '-d', tmp, ...kaynak, ...testler], { encoding: 'utf8' });
let fail = 0;
if (c.status !== 0) { console.log('FAIL  javac\n' + c.stderr); process.exit(1); }
console.log('ok    saf Java çekirdeği derlendi (' + kaynak.length + ' dosya, Android bağımlılığı yok)');
const ply = path.join(tmp, 'kure.ply');
const r = spawnSync('java', ['-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-cp', tmp, 'com.cizimatolyesi.app.TaramaCekirdekTest', ply], { encoding: 'utf8', timeout: 240000 });
process.stdout.write(r.stdout.split('\n').filter((l) => !/^\s*$|tümü geçti/.test(l)).map((l) => l + '\n').join(''));
if (r.status !== 0) { fail++; console.log('FAIL  JVM testleri\n' + r.stderr); }

const r2 = spawnSync('java', ['-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-cp', tmp, 'com.cizimatolyesi.app.IsikMotoruTest'], { encoding: 'utf8', timeout: 120000 });
process.stdout.write(r2.stdout.split('\n').filter((l) => !/^\s*$|tümü geçti/.test(l)).map((l) => l + '\n').join(''));
if (r2.status !== 0) { fail++; console.log('FAIL  LUMEN ışık motoru testleri\n' + r2.stderr); }

const t = (ad, fn) => { try { fn(); console.log('ok    ' + ad); } catch (e) { fail++; console.log('FAIL  ' + ad + '\n      ' + e.message); } };
t('PLY uygulamanın tarama hattında okunur: birim mm, küre R 100 ± 1 mm, hacim ± %2', () => {
  const m = parseMesh(new Uint8Array(fs.readFileSync(ply)), 'canli-tarama.ply');
  assert.ok(m.tris.length > 9 * 20000, 'üçgen sayısı');
  const p = prepare(m.tris, { unit: 1 });
  const V = p.mesh.V; let cx = 0, cy = 0, cz = 0; const n = V.length / 3;
  for (let i = 0; i < n; i++) { cx += V[3 * i]; cy += V[3 * i + 1]; cz += V[3 * i + 2]; }
  cx /= n; cy /= n; cz /= n;
  let s = 0; for (let i = 0; i < n; i++) s += Math.hypot(V[3 * i] - cx, V[3 * i + 1] - cy, V[3 * i + 2] - cz);
  const R = s / n;
  assert.ok(Math.abs(R - 100) < 1, 'yarıçap ' + R.toFixed(2));
  const Vk = 4 / 3 * Math.PI * 1e6;
  assert.ok(Math.abs(p.info.volume - Vk) / Vk < 0.02, 'hacim ' + p.info.volume.toFixed(0));
  assert.equal(p.info.inverted, false);
  console.log('      ortalama yarıçap ' + R.toFixed(2) + ' mm, hacim ' + (p.info.volume / 1000).toFixed(1) + ' cm³ (gerçek ' + (Vk / 1000).toFixed(1) + '), ' + (p.mesh.F.length / 3) + ' üçgen, ' + 'açık kenar ' + p.info.openEdges + ', manifold olmayan ' + p.info.nonManifold);
});
fs.rmSync(tmp, { recursive: true, force: true });
console.log(fail ? fail + ' başarısız' : 'tümü geçti');
process.exit(fail ? 1 : 0);
