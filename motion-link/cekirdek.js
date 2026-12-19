// MOTION LINK — modülleri birbirine bağlayan çekirdek (tarayıcıda; arayüz: ui.js).
// Gerçek bağlantı ile simülasyon iki AYRI bağlantı nesnesidir: simülasyon açıkken gerçek saate hiçbir şey gitmez ve
// arayüz her yerde "SİMÜLASYON" yazar. Mühendislik olayları yalnız etkin bağlantıya gider.
import { SaatBaglantisi, tarayiciDepo } from './baglanti.js?v=20261219b';
import { CELLY_TBEAT, dogrulanmisMi } from './suruculer.js?v=20261219b';
import { HaptikMotor } from './haptik.js?v=20261219a';
import { HareketMotoru } from './hareket.js?v=20261219a';
import { KontrolHakemi } from './hakem.js?v=20261219a';
import { SensorArastirma } from './arastirma.js?v=20261219a';
import { AndroidTasima, androidEklentisi } from './tasima-android.js?v=20261219a';
import { WebTasima } from './tasima-web.js?v=20261219a';
import { SimTasima } from './tasima-sim.js?v=20261219a';
import { olayDinle } from './olay.js?v=20261219a';
import { Yayici } from './yayici.js?v=20261219a';

const HAND_POINTER_ID = 7341;   // hand/pointer.js: parmakla kontrolün yapay işaretçisi (dokunma sayılmaz)

