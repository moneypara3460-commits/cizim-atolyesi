// Mekatronik Mühendisliği — "Hareketi anlat, makineyi uygulama düşünsün". Saf hesap; DOM gerektirmez
// (tests/meka-hareket.test.mjs).
//
// 1) Kullanıcının atölye diliyle yazdığı hareket ("40 mm it, 0,5 sn bekle, geri dön, dakikada 60 adet") çözümlenir:
//    strok / açı, çevrim sayısı, bekleme süreleri, kuvvet, kütle, düşey mi, ayarlanabilir mi.
// 2) Aynı hareketi yapabilen mekanizma türleri uygulamanın kendi hesap motorlarıyla boyutlandırılır:
//    doğrusal → eksantrik (kam, meka/kam.js), krank–biyel (meka/krank.js), pnömatik silindir (ISO 15552 / 6432,
//    meka/calc.js), servo + bilyalı vida (meka/calc.js); döner (bölüntü) → Malta haçı (meka/malta.js), servo döner tabla.
// 3) Her aday için hesap kontrolleri + açık yazılmış genel mühendislik kuralları ile puan verilir; en uygunu önerilir.
// 4) Seçilen aday 3B taslak olarak çizilir (tarif biçimi katalogla aynı) ya da ayrıntılı hesap ekranına aktarılır.
// Kurallar "genel kural"dır: kesin seçim üreticinin kataloğu ve yetkili mühendis onayıyla yapılır. Fiyat yazılmaz;
// maliyet yalnız göreli (düşük / orta / yüksek) söylenir.
import { kamHesap } from './kam.js?v=20261225a';
import { krankHesap, stroktanR } from './krank.js?v=20261128a';
import { pickCylinder, pneumatic, screwAxis, rotaryTable, G } from './calc.js?v=20261129b';
import { maltaHesap } from './malta.js?v=20261128a';

const PI = Math.PI;
const r1 = (v) => Math.round(v * 10) / 10;
const r3 = (v) => Math.round(v * 1000) / 1000;
const tf = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '—');
const sayi = (s) => parseFloat(String(s).replace(',', '.'));
const katla = (s) => String(s || '').toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a').replace(/[“”"']/g, ' ');

export const ORNEKLER = [
  '40 mm it, 0,5 sn bekle, geri dön, dakikada 60 adet',
  '5 kg kutuyu 300 mm kaldır, dakikada 10 kez',
  'Tablayı 90 derece döndür, her durakta 2 sn bekle, dakikada 15 adet',
  '120 mm it, 800 N ile bas, 1 sn tut, dakikada 20 çevrim, strok ayarlanabilir olsun',
];

export const ORNEKLER_EN = [
  'Push 40 mm, wait 0.5 s, return, 60 per minute',
  'Lift a 5 kg box 300 mm, 10 times per minute',
  'Rotate the table 90 degrees, wait 2 s at each stop, 15 per minute',
  'Push 120 mm, press with 800 N, hold 1 s, 20 cycles per minute, adjustable stroke',
];
// İngilizce yazılan hareket cümlesini çözümleyicinin bildiği sözcüklere çevir (Türkçe cümleye dokunmaz)
const EN_VAR = /\b(push|pull|wait|dwell|hold|pause|lift|raise|lower|rotate|turn|return|retract|extend|press|move|seconds?|minutes?|hours?|degrees?|per|strokes?)\b/i;
const EN_SAY = '(?:times|time|cycles?|pieces?|pcs|parts?|products?|strokes?|boxes|bags|packs?|units?)?';
const carp = (k, b) => (_, v) => String(Math.round(parseFloat(v) * k * 1000) / 1000) + ' ' + b;
export function ingilizceden(metin) {
  let t = String(metin || ''); if (!EN_VAR.test(t)) return t;
  const D = '(\\d+(?:\\.\\d+)?)', r = (d, y) => { t = t.replace(new RegExp(d, 'gi'), y); };
  t = t.toLowerCase();
  r('\\b(?:at|in) (?:each|every) (?:stop|station|position)\\b', ' ');
  r(D + '\\s*' + EN_SAY + '\\s*(?:per|a|an|each|every|/)\\s*(?:minutes?|min)\\b', ' dakikada $1 '); r(D + '\\s*(?:spm|cpm)\\b', ' dakikada $1 ');
  r(D + '\\s*' + EN_SAY + '\\s*(?:per|a|an|each|/)\\s*(?:hours?|hr)\\b', ' saatte $1 '); r(D + '\\s*' + EN_SAY + '\\s*(?:per|a|each|/)\\s*(?:seconds?|sec|s)\\b', ' saniyede $1 ');
  r('\\b(?:once )?every ' + D + '\\s*(?:seconds?|secs?|s)\\b', ' her $1 sn bir '); r('\\bcycle time (?:of )?' + D + '\\s*(?:seconds?|secs?|s)\\b', ' cevrim suresi $1 sn ');
  r(D + '\\s*(?:inches|inch)\\b', carp(25.4, 'mm')); r(D + '\\s*lbf\\b', carp(4.448, 'n')); r(D + '\\s*(?:lbs?|pounds?)\\b', carp(0.4536, 'kg'));
  r(D + '\\s*(?:seconds?|secs?)\\b', '$1 sn'); r(D + '\\s*(?:degrees?|deg)\\b', '$1 derece');
  r('\\b(?:wait|dwell|pause|hold|stay)s?\\b(?:\\s*(?:for|there))?', ' bekle '); r('\\btable diameter(?: of)?\\b', ' tabla capi ');
  r('\\b(?:rotate|turn|index)s?\\b', ' dondur '); r('\\btable\\b', ' tabla ');
  r('\\b(?:return|retract|(?:go|come|move|pull) back|back)s?\\b', ' geri don '); r('\\b(?:lift|raise|up)s?\\b', ' kaldir '); r('\\b(?:lower|down)s?\\b', ' indir '); r('\\bvertical(?:ly)?\\b', ' dusey ');
  r('\\b(?:push|extend|advance|move|travel|forward)(?:es|s)?\\b', ' it '); r('\\bpress(?:es)?\\b', ' bas '); r('\\b(?:adjustable|variable|programmable|flexible|different (?:strokes?|products?|sizes?))\\b', ' ayarlanabilir ');
  return t;
}

