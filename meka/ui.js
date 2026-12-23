// Mekatronik Mühendisliği — sekme arayüzü (1. aşama: hesap ve seçim motoru).
// api: { render(), toast(m), name(), saveBlob(blob, name) }
// Girdiler bu cihazda saklanır (cizim:meka). Hesaplar meka/calc.js'te; bu dosya yalnız gösterir.
import { csvDil, metinDil, dilKodu } from '../dil/cikti.js?v=20261225a';
import { screwAxis, bearingLife, pneumatic, pickCylinder, reportLines, SCREW_DEFAULTS, BEARING_DEFAULTS, PNEU_DEFAULTS, SCREW_MOUNT, ISO281_A1, CYL_ROD, BASLIK, GIRDI_ADI, beltAxis, rackAxis, rotaryTable, gearbox, shaft, BELT_DEFAULTS, RACK_DEFAULTS, TABLE_DEFAULTS, GEARBOX_DEFAULTS, SHAFT_DEFAULTS, YUZEY, CENTIK, GUV_KE } from './calc.js?v=20261129b';
import { KINDS, SLOTS, sanitize, addItem, removeItem, itemById, missing, applyLinks, linkChecks, bomRows, bomCSV, libAdd, libSanitize, HESAP_ADI } from './tree.js?v=20261129b';
import { pdfDoc } from '../tx/pdf.js?v=20261225a';
import { createElekUI } from './elec-ui.js?v=20261225a';
import { createPlcUI } from './plc-ui.js?v=20261225a';
import { plcSanitize } from './plc.js?v=20261225a';
import { createGuvUI } from './guv-ui.js?v=20261225a';
import { guvSanitize } from './guv.js?v=20261119a';
import { createSimUI } from './sim-ui.js?v=20261225a';
import { createKamUI } from './kam-ui.js?v=20261225a';
import { createHareketUI, hareketSanitize } from './hareket-ui.js?v=20261225a';
import { createCevrimUI } from './cevrim-ui.js?v=20261225a';
import { cevrimSanitize } from './cevrim.js?v=20261225a';
import { createMekUI, mekSanitize } from './mek-ui.js?v=20261225a';
import { midenRulmana, midenKamaya, uygula, motordanYuk, yukAktar } from './aktarim.js?v=20261128c';
import { createTeklifUI } from './teklif-ui.js?v=20261225a';
import { teklifSanitize } from './teklif.js?v=20261128b';
import { muhendislikOlayi } from '../motion-link/olay.js?v=20261219a';
import { mekaOlayi } from '../motion-link/kurallar.js?v=20261219a';
import { createDfaUI } from './dfa-ui.js?v=20261225a';
import { dfaSanitize } from './dfa.js?v=20261128a';
import { kamSanitize } from './kam.js?v=20261225a';
import { simSanitize, simule } from './sim.js?v=20261225a';
import { createIzUI } from './iz-ui.js?v=20261225a';
import { izSanitize } from './iz.js?v=20261119c';
import { elekSystem, bagliDeger, yukEkle } from './elec.js?v=20261225a';
import { plcCheck } from './plc.js?v=20261225a';
import { guvOzet } from './guv.js?v=20261119a';
import { elekSanitize, elekRapor } from './elec.js?v=20261225a';
import { kamHesap, kamRapor } from './kam.js?v=20261225a';
import { cevrimHesap, cevrimRapor } from './cevrim.js?v=20261225a';
import { plcRapor } from './plc.js?v=20261225a';
import { guvRapor } from './guv.js?v=20261119a';
import { simRapor } from './sim.js?v=20261225a';
import { teklifHesap, teklifRapor } from './teklif.js?v=20261128b';
import { dfaHesap, dfaRapor } from './dfa.js?v=20261128a';
import { raporPDF } from './proje-rapor.js?v=20261225a';
import { createBakimUI } from './bakim-ui.js?v=20261225a';
import { ceSanitize, ceKontrol, standartlar, beyanTaslak, ceGiris, duzenleme, CE_ALAN } from './ce.js?v=20261129a';
import { bakimSanitize } from './bakim.js?v=20261128a';
import { satinSanitize, satinAlma, satinCSV, satinRapor, PLAKALAR } from './satinalma.js?v=20261129a';

const KEY = 'cizim:meka';   // 1. aşamada girdiler burada tutuluyordu (geçiş için okunur)
const LIB = 'cizim:meka-lib';   // bileşen kütüphanesi (bu cihazda)
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nf = (v, d = 3) => (v == null || !Number.isFinite(v) ? '—' : v.toLocaleString('tr-TR', Math.abs(v) >= 1000 ? { maximumFractionDigits: 0 } : Math.abs(v) >= 1 ? { maximumFractionDigits: d } : { maximumSignificantDigits: 4 }));

// alan tanımları: [anahtar, etiket, birim, adım]
const F_SCREW = [
  ['Yük', [['m', 'Taşınan kütle', 'kg', 0.1], ['mu', 'Kılavuz sürtünme katsayısı μ', '', 0.001], ['aci', 'Eğim (0 yatay, 90 düşey)', '°', 1], ['Fdis', 'Dış kuvvet (işlem kuvveti)', 'N', 1]]],
  ['Bilyalı vida', [['P', 'Hatve', 'mm', 1], ['d', 'Vida çapı', 'mm', 1], ['dr', 'Diş dibi çapı (katalog)', 'mm', 0.1], ['L', 'Yataklar arası boy', 'mm', 1], ['mount', 'Yataklama'], ['etaS', 'Vida verimi ηv', '', 0.01]]],
  ['Aktarma', [['i', 'Oran (motor devri / vida devri)', '', 0.1], ['etaG', 'Redüktör / kayış verimi', '', 0.01], ['Jc', 'Kaplin ataleti', 'kg·m²', 0.000001]]],
  ['Hareket', [['strok', 'Strok', 'mm', 1], ['v', 'En yüksek hız', 'm/s', 0.01], ['ta', 'Hızlanma = yavaşlama süresi', 's', 0.01], ['td', 'Bekleme süresi', 's', 0.1], ['tutma', 'Beklemede yükü tutan']]],
  ['Vida ve kızak ömrü (katalogdan; 0 = hesaplama)', [['Ca', 'Vida dinamik yük sayısı C_a', 'N', 100], ['Ck', 'Kızak arabası dinamik yük sayısı C', 'N', 100], ['nk', 'Kızak araba sayısı', 'adet', 1], ['kBaz', 'Kızak C değeri hangi yol için'], ['fw', 'Yük katsayısı f_w (düzgün 1–1,2 · normal 1,2–1,5 · darbeli 1,5–2)', '', 0.1], ['hedefH', 'Hedef ömür', 'saat', 1000]]],
  ['Motor (katalogdan)', [['Jm', 'Rotor ataleti', 'kg·m²', 0.000001], ['Tn', 'Anma torku', 'N·m', 0.01], ['Tmax', 'En yüksek tork', 'N·m', 0.01], ['nmax', 'En yüksek devir', 'dev/dk', 100], ['SF', 'Güvenlik katsayısı (RMS)', '', 0.1], ['oranSinir', 'İzin verilen atalet oranı', ': 1', 1], ['motorTip', 'Motor tipi'], ['Tv', 'Step: en yüksek devirdeki çekme torku (eğriden)', 'N·m', 0.01], ['SFs', 'Step: adım kaçırma güvenliği', '', 0.1]]],
];
const F_BEAR = [['Rulman', [['tip', 'Tip'], ['C', 'Dinamik yük sayısı C (katalog)', 'N', 100], ['Fr', 'Radyal yük Fr', 'N', 10], ['Fa', 'Eksenel yük Fa', 'N', 10], ['X', 'X katsayısı', '', 0.01], ['Y', 'Y katsayısı', '', 0.01], ['n', 'Devir', 'dev/dk', 10], ['guv', 'Güvenilirlik'], ['hedef', 'Hedef ömür', 'saat', 1000]]]];
const F_MOTOR = ['Motor (katalogdan)', [['Jm', 'Rotor ataleti', 'kg·m²', 0.000001], ['Tn', 'Anma torku', 'N·m', 0.01], ['Tmax', 'En yüksek tork', 'N·m', 0.01], ['nmax', 'En yüksek devir', 'dev/dk', 100], ['SF', 'Güvenlik katsayısı (RMS)', '', 0.1], ['oranSinir', 'İzin verilen atalet oranı', ': 1', 1], ['motorTip', 'Motor tipi'], ['Tv', 'Step: en yüksek devirdeki çekme torku (eğriden)', 'N·m', 0.01], ['SFs', 'Step: adım kaçırma güvenliği', '', 0.1]]];
const F_LIN = (kayis) => [
  ['Yük', [['m', 'Taşınan kütle', 'kg', 0.1], ['mu', 'Kılavuz sürtünme katsayısı μ', '', 0.001], ['aci', 'Eğim (0 yatay, 90 düşey)', '°', 1], ['Fdis', 'Dış kuvvet (işlem kuvveti)', 'N', 1]]],
  [kayis ? 'Triger kayış ve kasnaklar' : 'Kremayer ve pinyon', [['Dp', kayis ? 'Kasnak bölüm çapı' : 'Pinyon bölüm çapı (modül × diş sayısı)', 'mm', 0.1], ['Jp', kayis ? 'Kasnak ataleti (her biri; tahrik + avara)' : 'Pinyon ataleti', 'kg·m²', 0.000001], ...(kayis ? [['mb', 'Kayış kütlesi', 'kg', 0.01]] : []), ['eta', 'Verim η', '', 0.01], ['Fizin', kayis ? 'Kayışın izin verilen çekme kuvveti (katalog)' : 'İzin verilen teğetsel kuvvet (katalog)', 'N', 10]]],
  ['Aktarma', [['i', 'Oran (motor devri / ' + (kayis ? 'kasnak' : 'pinyon') + ' devri)', '', 0.1], ['etaG', 'Redüktör verimi', '', 0.01], ['Jc', 'Kaplin + redüktör giriş ataleti', 'kg·m²', 0.000001]]],
  ['Hareket', [['strok', 'Strok', 'mm', 1], ['v', 'En yüksek hız', 'm/s', 0.01], ['ta', 'Hızlanma = yavaşlama süresi', 's', 0.01], ['td', 'Bekleme süresi', 's', 0.1], ['tutma', 'Beklemede yükü tutan']]],
  F_MOTOR,
];
const F_TABLE = [
  ['Tabla ve yük', [['M', 'Tabla kütlesi (dolu disk)', 'kg', 0.1], ['Dt', 'Tabla çapı', 'mm', 1], ['Jek', 'Fikstür + parça ataleti', 'kg·m²', 0.0001], ['Tsur', 'Tabla yatağı sürtünme torku', 'N·m', 0.1]]],
  ['İndeksleme', [['aci', 'Bir adımda dönüş açısı', '°', 1], ['tm', 'Hareket süresi', 's', 0.01], ['ka', 'Hızlanma payı (ta / t_hareket, en çok 0,5)', '', 0.01], ['td', 'Bekleme (işlem) süresi', 's', 0.1]]],
  ['Aktarma', [['i', 'Redüktör oranı', '', 1], ['etaG', 'Redüktör verimi', '', 0.01], ['Jc', 'Kaplin + redüktör giriş ataleti', 'kg·m²', 0.000001]]],
  F_MOTOR,
];
const F_GEAR = [
  ['Uygulamanın istediği (eksen / tabla hesabından)', [['T2rms', 'Sürekli (RMS) çıkış torku', 'N·m', 0.1], ['T2tepe', 'Tepe çıkış torku', 'N·m', 0.1], ['n2', 'Çıkış devri', 'dev/dk', 1], ['n1', 'Motor devri', 'dev/dk', 100], ['fs', 'Servis katsayısı fs (katalog tablosundan)', '', 0.05]]],
  ['Redüktör (katalogdan)', [['i', 'Oran', '', 1], ['T2N', 'Anma çıkış torku', 'N·m', 1], ['T2max', 'En yüksek çıkış torku', 'N·m', 1], ['n1max', 'İzin verilen giriş devri', 'dev/dk', 100], ['eta', 'Verim', '', 0.01]]],
];
const F_SHAFT = [
  ['Yükleme', [['durum', 'Yükleme durumu'], ['F', 'Kuvvet (bileşke)', 'N', 10], ['L', 'Yataklar arası / konsol boyu', 'mm', 1], ['a', 'Yükün sol yatağa uzaklığı', 'mm', 1], ['T', 'İletilen tork', 'N·m', 0.1]]],
  ['Mil ve malzeme', [['d', 'Mil çapı', 'mm', 0.5], ['E', 'Elastisite modülü (çelik 210 000)', 'MPa', 1000], ['Re', 'Akma dayanımı Re (malzeme)', 'MPa', 5], ['Sgerek', 'İstenen statik güvenlik', '', 0.1]]],
  ['Sınırlar', [['yIzin', 'İzin verilen sehim (0 = kontrol yok)', 'mm', 0.01], ['tIzin', 'İzin verilen yatak eğimi (0 = kontrol yok)', 'rad', 0.0001]]],
  ['Yorulma (dönen mil)', [['donen', 'Mil dönüyor mu'], ['Rm', 'Çekme dayanımı Rm (S355 ~510, C45 ıslah ~700)', 'MPa', 10], ['yuzey', 'Yüzey'], ['centik', 'En kötü çentik (yük bölgesinde)'], ['guvY', 'Güvenilirlik'], ['nYor', 'İstenen yorulma güvenliği', '', 0.1]]],
];
const F_PNEU = [['Silindir', [['D', 'İç çap (standart)'], ['strok', 'Strok', 'mm', 1], ['p', 'Çalışma basıncı', 'bar', 0.5], ['yuk', 'Yük', 'N', 10], ['yon', 'Kuvvet yönü'], ['dinamik', 'Yük tipi'], ['cevrim', 'Çevrim sayısı', '/dk', 1]]]];

