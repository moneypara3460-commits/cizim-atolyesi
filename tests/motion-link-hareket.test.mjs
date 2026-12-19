// Çalıştır: node tests/motion-link-hareket.test.mjs
// MOTION CONTROL — hareket motoru (kalibrasyon, ölü bölge, titreşim süzgeci, hız sınırı, jest), kontrol hakemi ve
// sensör araştırma kaydı. Saatin sensör erişimi DOĞRULANMADIĞI için 'cihaz' kaynağı reddedilmeli.
import assert from 'node:assert/strict';
import { HareketMotoru, kalibrasyon, OneEuro, VARSAYILAN } from '../motion-link/hareket.js';
import { KontrolHakemi, DOKUNMA_SURESI } from '../motion-link/hakem.js';
import { SensorArastirma } from '../motion-link/arastirma.js';
import { paketle } from '../motion-link/protokol.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);
const durgun = (n = 30, gurultu = 0.5, sapma = { gx: 1.5, gy: -2, gz: 0.7 }) => Array.from({ length: n }, (_, i) => ({ t: i * 20, gx: sapma.gx + gurultu * Math.sin(i), gy: sapma.gy + gurultu * Math.cos(i), gz: sapma.gz, ax: 0, ay: 0, az: 1, kaynak: 'sim' }));

