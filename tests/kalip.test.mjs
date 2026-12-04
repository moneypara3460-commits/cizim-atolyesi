// Çalıştır: node tests/kalip.test.mjs — enjeksiyon kalıbı: çıkma açısı, ters açı, izdüşüm alanı, kapama kuvveti, gölge prizması
import assert from 'node:assert/strict';
import { analiz, izdusumAlani, kapamaKuvveti, olcekle, golgePrizma, kalipBlogu, hacim, sinirKutu, sisir, govdeler, PLASTIKLER } from '../kalip.js';
const tests = []; const t = (n, f) => tests.push([n, f]);
const yakin = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, (m || '') + ' beklenen ' + b + ', bulunan ' + a);

// dörtgen: istenen normal yönüne göre kendini çevirir
function dortgen(out, nIst, a, b, c, d) {
  const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  if (n[0] * nIst[0] + n[1] * nIst[1] + n[2] * nIst[2] < 0) [b, d] = [d, b];
  out.push(...a, ...b, ...c, ...a, ...c, ...d);
}
function kutu(out, [x0, y0, z0], [x1, y1, z1]) {
  dortgen(out, [0, 1, 0], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
  dortgen(out, [0, -1, 0], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  dortgen(out, [1, 0, 0], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]);
  dortgen(out, [-1, 0, 0], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]);
  dortgen(out, [0, 0, 1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
  dortgen(out, [0, 0, -1], [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]);
  return out;
}
// kesik piramit: taban 20×20 (y=0), üst 10×10 (y=10) → yan yüzler 26,57° çıkma açılı
function kesikPiramit() {
  const o = [], A = 10, B = 5, H = 10;
  dortgen(o, [0, 1, 0], [-B, H, -B], [B, H, -B], [B, H, B], [-B, H, B]);
  dortgen(o, [0, -1, 0], [-A, 0, -A], [A, 0, -A], [A, 0, A], [-A, 0, A]);
  dortgen(o, [1, 1, 0], [A, 0, -A], [B, H, -B], [B, H, B], [A, 0, A]);
  dortgen(o, [-1, 1, 0], [-A, 0, -A], [-B, H, -B], [-B, H, B], [-A, 0, A]);
  dortgen(o, [0, 1, 1], [-A, 0, A], [A, 0, A], [B, H, B], [-B, H, B]);
  dortgen(o, [0, 1, -1], [-A, 0, -A], [A, 0, -A], [B, H, -B], [-B, H, -B]);
  return Float32Array.from(o);
}
// ters bardak: dış 20×10×20, alttan açık 16×8×16 cep
function bardak() {
  const o = [];
  dortgen(o, [0, 1, 0], [-10, 10, -10], [10, 10, -10], [10, 10, 10], [-10, 10, 10]);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {   // dış yanlar
    const p = (u, y) => (nx ? [10 * nx, y, u] : [u, y, 10 * nz]);
    dortgen(o, [nx, 0, nz], p(-10, 0), p(10, 0), p(10, 10), p(-10, 10));
    const q = (u, y) => (nx ? [8 * nx, y, u] : [u, y, 8 * nz]);   // cep duvarları (normal cebe doğru)
    dortgen(o, [-nx, 0, -nz], q(-8, 0), q(8, 0), q(8, 8), q(-8, 8));
  }
  dortgen(o, [0, -1, 0], [-8, 8, -8], [8, 8, -8], [8, 8, 8], [-8, 8, 8]);   // cep tavanı
  // alt halka (y=0): 4 şerit
  dortgen(o, [0, -1, 0], [-10, 0, -10], [10, 0, -10], [10, 0, -8], [-10, 0, -8]);
  dortgen(o, [0, -1, 0], [-10, 0, 8], [10, 0, 8], [10, 0, 10], [-10, 0, 10]);
  dortgen(o, [0, -1, 0], [-10, 0, -8], [-8, 0, -8], [-8, 0, 8], [-10, 0, 8]);
  dortgen(o, [0, -1, 0], [8, 0, -8], [10, 0, -8], [10, 0, 8], [8, 0, 8]);
  return Float32Array.from(o);
}

t('kesik piramit: yanlar 26,57° dişi tarafta, taban erkek; ters açı yok; hacim ve alan doğru', () => {
  const T = kesikPiramit();
  yakin(hacim(T), 10 / 3 * (400 + 100 + 200), 1e-6, 'hacim');
  const R = analiz(T, { eksen: '+y', minAci: 1 });
  assert.equal(R.tersSay, 0);
  yakin(R.enKucukAci, Math.atan(0.5) * 180 / Math.PI, 1e-3);
  yakin(R.alan.erkek, 400, 1e-6); yakin(R.alan.yetersiz, 0, 1e-9);
  assert.equal(R.seviye, 0, 'varsayılan ayırma düzlemi: erkek taraftaki uç');
  yakin(izdusumAlani(T, '+y'), 400, 400 * 0.02, 'izdüşüm');
  const R2 = analiz(T, { eksen: '+y', minAci: 30 });
  yakin(R2.alan.yetersiz, R.alan.disi - 100, 1e-6, '30° istenince yanlar yetersiz');
});
t('ters bardak (+Y): dış yanlar ve cep duvarları dik → "çıkma açısı gerekli", ters açı sayılmaz; tavan erkek', () => {
  const T = bardak();
  yakin(hacim(T), 20 * 10 * 20 - 16 * 8 * 16, 1e-6);
  const R = analiz(T, { eksen: '+y', minAci: 1 });
  assert.equal(R.tersSay, 0);
  yakin(R.alan.disi, 400, 1e-6); yakin(R.alan.erkek, 400 - 256 + 256, 1e-6); yakin(R.alan.yetersiz, 4 * 200 + 4 * 128, 1e-6);
  yakin(izdusumAlani(T, '+y'), 400, 8);
});
t('çıkıntı altında kalan yüz ters açı (undercut) olarak bulunur; yön çevrilince değişir', () => {
  const T = Float32Array.from(kutu(kutu([], [-2, 0, -2], [2, 4, 2]), [-10, 6, -10], [10, 8, 10]));
  const R = analiz(T, { eksen: '+y', minAci: 1 });
  assert.ok(R.tersSay >= 2, 'alt kutunun üst yüzü üstteki tabla altında kalır');
  yakin(R.alan.ters, 16, 1e-6);
  const S = analiz(T, { eksen: '+x', minAci: 1 });
  assert.equal(S.tersSay, 0, 'yandan çekmede ters açı yok');
});
t('izdüşüm alanı ve kapama kuvveti (kaba kural, ton-kuvvet/inç²)', () => {
  const A = 645.16 * 10;   // 10 inç²
  const K = kapamaKuvveti(A, 'abs');
  yakin(K.min, 2.5 * 10 * 0.907185, 1e-9); yakin(K.max, 4 * 10 * 0.907185, 1e-9);
  for (const P of Object.values(PLASTIKLER)) assert.ok(P.cekme[0] <= P.cekme[2] && P.cekme[2] <= P.cekme[1] && P.yog > 0.8 && P.yog < 1.6);
});
t('çekme payı: ölçüler (1 + %) katına çıkar, merkez yerinde kalır', () => {
  const T = kesikPiramit(), S = olcekle(T, 2);
  const a = sinirKutu(T), b = sinirKutu(S);
  yakin(b.max[0] - b.min[0], 20 * 1.02, 1e-5); yakin(b.max[1] - b.min[1], 10 * 1.02, 1e-5);
  yakin((b.max[1] + b.min[1]) / 2, (a.max[1] + a.min[1]) / 2, 1e-5);
  yakin(hacim(S), hacim(T) * 1.02 ** 3, 1e-3);
});
t('gölge prizması: bardağın içi erkek tarafa (tavan → ayırma düzlemi), kapalı ve dışa dönük', () => {
  const T = bardak();
  const P = golgePrizma(T, '+y', 0, 'erkek', 0.05);
  yakin(hacim(P), 16 * 16 * 8.05, 1e-3, 'hacim (+ = yüzler dışa dönük)');
  const b = sinirKutu(P); yakin(b.min[1], -0.05, 1e-6); yakin(b.max[1], 8, 1e-6); yakin(b.max[0], 8, 1e-6);
  assert.equal(golgePrizma(T, '+y', 0, 'disi').length, 0, 'dişi taraf prizması yok');
  // ayırma düzlemi yukarıda (y=4): tavan 8'de, prizma 4 - 0,05'e iner
  yakin(hacim(golgePrizma(T, '+y', 4, 'erkek', 0.05)), 256 * 4.05, 1e-3);
  // aynı parça ters çekilirse (−Y): tavan bu kez dişi tarafa bakar ve düzleme kadar iner
  yakin(hacim(golgePrizma(T, '-y', 0, 'disi', 0.05)), 16 * 16 * 8.05, 1e-3);
});
t('gölge prizması: düzlemi kesen eğik yüzler kırpılır; T kavşaklı ağda iç kenara duvar konmaz', () => {
  const T = kesikPiramit();
  // −Y çekme (dişi altta), düzlem y=5: +y'ye bakan yanların y<5 kısmı erkek (üst) tarafa doğru y=5'e kadar gölge atar:
  // gölge = 20×20×5 sütun − parçanın y∈[0,5] dilimi (kesik piramit 20×20 → 15×15)
  const P = golgePrizma(T, '-y', 5, 'erkek', 0);
  yakin(hacim(P), 2000 - 5 / 3 * (400 + 225 + 300), 1e-3, 'eğik yanların düzleme kadar gölgesi');
  const b = sinirKutu(P); yakin(b.max[1], 5, 1e-6); yakin(b.min[1], 0, 1e-6);
  // T kavşağı: üst yüz iki üçgen yerine dört üçgen + bir kenar ortası köşe
  const o = [];
  const H = 8;
  o.push(-8, H, -8, 0, H, -8, 0, H, 8); o.push(-8, H, -8, 0, H, 8, -8, H, 8);           // sol yarı (2 üçgen)
  o.push(0, H, -8, 8, H, -8, 8, H, 8); o.push(0, H, -8, 8, H, 8, 0, H, 0); o.push(0, H, 0, 8, H, 8, 0, H, 8); // sağ yarı: (0,H,0) T kavşağı
  const Q = o;   // hepsinin normali −y (erkek tarafa bakan tavan)
  const P2 = golgePrizma(Float32Array.from(Q), '+y', 0, 'erkek', 0);
  yakin(hacim(P2), 16 * 16 * 8, 1e-3);
  assert.equal(P2.length / 9, 5 * 2 + 6 * 2, 'üst + taban (5+5) ve 6 dış kenar duvarı; x=0 iç kenarına (T kavşağı) duvar yok');
});
t('birbirine yalnız değen gövdeler: temas yüzü ters açı sayılmaz, gölge atmaz', () => {
  const T = Float32Array.from(kutu(kutu([], [-10, 0, -10], [10, 10, 10]), [-5, 10, -5], [5, 20, 5]));   // göbek tablaya oturur
  assert.equal(govdeler(T).length, 2);
  const R = analiz(T, { eksen: '+y', minAci: 1 });
  assert.equal(R.tersSay, 0, 'göbeğin altı ve tablanın göbek altındaki kısmı iç yüz');
  yakin(R.alan.ic, 100, 1e-6, 'göbek alt yüzü (10 × 10) tümüyle iç yüz');
  yakin(golgePrizma(T, '+y', 0, 'erkek', 0.05, true).length, 0, 0, 'göbeğin alt yüzü (iç yüz) gölge atmaz');
  assert.ok(golgePrizma(T, '+y', 0, 'erkek', 0.05, false).length > 0, 'ayıklamasız: iç yüz gölge atardı');
});
t('şişirme: kutu her yönde δ büyür (köşeler ortalama normalle), hacim ≈ V + A·δ', () => {
  const T = Float32Array.from(kutu([], [0, 0, 0], [10, 20, 30]));
  const S = sisir(T, 0.01), b = sinirKutu(S);
  assert.ok(b.min.every((v) => v < 0 && v > -0.01) && b.max[0] > 10 && b.max[0] < 10.01, 'köşe δ/√3 kadar kayar');
  const A = 2 * (10 * 20 + 10 * 30 + 20 * 30), dS = hacim(S) - 6000;
  assert.ok(dS > 0 && dS < A * 0.01, 'hacim artışı yüzey × δ altında: ' + dS);
});
t('kalıp bloğu: pay eklenir, düzlemde ikiye bölünür, dişi +eksen tarafında', () => {
  const B = kalipBlogu({ min: [-10, 0, -10], max: [10, 10, 10] }, '+y', 0, 20);
  assert.deepEqual(B.erkek.min, [-30, -20, -30]); assert.deepEqual(B.erkek.max, [30, 0, 30]);
  assert.deepEqual(B.disi.min, [-30, 0, -30]); assert.deepEqual(B.disi.max, [30, 30, 30]);
  const C = kalipBlogu({ min: [-10, 0, -10], max: [10, 10, 10] }, '-y', 10, 20);
  assert.deepEqual(C.disi.max, [30, 10, 30]); assert.deepEqual(C.erkek.min, [-30, 10, -30]);
});

let ok = 0;
for (const [n, f] of tests) { try { f(); ok++; console.log('ok   ' + n); } catch (e) { console.log('HATA ' + n + '\n     ' + e.message); process.exitCode = 1; } }
console.log(ok + '/' + tests.length + ' geçti');