const SEL = {
  mount: Object.entries(SCREW_MOUNT).map(([k, v]) => [k, v.ad]),
  tutma: [['motor', 'Motor (tork harcar)'], ['fren', 'Fren']],
  motorTip: [['servo', 'Servo'], ['step', 'Step (adım) motoru']],
  kBaz: [['50', '50 km (çoğu üretici, ör. THK)'], ['100', '100 km (bazı üreticiler)']],
  tip: [['bilyali', 'Bilyalı (p = 3)'], ['makarali', 'Makaralı (p = 10/3)']],
  guv: Object.keys(ISO281_A1).map((k) => [k, '%' + k]),
  D: Object.keys(CYL_ROD).map((k) => [k, 'Ø' + k + ' (' + (k <= 25 ? 'ISO 6432' : 'ISO 15552') + ', mil Ø' + CYL_ROD[k] + ')']),
  yon: [['itme', 'İtme'], ['cekme', 'Çekme']],
  dinamik: [['1', 'Hareketli yük (%70 sınırı)'], ['0', 'Sıkma / statik (%85 sınırı)']],
  durum: [['iki-mesnet', 'İki yatak arası tekil yük'], ['konsol', 'Konsol (ankastre), uçta yük']],
  donen: [['evet', 'Evet (yorulma hesapla)'], ['hayir', 'Hayır (sabit mil)']],
  yuzey: Object.entries(YUZEY).map(([k, v]) => [k, v[0]]),
  centik: Object.entries(CENTIK).map(([k, v]) => [k, v[0] + ' (Kt ' + v[1] + ')']),
  guvY: Object.keys(GUV_KE).sort((a, b) => a - b).map((k) => [k, '%' + k]),
};
const SAMPLE = {   // test projesi: paketleme makinesi dolum ünitesi (temsilî değerler; gerçek katalogla değiştir)
  vida: { ...SCREW_DEFAULTS, m: 18, aci: 90, mu: 0.005, Fdis: 150, P: 10, d: 16, dr: 13.2, L: 450, mount: 'sabit-mesnetli', strok: 200, v: 0.3, ta: 0.12, td: 0.8, tutma: 'motor', i: 1, etaG: 1, Jm: 0.00012, Tn: 1.27, Tmax: 3.8, nmax: 3000 },
  rulman: { ...BEARING_DEFAULTS, C: 9950, Fr: 1200, n: 1800, guv: 95, hedef: 20000 },
  pnomatik: { ...PNEU_DEFAULTS, D: 32, strok: 80, p: 6, yuk: 250, cevrim: 30 },
  kayis: { ...BELT_DEFAULTS },
  kremayer: { ...RACK_DEFAULTS },
  tabla: { ...TABLE_DEFAULTS },
  reduktor: { ...GEARBOX_DEFAULTS },
  mil: { ...SHAFT_DEFAULTS, d: 25 },
};
const CARDS = [['vida', '⚙ Vidalı eksen', SCREW_DEFAULTS], ['kayis', '➰ Kayışlı eksen', BELT_DEFAULTS], ['kremayer', '⚙ Kremayer', RACK_DEFAULTS], ['tabla', '◴ Döner tabla', TABLE_DEFAULTS], ['reduktor', '⚙ Redüktör', GEARBOX_DEFAULTS], ['mil', '━ Mil', SHAFT_DEFAULTS], ['rulman', '◎ Rulman', BEARING_DEFAULTS], ['pnomatik', '⇆ Pnömatik', PNEU_DEFAULTS]];
const DEFS = { vida: () => F_SCREW, kayis: () => F_LIN(true), kremayer: () => F_LIN(false), tabla: () => F_TABLE, reduktor: () => F_GEAR, mil: () => F_SHAFT, rulman: () => F_BEAR, pnomatik: () => F_PNEU };
const RUN = { vida: screwAxis, kayis: beltAxis, kremayer: rackAxis, tabla: rotaryTable, reduktor: gearbox, mil: shaft, rulman: bearingLife, pnomatik: (g) => pneumatic({ ...g, d: null, dinamik: !!g.dinamik }) };