export function motionLinkKur({ pencere = window, belge = document, gorunum = null } = {}) {
  const depo = tarayiciDepo();
  const ML = new Yayici();
  const E = androidEklentisi(pencere);
  const gercekTasima = E ? new AndroidTasima(E) : new WebTasima(CELLY_TBEAT, pencere.navigator);
  const gercek = new SaatBaglantisi({ tasima: gercekTasima, depo });
  let sim = null;
  let aktif = gercek;

  const hakem = new KontrolHakemi();
  // Saatin sensör erişimi doğrulanınca sürücüde hareketSensoru DOGRULANDI yapılır; o zamana dek yalnız simülasyon
  const hareket = new HareketMotoru({}, { izinliKaynaklar: dogrulanmisMi(CELLY_TBEAT, 'hareketSensoru') ? ['sim', 'cihaz'] : ['sim'] });
  const arastirma = new SensorArastirma();
  const cikis = {
    get bagli() { return aktif.bagli; },
    get mesajKapasitesi() { return aktif.mesajKapasitesi; },
    titret: () => aktif.titret(),
    mesaj: (m) => aktif.mesaj(m),
  };
  const haptik = new HaptikMotor({ cikis, depo });

  const bagla = (B) => {
    B.on('durum', (d) => ML.emit('durum', { ...d, sim: B !== gercek }));
    B.on('gunluk', (k) => { if (B === aktif) ML.emit('gunluk', k); });
    B.on('kopma', (k) => {
      if (B !== aktif) return;
      haptik.bosalt();
      if (hareket.calisiyor) hareket.durdur('Saat bağlantısı koptu');
      if (gorunum) gorunum.birak();
      ML.emit('kopma', k);
    });
    B.on('bagli', (c) => { if (B === aktif) ML.emit('bagli', c); });
    B.on('cerceve', (c) => { if (B === aktif) arastirma.ekle(c); });
    B.on('tus', (t) => { if (B === aktif) tusIsle(t); });
  };
  // Saatin tuşları (Müzik ekranı: geri / oynat / ileri, Kamera, Telefonu bul) → yalnız görünüm işlemleri
  const TUS_ADIM = 6, TUS_PX = 20;
  function tusIsle(t) {
    let yapilan = 'yok sayıldı';
    if (!gercek.ayar.tusKontrol) yapilan = 'tuş kontrolü kapalı';
    else if (hakem.parmakAktif) yapilan = 'parmakla kontrol açık';
    else if (t.tus === 'ileri' || t.tus === 'geri') {
      if (gorunum) { const y = t.tus === 'ileri' ? 1 : -1; for (let i = 0; i < TUS_ADIM; i++) gorunum.uygula({ tur: 'dondur', dx: y * TUS_PX, dy: 0 }); gorunum.birak(); }
      yapilan = t.tus === 'ileri' ? 'sağa döndürüldü' : 'sola döndürüldü';
    } else if (t.tus === 'oynat') { const b = belge.querySelector('[data-act="fit"]'); if (b) b.click(); yapilan = 'ekrana sığdırıldı'; }
    else if (t.tus === 'kamera') { if (gorunum) gorunum.uygula({ tur: 'sec' }); yapilan = 'ortadaki parça seçildi'; }
    else if (t.tus === 'telefonuBul') { try { if (pencere.navigator.vibrate) pencere.navigator.vibrate([300, 150, 300]); } catch (e) { /* */ } yapilan = 'telefon titretildi'; }
    ML.emit('tus', { ...t, yapilan });
  }
  bagla(gercek);

  // mühendislik olayları → haptik
  olayDinle((o) => { const s = haptik.olay(o); ML.emit('olay', { o, sonuc: s }); });

  // hakem: gerçek dokunma / fare, parmakla kontrol, sesli komut
  // Motion Link panelinin kendi düğmeleri dokunma sayılmaz (yoksa "simüle bilek" düğmesi bileği hemen susturur)
  const panelde = (e) => !!(e.target && e.target.closest && e.target.closest('#ml-root'));
  const dokun = (e) => { if (e.isTrusted && e.pointerId !== HAND_POINTER_ID && !panelde(e)) { hakem.dokunma(); if (gorunum) gorunum.birak(); } };
  belge.addEventListener('pointerdown', dokun, true);
  belge.addEventListener('wheel', (e) => { if (e.isTrusted && !panelde(e)) hakem.dokunma(); }, { capture: true, passive: true });
  const nabizT = pencere.setInterval(() => {
    const h = pencere.__hand; hakem.parmak(!!(h && h.active));
    const mic = belge.getElementById('b-mic'); hakem.ses(!!(mic && mic.classList.contains('rec')));
    hareket.nabiz(Date.now());
    if (gorunum && hareket.calisiyor && !hakem.bilekIzinli().izin) gorunum.birak();
  }, 200);
  hareket.on('komut', (k) => {
    const iz = hakem.bilekIzinli();
    if (!iz.izin) { if (gorunum) gorunum.birak(); ML.emit('hakem', iz); return; }
    if (gorunum) gorunum.uygula(k);
  });
  hareket.on('dur', () => { if (gorunum) gorunum.birak(); });

  // simüle bilek: 50 Hz jiroskop örneği (yavaş sağa-sola + yukarı salınım). Yalnız 'sim' etiketli.
  let simHareketT = null;
  function simHareketBaslat(sure = 6000) {
    simHareketDurdur();
    hakem.bilek(true);
    hareket.baslat();
    const t0 = Date.now();
    simHareketT = pencere.setInterval(() => {
      const t = Date.now(), s = (t - t0) / 1000;
      if (t - t0 > sure) { simHareketDurdur(); return; }
      hareket.besle({ t, gx: 25 * Math.sin(s * 1.3), gy: 60 * Math.sin(s * 0.9), gz: 0, ax: 0, ay: 0, az: 1, kaynak: 'sim' });
    }, 20);
    ML.emit('hareket', { calisiyor: true });
  }
  function simHareketDurdur() {
    if (simHareketT) { pencere.clearInterval(simHareketT); simHareketT = null; }
    hareket.durdur('Simülasyon bitti'); hakem.bilek(false);
    if (gorunum) gorunum.birak();
    ML.emit('hareket', { calisiyor: false });
  }

  async function simulasyon(ac) {
    if (ac) {
      if (gercek.bagli || gercek.durum === 'yeniden') await gercek.kes();
      sim = new SaatBaglantisi({ tasima: new SimTasima({ batarya: 76 }) });
      bagla(sim); aktif = sim;
      await sim.baglan({ kimlik: 'SIM:00:00:00:00:01', ad: 'T-BEAT (SİMÜLASYON)' }, { kullanici: true });
    } else {
      if (sim) await sim.kes();
      aktif = gercek; sim = null;
      haptik.bosalt();
      ML.emit('durum', { durum: gercek.durum, cihaz: gercek.cihaz, mtu: gercek.mtu, uyum: gercek.uyum, batarya: gercek.batarya, hata: gercek.hata, gercek: true, sim: false });
    }
  }

  const api = {
    on: ML.on.bind(ML), off: ML.off.bind(ML), emit: ML.emit.bind(ML),
    surucu: CELLY_TBEAT, gercek, hakem, hareket, haptik, arastirma,
    get aktif() { return aktif; }, get sim() { return aktif !== gercek; },
    tasimaTuru: gercekTasima.tur, tasimaAdi: gercekTasima.ad,
    destek: () => gercekTasima.destek(),
    simulasyon, simHareketBaslat, simHareketDurdur,
    get simHareket() { return !!simHareketT; },
    kapat() { pencere.clearInterval(nabizT); simHareketDurdur(); },
  };
  // Android: kullanıcı "uygulama açılınca bağlan" seçtiyse ve daha önce bu saate kendisi bağlandıysa
  // Açılışta izin penceresi açılmaz: izin daha önce verilmemişse ya da Bluetooth kapalıysa hiçbir şey yapılmaz.
  if (gercek.ayar.acilistaBaglan && gercekTasima.tur === 'android') {
    gercekTasima.izinVar().then((ok) => { if (ok) return gercek.acilistaBaglan(); }).catch(() => {});
  }
  return api;
}