const N = '(\\d+(?:[.,]\\d+)?)';
/** Hareket cümlesini çözümle. Dönen: { tip, H, aci, n, tUst, tAlt, F, m, dikey, esnek, Dt, beklemeVar, anlasilan[], eksik[] } */
export function cozumle(metin) {
  const t0 = katla(ingilizceden(metin)), out = { tip: 'dogrusal', H: null, aci: null, n: null, tUst: null, tAlt: null, F: 0, m: 0, dikey: false, esnek: false, Dt: null, beklemeVar: false, anlasilan: [], eksik: [] };
  let t = ' ' + t0.replace(/(\d),(\d)/g, '$1.$2') + ' ';
  const al = (re) => { const m = re.exec(t); if (m) t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length); return m; };
  // çevrim sayısı
  let m;
  if ((m = al(new RegExp(N + '\\s*(?:adet|cevrim|vurus|kez|parca|urun|tur|devir|hareket|defa|islem|kutu|paket)?\\s*/\\s*(dk|dakika|sn|saniye|s|saat|h)\\b')))) {
    const v = sayi(m[1]), b = m[2]; out.n = /^(sn|saniye|s)$/.test(b) ? v * 60 : /^(saat|h)$/.test(b) ? v / 60 : v;
  } else if ((m = al(new RegExp('(dakikada|dakika basi|saniyede|saatte)\\s*' + N)))) {
    const v = sayi(m[2]); out.n = m[1] === 'saniyede' ? v * 60 : m[1] === 'saatte' ? v / 60 : v;
  } else if ((m = al(new RegExp(N + '\\s*(?:adet|cevrim|vurus|kez|parca|urun|defa|kutu|paket)\\s*(dakikada|saniyede|saatte)')))) {
    const v = sayi(m[1]); out.n = m[2] === 'saniyede' ? v * 60 : m[2] === 'saatte' ? v / 60 : v;
  } else if ((m = al(new RegExp('her\\s*' + N + '\\s*(sn|saniye|s|dk|dakika)\\w*\\s*(?:de|da|te|ta)?\\s*bir')))) {
    const v = sayi(m[1]); out.n = /^(dk|dakika)/.test(m[2]) ? 1 / v : 60 / v;
  } else if ((m = al(new RegExp('cevrim\\s*suresi\\s*' + N + '\\s*(sn|saniye|s|ms)')))) {
    const v = sayi(m[1]) / (m[2] === 'ms' ? 1000 : 1); out.n = 60 / v;
  } else if ((m = al(new RegExp(N + '\\s*(sn|saniye|s|ms)\\w*\\s*(?:lik\\s*)?cevrim')))) {
    const v = sayi(m[1]) / (m[2] === 'ms' ? 1000 : 1); out.n = 60 / v;
  }
  // bekleme süreleri (geri dönüşten sonra yazılan bekleme alttaki beklemedir)
  const beklemeRe = new RegExp('(?:' + N + '\\s*(ms|sn|saniye|s)\\s*(?:boyunca\\s*|kadar\\s*)?(?:bekle|dur|tut|beklet)\\w*|(?:bekle|dur|tut|beklet)\\w*\\s*' + N + '\\s*(ms|sn|saniye|s)\\b)');
  for (let k = 0; k < 2; k++) {
    const i0 = t.search(beklemeRe); if (i0 < 0) break;
    const mm = beklemeRe.exec(t), v = sayi(mm[1] || mm[3]) / ((mm[2] || mm[4]) === 'ms' ? 1000 : 1);
    const once = t.slice(0, i0), geriOnce = /geri|don(?!dur)|cek\b|indir/.test(once) && !/(it|kaldir|ilerle|bas)\w*[^,]*$/.test(once.split(/geri|don|cek|indir/).pop() || '');
    if (geriOnce && out.tAlt == null) out.tAlt = v; else if (out.tUst == null) out.tUst = v; else out.tAlt = v;
    out.beklemeVar = true;
    t = t.slice(0, i0) + ' ' + t.slice(i0 + mm[0].length);
  }
  if (/\b(bekle|bekler|beklesin|dur|dursun|tut|tutsun|beklet)\w*/.test(t)) out.beklemeVar = true;
  // açı (döner)
  if ((m = al(new RegExp(N + '\\s*(derece|°|deg)')))) out.aci = sayi(m[1]);
  if (out.aci != null && /dondur|cevir|indeks|tabla|bolunt|tur |istasyon|durak/.test(t0)) out.tip = 'doner';
  else if (out.aci != null && !/(mm|cm)\b/.test(t0)) out.tip = 'doner';
  // tabla çapı
  if ((m = al(new RegExp('(?:tabla(?:\\s*capi)?|cap(?:i)?)\\s*' + N + '\\s*(mm|cm)')) || al(new RegExp(N + '\\s*(mm|cm)\\s*(?:capinda|capli)?\\s*tabla')))) out.Dt = sayi(m[1]) * (m[2] === 'cm' ? 10 : 1);
  // kuvvet
  if ((m = al(new RegExp(N + '\\s*(kn|n|newton)\\b')))) out.F = sayi(m[1]) * (m[2] === 'kn' ? 1000 : 1);
  if ((m = al(new RegExp(N + '\\s*(ton|kg)\\w*\\s*(?:kuvvet|ile bas|basinc|baski|guc|sik)')))) out.F = Math.max(out.F, sayi(m[1]) * (m[2] === 'ton' ? 1000 : 1) * G);
  // kütle
  if ((m = al(new RegExp(N + '\\s*(kg|gr|g|gram|ton)\\b')))) out.m = sayi(m[1]) * (m[2] === 'ton' ? 1000 : /^(gr|g|gram)$/.test(m[2]) ? 0.001 : 1);
  // strok
  if ((m = al(new RegExp(N + '\\s*(mm|cm|m|metre|milim\\w*|santim\\w*)\\b')))) out.H = sayi(m[1]) * (m[2] === 'cm' || /^santim/.test(m[2]) ? 10 : m[2] === 'm' || m[2] === 'metre' ? 1000 : 1);
  out.dikey = /kaldir|yukari|asagi|dusey|dikey|indir|yuksel|dik /.test(t0);
  out.esnek = /ayarlan|farkli (strok|urun|boy|olcu)|degisken|programlan|esnek|ara konum|degisir/.test(t0);
  if (out.tip === 'doner') { out.H = null; if (out.aci != null) out.anlasilan.push(`Döner bölüntü: her adımda ${tf(out.aci, 1)}°`); }
  else if (out.H != null) out.anlasilan.push(`Doğrusal hareket: strok ${tf(out.H, 1)} mm${out.dikey ? ' (düşey)' : ''}`);
  if (out.n != null) out.anlasilan.push(`Hız: dakikada ${tf(out.n, out.n < 10 ? 2 : 1)} çevrim (çevrim ${tf(60 / out.n, 2)} sn)`);
  if (out.tUst != null) out.anlasilan.push(`${out.tip === 'doner' ? 'Durakta' : 'İleride'} bekleme ${tf(out.tUst, 2)} sn`);
  if (out.tAlt != null) out.anlasilan.push(`Geride bekleme ${tf(out.tAlt, 2)} sn`);
  if (out.beklemeVar && out.tUst == null && out.tAlt == null) out.anlasilan.push('Bekleme isteniyor (süre yazılmadı: çevrimin %20\'si alındı)');
  if (out.F > 0) out.anlasilan.push(`İşlem kuvveti ${tf(out.F, 0)} N`);
  if (out.m > 0) out.anlasilan.push(`Taşınan kütle ${tf(out.m, 2)} kg`);
  if (out.Dt) out.anlasilan.push(`Tabla çapı ${tf(out.Dt, 0)} mm`);
  if (out.esnek) out.anlasilan.push('Strok / konum ayarlanabilir olmalı');
  if (out.tip === 'doner' && out.aci == null) out.eksik.push('dönme açısı (ör. 90 derece)');
  if (out.tip === 'dogrusal' && out.H == null) out.eksik.push('strok (ör. 40 mm)');
  if (out.n == null) out.eksik.push('hız (ör. dakikada 60 adet)');
  if (!(out.F > 0) && !(out.m > 0)) out.anlasilan.push('Kuvvet ve kütle yazılmadı: boyutlar en küçük yükle hesaplandı (ör. "5 kg", "800 N ile bas" ekle)');
  return out;
}