t('Kalibrasyon: hareketsiz bilekten sıfır sapması; hareketli ya da az örnekte reddeder', () => {
  const k = kalibrasyon(durgun());
  assert.equal(k.tamam, true); assert.ok(Math.abs(k.sapma.gx - 1.5) < 0.2); assert.ok(Math.abs(k.sapma.gy + 2) < 0.2);
  assert.equal(kalibrasyon(durgun(10)).tamam, false);
  assert.match(kalibrasyon(durgun(30, 20)).neden, /hareket etti/);
  assert.match(kalibrasyon(durgun().map((o) => ({ ...o, az: 9.8 }))).neden, /1 g olmalı/);
});
t('Cihaz kaynağı (doğrulanmamış saat sensörü) reddedilir; yalnız simülasyon işlenir', () => {
  const M = new HareketMotoru(); M.baslat();
  assert.equal(M.besle({ t: 0, gx: 0, gy: 100, gz: 0, kaynak: 'cihaz' }), null);
  assert.equal(M.besle({ t: 20, gx: 0, gy: 100, gz: 0, kaynak: 'cihaz' }), null);
  assert.equal(M.reddedilen, 2);
  M.besle({ t: 40, gx: 0, gy: 100, gz: 0, kaynak: 'sim' });
  const k = M.besle({ t: 60, gx: 0, gy: 100, gz: 0, kaynak: 'sim' });
  assert.equal(k.tur, 'dondur'); assert.ok(k.dx > 0);
});
t('Kapalıyken komut yok; ölü bölge küçük titremeyi yok sayar', () => {
  const M = new HareketMotoru();
  assert.equal(M.besle({ t: 0, gy: 100, kaynak: 'sim' }), null);
  M.baslat(); M.kalibreEt(durgun());
  let n = 0; for (let i = 0; i < 50; i++) if (M.besle({ t: i * 20, gx: 1.5 + 2 * Math.sin(i), gy: -2 + 2 * Math.cos(i), gz: 0.7, kaynak: 'sim' })) n++;
  assert.equal(n, 0, 'ölü bölge içindeki el titremesi hiç komut üretmedi');
});
t('Süzgeç titreşimi azaltır: gürültülü sabit hızda çıktı sapması girdiden çok küçük', () => {
  const F = new OneEuro(VARSAYILAN.minKesim, VARSAYILAN.beta);
  const giris = [], cikis = [];
  for (let i = 0; i < 300; i++) { const x = 60 + (i % 2 ? 15 : -15); giris.push(x); cikis.push(F.suz(x, i * 20)); }
  const ss = (a) => { const s = a.slice(100); const m = s.reduce((x, y) => x + y, 0) / s.length; return Math.sqrt(s.reduce((x, y) => x + (y - m) ** 2, 0) / s.length); };
  assert.ok(ss(cikis) < ss(giris) / 5, `süzülmüş ${ss(cikis).toFixed(2)} < ham ${ss(giris).toFixed(2)} / 5`);
  assert.ok(Math.abs(cikis[cikis.length - 1] - 60) < 5, 'ortalamaya oturur');
});
t('Hassasiyet ve ters eksen; hız sınırı ani savrulmayı kırpar; taşı modu', () => {
  const kos = (ayar, gy) => { const M = new HareketMotoru({ minKesim: 1000, ...ayar }); M.baslat(); M.besle({ t: 0, gy, kaynak: 'sim' }); return M.besle({ t: 100, gy, kaynak: 'sim' }); };
  const a = kos({}, 100), b = kos({ hassasiyet: 2 }, 100), c = kos({ tersX: true }, 100), d = kos({}, 5000), e = kos({ mod: 'tasi' }, 100);
  assert.ok(Math.abs(b.dx - 2 * a.dx) < 1e-6); assert.ok(Math.abs(c.dx + a.dx) < 1e-6);
  assert.ok(d.dx <= VARSAYILAN.encokHiz * 0.1 + 1e-6, 'en çok 360 °/s × 0,1 s'); assert.equal(e.tur, 'tasi');
});
t('Jestler: bilek çevirme yakınlaştırır (aralıklı), ani ivme seçer (aralıklı)', () => {
  const M = new HareketMotoru(); M.baslat();
  assert.deepEqual(M.besle({ t: 0, gz: 200, kaynak: 'sim' }), { tur: 'yakinlastir', yon: 1 });
  assert.equal(M.besle({ t: 100, gz: 200, kaynak: 'sim' }), null, '350 ms içinde ikinci adım yok');
  assert.deepEqual(M.besle({ t: 500, gz: -200, kaynak: 'sim' }), { tur: 'yakinlastir', yon: -1 });
  assert.deepEqual(M.besle({ t: 600, ax: 0, ay: 0, az: 3, kaynak: 'sim' }), { tur: 'sec' });
  assert.equal(M.besle({ t: 700, ax: 0, ay: 0, az: 3, kaynak: 'sim' }), null);
});
t('Veri kesilince (zaman aşımı) ve durdurulunca hareket durur, "dur" olayı yayılır', () => {
  const M = new HareketMotoru(); const dur = []; M.on('dur', (d) => dur.push(d.neden));
  M.baslat(); M.besle({ t: 0, gy: 50, kaynak: 'sim' });
  M.nabiz(300); assert.equal(M.calisiyor, true);
  M.nabiz(600); assert.equal(M.calisiyor, false); assert.deepEqual(dur, ['Sensör verisi kesildi']);
  assert.equal(M.besle({ t: 620, gy: 50, kaynak: 'sim' }), null);
  M.baslat(); M.durdur('Saat bağlantısı koptu'); assert.equal(dur[1], 'Saat bağlantısı koptu');
});
t('Hakem: parmakla kontrol, sesli komut ve dokunma bilek hareketini susturur', () => {
  let simdi = 10000; const H = new KontrolHakemi({ simdi: () => simdi });
  assert.equal(H.bilekIzinli().izin, false, 'kapalı');
  H.bilek(true); assert.equal(H.bilekIzinli().izin, true);
  H.parmak(true); assert.match(H.bilekIzinli().neden, /Parmakla/); H.parmak(false);
  H.ses(true); assert.match(H.bilekIzinli().neden, /Sesli/); H.ses(false);
  H.dokunma(); assert.match(H.bilekIzinli().neden, /Ekran/);
  simdi += DOKUNMA_SURESI; assert.equal(H.bilekIzinli().izin, true);
});
t('Araştırma kaydı: hiç veri yoksa açıkça söyler; hareketle artan komut türünü aday gösterir', () => {
  const A = new SensorArastirma();
  A.basla('hareketsiz', 0); A.bitir(10000);
  assert.match(A.analiz().sonuc, /hiç veri göndermedi/);
  A.temizle();
  A.basla('hareketsiz', 0);
  for (let i = 0; i < 3; i++) A.ekle({ cozum: { tamam: true, komut: 0x07, veri: Uint8Array.from([1]) }, zaman: i });
  A.basla('hareket', 10000);
  for (let i = 0; i < 100; i++) { const p = paketle(0x55, [i & 255, (i * 7) & 255]); A.ekle({ cozum: { tamam: true, komut: 0x55, veri: p.slice(8) }, zaman: 10000 + i * 100 }); }
  A.bitir(20000);
  const r = A.analiz();
  assert.deepEqual(r.adaylar.map((s) => s.komut), ['0x55']);
  assert.match(r.sonuc, /ipucu/);
  A.ekle({ cozum: { tamam: true, komut: 1, veri: [] } }); assert.equal(A.kayit.length, 103, 'aşama yokken kayıt alınmaz');
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