// api: { render(), toast(m), name(), saveBlob(blob, name), parts() → [{ id, name }], changed() (kaydet + geri al noktası), focusPart(id) }
export function createMekaUI(api) {
  // Proje verisi (projeyle kaydedilir): ürün ağacı + bağlar + hesap girdileri. Kütüphane bu cihazda.
  let P = fresh(null);
  let view = 'hesap', editId = null, deneOn = false;
  let lib = []; try { lib = libSanitize(JSON.parse(localStorage.getItem(LIB) || '[]')); } catch (e) { lib = []; }
  const saveLib = () => { try { localStorage.setItem(LIB, JSON.stringify(lib)); } catch (e) { /* */ } };
  function fresh(o) {
    const Q = sanitize(o);
    let old = null; try { old = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { old = null; }   // 1. aşama: girdiler cihazdaydı
    const c = Q.calc && typeof Q.calc === 'object' ? Q.calc : old && old.vida ? old : null;
    Q.calc = { kart: CARDS.some(([k]) => k === c?.kart) ? c.kart : 'vida' };
    for (const [k, , D] of CARDS) Q.calc[k] = { ...D, ...(c?.[k] && typeof c[k] === 'object' ? c[k] : SAMPLE[k]) };
    Q.elek = elekSanitize(Q.elek);
    Q.plc = plcSanitize(Q.plc);
    Q.guv = guvSanitize(Q.guv);
    Q.sim = simSanitize(Q.sim);
    Q.iz = izSanitize(Q.iz);
    Q.kam = kamSanitize(Q.kam);
    Q.hareket = hareketSanitize(o && o.hareket);
    Q.cevrim = cevrimSanitize(Q.cevrim);
    Q.mek = mekSanitize(Q.mek);
    Q.teklif = teklifSanitize(Q.teklif);
    Q.dfa = dfaSanitize(Q.dfa);
    Q.bakim = { ...bakimSanitize(Q.bakim), var: Q.bakim && typeof Q.bakim.var === 'object' && Q.bakim.var ? Object.fromEntries(Object.entries(Q.bakim.var).filter(([, v]) => typeof v === 'boolean')) : {} };
    Q.ce = ceSanitize(Q.ce);
    Q.satin = satinSanitize(Q.satin);
    Q.rapor = { secili: Array.isArray(Q.rapor?.secili) ? Q.rapor.secili.filter((x) => typeof x === 'string').slice(0, 100) : [] };
    return Q;
  }
  const C = () => P.calc;
  const changed = () => { if (api.changed) api.changed(); api.render(); };
  const linked = (k) => applyLinks(k, C()[k], P);
  const run = (k) => {
    try {
      const g = linked(k).giris;
      const r = RUN[k](g);
      const extra = linkChecks(k, r, P).map((c) => ({ ...c, duzey: c.ok ? 'tamam' : c.duzey }));
      r.kontroller = [...r.kontroller, ...extra];
      r.uygun = r.kontroller.every((c) => c.ok || c.duzey !== 'hata');
      // Motion Link: sınır aşan hesap saate (aynı sonuç tekrar tekrar hesaplansa da haptik motor bir kez bildirir)
      const o = mekaOlayi(k, r); if (o) muhendislikOlayi(o.tur, o.veri);
      return r;
    } catch (e) { return { hata: e.message }; }
  };
  // İzlenebilirlik için durum kaynakları (her biri kendi modülünün hesabı)
  const kaynak = () => ({
    sim: simule(P.sim), kart: (k) => run(k),
    elek: P.elek.yukler.length ? elekSystem({ ayar: P.elek.ayar, yukler: P.elek.yukler.map((y) => bagliDeger(y, P.items).y) }) : null,
    plc: (() => { const c = plcCheck(P.plc); return { uygun: c.uygun, adimSayisi: P.plc.adimlar.length }; })(),
    guv: guvOzet(P.guv),
  });
  const iz = createIzUI({ api, getP: () => P, changed: () => changed(), esc, pdfText, kaynak, kartlar: CARDS.map(([k, t]) => [k, t.replace(/^\S+\s/, '')]) });
  const kam = createKamUI({ api, getP: () => P, changed: () => changed(), esc, pdfText });
  // "Hareketi anlat": seçilen mekanizmanın değerleri ayrıntılı hesap ekranına aktarılır
  const hareketAktar = (yer, deger) => {
    if (yer === 'kam') { P.kam = kamSanitize({ ...P.kam, ...deger }); view = 'kam'; }
    else if (yer === 'krank' || yer === 'malta') { P.mek = mekSanitize({ ...P.mek, tur: yer, [yer]: { ...(P.mek && P.mek[yer]), ...deger } }); view = 'mek'; }
    else if (CARDS.some(([k]) => k === yer)) { C()[yer] = { ...C()[yer], ...deger }; C().kart = yer; view = 'hesap'; }
    else return;
    api.toast('Değerler ayrıntılı hesaba aktarıldı');
    changed();
  };
  const hareket = createHareketUI({ api, getP: () => P, changed: () => changed(), esc, pdfText, aktar: hareketAktar });
  const mek = createMekUI({ api, getP: () => P, changed: () => changed(), esc, pdfText, toHesap: () => { view = 'hesap'; } });
  const teklif = createTeklifUI({ api, getP: () => P, changed: () => changed(), esc, pdfText });
  const dfa = createDfaUI({ api, getP: () => P, changed: () => changed(), esc, pdfText });
  // bakım planı için projeden kanıt: ürün ağacı türleri, bağlı hesaplar, elektrik yükleri, pnömatik devre, güvenlik işlevleri
  const kanit = () => {
    const kinds = new Set(P.items.map((i) => i.kind)), bag = (t) => Object.keys(P.bag[t] || {}).length > 0;
    let rulmanSaat = NaN; try { const r = run('rulman'); if (!r.hata) rulmanSaat = Number.isFinite(r.sonuc.Lnm) ? r.sonuc.Lnm : r.sonuc.L10h; } catch (e) { /* */ }
    return { rulmanSaat, guvFonk: P.guv.fonksiyonlar.map((f) => f.ad), var: {
      rulman: kinds.has('rulman') || bag('rulman') || !!C().rulman._kaynak, vida: kinds.has('vida') || bag('vida'), reduktor: kinds.has('reduktor'),
      motor: kinds.has('motor') || kinds.has('surucu') || P.elek.yukler.some((y) => /^Servo:/.test(y.ad)), kasnak: /kayış/i.test(C().mil._kaynak || ''),
      pno: kinds.has('silindir') || kinds.has('valf') || !!(P.mek && P.mek.pno && P.mek.pno.silindirler.length),
      konv: /konveyör/i.test(C().mil._kaynak || ''), elek: P.elek.yukler.length > 0, guv: P.guv.fonksiyonlar.length > 0 } };
  };
  const bakim = createBakimUI({ api, getP: () => P, changed: () => changed(), esc, pdfText, kanit });
  const cevrim = createCevrimUI({ api, getP: () => P, changed: () => changed(), esc, pdfText, toKam: () => { view = 'kam'; } });
  const sim = createSimUI({ api, getP: () => P, changed: () => changed(), esc, pdfText, kart: (k) => run(k) });
  const guv = createGuvUI({ api, getP: () => P, changed: () => changed(), esc, pdfText });
  const plc = createPlcUI({ api, getP: () => P, changed: () => changed(), esc, pdfText });
  const elek = createElekUI({ api, getP: () => P, changed: () => changed(), esc, nf, pdfText });
  const partName = (id) => (api.parts ? (api.parts().find((q) => q.id === id) || {}).name : '') || '';

  function field(k, [key, label, unit, step], kaynak = {}) {
    const v = C()[k][key];
    const src = kaynak[key];
    if (src) {   // bağlı bileşenden geliyor: salt okunur
      const shown = SEL[key] ? (SEL[key].find(([o]) => o === String(linked(k).giris[key])) || [, linked(k).giris[key]])[1] : nf(linked(k).giris[key], 6);
      return `<label class="mk-f"><span>${esc(label)}${unit ? ' <i>(' + esc(unit) + ')</i>' : ''}</span><div class="mk-lk" title="${esc(src)}">🔗 ${esc(shown)} <i>${esc(src)}</i></div></label>`;
    }
    if (SEL[key]) {
      const cur = key === 'dinamik' ? (v ? '1' : '0') : String(v);
      return `<label class="mk-f"><span>${esc(label)}</span><select data-mk="${k}.${key}">${SEL[key].map(([o, t]) => `<option value="${o}"${o === cur ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    }
    return `<label class="mk-f"><span>${esc(label)}${unit ? ' <i>(' + esc(unit) + ')</i>' : ''}</span><input type="number" inputmode="decimal" step="${step || 'any'}" data-mk="${k}.${key}" value="${Number.isFinite(v) ? v : ''}"></label>`;
  }
  function results(k, r) {
    if (r.hata) return `<div class="mk-card mk-err">⚠ ${esc(r.hata)}</div>`;
    const s = r.sonuc, rows = k === 'vida'
      ? [['Motor devri', nf(s.nM, 0) + ' dev/dk'], ['Vida devri / kritik devir', nf(s.nS, 0) + ' / ' + nf(s.nc, 0) + ' dev/dk'], ['En büyük eksenel kuvvet / burkulma', nf(s.Fmax, 0) + ' / ' + nf(s.Pk, 0) + ' N'],
        ['Yük torku (sabit hız)', nf(s.Tl) + ' N·m'], ['Hızlanma torku', nf(s.Tacc) + ' N·m'], ['En yüksek tork', nf(s.Tpk) + ' N·m'], ['RMS tork', nf(s.Trms) + ' N·m'], ['Atalet oranı', nf(s.ratio, 2) + ' : 1'], ['Çevrim süresi', nf(s.tcyc, 2) + ' s'],
        ...(s.vida ? [['Vida ömrü (F_m = ' + nf(s.vida.Fm, 0) + ' N)', nf(s.vida.Lh, 0) + ' saat · ' + nf(s.vida.Lkm, 0) + ' km']] : []), ...(s.kizak ? [['Kızak ömrü (araba başına ' + nf(s.kizak.P, 0) + ' N)', nf(s.kizak.Lh, 0) + ' saat · ' + nf(s.kizak.Lkm, 0) + ' km']] : [])]
      : k === 'kayis' || k === 'kremayer'
        ? [['Motor devri', nf(s.nM, 0) + ' dev/dk'], [k === 'kayis' ? 'Kayış kuvveti (en büyük)' : 'Teğetsel kuvvet (en büyük)', nf(s.Fmax, 0) + ' N'], ['Yük torku', nf(s.Tl) + ' N·m'], ['Hızlanma torku', nf(s.Tacc) + ' N·m'], ['En yüksek tork', nf(s.Tpk) + ' N·m'], ['RMS tork', nf(s.Trms) + ' N·m'], ['Atalet oranı', nf(s.ratio, 2) + ' : 1'], ['Çevrim süresi', nf(s.tcyc, 2) + ' s']]
      : k === 'tabla'
        ? [['Tabla + yük ataleti', nf(s.JT, 5) + ' kg·m²'], ['Tabla en yüksek hızı', nf(s.nT, 1) + ' dev/dk'], ['Motor devri', nf(s.nM, 0) + ' dev/dk'], ['Hızlanma torku', nf(s.Tacc) + ' N·m'], ['En yüksek tork', nf(s.Tpk) + ' N·m'], ['RMS tork', nf(s.Trms) + ' N·m'], ['Atalet oranı', nf(s.ratio, 2) + ' : 1']]
      : k === 'reduktor'
        ? [['Gereken oran', nf(s.iGer, 2)], ['Giriş devri', nf(s.n1, 0) + ' dev/dk'], ['Sürekli tork × fs', nf(s.T2s, 1) + ' N·m'], ['Motordan istenen tepe tork', nf(s.T1) + ' N·m']]
      : k === 'mil'
        ? [...(s.yor ? [['Yorulma güvenliği / gereken çap', nf(s.yor.n, 2) + ' / Ø' + nf(s.yor.dGer, 1) + ' mm']] : []), ['Yatak tepkileri', nf(s.R1, 0) + (s.R2 != null ? ' / ' + nf(s.R2, 0) : '') + ' N'], ['En büyük moment', nf(s.M / 1000, 2) + ' N·m'], ['En büyük sehim', nf(s.y, 4) + ' mm'], ['Yatak / uç eğimi', nf(Math.max(s.t1, s.t2 ?? 0), 5) + ' rad'], ['Eğilme / burulma gerilmesi', nf(s.sb, 1) + ' / ' + nf(s.tau, 1) + ' MPa'], ['von Mises', nf(s.sv, 1) + ' MPa'], ['Statik güvenlik', nf(s.S, 2)]]
      : k === 'rulman'
        ? [['Eşdeğer yük P', nf(s.P, 0) + ' N'], ['L10', nf(s.L10, 1) + ' milyon devir'], ['L10h', nf(s.L10h, 0) + ' saat'], ['Güvenilirliğe göre (a1 = ' + s.a1 + ')', nf(s.Lnm, 0) + ' saat']]
        : [['İtme kuvveti (teorik)', nf(s.Fi, 0) + ' N'], ['Çekme kuvveti (teorik)', nf(s.Fc, 0) + ' N'], ['Yük oranı', '%' + nf(s.oran * 100, 0)], ['Hava (çevrim başına)', nf(s.Vcyc, 3) + ' NL'], ['Hava tüketimi', nf(s.Q, 1) + ' NL/dk']];
    if (s.Tstep != null) rows.push(['Step: bu devirdeki çekme torku / pay', nf(s.Tstep) + ' N·m · ' + nf(s.stepPay, 2) + ' kat']);
    let h = `<div class="mk-card"><div class="mk-v ${r.uygun ? 'ok' : 'bad'}">${r.uygun ? '✓ UYGUN' : '✗ UYGUN DEĞİL'}</div>` + rows.map(([a, b]) => `<div class="mk-r"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('') + '</div>';
    h += '<div class="mk-card">' + r.kontroller.map((c) => `<div class="mk-c ${c.ok ? (c.duzey === 'bilgi' ? 'i' : 'ok') : c.duzey}">${c.ok ? (c.duzey === 'bilgi' ? 'ℹ' : '✓') : c.duzey === 'hata' ? '✗' : '⚠'} ${esc(c.metin)}</div>`).join('') + '</div>';
    if (k === 'pnomatik' && !r.uygun) { const g = linked('pnomatik').giris, p = pickCylinder(g.yuk, g.p, g.yon, !!g.dinamik); h += `<div class="mk-card">💡 ${p ? 'Uygun en küçük standart silindir: <b>Ø' + p.D + ' / mil Ø' + p.d + '</b> (' + p.std + ')' : 'Bu basınçta Ø125\'e kadar uygun standart silindir yok: basıncı artır ya da çift silindir kullan.'}</div>`; }
    h += '<details class="mk-card"><summary>Hesap adımları (formül ve kaynak)</summary>' + r.adimlar.map((a, i) => `<div class="mk-s">${i + 1}. ${esc(a.ad)}<br><code>${esc(a.formul)}</code> = <b>${esc(nf(a.deger, 4))}</b> ${esc(a.birim)} <i>[${esc(a.kaynak)}]</i></div>`).join('') + '</details>';
    return h;
  }
  function slotsHtml(k) {
    const sl = SLOTS[k] || [];
    let h = '<div class="mk-g">Bağlı bileşenler (ürün ağacından)</div><div class="mk-grid">';
    for (const [slot, kind] of sl) {
      const cur = P.bag[k][slot];
      h += `<label class="mk-f"><span>${esc(KINDS[kind].ad)}</span><select data-mkb="${k}.${slot}"><option value="">— elle gir —</option>${P.items.filter((it) => it.kind === kind).map((it) => `<option value="${it.id}"${it.id === cur ? ' selected' : ''}>${esc(it.ad + (it.kod ? ' · ' + it.kod : ''))}</option>`).join('')}</select></label>`;
    }
    h += '</div>';
    const e = linked(k).eksik;
    if (e.length) h += `<div class="mk-card mk-c uyari">⚠ Bağlı bileşende eksik katalog bilgisi: ${esc(e.join('; '))}. Ürün ağacından tamamla (eksik alan için hesapta girilen değer kullanılıyor).</div>`;
    return h;
  }
  // Motor seçimi: ürün ağacındaki ve kütüphanedeki her motor bu eksenin girdileriyle denenir (katalog değerleri eksiksiz olanlar).
  function motorAdaylari() {
    const L = [], seen = new Set(), anah = (x) => (x.kod ? 'k:' + x.kod : 'a:' + x.ad + '|' + x.uretici);
    for (const it of P.items) if (it.kind === 'motor' && !seen.has(anah(it))) { seen.add(anah(it)); L.push({ x: it, kay: 'a', no: it.id }); }
    lib.forEach((x, i) => { if (x.kind === 'motor' && !seen.has(anah(x))) { seen.add(anah(x)); L.push({ x, kay: 'l', no: i }); } });
    return L;
  }
  function motorDene(k) {
    const g0 = linked(k).giris;
    return motorAdaylari().map((c) => {
      const d = c.x.deger, eksik = ['Jm', 'Tn', 'Tmax', 'nmax'].filter((f) => !Number.isFinite(d[f]));
      if (d.adim === 1 && !Number.isFinite(d.Tv)) eksik.push('Tv');
      if (eksik.length) return { ...c, eksik };
      try {
        const r = RUN[k]({ ...g0, Jm: d.Jm, Tn: d.Tn, Tmax: d.Tmax, nmax: d.nmax, motorTip: d.adim === 1 ? 'step' : 'servo', Tv: Number.isFinite(d.Tv) ? d.Tv : 0 }), q = r.sonuc;
        const kul = d.adim === 1 ? 1 / q.stepPay : Math.max(q.Tpk / d.Tmax, q.Trms * g0.SF / d.Tn);
        return { ...c, r, uygun: r.uygun, kul, neden: r.kontroller.filter((x) => !x.ok && x.duzey === 'hata').map((x) => x.metin)[0] || '' };
      } catch (e) { return { ...c, hata: e.message }; }
    }).sort((a, b) => (b.uygun ? 1 : 0) - (a.uygun ? 1 : 0) || ((a.x.fiyat ?? Infinity) - (b.x.fiyat ?? Infinity)) || ((a.x.deger.Tn ?? Infinity) - (b.x.deger.Tn ?? Infinity)));
  }
  function motorDeneHtml(k) {
    const A = motorAdaylari();
    let h = '<div class="mk-g">Motor seçimi</div>';
    if (!A.length) return h + '<div class="mk-card mk-n">Ürün ağacında ya da kütüphanede motor yok. Elindeki servo / step motorların katalog değerlerini (rotor ataleti, anma ve en yüksek tork, en yüksek devir) bir kez gir ve kütüphaneye kaydet: uygulama hepsini bu eksende dener, uyanları en ucuz / en küçükten sıralar.</div>';
    if (!deneOn) return h + `<div class="mk-btns"><button data-act="mk-x-dene">🔎 ${A.length} motoru bu eksende dene</button></div>`;
    const R = motorDene(k), cur = P.bag[k] && P.bag[k].motor, uyan = R.filter((c) => c.uygun).length;
    h += `<div class="mk-card"><b>${uyan} / ${R.length} motor uygun</b> <span class="mk-n">— uyanlar önce; fiyatı girilmişse ucuzdan, yoksa anma torku küçükten sıralı. Redüktör ve kaplin kontrolleri bağlayınca eklenir.</span>`;
    for (const c of R) {
      const x = c.x, bagli = c.kay === 'a' && c.no === cur, ad = esc(x.ad + (x.kod ? ' · ' + x.kod : '')) + ` <i>${x.deger.adim === 1 ? 'step' : 'servo'}${x.fiyat != null ? ' · ' + esc(x.fiyat.toLocaleString('tr-TR')) + ' TL' : ''} · ${c.kay === 'a' ? 'ürün ağacı' : 'kütüphane'}</i>`;
      const dur = c.eksik ? `<span class="mk-c uyari">⚠ katalog bilgisi eksik: ${esc(c.eksik.join(', '))}</span>` : c.hata ? `<span class="mk-c hata">✗ ${esc(c.hata)}</span>` : c.uygun ? `<span class="mk-c ok">✓ uygun · tork kullanımı %${Math.round(c.kul * 100)} · atalet ${nf(c.r.sonuc.ratio, 1)} : 1</span>` : `<span class="mk-c hata">✗ ${esc(c.neden)}</span>`;
      h += `<div class="mk-s">${ad}<br>${dur}${c.uygun ? (bagli ? '<br><b>🔗 bu eksene bağlı</b>' : `<div class="mk-btns"><button data-act="mk-x-bag-${c.kay}-${c.no}">🔗 Bu motoru eksene bağla</button></div>`) : ''}</div>`;
    }
    return h + '<div class="mk-btns"><button data-act="mk-x-kapat">Listeyi kapat</button></div></div>';
  }
  // Satın alma listesi: modelin hammaddesi (Maliyet sekmesinin parça verisinden) + ürün ağacındaki hazır parçalar, N makine için
  function satinVeri() {
    const S0 = P.satin, m = api.hammadde ? (() => { try { return api.hammadde(S0.adet); } catch (e) { return null; } })() : null;
    return satinAlma({ parcalar: m ? m.parcalar : [], profiller: m ? m.profiller : [], kalemler: P.items }, { ...S0, pay: m ? m.pay : undefined, sacFire: m ? m.sacFire : undefined });
  }
  function satinHtml() {
    const S0 = P.satin, S = satinVeri(), t1 = (v) => (Number.isFinite(v) ? v.toLocaleString('tr-TR', { maximumFractionDigits: Math.abs(v) < 10 ? 2 : 1 }) : '—');
    let h = '<div class="mk-card"><b>🛒 Satın alma listesi</b> — Tedarikçiye verilecek toplu liste: modeldeki parçaların hammaddesi malzeme ve ölçüye göre toplanır (sac m² ve plaka, çubuk / boru metre, profil boy, blok adet), ürün ağacındaki hazır parçalar koda göre toplanır.';
    h += '<div class="mk-grid">' + `<label class="mk-f"><span>Kaç makine</span><input type="number" inputmode="numeric" step="1" min="1" data-mkg="adet" value="${S0.adet}"></label>`
      + `<label class="mk-f"><span>Sac plaka ölçüsü</span><select data-mkg="plaka">${PLAKALAR.map(([k, t]) => `<option value="${k}"${k === S0.plaka ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`
      + `<label class="mk-f"><span>Çubuk / boru stok boyu <i>(mm)</i></span><input type="number" inputmode="numeric" step="100" data-mkg="stokBoy" value="${S0.stokBoy}"></label>`
      + `<label class="mk-f"><span>Testere kesim payı <i>(mm)</i></span><input type="number" inputmode="decimal" step="0.5" data-mkg="testere" value="${S0.testere}"></label></div>`;
    h += `<div class="mk-n">İşleme payı (her yüzde ${S.A.pay} mm) ve sac yerleşim firesi (%${S.A.sacFire}) Maliyet sekmesindeki varsayımlardan alınır.</div></div>`;
    h += '<div class="mk-card"><b>Hammadde</b>';
    if (!S.ham.length) h += '<div class="mk-n">Modelde hammaddesi hesaplanabilen parça yok. Parçalara malzeme ver; sac, profil, silindir, kutu ve boru parçaları listeye girer.</div>';
    let grup = null;
    for (const g of S.ham) {
      if (g.grup !== grup) { grup = g.grup; h += `<div class="mk-g">${esc(grup)}</div>`; }
      h += `<div class="mk-s"><b>${esc(g.malzeme)}</b> — ${esc(g.olcu)}: <b>${g.birim === 'adet' || g.birim === 'boy' ? Math.round(g.miktar) : t1(g.miktar)} ${esc(g.birim)}</b> · ≈ ${t1(g.kg)} kg${g.not ? '<br><i>' + esc(g.not) + '</i>' : ''}<br><i>${esc(g.parcalar.join(', '))}</i></div>`;
    }
    if (S.ham.length) h += `<div class="mk-s">Toplam hammadde ≈ <b>${t1(S.toplamKg)} kg</b></div>`;
    if (S.atlanan.length) h += `<div class="mk-c uyari">⚠ Listeye girmeyen: ${esc(S.atlanan.join('; '))}</div>`;
    h += '</div><div class="mk-card"><b>Hazır parçalar (ürün ağacından)</b>';
    if (!S.hazir.length) h += '<div class="mk-n">Ürün ağacı boş. Motor, rulman, valf, sensör gibi satın alınan parçaları Ürün ağacı sekmesinden ekle.</div>';
    for (const g of S.hazir) h += `<div class="mk-s"><b>${g.adet} ×</b> ${esc(g.ad)}${g.kod ? ' · ' + esc(g.kod) : ''} <i>${esc(g.tur)}${g.uretici ? ' · ' + esc(g.uretici) : ''}${g.tutar != null ? ' · ' + esc(nf(g.tutar, 2)) + ' TL' : ''}</i></div>`;
    if (S.hazir.length) h += `<div class="mk-s">Fiyatı girilenlerin toplamı <b>${esc(nf(S.hazirTutar, 2))} TL</b>${S.fiyatsiz ? ` · <span class="mk-c uyari">${S.fiyatsiz} kalemin fiyatı yok</span>` : ''}</div>`;
    h += '</div><div class="mk-btns"><button data-act="mk-g-csv">⬇ Satın alma listesi (CSV / Excel)</button><button data-act="mk-g-pdf">📄 Satın alma listesi (PDF)</button></div>';
    h += '<div class="mk-n">Plaka ve boy sayıları yaklaşıktır (alandan / toplam boydan). Kesin sayı için Maliyet sekmesindeki kesim optimizasyonunu ve sac yerleşimini kullan.</div>';
    return h;
  }
  function hesapHtml() {
    const k = C().kart, defs = DEFS[k](), kaynak = linked(k).kaynak;
    let h = '<div class="mk-tabs">' + CARDS.map(([a, t]) => `<button data-act="mk-k-${a}" class="${a === k ? 'on' : ''}">${t}</button>`).join('') + '</div>';
    h += `<div class="mk-card mk-t">${esc(BASLIK[k])}</div>`;
    if ((SLOTS[k] || []).length) h += slotsHtml(k);
    for (const [g, fs] of defs) h += `<div class="mk-g">${esc(g)}</div><div class="mk-grid">` + fs.map((f) => field(k, f, kaynak)).join('') + '</div>';
    if (C()[k]._kaynak) h += `<div class="mk-card mk-c i">↳ ${esc(C()[k]._kaynak)}</div>`;
    const rk = run(k);
    h += results(k, rk);
    if (['vida', 'kayis', 'kremayer', 'tabla'].includes(k) && !rk.hata) { const y = motordanYuk(CARDS.find((c) => c[0] === k)[1].replace(/^\S+\s/, ''), linked(k).giris); h += `<div class="mk-g">Sonraki hesaplar</div><div class="mk-btns"><button data-act="mk-ak-elek">→ Elektrik yük listesine ekle${y ? ` (servo ≈ ${y.P} W)` : ''}</button></div>`; }
    if (['vida', 'kayis', 'kremayer', 'tabla'].includes(k) && !rk.hata) h += motorDeneHtml(k);
    if (k === 'mil' && !rk.hata && rk.sonuc.yor && rk.sonuc.yor.n < C().mil.nYor) h += `<div class="mk-btns"><button data-act="mk-ak-milcap">Mil çapını Ø${Math.ceil(rk.sonuc.yor.dGer)} mm yap (yorulma)</button></div>`;
    if (k === 'mil' && !rk.hata) h += '<div class="mk-g">Sonraki hesaplar</div><div class="mk-btns"><button data-act="mk-ak-rulman">→ Rulman ömrüne aktar (yatak yükü)</button><button data-act="mk-ak-kama">→ Kama hesabına aktar (çap, tork)</button></div>';
    h += `<div class="mk-btns"><button data-act="mk-pdf">📄 Hesap raporu (PDF)</button><button data-act="mk-ornek">↺ Örnek değerler (dolum ünitesi)</button></div>`;
    return h;
  }
  function itemHtml(it) {
    const K = KINDS[it.kind], miss = missing(it);
    if (editId !== it.id) {
      const used = Object.entries(P.bag).filter(([, sl]) => Object.values(sl).includes(it.id)).map(([t]) => HESAP_ADI[t] || t);
      return `<div class="mk-card mk-it"><div class="mk-ih"><b>${esc(it.ad)}</b> <i>${esc(K.ad)}${it.kod ? ' · ' + esc(it.kod) : ''}${it.uretici ? ' · ' + esc(it.uretici) : ''} · ${it.adet} adet${it.fiyat != null ? ' · ' + esc(it.fiyat.toLocaleString('tr-TR')) + ' TL' : ''}</i></div>` +
        `<div class="mk-im">${it.partId != null ? '🔗 ' + esc(partName(it.partId) || '(silinmiş parça)') : 'Model parçasına bağlı değil'}${used.length ? ' · hesap: ' + esc(used.join(', ')) : ''}${miss.length ? ' · <span class="mk-c uyari">⚠ eksik: ' + esc(miss.join(', ')) + '</span>' : ''}</div>` +
        `<div class="mk-btns"><button data-act="mk-ed-${it.id}">✎ Düzenle</button>${it.partId != null ? `<button data-act="mk-go-${it.id}">◎ Parçayı göster</button>` : ''}<button data-act="mk-lib-${it.id}">⭳ Kütüphaneye kaydet</button><button data-act="mk-del-${it.id}" class="mk-dg">🗑 Sil</button></div></div>`;
    }
    const inp = (f, v, lab, type = 'text') => `<label class="mk-f"><span>${esc(lab)}</span><input ${type === 'number' ? 'type="number" inputmode="decimal" step="any"' : 'type="text" maxlength="80"'} data-mki="${it.id}.${f}" value="${esc(v ?? '')}"></label>`;
    let h = `<div class="mk-card mk-it on"><div class="mk-ih"><b>${esc(K.ad)}</b> — katalog bilgileri</div><div class="mk-grid">` +
      inp('ad', it.ad, 'Ad') + inp('kod', it.kod, 'Ürün kodu') + inp('uretici', it.uretici, 'Üretici') + inp('adet', it.adet, 'Adet', 'number') + inp('fiyat', it.fiyat, 'Birim fiyat (TL, teklif için)', 'number') +
      `<label class="mk-f"><span>Model parçası</span><select data-mki="${it.id}.partId"><option value="">— bağlı değil —</option>${(api.parts ? api.parts() : []).map((q) => `<option value="${q.id}"${q.id === it.partId ? ' selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label></div>`;
    if (K.alanlar.length) h += '<div class="mk-g">Katalog değerleri (üreticiden)</div><div class="mk-grid">' + K.alanlar.map(([k, l, u, req]) => `<label class="mk-f"><span>${esc(l)}${u ? ' <i>(' + esc(u) + ')</i>' : ''}${req ? ' <b class="mk-req">*</b>' : ''}</span><input type="number" inputmode="decimal" step="any" data-mki="${it.id}.deger.${k}" value="${Number.isFinite(it.deger[k]) ? it.deger[k] : ''}"></label>`).join('') + '</div>';
    h += `<label class="mk-f"><span>Not</span><input type="text" maxlength="300" data-mki="${it.id}.not" value="${esc(it.not)}"></label>`;
    h += `<div class="mk-btns"><button data-act="mk-ed-0">✓ Tamam</button></div><div class="mk-n">* hesap için zorunlu. Değerleri üreticinin güncel kataloğundan gir.</div></div>`;
    return h;
  }
  function agacHtml() {
    let h = '<div class="mk-g">Bileşen ekle</div><div class="mk-btns">' + Object.entries(KINDS).map(([k, v]) => `<button data-act="mk-add-${k}">+ ${esc(v.ad)}</button>`).join('') + '</div>';
    if (lib.length) h += `<div class="mk-g">Kütüphaneden ekle</div><div class="mk-grid"><label class="mk-f"><span>Kayıtlı bileşen (${lib.length})</span><select data-mkl="1"><option value="">— seç —</option>${lib.map((x, i) => `<option value="${i}">${esc(KINDS[x.kind].ad + ': ' + x.ad + (x.kod ? ' · ' + x.kod : ''))}</option>`).join('')}</select></label></div>`;
    if (!P.items.length) return h + '<div class="mk-card mk-n">Ürün ağacı boş. Makinedeki motor, redüktör, vida, rulman, silindir, valf, sensör ve sürücüleri ekle; her birini çizimdeki parçaya ve hesaplara bağla.</div>';
    const groups = Object.keys(KINDS).map((k) => [k, P.items.filter((it) => it.kind === k)]).filter(([, l]) => l.length);
    for (const [k, l] of groups) h += `<div class="mk-g">${esc(KINDS[k].ad)} (${l.reduce((s, it) => s + it.adet, 0)})</div>` + l.map(itemHtml).join('');
    return h;
  }
  function status() { const o = {}; for (const [k] of CARDS) { const has = Object.keys(P.bag[k] || {}).length; if (has) { const r = run(k); o[k] = r.hata ? false : r.uygun; } } return o; }
  function listeHtml() {
    const rows = bomRows(P, partName, status());
    if (!rows.length) return '<div class="mk-card mk-n">Parça listesi ürün ağacından oluşur. Önce Ürün ağacı sekmesinden bileşen ekle.</div>';
    let h = '<div class="mk-card mk-tbl"><table><tr><th>No</th><th>Bileşen</th><th>Kod</th><th>Adet</th><th>Parça</th><th>Durum</th></tr>' +
      rows.map((r) => `<tr><td>${r.no}</td><td>${esc(r.ad)}<br><i>${esc(r.tur)}${r.uretici ? ' · ' + esc(r.uretici) : ''}</i></td><td>${esc(r.kod)}</td><td>${r.adet}</td><td>${esc(r.parca)}</td><td class="${r.durum === 'UYGUN DEĞİL' ? 'bad' : r.durum === 'uygun' ? 'ok' : ''}">${esc(r.durum)}${r.eksik ? '<br><i>eksik: ' + esc(r.eksik) + '</i>' : ''}</td></tr>`).join('') + '</table></div>';
    h += '<div class="mk-btns"><button data-act="mk-csv">⬇ Parça listesi (CSV / Excel)</button><button data-act="mk-bompdf">📄 Parça listesi + bütün hesaplar (PDF)</button></div>';
    return h;
  }
  // tek dosyada proje raporu: seçilebilir bölümler
  function bolumListesi() {
    const ad = api.name() || '', guvenli = (f) => () => { try { return f(); } catch (e) { return null; } };
    const L = [{ id: 'resim', grup: 'Teknik resim', ad: 'Teknik resim (Resim sekmesi)', satir: () => (api.modelVar && api.modelVar() ? [] : null), resimAl: () => (api.resim ? api.resim() : null) }];
    L.push(...CARDS.map(([k, t]) => ({ id: 'h-' + k, grup: 'Hesaplar', ad: t.replace(/^\S+\s/, ''), satir: guvenli(() => { const r = run(k); return r.hata ? null : reportLines(r, ad); }) })));
    for (const b of mek.bolumler(ad)) L.push({ ...b, grup: 'Mekanizmalar ve makine elemanları' });
    const D = 'Sistem ve proje';
    L.push({ id: 'kam', grup: D, ad: 'Eksantrik (kam)', satir: guvenli(() => { const r = kamHesap(P.kam); return r.hata ? null : kamRapor(r, ad); }) });
    L.push({ id: 'cevrim', grup: D, ad: 'Makine çevrim diyagramı', satir: guvenli(() => { const r = cevrimHesap(P.cevrim); return r.hata ? null : cevrimRapor(r, ad); }) });
    L.push({ id: 'elek', grup: D, ad: 'Elektrik', satir: guvenli(() => { const s = kaynak().elek; return s ? elekRapor(s, ad) : null; }) });
    L.push({ id: 'plc', grup: D, ad: 'PLC', satir: guvenli(() => (P.plc.sinyaller.length ? plcRapor(P.plc, ad) : null)) });
    L.push({ id: 'guv', grup: D, ad: 'Güvenlik (risk ve PL)', satir: guvenli(() => (P.guv.tehlikeler.length ? guvRapor(P.guv, ad) : null)) });
    L.push({ id: 'sim', grup: D, ad: 'Benzetim (çevrim süresi)', satir: guvenli(() => (P.sim.hareketler.length ? simRapor(P.sim, ad) : null)) });
    L.push({ id: 'bakim', grup: D, ad: 'Bakım planı', satir: guvenli(() => bakim.rapor()) });
    L.push({ id: 'dfa', grup: D, ad: 'Montaj kolaylığı (DFA)', satir: guvenli(() => (P.dfa.satirlar.length ? dfaRapor(dfaHesap(P.dfa), ad) : null)) });
    L.push({ id: 'satin', grup: D, ad: 'Satın alma listesi', satir: guvenli(() => { const S = satinVeri(); return S.ham.length || S.hazir.length ? satinRapor(S, ad) : null; }) });
    L.push({ id: 'teklif', grup: D, ad: 'Teklif', satir: guvenli(() => (P.teklif.kalemler.length ? teklifRapor(teklifHesap(P.teklif, api.maliyet ? guvenli(api.maliyet)() : null), ad) : null)) });
    return L;
  }
  function raporHtml() {
    const L = bolumListesi(), sec = new Set(P.rapor.secili), V = new Map(L.map((b) => [b.id, b.satir() != null]));
    let h = '<div class="mk-card"><b>📚 Proje raporu</b> — Seçtiğin hesapları kapak, içindekiler ve sayfa numarasıyla tek PDF dosyası yapar. Müşteriye ya da onaya hazır.<div class="mk-btns"><button data-act="mk-r-hepsi">☑ Hepsini seç</button><button data-act="mk-r-temizle">☐ Temizle</button></div></div>';
    let grup = null;
    for (const b of L) {
      if (b.grup !== grup) { if (grup) h += '</div>'; grup = b.grup; h += `<div class="mk-card"><b>${esc(grup)}</b>`; }
      const on = sec.has(b.id), var_ = V.get(b.id);
      h += `<div class="mk-btns"><button data-act="mk-r-t-${b.id}" style="text-align:left${on ? ';background:#065f46' : ''}"${var_ ? '' : ' disabled'}>${on ? '☑' : '☐'} ${esc(b.ad)}${var_ ? '' : ' <i>(veri yok ya da hesap hatalı)</i>'}</button></div>`;
    }
    if (grup) h += '</div>';
    const n = L.filter((b) => sec.has(b.id) && V.get(b.id)).length;
    h += `<div class="mk-card"><div class="mk-btns"><button data-act="mk-r-pdf"${n ? '' : ' disabled'}>📄 ${n} hesaptan rapor oluştur (PDF)</button></div><div class="mk-n">Her hesap kendi sayfasından başlar. Değerler girdiğin son değerlerdir.</div></div>`;
    h += ceHtml();
    return h;
  }
  // CE teknik dosyası: proje raporunda seçili hesaplar + risk değerlendirmesi + elektrik + bakım + beyan taslağı
  function ceKanit() {
    const sec = new Set(P.rapor.secili), hes = [...sec].filter((x) => x.startsWith('h-') || x.startsWith('m-')).length;
    const k = { guvTehlike: P.guv.tehlikeler.length, guvFonk: P.guv.fonksiyonlar.length, elekYuk: P.elek.yukler.length, hesapSayi: hes, bakim: bakim.plan().R.length > 1, resim: !!(api.modelVar && api.modelVar()), plc: P.plc.sinyaller.length > 0,
      rulman: sec.has('h-rulman'), disli: sec.has('m-disli'), civata: sec.has('m-civata'), kaynak: sec.has('m-kaynak'), yay: sec.has('m-yay') };
    k.standartlar = standartlar(k); return k;
  }
  function ceHtml() {
    const k = ceKanit(), K = ceKontrol(P.ce, k), d = duzenleme(), etk = { var: ['✓', 'ok'], kismen: ['◐', 'uyari'], taslak: ['✎', 'uyari'], eksik: ['✗', 'hata'] };
    let h = `<div class="mk-card"><b>🇪🇺 CE teknik dosyası</b> — ${esc(d.ad)} (${esc(d.ek)}) teknik dosyasının taslağı: makine bilgileri, içerik kontrol listesi, uygulamadaki kayıtlar ve uygunluk beyanı taslağı.${d.not ? `<div class="mk-n">${esc(d.not)}</div>` : ''}`;
    h += '<div class="mk-grid">' + CE_ALAN.map(([f, a]) => `<label class="mk-f"><span>${esc(a)}</span><input type="text" maxlength="${f === 'islev' ? 600 : 200}" data-mkc="${f}" value="${esc(P.ce[f])}"></label>`).join('') + '</div>';
    h += '<div class="mk-g">İçerik kontrol listesi</div>' + K.L.map((x) => `<div class="mk-c ${etk[x.durum][1]}">${etk[x.durum][0]} <b>${esc(x.ad)}</b> — ${esc(x.nerede)}</div>`).join('');
    h += `<div class="mk-n">Hesap notları olarak yukarıda seçili hesaplar kullanılır.${k.standartlar.length ? ' Uygulanan standartlar: ' + esc(k.standartlar.map((s) => s.no).join(', ')) + '.' : ''}</div>`;
    h += '<div class="mk-btns"><button data-act="mk-c-pdf">📄 CE teknik dosyası (PDF)</button></div><div class="mk-n">Bu bir hazırlık taslağıdır: eksik belgeler eklenmeden teknik dosya tamamlanmış sayılmaz; uygunluk değerlendirmesi, beyan ve CE işaretlemesinin sorumluluğu imalatçıdadır.</div></div>';
    return h;
  }
  function kutHtml() {
    if (!lib.length) return '<div class="mk-card mk-n">Kütüphane boş. Ürün ağacındaki bir bileşende "Kütüphaneye kaydet" de: katalog bilgileri bu cihazda saklanır, sonraki projelerde tek dokunuşla eklenir.</div>';
    return lib.map((x, i) => `<div class="mk-card mk-it"><div class="mk-ih"><b>${esc(x.ad)}</b> <i>${esc(KINDS[x.kind].ad)}${x.kod ? ' · ' + esc(x.kod) : ''}${x.uretici ? ' · ' + esc(x.uretici) : ''}${x.fiyat != null ? ' · ' + esc(x.fiyat.toLocaleString('tr-TR')) + ' TL' : ''}</i></div><div class="mk-im">${KINDS[x.kind].alanlar.filter(([k]) => Number.isFinite(x.deger[k])).map(([k, l, u]) => esc(l) + ' ' + esc(nf(x.deger[k], 6)) + (u ? ' ' + esc(u) : '')).join(' · ') || '—'}</div><div class="mk-btns"><button data-act="mk-luse-${i}">+ Projeye ekle</button><button data-act="mk-ldel-${i}" class="mk-dg">🗑 Kütüphaneden sil</button></div></div>`).join('');
  }
  function html() {
    let h = '<style>' + CSS + '</style><div class="mk"><div class="lbl h">Mekatronik Mühendisliği</div>';
    h += '<div class="mk-tabs mk-top">' + [['hareket', '💡 Hareketi anlat'], ['hesap', '🧮 Hesaplar'], ['agac', '🌳 Ürün ağacı (' + P.items.length + ')'], ['liste', '📋 Parça listesi'], ['satin', '🛒 Satın alma'], ['elek', '⚡ Elektrik (' + P.elek.yukler.length + ')'], ['plc', '🖥 PLC (' + P.plc.sinyaller.length + ')'], ['guv', '🛡 Güvenlik (' + P.guv.tehlikeler.length + ')'], ['sim', '⏱ Benzetim (' + P.sim.hareketler.length + ')'], ['kam', '⚙ Eksantrik (kam)'], ['cevrim', '⏲ Çevrim diyagramı'], ['mek', '🔩 Mekanizmalar'], ['teklif', '💰 Teklif'], ['dfa', '🧩 Montaj kolaylığı'], ['bakim', '🛠 Bakım planı'], ['rapor', '📚 Proje raporu'], ['iz', '🔏 İzlenebilirlik (' + P.iz.gereksinimler.length + ')'], ['kut', '📚 Kütüphane (' + lib.length + ')']].map(([a, t]) => `<button data-act="mk-v-${a}" class="${a === view ? 'on' : ''}">${t}</button>`).join('') + '</div>';
    h += view === 'hareket' ? hareket.html() : view === 'satin' ? satinHtml() : view === 'bakim' ? bakim.html() : view === 'rapor' ? raporHtml() : view === 'dfa' ? dfa.html() : view === 'teklif' ? teklif.html() : view === 'mek' ? mek.html() : view === 'cevrim' ? cevrim.html() : view === 'kam' ? kam.html() : view === 'iz' ? iz.html() : view === 'sim' ? sim.html() : view === 'guv' ? guv.html() : view === 'plc' ? plc.html() : view === 'elek' ? elek.html() : view === 'agac' ? agacHtml() : view === 'liste' ? listeHtml() : view === 'kut' ? kutHtml() : hesapHtml();
    h += '<div class="mk-card mk-n">Ön tasarım hesabıdır. Motor, vida ve rulman değerlerini üreticinin güncel kataloğundan gir; seçim yetkili mühendis onayıyla kesinleşir. Örnek değerler temsilîdir, gerçek ürün değeri değildir.</div></div>';
    return h;
  }
  function input(el) {
    const d = el.dataset;
    if (d.mke) { elek.input(el); return; }
    if (d.mkp) { plc.input(el); return; }
    if (d.mky) { guv.input(el); return; }
    if (d.mks) { sim.input(el); return; }
    if (d.mkz) { iz.input(el); return; }
    if (d.mkq) { kam.input(el); return; }
    if (d.mkw) { hareket.input(el); return; }
    if (d.mkt) { cevrim.input(el); return; }
    if (d.mkm) { mek.input(el); return; }
    if (d.mkf) { teklif.input(el); return; }
    if (d.mkd) { dfa.input(el); return; }
    if (d.mkh) { bakim.input(el); return; }
    if (d.mkg) { const f = d.mkg; if (['adet', 'plaka', 'testere', 'stokBoy'].includes(f)) { P.satin[f] = f === 'plaka' ? el.value : Number(String(el.value).replace(',', '.')); P.satin = satinSanitize(P.satin); changed(); } return; }
    if (d.mkc) { const f = d.mkc; if (CE_ALAN.some((x) => x[0] === f)) { P.ce[f] = String(el.value).slice(0, f === 'islev' ? 600 : 200); changed(); } return; }
    if (d.mk) {
      const [k, key] = d.mk.split('.');
      if (!C()[k] || !(key in C()[k] || SEL[key])) return;
      if (SEL[key]) C()[k][key] = key === 'dinamik' ? el.value === '1' : ['D', 'guv', 'kBaz'].includes(key) ? Number(el.value) : el.value;
      else { const v = Number(String(el.value).replace(',', '.')); C()[k][key] = el.value === '' ? NaN : v; }
      delete C()[k]._kaynak; changed(); return;
    }
    if (d.mkb) { const [k, slot] = d.mkb.split('.'); if (el.value) P.bag[k][slot] = Number(el.value); else delete P.bag[k][slot]; changed(); return; }
    if (d.mkl) { const x = lib[Number(el.value)]; if (x) { const it = addItem(P, x.kind, x); editId = it.id; view = 'agac'; api.toast('Kütüphaneden eklendi: ' + it.ad); changed(); } return; }
    if (d.mki) {
      const [id, f, sub] = d.mki.split('.'), it = itemById(P, Number(id));
      if (!it) return;
      if (f === 'deger') { const v = Number(String(el.value).replace(',', '.')); if (el.value === '' || !Number.isFinite(v)) delete it.deger[sub]; else it.deger[sub] = v; }
      else if (f === 'adet') { const v = Math.round(Number(el.value)); it.adet = v > 0 ? v : 1; }
      else if (f === 'partId') it.partId = el.value === '' ? null : Number(el.value);
      else if (f === 'fiyat') { const v = Number(String(el.value).replace(',', '.')); it.fiyat = el.value !== '' && Number.isFinite(v) && v >= 0 ? v : null; }
      else it[f] = String(el.value).slice(0, f === 'not' ? 300 : 80) || (f === 'ad' ? KINDS[it.kind].ad : '');
      changed();
    }
  }
  function act(a) {
    let m;
    if ((m = /^mk-v-(\w+)$/.exec(a))) { view = m[1]; api.render(); return true; }
    if (/^mk-e/.test(a) && elek.act(a)) return true;
    if (/^mk-p/.test(a) && plc.act(a)) return true;
    if (/^mk-y/.test(a) && guv.act(a)) return true;
    if (/^mk-s/.test(a) && sim.act(a)) return true;
    if (/^mk-z/.test(a) && iz.act(a)) return true;
    if (/^mk-q/.test(a) && kam.act(a)) return true;
    if (/^mk-w-/.test(a) && hareket.act(a)) return true;
    if (/^mk-t/.test(a) && cevrim.act(a)) return true;
    if (/^mk-m/.test(a) && mek.act(a)) return true;
    if (/^mk-f-/.test(a) && teklif.act(a)) return true;
    if (/^mk-d-/.test(a) && dfa.act(a)) return true;
    if (/^mk-h-/.test(a) && bakim.act(a)) return true;
    if (a === 'mk-g-csv') { api.saveBlob(new Blob([csvDil(satinCSV(satinVeri()))], { type: 'text/csv;charset=utf-8' }), (api.name() || 'proje') + '_satin_alma.csv'); api.toast('Satın alma listesi indirildi'); return true; }
    if (a === 'mk-g-pdf') { api.saveBlob(reportPdf(satinRapor(satinVeri(), api.name() || '')), (api.name() || 'proje') + '_satin_alma.pdf'); api.toast('Satın alma listesi indirildi'); return true; }
    if (a === 'mk-c-pdf') {
      const ad = api.name() || '', k = ceKanit(), K = ceKontrol(P.ce, k), L = bolumListesi(), sec = new Set(P.rapor.secili), B = [];
      const al = (id) => L.find((b) => b.id === id);
      B.push({ ad: 'Teknik dosya içeriği ve durum', grup: '1. Genel', satirlar: ceGiris(P.ce, K, k.standartlar) });
      const rs = al('resim'); if (k.resim && rs) { const r = rs.resimAl(); if (r) B.push({ ad: 'Genel montaj resmi', grup: '2. Resimler ve şemalar', resim: r }); }
      for (const [id, grup] of [['elek', '2. Resimler ve şemalar'], ['plc', '2. Resimler ve şemalar'], ['guv', '3. Risk değerlendirmesi']]) { const b = al(id), s2 = b && b.satir(); if (s2) B.push({ ad: b.ad, grup, satirlar: s2 }); }
      for (const b of L) if (sec.has(b.id) && (b.id.startsWith('h-') || b.id.startsWith('m-') || ['kam', 'cevrim', 'sim', 'dfa'].includes(b.id))) { const s2 = b.satir(); if (s2) B.push({ ad: b.ad, grup: '4. Hesap notları', satirlar: s2 }); }
      B.push({ ad: 'Bakım planı', grup: '5. Kullanım kılavuzu bölümleri', satirlar: bakim.rapor() });
      B.push({ ad: 'Uygunluk beyanı taslağı', grup: '6. Beyan', satirlar: beyanTaslak(P.ce, k.standartlar) });
      api.saveBlob(raporPDF(B, { pdfDoc, pdfText, proje: P.ce.ad || ad, baslik: 'TEKNİK DOSYA', altBaslik: 'Teknik dosya (taslak)', uyari: ['Bu dosya Çizim Atölyesi\'ndeki kayıtlardan derlenmiş bir taslaktır.', `Düzenleme: ${duzenleme().ad}, teknik dosya içeriği ${duzenleme().ek}.`, 'Eksik işaretli belgeler eklenmeli; uygunluk değerlendirmesinin sorumluluğu imalatçıdadır.'] }), (ad || 'proje') + '_teknik_dosya.pdf');
      api.toast(`Teknik dosya indirildi (${K.eksik} eksik belge)`); return true;
    }
    if (a === 'mk-r-hepsi') { P.rapor.secili = bolumListesi().filter((b) => b.satir() != null).map((b) => b.id); changed(); return true; }
    if (a === 'mk-r-temizle') { P.rapor.secili = []; changed(); return true; }
    if ((m = /^mk-r-t-([\w-]+)$/.exec(a))) { const i = P.rapor.secili.indexOf(m[1]); if (i >= 0) P.rapor.secili.splice(i, 1); else P.rapor.secili.push(m[1]); changed(); return true; }
    if (a === 'mk-r-pdf') {
      const sec = new Set(P.rapor.secili), B = [];
      for (const b of bolumListesi()) if (sec.has(b.id)) { if (b.resimAl) { const r = b.resimAl(); if (r) B.push({ ad: b.ad, grup: b.grup, resim: r }); continue; } const s = b.satir(); if (s) B.push({ ad: b.ad, grup: b.grup, satirlar: s }); }
      if (!B.length) { api.toast('Rapora girecek hesap seç'); return true; }
      api.saveBlob(raporPDF(B, { pdfDoc, pdfText, proje: api.name() || '' }), (api.name() || 'proje') + '_mekatronik_rapor.pdf'); api.toast(B.length + ' hesaplık rapor indirildi'); return true;
    }
    if ((m = /^mk-k-(\w+)$/.exec(a))) { C().kart = m[1]; deneOn = false; changed(); return true; }
    if (a === 'mk-x-dene') { deneOn = true; api.render(); return true; }
    if (a === 'mk-x-kapat') { deneOn = false; api.render(); return true; }
    if ((m = /^mk-x-bag-(a|l)-(\d+)$/.exec(a))) {
      const k = C().kart; if (!SLOTS[k] || !SLOTS[k].some(([sl]) => sl === 'motor')) return true;
      let it = m[1] === 'a' ? itemById(P, Number(m[2])) : null;
      if (m[1] === 'l') { const x = lib[Number(m[2])]; if (!x || x.kind !== 'motor') return true; it = addItem(P, 'motor', x); }
      if (!it) return true;
      P.bag[k].motor = it.id; changed(); api.toast('Motor eksene bağlandı: ' + it.ad + (m[1] === 'l' ? ' (ürün ağacına da eklendi)' : '')); return true;
    }
    if (a === 'mk-ak-elek') {
      const k = C().kart, y = motordanYuk(CARDS.find((c) => c[0] === k)[1].replace(/^\S+\s/, ''), linked(k).giris);
      if (!y) { api.toast('Motor anma torkunu ve devrini (katalog) gir'); return true; }
      const r = yukAktar(P.elek, [y], yukEkle); view = 'elek'; changed();
      api.toast((r.eklenen ? 'Elektrik yüküne eklendi: ' : 'Elektrik yükü güncellendi: ') + y.ad + ' ≈ ' + y.P + ' W (verim 0,85 varsayıldı; katalogla düzelt)'); return true;
    }
    if (a === 'mk-ak-milcap') { const r = run('mil'); if (r.sonuc && r.sonuc.yor) { C().mil.d = Math.ceil(r.sonuc.yor.dGer); delete C().mil._kaynak; changed(); api.toast('Mil çapı Ø' + C().mil.d + ' mm'); } return true; }
    if (a === 'mk-ak-rulman') {
      const y = midenRulmana(run('mil')); if (!y) { api.toast('Önce mil hesabını düzelt'); return true; }
      uygula(C().rulman, y.rulman); C().rulman._kaynak = `Radyal yük (${Math.round(y.rulman.Fr)} N) mil hesabındaki en çok yüklenen yataktan aktarıldı. Rulmanın C değerini katalogdan gir.`;
      C().kart = 'rulman'; changed(); api.toast('Yatak yükü rulman hesabına aktarıldı'); return true;
    }
    if (a === 'mk-ak-kama') {
      const y = midenKamaya(linked('mil').giris); if (!y) { api.toast('Önce mil çapını gir'); return true; }
      uygula(P.mek.kama, y.kama); P.mek.kama._kaynak = `Mil çapı (Ø${y.kama.d}) ve tork (${y.kama.T} N·m) mil hesabından aktarıldı.`;
      P.mek.tur = 'kama'; view = 'mek'; changed(); api.toast('Mil çapı ve tork kama hesabına aktarıldı'); return true;
    }
    if (a === 'mk-ornek') { const k = C().kart; C()[k] = { ...SAMPLE[k] }; changed(); api.toast('Örnek değerler yüklendi (temsilî)'); return true; }
    if ((m = /^mk-add-(\w+)$/.exec(a))) { const it = addItem(P, m[1]); editId = it.id; changed(); return true; }
    if ((m = /^mk-ed-(\d+)$/.exec(a))) { editId = Number(m[1]) || null; api.render(); return true; }
    if ((m = /^mk-del-(\d+)$/.exec(a))) { removeItem(P, Number(m[1])); if (editId === Number(m[1])) editId = null; changed(); api.toast('Bileşen silindi'); return true; }
    if ((m = /^mk-go-(\d+)$/.exec(a))) { const it = itemById(P, Number(m[1])); if (it && it.partId != null && api.focusPart) api.focusPart(it.partId); return true; }
    if ((m = /^mk-lib-(\d+)$/.exec(a))) { const it = itemById(P, Number(m[1])); if (it) { libAdd(lib, it); saveLib(); api.toast('Kütüphaneye kaydedildi (bu cihazda)'); api.render(); } return true; }
    if ((m = /^mk-luse-(\d+)$/.exec(a))) { const x = lib[Number(m[1])]; if (x) { const it = addItem(P, x.kind, x); editId = it.id; view = 'agac'; changed(); } return true; }
    if ((m = /^mk-ldel-(\d+)$/.exec(a))) { lib.splice(Number(m[1]), 1); saveLib(); api.render(); return true; }
    if (a === 'mk-csv') { api.saveBlob(new Blob([csvDil(bomCSV(bomRows(P, partName, status())))], { type: 'text/csv;charset=utf-8' }), (api.name() || 'proje') + '_parca_listesi.csv'); api.toast('Parça listesi indirildi'); return true; }
    if (a === 'mk-pdf' || a === 'mk-bompdf') {
      const kinds = a === 'mk-pdf' ? [C().kart] : CARDS.map(([k]) => k).filter((k) => Object.keys(P.bag[k] || {}).length || k === C().kart);
      const lines = [];
      if (a === 'mk-bompdf') {
        lines.push('ÇİZİM ATÖLYESİ — MEKATRONİK MÜHENDİSLİĞİ PARÇA LİSTESİ', api.name() || '', '');
        for (const r of bomRows(P, partName, status())) lines.push(`${r.no}. ${r.ad} — ${r.tur}${r.kod ? ' · ' + r.kod : ''}${r.uretici ? ' · ' + r.uretici : ''} · ${r.adet} adet${r.parca ? ' · parça: ' + r.parca : ''}${r.hesap ? ' · hesap: ' + r.hesap + ' (' + r.durum + ')' : ''}${r.eksik ? ' · EKSİK: ' + r.eksik : ''}`);
        lines.push('');
      }
      for (const k of kinds) {
        const r = run(k);
        if (r.hata) { api.toast('Önce girişleri düzelt: ' + r.hata); return true; }
        const L = reportLines(r, api.name());
        const src = linked(k).kaynak;
        if (Object.keys(src).length) { const at = L.indexOf('HESAP ADIMLARI'); L.splice(at, 0, 'KATALOGDAN GELEN DEĞERLER', ...Object.entries(src).map(([f, n]) => '  ' + ((GIRDI_ADI[f] || [f])[0]) + ' ← ' + n), ''); }
        lines.push(...L, '');
      }
      api.saveBlob(reportPdf(lines), (api.name() || 'proje') + (a === 'mk-pdf' ? '_mekatronik_' + C().kart : '_mekatronik_tum') + '.pdf');
      api.toast('Rapor indirildi');
      return true;
    }
    return false;
  }
  return {
    html, input, act,
    get state() { return C(); },
    getProject: () => JSON.parse(JSON.stringify(P)),
    setProject: (o) => { P = fresh(o); editId = null; },
  };
}

// PDF'e yazılabilir metin (yerleşik yazı tipinde olmayan işaretler okunur karşılıklarıyla)
const PDF_MAP = { 'Ω': 'Ohm', 'ρ': 'ro', 'Δ': 'Delta', 'φ': 'fi', 'μ': 'mu', 'η': 'eta', 'λ': 'lambda', 'α': 'alfa', 'θ': 'teta', 'π': 'pi', 'ω': 'omega', 'Σ': 'toplam', '√': 'kok', '≤': '<=', '≥': '>=', '✓': '[OK]', '✗': '[X]', '⚠': '[!]', 'ℹ': '[i]', '→': '->', '←': '<-', '⟂': '<>', '⁻': '^-', '′': "'", '−': '-', '⁰': '^0', '¹': '^1', '⁴': '^4', '⁵': '^5', '⁶': '^6', '⁷': '^7', '⁸': '^8', '⁹': '^9', 'Ø': 'Ø', '↔': '<->', '≈': '~', '₁': '1', '₂': '2' };
const PDF_EN = { φ: 'phi', α: 'alpha', θ: 'theta', Σ: 'sum', '√': 'sqrt', ρ: 'rho' };
export const pdfText = (s) => String(metinDil(s)).replace(/[\u202f\u00a0]/g, ' ').replace(/[²³·]/g, (c) => ({ '²': '^2', '³': '^3', '·': '*' }[c])).replace(/[^\u0000-\u00ff\u011e\u011f\u0130\u0131\u015e\u015f\u2026\u2014\u2013]/g, (c) => (dilKodu() !== 'tr' && PDF_EN[c]) || (PDF_MAP[c] ?? '?'));
export function reportPdf(lines) {
  const doc = pdfDoc(), W = 210, H = 297, X = 14, maxW = W - 2 * X;
  let pg = null, y = 0, no = 0;
  const newPage = () => { pg = doc.page(W, H); no++; y = H - 16; pg.text(X, 8, 8, pdfText('Çizim Atölyesi - Mekatronik Mühendisliği - sayfa ' + no)); };
  const wrap = (s, size) => { const out = []; let cur = ''; for (const w of s.split(' ')) { const t = cur ? cur + ' ' + w : w; if (t.length * size * 0.19 > maxW && cur) { out.push(cur); cur = '  ' + w; } else cur = t; } out.push(cur); return out; };
  newPage();
  lines.forEach((raw, i) => {
    const s = pdfText(raw), size = i === 0 ? 12 : /^[A-ZÇĞİÖŞÜ ]+$/.test(s.trim()) && s.trim() ? 10 : 8.5;
    for (const ln of wrap(s, size)) { if (y < 16) newPage(); pg.text(X, y, size, ln); y -= size * 0.5; }
    if (!s.trim()) y -= 1;
  });
  return new Blob([doc.build()], { type: 'application/pdf' });
}

const CSS = `.mk{display:block;flex:1 0 100%;width:100%;min-width:0;box-sizing:border-box}.mk *{box-sizing:border-box}.mk-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.mk-tabs button{flex:1 1 auto;padding:9px 8px;border-radius:9px;border:1px solid #334155;background:#0f172a;color:inherit;font:inherit;font-weight:600}
.mk-tabs button.on{background:#0284c7;border-color:#0284c7;color:#fff}.mk-card{background:rgba(15,23,42,.55);border:1px solid #1f2d47;border-radius:10px;padding:9px 10px;margin:7px 0;font-size:13.5px;line-height:1.45}
.mk-t{font-weight:700}.mk-g{font-weight:700;font-size:12.5px;color:#7dd3fc;margin:10px 0 2px;text-transform:uppercase;letter-spacing:.03em}.mk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}
.mk-f{display:flex;flex-direction:column;gap:3px;font-size:12.5px}.mk-f i{color:#94a3b8;font-style:normal}.mk-f input,.mk-f select{font:inherit;font-size:14px;padding:7px;border-radius:7px;border:1px solid #334155;background:#0b1220;color:inherit;min-width:0}
.mk-v{font-weight:800;font-size:16px;margin-bottom:4px}.mk-v.ok{color:#22c55e}.mk-v.bad{color:#ef4444}.mk-r{display:flex;justify-content:space-between;gap:8px;border-top:1px solid #1e293b;padding:3px 0}
.mk-c{padding:3px 0}.mk-c.hata{color:#fca5a5;font-weight:600}.mk-c.uyari{color:#fde68a}.mk-c.i{color:#94a3b8}.mk-c.ok{color:#86efac}.mk-s{padding:4px 0;border-top:1px solid #1e293b;font-size:12.5px}.mk-s code{font-size:12px}
.mk-err{color:#fca5a5}.mk-lk{padding:7px;border:1px dashed #0284c7;border-radius:7px;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mk-lk i{color:#94a3b8;font-style:normal;font-size:12px}.mk-it.on{border-color:#0284c7}.mk-ih i{color:#94a3b8;font-style:normal;font-size:12.5px}.mk-im{font-size:12.5px;color:#cbd5e1;margin:4px 0}.mk-dg{background:#7f1d1d!important}.mk-req{color:#f97316}.mk-top button{font-size:13px}.mk-tbl{overflow-x:auto}.mk-tbl table{border-collapse:collapse;width:100%;font-size:12.5px}.mk-tbl th,.mk-tbl td{border-top:1px solid #1e293b;padding:4px;text-align:left;vertical-align:top}.mk-tbl i{color:#94a3b8;font-style:normal}.mk-tbl .bad{color:#fca5a5;font-weight:700}.mk-tbl .ok{color:#86efac}.mk-n{color:#94a3b8;font-size:12.5px}.mk-btns{display:flex;gap:6px;flex-wrap:wrap}.mk-btns button{flex:1 1 auto;padding:10px;border-radius:9px;border:0;background:#1e293b;color:inherit;font:inherit;font-weight:600}`;