/** Girilen ya da düzeltilen değerleri doğrula ve zaman planını çıkar */
export function plan(s0) {
  const s = { ...s0 };
  const hatalar = [];
  if (!(s.n > 0 && s.n <= 1200)) hatalar.push('Hız 0 ile dakikada 1200 çevrim arasında olmalı');
  if (s.tip === 'doner') { if (!(s.aci > 0 && s.aci <= 180)) hatalar.push('Dönme açısı 0 ile 180° arasında olmalı'); }
  else if (!(s.H > 0 && s.H <= 3000)) hatalar.push('Strok 0 ile 3000 mm arasında olmalı');
  if (!(s.F >= 0) || !(s.m >= 0)) hatalar.push('Kuvvet ve kütle negatif olamaz');
  if (hatalar.length) return { hata: hatalar.join(' · '), s };
  const T = 60 / s.n;
  if (s.tip === 'doner') {
    const tUst = s.tUst != null ? s.tUst : s.beklemeVar ? 0.5 * T : 0.5 * T;
    const tHar = T - tUst;
    if (!(tHar > 0.05 * T)) return { hata: `Bekleme (${tf(tUst, 2)} sn) çevrime (${tf(T, 2)} sn) sığmıyor: hızı düşür ya da beklemeyi kısalt`, s };
    return { s, T, tUst, tHar };
  }
  const tUst = s.tUst != null ? s.tUst : s.beklemeVar && s.tAlt == null ? 0.2 * T : 0;
  const tAlt = s.tAlt != null ? s.tAlt : 0.15 * T;
  const tHar = T - tUst - tAlt;
  if (!(tHar > 0.1 * T)) return { hata: `Bekleme süreleri (${tf(tUst + tAlt, 2)} sn) çevrime (${tf(T, 2)} sn) sığmıyor: hızı düşür ya da beklemeyi kısalt`, s };
  return { s, T, tUst, tAlt, tIt: tHar / 2, tGeri: tHar / 2 };
}

