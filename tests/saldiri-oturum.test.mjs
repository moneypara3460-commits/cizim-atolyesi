// Çalıştır: node tests/saldiri-oturum.test.mjs
// Kontrollü saldırı senaryoları — oturum güvenliği (web girişi, hesap/session.js):
//   oturum sabitleme / giriş CSRF: saldırganın kendi hesabının anahtarını içeren bağlantı (#access_token=…) bu sekmede
//   başlatılmamış bir girişte kabul edilmemeli; aksi hâlde kullanıcı sessizce saldırganın hesabına girer ve bulut yedeği
//   projelerini saldırgana yükler. Android tarafı: tests/mobil-pkce.test.mjs. Ağ yok, gerçek kullanıcı yok.
import assert from 'node:assert/strict';

const depo = (m = new Map()) => ({ getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m });
let adres = '';
globalThis.localStorage = depo();
globalThis.sessionStorage = depo();
globalThis.history = { replaceState: (_a, _b, u) => { adres = u; } };
globalThis.location = { hash: '', pathname: '/hesap/', search: '?bolum=makine', origin: 'https://ornek' };
const S = await import('../hesap/session.js');

const tests = [];
const t = (ad, f) => tests.push([ad, f]);
const sifirla = (hash) => { localStorage.m.clear(); sessionStorage.m.clear(); adres = ''; location.hash = hash; };

t('saldırı: başlatılmamış girişte dönüş adresindeki yabancı anahtar kabul edilmez, adresten silinir', () => {
  sifirla('#access_token=SALDIRGAN&refresh_token=SR&expires_in=3600');
  const r = S.takeSessionFromHash();
  assert.ok(r && r.error, 'hata dönmeli');
  assert.equal(S.getSession(), null, 'oturum yazılmamalı');
  assert.equal(adres, '/hesap/?bolum=makine', 'anahtar adres çubuğundan temizlenir');
});
t('saldırı: eski (30 dakikadan önce) başlatılmış giriş de kabul edilmez; bekleyen giriş tek kullanımlık', () => {
  sifirla('#access_token=X&refresh_token=Y&expires_in=3600');
  sessionStorage.setItem('cizim:giris-bekliyor', String(Date.now() - 31 * 60 * 1000));
  assert.ok(S.takeSessionFromHash().error);
  assert.equal(S.getSession(), null);
  sifirla('#access_token=A&refresh_token=R&expires_in=3600');
  S.girisBaslat();
  assert.equal(S.takeSessionFromHash().access_token, 'A');
  location.hash = '#access_token=SALDIRGAN&refresh_token=SR&expires_in=3600';
  assert.ok(S.takeSessionFromHash().error, 'ikinci bağlantı aynı bekleyen girişi kullanamaz');
  assert.equal(S.getSession().access_token, 'A', 'gerçek oturum değişmez');
});
t('meşru giriş: bu sekmede başlatılan Google girişinin dönüşü oturumu yazar', () => {
  sifirla('#access_token=A&refresh_token=R&expires_at=2000000000');
  S.girisBaslat();
  const s = S.takeSessionFromHash();
  assert.deepEqual(S.getSession(), { access_token: 'A', refresh_token: 'R', expires_at: 2000000000 });
  assert.equal(s.access_token, 'A');
  assert.equal(adres, '/hesap/?bolum=makine');
});
t('çıkış: oturum ve erişim önbelleği silinir', () => {
  sifirla('');
  localStorage.setItem('cizim:oturum', JSON.stringify({ access_token: 'A' })); localStorage.setItem('cizim:erisim', '{}');
  globalThis.fetch = () => Promise.resolve({ ok: true });
  S.logout();
  assert.equal(localStorage.getItem('cizim:oturum'), null); assert.equal(localStorage.getItem('cizim:erisim'), null);
});

let fail = 0;
for (const [ad, f] of tests) {
  try { await f(); console.log('ok    ' + ad); } catch (e) { fail++; console.log('FAIL  ' + ad + '\n      ' + e.message); }
}
console.log(fail ? `${fail} başarısız` : `${tests.length}/${tests.length} geçti`);
if (fail) process.exitCode = 1;
