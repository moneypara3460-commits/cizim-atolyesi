// Otomatik montaj kitapçığı — montaj analizinden (assembly.js) adım adım talimat verisi. Saf hesap (tests/kitapcik.test.mjs).
// Her adım: ne takılır, hangi yönden, neye oturur; bu adımda sıkılacak cıvatalar (sıkma torku, anahtar ağzı); uyarılar
// (ters takılabilir parça — pokayoke.js, erişilemeyen nokta, çakışma). Baştaki alet listesi bütün adımlardan toplanır.
// Sıkma torku VDI 2230 yaklaşımıyla meka/civata.js'ten (ön gerilme akmanın %90'ı); sınıf ve sürtünme kitapçıkta yazılır.
// Anahtar ağzı: ISO 4017 cıvata ve ISO 4032 somunun s ölçüsü (iki standartta aynı; stdparca.js tablosu, M3–M24).
import { dis, onGerilme, tork, SINIF } from './meka/civata.js?v=20261128a';
import { SOMUN_4032 } from './stdparca.js?v=20261120b';

export const SURT = { 0.1: 'yağlı / MoS₂', 0.14: 'hafif yağlı, galvaniz', 0.2: 'kuru / paslanmaz' };
const tf = (v, d = 0) => (Number.isFinite(v) ? (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',') : '—');

// M → { MA (N·m), FM (kN) } ya da null (tablo dışı)
export function sikmaTorku(m, sinif = '8.8', mu = 0.14) {
  const t = dis('M' + m); if (!t || !SINIF[sinif]) return null;
  const FM = onGerilme(t, SINIF[sinif](t.d), mu);
  return { MA: tork(t, FM, mu), FM: FM / 1000 };
}
export const anahtarAgzi = (m) => { const r = SOMUN_4032['M' + m]; return r ? r[0] : null; };

export function kitapcik(R, opt = {}) {
  if (!R || !Array.isArray(R.steps)) return { hata: 'Önce montaj analizi yapılmalı' };
  const sinif = SINIF[opt.sinif] ? opt.sinif : '8.8', mu = SURT[opt.mu] ? +opt.mu : 0.14;
  const PY = opt.pokayoke && Array.isArray(opt.pokayoke.parcalar) ? opt.pokayoke.parcalar : null;
  const anahtar = new Map();   // s → { s, adet (aynı anda), mler:Set }
  let tMin = Infinity, tMax = 0;
  const tablosuz = new Set();
  const adimlar = R.steps.map((s) => {
    const ids = new Set(s.ids);
    // bu adımda sıkılacak cıvatalar, aynı ölçüdekiler birlikte
    const gr = new Map();
    for (const F of s.fasten || []) {
      if (!F.bolt) continue;
      const k = 'M' + F.bolt.m + '×' + F.bolt.len + (F.bolt.note ? '|k' : '');
      const g = gr.get(k) || { m: F.bolt.m, len: F.bolt.len, kilavuz: !!F.bolt.note, adet: 0, delikler: [], parcalar: new Set(), items: new Map(), eksik: 0 };
      g.adet++; g.delikler.push(F.holeName); F.hostNames.forEach((n) => g.parcalar.add(n));
      if (F.status === 'EKSİK') g.eksik++;
      for (const it of F.items || []) g.items.set(it.what, (g.items.get(it.what) || 0) + it.n);
      gr.set(k, g);
    }
    const sik = [...gr.values()].map((g) => {
      const T = sikmaTorku(g.m, sinif, mu), s0 = anahtarAgzi(g.m);
      if (T) { tMin = Math.min(tMin, T.MA); tMax = Math.max(tMax, T.MA); } else tablosuz.add('M' + g.m);
      if (s0) { const a = anahtar.get(s0) || { s: s0, adet: 1, mler: new Set() }; a.mler.add('M' + g.m); if (!g.kilavuz) a.adet = 2; anahtar.set(s0, a); }
      return {
        civata: 'M' + g.m + '×' + g.len, m: g.m, adet: g.adet, kilavuz: g.kilavuz, delikler: g.delikler, parcalar: [...g.parcalar],
        malzeme: [...g.items].map(([what, n]) => ({ what, n })), eksik: g.eksik,
        tork: T ? T.MA : null, anahtar: s0,
        metin: `${g.adet} × M${g.m}×${g.len}${g.kilavuz ? ' (dişli deliğe, somunsuz)' : ' + rondela + somun'}` + (T ? ` — ${tf(T.MA, 0)} N·m` : '') + (s0 ? ` — ${s0} mm anahtar${g.kilavuz ? '' : ' (2 adet: biri karşıdan tutar)'}` : ''),
      };
    });
    const uyar = [];
    if (sik.some((x) => x.adet >= 3)) uyar.push({ tur: 'sira', metin: 'Cıvataları önce hepsini elle tak, sonra çapraz sırayla (karşılıklı) iki turda tam torka sık; tek taraftan sıkma parçayı yamultur.' });
    for (const x of sik) if (x.eksik) uyar.push({ tur: 'bilgi', metin: `${x.eksik} adet ${x.civata} cıvata modelde çizili değil: bağlantı elemanı listesinden tedarik edilir.` });
    if (PY) for (const p of PY) if (p.durum === 'risk' && ids.has(p.id)) {
      uyar.push({ tur: 'ters', id: p.id, metin: `${p.ad} ters de takılabilir (${p.riskler.map((r) => r.ad).join(', ')} hâlde de delikler denk geliyor). Takmadan önce yönünü resimle karşılaştır${p.yer ? '; fark ' + p.yer : ''}.` });
    }
    for (const pr of R.problems || []) if ((pr.parts || []).some((id) => ids.has(id))) uyar.push({ tur: pr.sev === 'crit' ? 'kritik' : 'uyari', metin: pr.title + ': ' + pr.text });
    return { n: s.n, base: !!s.base, ids: s.ids, ad: s.names.join(' + '), metin: s.text, yon: s.insert || null, oturur: s.onto || [], sik, uyar };
  });
  const aletler = [];
  for (const a of [...anahtar.values()].sort((x, y) => x.s - y.s)) aletler.push({ ad: `${a.s} mm açık ağız / yıldız anahtar`, adet: a.adet, neden: [...a.mler].join(', ') + ' cıvata ve somun' });
  if (tMax > 0) aletler.push({ ad: `Tork anahtarı (${Math.round(tMin) === Math.round(tMax) ? tf(tMax, 0) : tf(Math.floor(tMin), 0) + '–' + tf(Math.ceil(tMax), 0)} N·m)`, adet: 1, neden: `cıvatalar ${sinif} sınıfı, ${SURT[mu]} kabulüyle` });
  if (tablosuz.size) aletler.push({ ad: 'Tork değeri tablo dışı', adet: 0, neden: [...tablosuz].join(', ') + ' için sıkma torkunu cıvata üreticisinin tablosundan al' });
  const bom = (R.bom || []).map((b) => ({ ad: b.what, adet: b.need, modelde: b.present || 0 }));
  const parcalar = (R.parts || []).slice().sort((a, b) => a.step - b.step).map((p) => ({ ad: p.name, tur: p.kind, adim: p.step }));
  const tersSay = adimlar.reduce((s, a) => s + a.uyar.filter((u) => u.tur === 'ters').length, 0);
  return { adimlar, aletler, bom, parcalar, sinif, mu, tersSay, pokayoke: !!PY };
}