const kontrolOzet = (ks) => ks.filter((c) => !c.ok && c.duzey === 'hata').map((c) => c.metin);
const MAKARA = [16, 19, 22, 26, 30, 32, 35, 40, 47, 52];

/* ---------- doğrusal adaylar ---------- */
function adayKam(p) {
  const { s, T, tUst, tAlt, tIt } = p, H = s.H;
  const ba = 360 * tAlt / T, bi = 360 * tIt / T, bu = 360 * tUst / T;
  const pl = [[0, 0]];
  if (ba > 0.05) pl.push([r1(ba), 0]);
  pl.push([r1(ba + bi), H]);
  if (bu > 0.05) pl.push([r1(ba + bi + bu), H]);
  pl.push([360, 0]);
  const Dr = MAKARA.find((d) => d >= Math.min(52, Math.max(16, H * 0.5))) || 52;
  let r = null, Rb;
  for (Rb = Math.max(30, Math.ceil((H * 1.2) / 5) * 5); Rb <= 400; Rb += 5) {
    r = kamHesap({ plan: pl, yasa: 'mods', kamTur: 'kanal', izleyici: 'oteleme', Rb, Dr, e: 0, n: s.n, m: s.m, dikey: s.dikey, delik: Math.min(40, Math.max(20, Math.round(Rb * 0.3 / 5) * 5)), kalinlik: Math.max(18, Math.round(Dr * 0.8)), kanalDerin: Math.max(10, Math.round(Dr * 0.5)), kenar: 10 }, { N: 720 });
    if (!r.hata && r.uygun) break;
  }
  const w = 2 * PI * s.n / 60, biR = (360 * tIt / T) * PI / 180;
  // işlem kuvvetinin mil torkuna katkısı (modifiye sinüs yasası: s′max ≈ 1,76·H/β)
  const TF = s.F > 0 ? s.F * 1.76 * H / biR / 1000 : 0;
  const Tm = r && !r.hata && Number.isFinite(r.Tmax) ? Math.abs(r.Tmax) : 0;
  const Tmil = TF + Tm, P = Tmil * w;
  const ok = !!(r && !r.hata && r.uygun);
  return {
    id: 'kam', ad: 'Eksantrik (kam) + sürekli dönen motor', ikon: '◔', uygun: ok,
    hata: r && r.hata ? r.hata : ok ? null : kontrolOzet(r ? r.kontroller || [] : []).join(' · ') || 'Bu strok ve hızda uygun disk bulunamadı (400 mm temel daireye kadar denendi)',
    satirlar: ok ? [['Kanallı disk çapı', tf(2 * r.Rdis, 0) + ' mm'], ['Temel daire / makara', `R${tf(Rb, 0)} / Ø${Dr} mm`], ['En büyük basınç açısı', tf(r.phiMax, 1) + '°'], ['Mil devri', tf(s.n, 1) + ' dev/dk (sürekli)'], ['Mil torku (yaklaşık)', Tmil > 0 ? tf(Tmil, 2) + ' N·m' : 'yük yazılmadı'], ['Güç (yaklaşık, sürtünmesiz)', Tmil > 0 ? tf(P, 0) + ' W' : 'yük yazılmadı']] : [],
    artilar: ['Bekleme süreleri diskin şeklinde: her çevrimde aynı, ayar istemez', 'Yüksek hızda bile sarsıntısız (modifiye sinüs yasası)', 'Sürekli dönen tek motor; kumanda basit'],
    eksiler: ['Strok ve zamanlama diske işlenir: değiştirmek için yeni disk gerekir', 'Disk CNC\'de işlenmeli (DXF ve G-kodu uygulamadan alınır)'].concat(ok && 2 * r.Rdis > 600 ? ['Disk çok büyük: uzun stroklarda kollu (salınımlı) izleyici ya da başka mekanizma düşün'] : []),
    hesap: ok ? { plan: pl, Rb, Dr, Rdis: r.Rdis, phiMax: r.phiMax, Tmil, P, prof: r.prof, prof2: r.prof2, kalinlik: r.g.kalinlik, kanalDerin: r.g.kanalDerin, delik: r.g.delik, bx: r.rows[0].bx, by: r.rows[0].by } : null,
    aktar: ok ? { yer: 'kam', deger: { plan: pl, yasa: 'mods', kamTur: 'kanal', izleyici: 'oteleme', Rb, Dr, e: 0, n: s.n, m: s.m, dikey: s.dikey, delik: r.g.delik, kalinlik: r.g.kalinlik, kanalDerin: r.g.kanalDerin, kenar: 10 } } : null,
  };
}

function adayKrank(p) {
  const { s } = p, H = s.H;
  const l0 = 4 * H / 2;
  const r0 = stroktanR(H, l0, 0), rr = Number.isFinite(r0) ? r0 : H / 2, l = Math.round(4 * rr);
  const r = krankHesap({ r: r3(rr), l, e: 0, n: s.n, m: s.m, F: s.F + (s.dikey ? s.m * G : 0), yuk: 'ileri' });
  const ok = !r.hata && r.uygun;
  const beklemeYok = (p.tUst > 0.02 * p.T) || s.beklemeVar;
  return {
    id: 'krank', ad: 'Krank–biyel + sürekli dönen motor', ikon: '⟳', uygun: ok,
    hata: r.hata || (ok ? null : kontrolOzet(r.kontroller).join(' · ')),
    satirlar: ok ? [['Krank yarıçapı', tf(rr, 1) + ' mm'], ['Biyel boyu', l + ' mm'], ['Mil devri', tf(s.n, 1) + ' dev/dk (sürekli)'], ...(r.Tmax > 0 ? [['En büyük krank torku', tf(r.Tmax, 2) + ' N·m'], ['Ortalama güç (sürtünmesiz)', tf(r.Port, 0) + ' W'], ['Kızağa yan kuvvet', tf(r.Fyan, 0) + ' N']] : [['Tork ve güç', 'yük yazılmadı']])] : [],
    artilar: ['En basit ve en ucuz mekanizma: krank diski, biyel, kızak', 'Yüksek hıza uygun, bakımı kolay'],
    eksiler: [beklemeYok ? 'Gerçek bekleme yok: uç noktalarda yalnız anlık durur. İstenen bekleme için motoru durdur-kalk (frenli motor, servo) gerekir' : 'Uç noktalarda yalnız anlık durur (bekleme istenmedi)', 'Hız sinüse yakın değişir; strok değiştirmek için krank yarıçapı değişmeli'],
    beklemeYok,
    hesap: ok ? { r: rr, l, Tmax: r.Tmax } : null,
    aktar: ok ? { yer: 'krank', deger: { r: r3(rr), l, e: 0, n: s.n, m: s.m, F: s.F + (s.dikey ? s.m * G : 0), yuk: 'ileri' } } : null,
  };
}

function adayPno(p) {
  const { s, tIt } = p, H = s.H, pb = 6;
  const yuk = s.F + (s.dikey ? s.m * G : s.m * G * 0.2);   // yatayda kızak sürtünmesi + ivme payı için kütle ağırlığının %20'si
  const c = pickCylinder(Math.max(yuk, 1), pb, 'itme', s.F === 0);
  const v = H / tIt;   // mm/s ortalama
  if (!c) return { id: 'pno', ad: 'Pnömatik silindir + valf', ikon: '⇥', uygun: false, hata: `${tf(yuk, 0)} N kuvvet 6 bar'da Ø125'e kadar standart silindirle karşılanamıyor`, satirlar: [], artilar: [], eksiler: [], hesap: null, aktar: null };
  const pr = pneumatic({ D: c.D, d: c.d, strok: H, p: pb, yuk, cevrim: s.n, dinamik: s.F === 0 });
  const K = [];
  if (v > 1000) K.push('Ortalama piston hızı ' + tf(v, 0) + ' mm/s: standart silindir için çok hızlı (genel kural: 1000 mm/s üstü özel yüksek hız silindiri ve hidrolik amortisör)');
  if (s.n > 120) K.push('Dakikada ' + tf(s.n, 0) + ' çevrim pnömatik için çok sık (genel kural: valf ve silindir tepkisi dakikada ~120 çevrimin üstünde güvenilmez)');
  const ok = K.length === 0;
  return {
    id: 'pno', ad: 'Pnömatik silindir + valf', ikon: '⇥', uygun: ok, hata: ok ? null : K.join(' · '),
    satirlar: [['Silindir', `Ø${c.D} / mil Ø${c.d} (${c.std}), strok ${tf(H, 0)} mm`], ['Çalışma basıncı', pb + ' bar'], ['Gereken kuvvet', tf(yuk, 0) + ' N (silindir itme ' + tf(pr.sonuc.Fi, 0) + ' N)'], ['Ortalama piston hızı', tf(v, 0) + ' mm/s'], ['Hava tüketimi', tf(pr.sonuc.Q, 0) + ' NL/dk']],
    artilar: ['Bekleme valf zamanlamasıyla istenildiği gibi ayarlanır', 'Atölyede hava varsa ucuz ve hızlı kurulur'],
    eksiler: ['Yalnız iki uç konum: ara konumda hassas duramaz, strok silindir boyuyla sabit', 'Basınçlı hava enerjisi pahalıdır; hız yüke göre değişir'],
    hesap: { D: c.D, d: c.d, Q: pr.sonuc.Q, v },
    aktar: { yer: 'pnomatik', deger: { D: c.D, d: c.d, strok: H, p: pb, yuk: r1(yuk), cevrim: r1(s.n), dinamik: s.F === 0, yon: 'itme' } },
  };
}