// düz metin (PDF dışı paylaşım ve test için)
export function kitapcikMetin(K, baslik = '') {
  if (K.hata) return [K.hata];
  const L = ['MONTAJ KİTAPÇIĞI' + (baslik ? ' — ' + baslik : ''), ''];
  L.push('GEREKEN ALETLER'); if (K.aletler.length) for (const a of K.aletler) L.push(`  • ${a.ad}${a.adet > 1 ? ' × ' + a.adet : ''} — ${a.neden}`); else L.push('  • Bağlantı elemanı yok: alet gerekmiyor (geçme / kaynak bağlantıları ayrıca).');
  L.push('', 'BAĞLANTI ELEMANLARI'); if (K.bom.length) for (const b of K.bom) L.push(`  • ${b.adet} × ${b.ad}${b.modelde ? ' (modelde ' + b.modelde + ')' : ''}`); else L.push('  • yok');
  L.push('', 'ADIMLAR');
  for (const a of K.adimlar) {
    L.push(`  ${a.n}. ${a.metin}`);
    for (const x of a.sik) L.push(`     🔩 ${x.metin}`);
    for (const u of a.uyar) L.push(`     ${u.tur === 'ters' ? '🔁' : u.tur === 'kritik' ? '⛔' : u.tur === 'sira' ? '↻' : '⚠'} ${u.metin}`);
  }
  L.push('', `Sıkma torkları VDI 2230 yaklaşımıyla, ${K.sinif} sınıfı ve sürtünme ${tf(K.mu, 2)} (${SURT[K.mu]}) için; ön gerilme akmanın %90'ı. Farklı cıvata sınıfı ya da yağlamada değer değişir.`,
    'Anahtar ağızları ISO 4017 / ISO 4032 (altıgen baş ve somun) içindir; alyan başlı vida kullanılırsa alyan anahtarı gerekir.');
  return L;
}