function adayServo(p) {
  const { s, tIt, T } = p, H = s.H;
  const ta = tIt / 3, v = (H / 1000) / (tIt - ta);   // yamuk profil: hızlanma = yavaşlama = hareketin 1/3'ü
  const Pler = [5, 10, 20], P = Pler.find((x) => (v * 1000 / x) * 60 <= 2500) || 20;
  let r;
  try {
    r = screwAxis({ m: Math.max(s.m, 0.5), Fdis: s.F, aci: s.dikey ? 90 : 0, P, d: 20, dr: 17.5, L: H + 150, strok: H, v, ta, td: Math.max(0, T / 2 - tIt), tutma: s.dikey ? 'fren' : 'motor' });
  } catch (e) { return { id: 'servo', ad: 'Servo motor + bilyalı vida', ikon: '⚙', uygun: false, hata: e.message, satirlar: [], artilar: [], eksiler: [], hesap: null, aktar: null }; }
  const vidaK = r.kontroller.filter((c) => /Vida devri|eksenel kuvvet/.test(c.metin));
  const vidaOk = vidaK.every((c) => c.ok);
  const nS = r.sonuc.nS;
  return {
    id: 'servo', ad: 'Servo motor + bilyalı vida', ikon: '⚙', uygun: vidaOk,
    hata: vidaOk ? null : vidaK.filter((c) => !c.ok).map((c) => c.metin).join(' · ') + ' (Ø20 vida için; daha kalın vida ya da kayışlı eksen gerekebilir)',
    satirlar: [['Örnek vida', `Ø20, hatve ${P} mm, boy ${tf(H + 150, 0)} mm (katalogdan doğrula)`], ['En yüksek hız', tf(v, 3) + ' m/s'], ['Vida devri', tf(nS, 0) + ' dev/dk'], ['Gereken etkin (RMS) tork', tf(r.sonuc.Trms, 2) + ' N·m'], ['Gereken en yüksek tork', tf(r.sonuc.Tpk, 2) + ' N·m']],
    artilar: ['Strok, hız ve bekleme yazılımla değişir: farklı ürüne tek ayarla geçilir', 'Ara konumda hassas durur (±0,01–0,05 mm sınıfı vidayla)'],
    eksiler: ['En pahalı seçenek: servo sürücü, vida, kızak ve programlama ister', 'Motor ve sürücü kataloğa göre seçilmeli (yukarıdaki tork değerlerine SF payı ekle)'],
    hesap: { P, v, Trms: r.sonuc.Trms, Tpk: r.sonuc.Tpk },
    aktar: { yer: 'vida', deger: { m: Math.max(s.m, 0.5), Fdis: s.F, aci: s.dikey ? 90 : 0, P, d: 20, dr: 17.5, L: H + 150, strok: H, v: r3(v), ta: r3(ta), td: r3(Math.max(0, T / 2 - tIt)), tutma: s.dikey ? 'fren' : 'motor' } },
  };
}

/* ---------- döner (bölüntü) adaylar ---------- */
function adayMalta(p) {
  const { s, T, tUst } = p, z = Math.round(360 / s.aci);
  if (!(Math.abs(360 / z - s.aci) < 0.01 && z >= 3 && z <= 18)) return { id: 'malta', ad: 'Malta haçı (Cenevre mekanizması)', ikon: '✚', uygun: false, hata: `Malta haçı yalnız 360°'yi tam bölen açılarda çalışır (3–18 yuva: 120°, 90°, 72°, 60°, 45°, 30°…); ${tf(s.aci, 1)}° olmaz`, satirlar: [], artilar: [], eksiler: [], hesap: null, aktar: null };
  const tHar = T * (180 - s.aci) / 360, tBek = T - tHar;   // krank sürekli döner: hareket açısı 180° − 360°/z
  const a = Math.max(80, Math.round((s.Dt || 200) * 0.6 / 10) * 10);
  const r = maltaHesap({ z, a, n: s.n });
  const K = [];
  if (r.hata) K.push(r.hata);
  if (tUst > tBek + 1e-6) K.push(`İstenen bekleme ${tf(tUst, 2)} sn, Malta haçının verdiği ${tf(tBek, 2)} sn (bekleme oranı yuva sayısıyla sabit): hızı düşür ya da servo tabla kullan`);
  const ok = K.length === 0;
  return {
    id: 'malta', ad: 'Malta haçı (Cenevre mekanizması)', ikon: '✚', uygun: ok, hata: ok ? null : K.join(' · '),
    satirlar: [['Yuva sayısı', String(z)], ['Krank devri', tf(s.n, 1) + ' dev/dk (sürekli)'], ['Dönme süresi', tf(tHar, 2) + ' sn'], ['Durakta bekleme', tf(tBek, 2) + ' sn'], ['Mil merkezleri arası (öneri)', a + ' mm']],
    artilar: ['Durakta mekanik kilit: tabla kendiliğinden yerinde kalır', 'Sürekli dönen tek motor; kumanda basit'],
    eksiler: ['Bölüntü açısı ve bekleme oranı yuva sayısıyla sabit', 'Hareketin başı ve sonunda ivme sıçraması: ağır tablada darbe'],
    hesap: { z, a },
    aktar: { yer: 'malta', deger: { z, a, n: s.n } },
  };
}

function adayTabla(p) {
  const { s, T, tUst } = p, tm = T - tUst;
  let r;
  try { r = rotaryTable({ M: Math.max(s.m, 5), Dt: s.Dt || 300, aci: s.aci, tm, td: tUst, i: 10 }); }
  catch (e) { return { id: 'tabla', ad: 'Servo motor + redüktörlü döner tabla', ikon: '◴', uygun: false, hata: e.message, satirlar: [], artilar: [], eksiler: [], hesap: null, aktar: null }; }
  return {
    id: 'tabla', ad: 'Servo motor + redüktörlü döner tabla', ikon: '◴', uygun: true, hata: null,
    satirlar: [['Tabla', `Ø${tf(s.Dt || 300, 0)} mm, ${tf(Math.max(s.m, 5), 1)} kg (dolu disk kabulü)`], ['Dönme süresi', tf(tm, 2) + ' sn'], ['Redüktör oranı (öneri)', '10'], ['Motor devri', tf(r.sonuc.nM, 0) + ' dev/dk'], ['Gereken etkin (RMS) tork', tf(r.sonuc.Trms, 3) + ' N·m'], ['Gereken en yüksek tork', tf(r.sonuc.Tpk, 3) + ' N·m']],
    artilar: ['Her açıya ve beklemeye yazılımla ayarlanır', 'Yumuşak hızlanma: ağır tablada darbe yok'],
    eksiler: ['Servo sürücü ve programlama ister; Malta haçından pahalı', 'Konumda tutma için fren ya da kilit pimi düşünülmeli'],
    hesap: { tm }, aktar: { yer: 'tabla', deger: { M: Math.max(s.m, 5), Dt: s.Dt || 300, aci: s.aci, tm: r3(tm), td: r3(tUst), i: 10 } },
  };
}

/* ---------- puanlama (açık kurallar) ---------- */
function puanla(a, p) {
  const s = p.s, neden = [];
  let puan = 50;
  const ekle = (d, m) => { puan += d; neden.push((d > 0 ? '+' : '') + d + ' ' + m); };
  if (!a.uygun) return { puan: 0, neden: ['Hesap kontrolünden geçmedi'] };
  const bekleme = s.beklemeVar || p.tUst > 0.02 * p.T;
  if (a.id === 'kam') { if (a.hesap && a.hesap.Rdis * 2 > 600) ekle(-30, 'disk çok büyük (Ø' + Math.round(a.hesap.Rdis * 2) + ' mm)'); if (bekleme) ekle(15, 'bekleme diskte hazır'); if (s.n >= 60) ekle(15, 'yüksek hıza uygun'); if (s.esnek) ekle(-30, 'strok ayarlanamaz'); ekle(-5, 'disk işleme gerektirir'); }
  if (a.id === 'krank') { ekle(15, 'en basit, en ucuz'); if (s.n >= 60) ekle(10, 'yüksek hıza uygun'); if (bekleme) ekle(-35, 'gerçek bekleme yok'); if (s.esnek) ekle(-25, 'strok ayarlanamaz'); }
  if (a.id === 'pno') { ekle(10, 'kolay kurulum'); if (bekleme) ekle(10, 'bekleme valfle ayarlanır'); if (s.esnek) ekle(-10, 'ara konum yok'); if (s.n > 60) ekle(-15, 'dakikada 60\'ın üstünde ömür / tepki sınırına yakın'); ekle(-5, 'hava enerjisi pahalı'); }
  if (a.id === 'servo') { if (s.esnek) ekle(30, 'yazılımla ayarlanabilir'); if (bekleme) ekle(10, 'bekleme yazılımla'); ekle(-15, 'en pahalı, programlama ister'); }
  if (a.id === 'malta') { ekle(15, 'mekanik kilit, basit kumanda'); if (s.esnek) ekle(-30, 'açı ve bekleme sabit'); }
  if (a.id === 'tabla') { if (s.esnek) ekle(30, 'yazılımla ayarlanabilir'); ekle(-10, 'servo ve programlama ister'); }
  return { puan: Math.max(1, Math.min(100, puan)), neden };
}

/** Bütün adayları hesapla, puanla, sırala */
export function oner(s0) {
  const p = plan(s0);
  if (p.hata) return { hata: p.hata, s: p.s };
  const adaylar = (p.s.tip === 'doner' ? [adayMalta, adayTabla] : [adayKam, adayKrank, adayPno, adayServo]).map((f) => f(p));
  for (const a of adaylar) Object.assign(a, puanla(a, p));
  adaylar.sort((x, y) => y.puan - x.puan || (y.uygun ? 1 : 0) - (x.uygun ? 1 : 0));
  return { s: p.s, plan: p, adaylar, en: adaylar.find((a) => a.uygun) || null };
}

/* ---------- 3B taslak (tarif biçimi: katalogla aynı) ---------- */
const daire = (d, cx = 0, cy = 0, n = 48) => Array.from({ length: n }, (_, i) => { const a = (i * 2 * PI) / n; return [r3(cx + (d / 2) * Math.cos(a)), r3(cy + (d / 2) * Math.sin(a))]; });
const dikdortgen = (x0, y0, x1, y1) => [[r3(x0), r3(y0)], [r3(x1), r3(y0)], [r3(x1), r3(y1)], [r3(x0), r3(y1)]];
const cubuk = (ax, ay, bx, by, w) => { const L = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / L * w / 2, ny = (bx - ax) / L * w / 2; return [[r3(ax + nx), r3(ay + ny)], [r3(bx + nx), r3(by + ny)], [r3(bx - nx), r3(by - ny)], [r3(ax - nx), r3(ay - ny)]]; };
const ek = (ad, pts, h, taban, more, op = 'add') => ({ tip: 'sketch', op, mode: 'extrude', plane: 'top', pts, more, h: r3(h), taban: r3(taban), ad });

export function taslak(a, s) {
  const H = s.H, isim = a.ad.split(' + ')[0].split(' (')[0] + ' (taslak)';
  const P = [];
  if (a.id === 'kam' && a.hesap) {
    const k = a.hesap, kal = k.kalinlik;
    P.push(ek(isim + ' · kanallı disk', daire(2 * k.Rdis), kal, 0, [daire(k.delik)]));
    P.push(ek(isim + ' · kanal', k.prof2.filter((_, i) => i % 4 === 0), k.kanalDerin + 0.5, kal - k.kanalDerin, [k.prof.filter((_, i) => i % 4 === 0)], 'sub'));
    const Dr = k.Dr, bx = k.bx, by = k.by;
    P.push(ek(isim + ' · makara', daire(Dr, bx, by, 32), k.kanalDerin - 1, kal - k.kanalDerin + 0.5));
    P.push(ek(isim + ' · itici kol', cubuk(bx, by, bx, by + H + 80, Math.max(12, Dr * 0.6)), 14, kal + 2));
  } else if (a.id === 'krank' && a.hesap) {
    const { r, l } = a.hesap;
    P.push(ek(isim + ' · krank diski', daire(2 * r + 40), 12, 0, [daire(20)]));
    P.push(ek(isim + ' · krank pimi', daire(14, r, 0, 24), 26, 12));
    P.push(ek(isim + ' · biyel', cubuk(r, 0, r + l, 0, 22), 10, 26));
    P.push(ek(isim + ' · kızak', dikdortgen(l - r - 40, -20, l + r + 60, 20), 14, 0));
    P.push(ek(isim + ' · sürgü', dikdortgen(r + l - 30, -30, r + l + 30, 30), 24, 14));
  } else if (a.id === 'pno' && a.hesap) {
    const { D, d } = a.hesap, Lg = H + 0.6 * D + 40;
    P.push(ek(isim + ' · gövde', daire(D + 12), Lg, 0, [daire(D)]));
    P.push(ek(isim + ' · arka kapak', dikdortgen(-(D + 20) / 2, -(D + 20) / 2, (D + 20) / 2, (D + 20) / 2), 25, -25));
    P.push(ek(isim + ' · ön kapak', dikdortgen(-(D + 20) / 2, -(D + 20) / 2, (D + 20) / 2, (D + 20) / 2), 25, Lg, [daire(d + 2)]));
    P.push(ek(isim + ' · piston mili', daire(d), H + 40, Lg - H + 10));
  } else if (a.id === 'servo' && a.hesap) {
    const L = H + 150;
    P.push(ek(isim + ' · motor', dikdortgen(-30, -30, 30, 30), 110, 0));
    P.push(ek(isim + ' · kaplin', daire(32), 40, 110));
    P.push(ek(isim + ' · yatak bloğu', dikdortgen(-30, -25, 30, 25), 30, 150, [daire(20)]));
    P.push(ek(isim + ' · bilyalı vida Ø20', daire(20), L, 150));
    P.push(ek(isim + ' · somun bloğu', dikdortgen(-35, -35, 35, 35), 45, 180 + 40, [daire(20)]));
    P.push(ek(isim + ' · uç yatağı', dikdortgen(-30, -25, 30, 25), 30, 150 + L - 30, [daire(20)]));
  } else if (a.id === 'malta' && a.hesap) {
    const { z, a: m } = a.hesap, Rt = m * Math.cos(PI / z) + 10, rk = m * Math.sin(PI / z);
    const teker = []; for (let i = 0; i < z * 12; i++) { const ang = (i / (z * 12)) * 2 * PI, yv = (i % 12) - 6, gir = Math.abs(yv) <= 1 ? 0.55 : 1; teker.push([r3(Rt * gir * Math.cos(ang)), r3(Rt * gir * Math.sin(ang))]); }
    P.push(ek(isim + ' · yıldız teker', teker, 15, 0, [daire(25)]));
    P.push(ek(isim + ' · krank kolu', cubuk(m, 0, m - rk, 0, 24), 10, 17));
    P.push(ek(isim + ' · pim', daire(14, m - rk, 0, 24), 16, 2));
  } else if (a.id === 'tabla') {
    const Dt = s.Dt || 300;
    P.push(ek(isim + ' · tabla', daire(Dt, 0, 0, 64), 20, 120, [daire(30)]));
    P.push(ek(isim + ' · redüktör', dikdortgen(-60, -60, 60, 60), 90, 30));
    P.push(ek(isim + ' · servo motor', dikdortgen(60, -30, 180, 30), 60, 45));
    P.push(ek(isim + ' · taban', dikdortgen(-Dt / 2, -Dt / 2, Dt / 2, Dt / 2), 30, 0));
  }
  if (!P.length) return null;
  P.forEach((q, i) => { if (i) q.yardimci = true; });
  return { parcalar: P, ad: isim, yazi: isim, disler: [], std: null };
}

/** Rapor satırları (PDF / metin) */
export function hareketRapor(o, metin = '') {
  const L = ['HAREKETİ ANLAT — MEKANİZMA KARŞILAŞTIRMASI', ''];
  if (metin) L.push('İstenen: ' + metin);
  if (o.hata) return L.concat(['', 'Hata: ' + o.hata]);
  L.push('Çevrim süresi: ' + tf(o.plan.T, 2) + ' sn', '');
  o.adaylar.forEach((a, i) => {
    L.push(`${i + 1}. ${a.ad} — ${a.uygun ? 'puan ' + a.puan : 'UYGUN DEĞİL'}`);
    if (a.hata) L.push('   ' + a.hata);
    for (const [k, v] of a.satirlar) L.push(`   ${k}: ${v}`);
    if (a.uygun) L.push('   Puan gerekçesi: ' + a.neden.join('; '));
    L.push('');
  });
  L.push('Puanlar genel mühendislik kurallarıyla verilir; fiyat değil göreli maliyet dikkate alınır. Kesin seçim üreticinin kataloğu ve yetkili mühendis onayıyla yapılır.');
  return L;
}
