// Ortak ölçüm veri sözleşmesi — sürüm 'olcum/1'.
// Claude (Çizim Atölyesi) ile ChatGPT (precision-gate V1) arasındaki ortak dil. Kuralların gerekçeleri:
// docs/OLCUM-SOZLESMESI.md. Bu modül saf hesaptır: DOM, ağ, dosya yok; dışa açık hiçbir fonksiyon istisna fırlatmaz
// (null / undefined / yanlış tür dahil — doğrulayıcılar hata listesi, karar fonksiyonları 'invalid' döndürür).
//
// Paylaşılan JSON alan adları İngilizcedir (precision-gate V0 ile aynı üslup); fonksiyon adları Türkçedir.
//
// Temel kurallar (kısaca):
//  - Uzunluk birimi her yerde mm, açı birimi radyan. Başka birim reddedilir; dönüştürme girişte yapılır.
//  - Koordinat: sağ el kuralı, +Y yukarı (uygulamanın sahnesi), parça çerçevesi.
//  - Hata işareti: errorMm = modelMm − measuredMm. Yüzey sapması: + = tarama noktası modelin dışında (fazla malzeme).
//  - Tolerans iki sınırlıdır: { lowerMm, upperMm } (işaretli; simetrik ±t için lowerMm = −t, upperMm = +t).
//  - Kararlar KESİN ONDALIK aritmetikle verilir: her sayı JavaScript'in en kısa ondalık gösterimiyle (girilen
//    ondalık) BigInt'e çevrilir; yuvarlama yoktur. (Denetim bulgusu #1: nanometreye yuvarlama yanlış kabul üretiyordu.)
//  - Ham değerler yuvarlamadan / dönüştürmeden ÖNCE doğrulanır; genişletilmiş belirsizlik > 0 olmalıdır.
//  - Belirsizlik bütçesi: her bileşenin dayanağı (basis) yazılır; korelasyon verilebilir; genişletilmiş değer
//    bütçeyle tutarlı olmalıdır. Dayanağı 'estimate' olan ya da bütçesiz belirsizlik ölçüm kanıtı sayılmaz.
//  - "Ölçülen" durumu beyanla değil kaynaktan ve kanıttan türetilir; türetilmiş bir değer dayandığı kaynakların
//    en zayıfı kadar güçlüdür ve dayandığı her kaynak kimliği kayıtta bulunmalıdır.

export const CONTRACT = 'olcum/1';

export const UNIT = Object.freeze({ LENGTH: 'mm', ANGLE: 'rad' });

export const FRAME = Object.freeze({ handedness: 'right', up: '+Y', lengthUnit: 'mm', angleUnit: 'rad', origin: 'part' });

// Verinin nereden geldiği. Yalnız bu listedekiler kabul edilir.
export const SOURCE = Object.freeze({
  REFERENCE: 'reference',   // izlenebilir alet ile bağımsız ölçüm (kumpas, mikrometre, CMM); taramada kullanılmamış olmalı
  SCAN: 'scan',             // tarama verisi (nokta / ağ); kendisi ölçümdür ama doğruluğu ayrıca kanıtlanmalı
  FIT: 'fit',               // tarama verisinden hesaplanmış (yüzey uydurma, ICP); dayandığı kaynaklar kadar güçlü
  DESIGN: 'design',         // tasarım / nominal değer: ölçüm değildir
  ESTIMATE: 'estimate',     // yapay zekâ, fotoğraftan kestirim, varsayım
  DECLARED: 'declared',     // kullanıcı beyanı (belge yok)
});

// Ölçüm durumu. Sıralama güçten zayıfa: measured > derived > estimated. 'nominal' ölçüm zincirinin dışında.
export const STATUS = Object.freeze({ MEASURED: 'measured', DERIVED: 'derived', ESTIMATED: 'estimated', NOMINAL: 'nominal' });

export const QUANTITY = Object.freeze(['length', 'diameter', 'radius', 'position', 'distance', 'angle', 'flatness', 'surface']);

// Belirsizlik bileşeninin dayanağı. 'estimate' kabul edilir ama kanıt sayılmaz (değeri 'estimated' yapar).
export const BASIS = Object.freeze(['certificate', 'calibration', 'reference-standard', 'repeatability', 'resolution', 'temperature', 'mesh', 'algorithm', 'estimate']);

// Gerekçe kodları (kapı ve doğrulayıcılar ortak kullanır)
export const CODE = Object.freeze({
  NOT_OBJECT: 'NOT_OBJECT', MISSING: 'MISSING', NOT_FINITE: 'NOT_FINITE', NOT_POSITIVE: 'NOT_POSITIVE', NEGATIVE: 'NEGATIVE',
  BAD_UNIT: 'BAD_UNIT', BAD_ENUM: 'BAD_ENUM', BAD_CONTRACT: 'BAD_CONTRACT', DUPLICATE_ID: 'DUPLICATE_ID',
  TOLERANCE_ORDER: 'TOLERANCE_ORDER', NOT_INDEPENDENT: 'NOT_INDEPENDENT', NOT_REFERENCE: 'NOT_REFERENCE', NO_TRACEABILITY: 'NO_TRACEABILITY',
  NO_BUDGET: 'NO_BUDGET', ESTIMATED_BUDGET: 'ESTIMATED_BUDGET', BUDGET_MISMATCH: 'BUDGET_MISMATCH', BAD_CORRELATION: 'BAD_CORRELATION',
  UNKNOWN_SOURCE: 'UNKNOWN_SOURCE', WEAK_SOURCE: 'WEAK_SOURCE', CYCLE: 'CYCLE', NO_DERIVATION: 'NO_DERIVATION',
  STAT_ORDER: 'STAT_ORDER', COUNT_MISMATCH: 'COUNT_MISMATCH',
  SIGN_UNRELIABLE: 'SIGN_UNRELIABLE', POINTS_NOT_EVALUATED: 'POINTS_NOT_EVALUATED', UNKNOWN_UNCERTAINTY: 'UNKNOWN_UNCERTAINTY',
});

// ---------- küçük yardımcılar ----------
const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const err = (list, path, code, message) => { list.push({ path, code, message }); return list; };
const sonuc = (hatalar) => ({ valid: hatalar.length === 0, errors: hatalar });

// ---------- kesin ondalık aritmetik ----------
// Sayı → { m: BigInt, s: ölçek } ; değer = m · 10^(−s). JavaScript'in en kısa gidiş-dönüş gösterimi kullanılır:
// 0.0300004 → m = 300004, s = 7 (tam olarak yazılan ondalık). Sonlu olmayan → null.
export function ondalik(x) {
  if (!fin(x)) return null;
  let t = String(x), neg = false;
  if (t[0] === '-') { neg = true; t = t.slice(1); }
  const [mant, ex = '0'] = t.split('e');
  const [ip, fp = ''] = mant.split('.');
  let m = BigInt(ip + fp), s = fp.length - parseInt(ex, 10);
  if (s < 0) { m *= 10n ** BigInt(-s); s = 0; }
  return { m: neg ? -m : m, s };
}
// Aynı ölçeğe getir → BigInt dizisi ve ortak ölçek
function hizala(list) {
  const S = Math.max(...list.map((d) => d.s));
  return { v: list.map((d) => d.m * 10n ** BigInt(S - d.s)), S };
}
const bigToMm = (b, S) => Number(b) / 10 ** S;   // yalnız raporlama için (karar BigInt üzerinde)

// Geriye dönük: mm → tamsayı nanometre (yalnız bilgi amaçlı; kararlarda KULLANILMAZ)
export function nm(mm) {
  if (!fin(mm)) return null;
  const v = Math.round(mm * 1e6);
  return Number.isSafeInteger(v) ? v : null;
}

// ---------- tolerans ----------
export function simetrikTolerans(tMm) { return { lowerMm: -Math.abs(tMm), upperMm: Math.abs(tMm) }; }

export function toleransDogrula(t, yol = 'tolerance') {
  const h = [];
  if (!isObj(t)) return sonuc(err(h, yol, CODE.NOT_OBJECT, 'tolerans {lowerMm, upperMm} olmalı'));
  for (const k of ['lowerMm', 'upperMm']) if (!fin(t[k])) err(h, `${yol}.${k}`, t[k] === undefined ? CODE.MISSING : CODE.NOT_FINITE, `${k} sonlu bir sayı olmalı`);
  if (!h.length) { const { v: [a, b] } = hizala([ondalik(t.lowerMm), ondalik(t.upperMm)]); if (!(a < b)) err(h, yol, CODE.TOLERANCE_ORDER, 'lowerMm < upperMm olmalı'); }
  return sonuc(h);
}
const simetrikMi = (t) => { const { v: [a, b] } = hizala([ondalik(t.lowerMm), ondalik(t.upperMm)]); return a === -b; };

// ---------- belirsizlik ----------
// Dikdörtgen dağılım (B tipi), yarı genişlik a → u = a/√3  (ör. alet kabul sınırı ±a)
export const dikdortgenU = (aMm) => Math.abs(aMm) / Math.sqrt(3);
// Gösterge çözünürlüğü r → u = r/√12
export const cozunurlukU = (rMm) => Math.abs(rMm) / Math.sqrt(12);
// A tipi: n tekrarlı ölçümün ortalamasının standart belirsizliği s/√n
export function tekrarU(degerler) {
  if (!Array.isArray(degerler) || degerler.length < 2 || !degerler.every(fin)) return null;
  const n = degerler.length, m = degerler.reduce((a, b) => a + b, 0) / n;
  const s = Math.sqrt(degerler.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1));
  return s / Math.sqrt(n);
}

function bilesenleriDenetle(h, components, correlations, yol) {
  if (!Array.isArray(components) || !components.length) { err(h, `${yol}.components`, CODE.NO_BUDGET, 'belirsizlik bütçesi (en az bir bileşen) gerekli'); return null; }
  const ad = new Map();
  components.forEach((c, i) => {
    const p = `${yol}.components[${i}]`;
    if (!isObj(c)) return err(h, p, CODE.NOT_OBJECT, 'bileşen nesne olmalı');
    if (typeof c.name !== 'string' || !c.name.trim()) err(h, `${p}.name`, CODE.MISSING, 'bileşen adı gerekli');
    else if (ad.has(c.name)) err(h, `${p}.name`, CODE.DUPLICATE_ID, `bileşen adı tekrar: ${c.name}`);
    else ad.set(c.name, c);
    if (!fin(c.uMm) || c.uMm < 0) err(h, `${p}.uMm`, CODE.NOT_FINITE, 'uMm ≥ 0 sonlu sayı olmalı');
    if (c.type !== 'A' && c.type !== 'B') err(h, `${p}.type`, CODE.BAD_ENUM, "type 'A' ya da 'B' olmalı");
    if (!BASIS.includes(c.basis)) err(h, `${p}.basis`, CODE.BAD_ENUM, `basis şunlardan biri olmalı: ${BASIS.join(', ')}`);
  });
  const cor = correlations === undefined ? [] : correlations;
  if (!Array.isArray(cor)) { err(h, `${yol}.correlations`, CODE.BAD_CORRELATION, 'correlations dizi olmalı'); return null; }
  const ciftler = new Set();
  cor.forEach((r, i) => {
    const p = `${yol}.correlations[${i}]`;
    if (!isObj(r) || !ad.has(r.a) || !ad.has(r.b) || r.a === r.b) return err(h, p, CODE.BAD_CORRELATION, 'a ve b farklı, var olan bileşen adları olmalı');
    if (!fin(r.r) || r.r < -1 || r.r > 1) err(h, `${p}.r`, CODE.BAD_CORRELATION, 'r −1..1 arasında olmalı');
    const k = [r.a, r.b].sort().join('\u0000');
    if (ciftler.has(k)) err(h, p, CODE.BAD_CORRELATION, 'aynı çift iki kez verilmiş'); ciftler.add(k);
  });
  if (h.length) return null;
  let v = components.reduce((a, c) => a + c.uMm * c.uMm, 0);
  for (const r of cor) v += 2 * r.r * ad.get(r.a).uMm * ad.get(r.b).uMm;
  if (v < 0) { err(h, `${yol}.correlations`, CODE.BAD_CORRELATION, 'korelasyonlar negatif varyans üretiyor'); return null; }
  return Math.sqrt(v);
}

// components: [{ name, uMm (standart belirsizlik, ≥0), type: 'A'|'B', basis }], correlations?: [{ a, b, r }]
// → { ok, standardMm, k, expandedMm, components, correlations, assumption }
// u_c² = Σ u_i² + 2 Σ r_ab u_a u_b ; U = k · u_c
export function belirsizlikBirlestir(components, k = 2, correlations = []) {
  const h = [];
  if (!fin(k) || k <= 0) err(h, 'k', CODE.NOT_POSITIVE, 'k pozitif sayı olmalı');
  const u = bilesenleriDenetle(h, components, correlations, 'uncertainty');
  if (h.length || u === null) return { ok: false, errors: h };
  return {
    ok: true, standardMm: u, k, expandedMm: k * u,
    assumption: correlations && correlations.length ? 'correlated-as-given' : 'uncorrelated',
    components: components.map((c) => ({ name: c.name, uMm: c.uMm, type: c.type, basis: c.basis })),
    correlations: (correlations || []).map((r) => ({ a: r.a, b: r.b, r: r.r })),
  };
}

// Temel belirsizlik doğrulaması: expandedMm > 0 (ham değer, yuvarlamadan önce), k > 0.
// budget: true → bileşen bütçesi zorunlu, dayanakları geçerli ve expandedMm = k·u_c ile tutarlı (göreli 1e-9).
export function belirsizlikDogrula(u, yol = 'uncertainty', { budget = false } = {}) {
  const h = [];
  if (!isObj(u)) return sonuc(err(h, yol, CODE.NOT_OBJECT, 'belirsizlik {expandedMm, k} olmalı'));
  if (!fin(u.expandedMm)) err(h, `${yol}.expandedMm`, u.expandedMm === undefined ? CODE.MISSING : CODE.NOT_FINITE, 'expandedMm sonlu sayı olmalı');
  else if (u.expandedMm <= 0) err(h, `${yol}.expandedMm`, CODE.NOT_POSITIVE, 'genişletilmiş belirsizlik > 0 olmalı (fiziksel ölçümde sıfır ya da eksi olamaz)');
  if (!fin(u.k) || u.k <= 0) err(h, `${yol}.k`, u.k === undefined ? CODE.MISSING : CODE.NOT_POSITIVE, 'kapsam faktörü k pozitif olmalı');
  if (budget || u.components !== undefined) {
    const uc = bilesenleriDenetle(h, u.components, u.correlations, yol);
    if (uc !== null && fin(u.expandedMm) && fin(u.k) && u.k > 0) {
      const bek = u.k * uc;
      if (Math.abs(bek - u.expandedMm) > 1e-9 * Math.max(1, Math.abs(bek))) err(h, `${yol}.expandedMm`, CODE.BUDGET_MISMATCH, `expandedMm bütçeyle tutarsız (k·u_c = ${bek})`);
    }
  }
  return sonuc(h);
}
// Belirsizlik ölçüm kanıtı mı: geçerli bütçe ve hiçbir bileşen 'estimate' dayanaklı değil
export function belirsizlikKanitMi(u) {
  return belirsizlikDogrula(u, 'uncertainty', { budget: true }).valid && u.components.every((c) => c.basis !== 'estimate');
}

// ---------- karar kuralı (korumalı kabul, kesin ondalık) ----------
// errorMm: işaretli hata. expandedMm: genişletilmiş belirsizlik U (> 0 zorunlu).
// accept        : errorMm − U ≥ lower  VE  errorMm + U ≤ upper
// reject        : errorMm + U < lower  YA DA  errorMm − U > upper
// indeterminate : arası (yeniden ölç / daha iyi alet)
// insufficient  : 2U ≥ (upper − lower): bu belirsizlikle hiçbir değer kabul edilemez
// invalid       : girdi bozuk (null dahil; istisna fırlatmaz)
export function toleransKarari(arg) {
  const a = isObj(arg) ? arg : {};
  const h = [];
  if (!fin(a.errorMm)) err(h, 'errorMm', a.errorMm === undefined ? CODE.MISSING : CODE.NOT_FINITE, 'errorMm sonlu sayı olmalı');
  if (!fin(a.expandedMm)) err(h, 'expandedMm', a.expandedMm === undefined ? CODE.MISSING : CODE.NOT_FINITE, 'expandedMm sonlu sayı olmalı');
  else if (a.expandedMm <= 0) err(h, 'expandedMm', CODE.NOT_POSITIVE, 'genişletilmiş belirsizlik > 0 olmalı');
  h.push(...toleransDogrula(a.tolerance).errors);
  if (h.length) return { decision: 'invalid', errors: h };
  return karar4([ondalik(a.errorMm), ondalik(a.errorMm)], ondalik(a.expandedMm), a.tolerance);
}
// Ortak çekirdek: [alt uç, üst uç] (tek değer için ikisi aynı), U, tolerans → karar (kesin)
function karar4([dLo, dHi], dU, tol) {
  const { v: [eLo, eHi, U, lo, hi], S } = hizala([dLo, dHi, dU, ondalik(tol.lowerMm), ondalik(tol.upperMm)]);
  const base = { lowerGuardMm: bigToMm(lo + U, S), upperGuardMm: bigToMm(hi - U, S) };
  if (2n * U >= hi - lo) return { decision: 'insufficient', ...base };
  if (eLo - U >= lo && eHi + U <= hi) return { decision: 'accept', ...base };
  if (eHi - U > hi || eLo + U < lo) return { decision: 'reject', ...base };
  return { decision: 'indeterminate', ...base };
}

// ---------- ölçülen / tahmin ayrımı ----------
const GUC = { measured: 3, derived: 2, estimated: 1 };

// İzlenebilirlik: hangi aletle, hangi kalibrasyon belgesiyle. Belge numarası metni zorunlu (içeriği doğrulanamaz).
export function izlenebilirMi(t) {
  return isObj(t) && typeof t.instrument === 'string' && !!t.instrument.trim() && typeof t.certificate === 'string' && !!t.certificate.trim();
}

// Tek bir değerin kendi kanıtına göre durumu (kaynak zinciri hariç). Verilen 'status' alanı yok sayılır.
export function degerDurumu(v) {
  if (!isObj(v)) return STATUS.ESTIMATED;
  const uOk = belirsizlikKanitMi(v.uncertainty);
  switch (v.source) {
    case SOURCE.REFERENCE: return uOk && izlenebilirMi(v.traceability) ? STATUS.MEASURED : STATUS.ESTIMATED;
    case SOURCE.SCAN: return uOk ? STATUS.MEASURED : STATUS.ESTIMATED;
    case SOURCE.FIT: return uOk ? STATUS.DERIVED : STATUS.ESTIMATED;
    case SOURCE.DESIGN: return STATUS.NOMINAL;
    default: return STATUS.ESTIMATED;   // estimate, declared, bilinmeyen
  }
}

// Birden çok girdiden türetilen değerin durumu: en zayıf girdi. Nominal girdi güç katmaz; yalnız nominalse nominal.
export function enZayifDurum(durumlar) {
  const l = (Array.isArray(durumlar) ? durumlar : []).filter((d) => d !== STATUS.NOMINAL);
  if (!l.length) return Array.isArray(durumlar) && durumlar.length ? STATUS.NOMINAL : STATUS.ESTIMATED;
  let w = STATUS.MEASURED;
  for (const d of l) { const g = GUC[d] ?? 0; if (g < GUC[w]) w = g ? d : STATUS.ESTIMATED; }
  return w;
}

// Kaynak kaydı: ctx.sources (tarama kayıtları: [{ id, source:'scan', uncertainty, ... }]) ve ctx.features
// (geometri öğeleri; bir öğe başka bir öğeden türetilebilir). Kimlik → kayıt.
function kayitlar(ctx) {
  const m = new Map(), dup = [];
  const ekle = (list, tur) => { for (const r of Array.isArray(list) ? list : []) if (isObj(r) && typeof r.id === 'string' && r.id.trim()) { if (m.has(r.id)) dup.push(r.id); else m.set(r.id, { tur, r }); } };
  ekle(ctx?.sources, 'source'); ekle(ctx?.features, 'feature');
  return { m, dup };
}

// Geometri öğesi: { id, type, params: { ad: { value, unit, source, uncertainty?, traceability? } }, derivedFrom?: [kimlikler] }
// ctx: { sources?: [tarama kaydı], features?: [öğe] }
// 'fit' kaynaklı parametre ancak derivedFrom boş değilse, her kimlik kayıtta varsa ve her kaynağın durumu
// measured / derived ise 'derived' olur; aksi halde 'estimated' + neden. Döngü 'estimated' + CYCLE.
// Döner: { status, params: { ad: status }, problems: [{ param?, code, id? }] }
export function ogeDurumu(f, ctx = {}) {
  const { m } = kayitlar(ctx);
  return ogeDurumuIc(f, m, new Set());
}
function kaynakDurumu(id, m, yol) {
  const k = m.get(id);
  if (!k) return { status: STATUS.ESTIMATED, code: CODE.UNKNOWN_SOURCE };
  if (yol.has(id)) return { status: STATUS.ESTIMATED, code: CODE.CYCLE };
  if (k.tur === 'source') return { status: degerDurumu(k.r) };
  return { status: ogeDurumuIc(k.r, m, yol).status };
}
function ogeDurumuIc(f, m, yol) {
  if (!isObj(f) || !isObj(f.params)) return { status: STATUS.ESTIMATED, params: {}, problems: [{ code: CODE.NOT_OBJECT }] };
  const p = {}, problems = [];
  const yol2 = new Set(yol); if (typeof f.id === 'string') yol2.add(f.id);
  // dayanak zinciri bir kez değerlendirilir
  let zincir = null;
  const zinciriBul = () => {
    if (zincir) return zincir;
    const ids = Array.isArray(f.derivedFrom) ? f.derivedFrom : [];
    if (!ids.length) return (zincir = { status: STATUS.ESTIMATED, probs: [{ code: CODE.NO_DERIVATION }] });
    const durumlar = [], probs = [];
    for (const id of ids) {
      const r = kaynakDurumu(id, m, yol2);
      if (r.code) probs.push({ code: r.code, id });
      else if (r.status !== STATUS.MEASURED && r.status !== STATUS.DERIVED) probs.push({ code: CODE.WEAK_SOURCE, id });
      durumlar.push(r.code ? STATUS.ESTIMATED : r.status === STATUS.NOMINAL ? STATUS.ESTIMATED : r.status);
    }
    return (zincir = { status: enZayifDurum(durumlar), probs });
  };
  for (const [k, v] of Object.entries(f.params)) {
    let s = degerDurumu(v);
    if (s === STATUS.DERIVED) {
      const z = zinciriBul();
      if (z.status === STATUS.ESTIMATED) { s = STATUS.ESTIMATED; for (const q of z.probs) problems.push({ param: k, ...q }); }
    }
    p[k] = s;
  }
  const vals = Object.values(p);
  return { status: vals.length ? enZayifDurum(vals) : STATUS.ESTIMATED, params: p, problems };
}

// Bir modelin hangi alanları ölçülmüş, hangileri tahmin: üretim kilidi ve arayüz bu listeyi kullanır.
// ctx verilmezse features listesi kendi içinde kaynak sayılır (sources yok → 'fit' parametreleri tahmini).
export function ayir(features, ctx = {}) {
  const out = { measured: [], derived: [], estimated: [], nominal: [] };
  const c = { sources: ctx.sources, features: ctx.features ?? features };
  const { m } = kayitlar(c);
  for (const f of Array.isArray(features) ? features : []) {
    if (!isObj(f)) continue;
    const d = ogeDurumuIc(f, m, new Set());
    for (const [k, s] of Object.entries(d.params)) out[s].push(`${f.id}.${k}`);
  }
  return out;
}

// ---------- doğrulayıcılar ----------
function birimDogrula(h, yol, unit, beklenen) {
  if (unit !== beklenen) err(h, yol, CODE.BAD_UNIT, `birim '${beklenen}' olmalı (gelen: ${JSON.stringify(unit)})`);
}

// Bağımsız kontrol ölçüsü (kapının temel kanıtı)
// { id, feature?, quantity, nominalMm?, measuredMm, modelMm, unit:'mm', tolerance, uncertainty (bütçeli), independent:true,
//   source:'reference', traceability:{instrument, certificate, calibratedAt?} }
export function kontrolDogrula(c, yol = 'check') {
  const h = [];
  if (!isObj(c)) return sonuc(err(h, yol, CODE.NOT_OBJECT, 'kontrol nesne olmalı'));
  if (typeof c.id !== 'string' || !c.id.trim()) err(h, `${yol}.id`, CODE.MISSING, 'boş olmayan metin kimlik gerekli');
  if (!QUANTITY.includes(c.quantity)) err(h, `${yol}.quantity`, CODE.BAD_ENUM, `quantity şunlardan biri olmalı: ${QUANTITY.join(', ')}`);
  birimDogrula(h, `${yol}.unit`, c.unit, UNIT.LENGTH);
  for (const k of ['measuredMm', 'modelMm']) if (!fin(c[k])) err(h, `${yol}.${k}`, c[k] === undefined ? CODE.MISSING : CODE.NOT_FINITE, `${k} sonlu sayı olmalı`);
  if (c.nominalMm !== undefined && !fin(c.nominalMm)) err(h, `${yol}.nominalMm`, CODE.NOT_FINITE, 'nominalMm verildiyse sonlu sayı olmalı');
  if (['length', 'diameter', 'radius', 'flatness'].includes(c.quantity)) for (const k of ['measuredMm', 'modelMm']) if (fin(c[k]) && c[k] < 0) err(h, `${yol}.${k}`, CODE.NEGATIVE, `${c.quantity} negatif olamaz`);
  h.push(...toleransDogrula(c.tolerance, `${yol}.tolerance`).errors);
  h.push(...belirsizlikDogrula(c.uncertainty, `${yol}.uncertainty`, { budget: true }).errors);
  if (isObj(c.uncertainty) && Array.isArray(c.uncertainty.components) && c.uncertainty.components.some((x) => isObj(x) && x.basis === 'estimate')) err(h, `${yol}.uncertainty.components`, CODE.ESTIMATED_BUDGET, "kontrol ölçüsünün belirsizlik bütçesinde 'estimate' dayanaklı bileşen olamaz");
  if (c.independent !== true) err(h, `${yol}.independent`, CODE.NOT_INDEPENDENT, 'kontrol ölçüsü taramada / ölçeklemede kullanılmamış olmalı (independent: true)');
  if (c.source !== SOURCE.REFERENCE) err(h, `${yol}.source`, CODE.NOT_REFERENCE, "kontrol ölçüsünün kaynağı 'reference' olmalı");
  if (!izlenebilirMi(c.traceability)) err(h, `${yol}.traceability`, CODE.NO_TRACEABILITY, 'alet ve kalibrasyon belgesi bilgisi gerekli');
  return sonuc(h);
}

const sayac = (h, yol, v) => { if (!Number.isInteger(v) || v < 0) err(h, yol, CODE.NOT_FINITE, `${yol} ≥ 0 tamsayı olmalı`); };
// İstatistik bloğu denetimi (n > 0 iken): mutlak değerler ≥ 0, p50 ≤ p95 ≤ p99 ≤ max, mean ≤ rms ≤ max,
// işaretli min ≤ mean ≤ max, |min|,|max| ≤ abs.max
function istatistikDenetle(h, s, yol) {
  if (!isObj(s) || !isObj(s.abs) || !isObj(s.signed)) return err(h, yol, CODE.MISSING, 'signed ve abs blokları gerekli');
  sayac(h, `${yol}.n`, s.n);
  if (!(s.n > 0)) return;
  const A = s.abs, G = s.signed;
  for (const k of ['mean', 'rms', 'p50', 'p95', 'p99', 'max']) { if (!fin(A[k])) err(h, `${yol}.abs.${k}`, CODE.NOT_FINITE, `${k} sonlu sayı olmalı`); else if (A[k] < 0) err(h, `${yol}.abs.${k}`, CODE.NEGATIVE, `${k} negatif olamaz`); }
  for (const k of ['min', 'max', 'mean']) if (!fin(G[k])) err(h, `${yol}.signed.${k}`, CODE.NOT_FINITE, `${k} sonlu sayı olmalı`);
  if (h.length) return;
  const e = 1e-12 * Math.max(1, A.max);
  const sira = (a, b, ad) => { if (a > b + e) err(h, yol, CODE.STAT_ORDER, ad); };
  sira(A.p50, A.p95, 'abs.p50 ≤ abs.p95 olmalı'); sira(A.p95, A.p99, 'abs.p95 ≤ abs.p99 olmalı'); sira(A.p99, A.max, 'abs.p99 ≤ abs.max olmalı');
  sira(A.mean, A.rms, 'abs.mean ≤ abs.rms olmalı'); sira(A.rms, A.max, 'abs.rms ≤ abs.max olmalı');
  sira(G.min, G.mean, 'signed.min ≤ signed.mean olmalı'); sira(G.mean, G.max, 'signed.mean ≤ signed.max olmalı');
  sira(Math.max(Math.abs(G.min), Math.abs(G.max)), A.max, 'işaretli uçlar abs.max’ı aşamaz');
  if (G.p1 !== undefined || G.p99 !== undefined) { if (!fin(G.p1) || !fin(G.p99)) err(h, `${yol}.signed`, CODE.NOT_FINITE, 'p1 / p99 sonlu olmalı'); else { sira(G.min, G.p1, 'signed.min ≤ signed.p1'); sira(G.p1, G.p99, 'signed.p1 ≤ signed.p99'); sira(G.p99, G.max, 'signed.p99 ≤ signed.max'); } }
}

// Sapma raporu (scan/sapma.js üretir) — kapı tarafından okunur
// Sayım kuralı: points = n + unmatched + exactFailed + exactSkipped ; n = stats.n = Σ perFace.n
export function sapmaRaporuDogrula(r, yol = 'deviation') {
  const h = [];
  if (!isObj(r)) return sonuc(err(h, yol, CODE.NOT_OBJECT, 'sapma raporu nesne olmalı'));
  if (r.contract !== CONTRACT) err(h, `${yol}.contract`, CODE.BAD_CONTRACT, `contract '${CONTRACT}' olmalı`);
  birimDogrula(h, `${yol}.unit`, r.unit, UNIT.LENGTH);
  if (!['mesh', 'mesh+occt-exact'].includes(r.method)) err(h, `${yol}.method`, CODE.BAD_ENUM, "method 'mesh' ya da 'mesh+occt-exact' olmalı");
  for (const k of ['points', 'n', 'unmatched', 'exactFailed', 'exactSkipped', 'ambiguousSign']) sayac(h, `${yol}.${k}`, r[k]);
  istatistikDenetle(h, r.stats, `${yol}.stats`);
  if (!h.length) {
    if (r.points !== r.n + r.unmatched + r.exactFailed + r.exactSkipped) err(h, `${yol}.points`, CODE.COUNT_MISMATCH, 'points = n + unmatched + exactFailed + exactSkipped olmalı');
    if (r.stats.n !== r.n) err(h, `${yol}.stats.n`, CODE.COUNT_MISMATCH, 'stats.n = n olmalı');
    if (r.ambiguousSign > r.n) err(h, `${yol}.ambiguousSign`, CODE.COUNT_MISMATCH, 'ambiguousSign ≤ n olmalı');
    if (r.method === 'mesh' && (r.exactFailed || r.exactSkipped)) err(h, yol, CODE.COUNT_MISMATCH, "method 'mesh' iken kesin sayaçlar 0 olmalı");
  }
  if (Array.isArray(r.perFace)) {
    let sum = 0;
    r.perFace.forEach((f, i) => { istatistikDenetle(h, f, `${yol}.perFace[${i}]`); if (isObj(f) && Number.isInteger(f.n)) sum += f.n; });
    if (!h.length && sum !== r.n) err(h, `${yol}.perFace`, CODE.COUNT_MISMATCH, 'yüz sayıları toplamı n olmalı');
  } else err(h, `${yol}.perFace`, CODE.MISSING, 'perFace dizisi gerekli');
  if (!isObj(r.coverage) || !fin(r.coverage.ratio) || r.coverage.ratio < 0 || r.coverage.ratio > 1) err(h, `${yol}.coverage.ratio`, CODE.NOT_FINITE, 'kapsama oranı 0..1 olmalı');
  if (!isObj(r.reference) || !isObj(r.reference.quality) || typeof r.reference.quality.signReliable !== 'boolean') err(h, `${yol}.reference.quality.signReliable`, CODE.MISSING, 'işaret güvenilirliği belirtilmeli');
  if (!Array.isArray(r.uncertaintyContributions)) err(h, `${yol}.uncertaintyContributions`, CODE.MISSING, 'belirsizlik katkıları dizisi gerekli');
  return sonuc(h);
}

// ---------- yüzey kararı (işaretli sınırlar) ----------
// Sapma raporunu iki sınırlı yüzey toleransıyla karşılaştırır. Mutlak değer değil İŞARETLİ uçlar kullanılır:
//   alt uç = signed.min (statistic 'max') ya da signed.p1 (statistic 'p99'); üst uç = signed.max ya da signed.p99.
// İşareti belirsiz noktalar her iki yöne de sayılır (alt uç ≤ −ambiguousAbsMaxMm, üst uç ≥ +ambiguousAbsMaxMm).
// U = k · √( u_tarama² + Σ ağ katkıları² ) ; scanUncertainty bütçeli olmalı (taramanın kendi belirsizliği).
// Değerlendirilmeyen nokta varsa (eşleşmeyen / kesin hesapta başarısız / atlanan) kabul verilmez: 'indeterminate'.
// İşaret güvenilmezse (açık ya da tutarsız yönlü ağ): simetrik toleransta mutlak uçlar kullanılır, asimetrikte 'indeterminate'.
export function yuzeyKarari(arg) {
  const a = isObj(arg) ? arg : {};
  const h = [];
  const rv = sapmaRaporuDogrula(a.report, 'report'); h.push(...rv.errors);
  h.push(...toleransDogrula(a.tolerance).errors);
  h.push(...belirsizlikDogrula(a.scanUncertainty, 'scanUncertainty', { budget: true }).errors);
  const statistic = a.statistic === undefined ? 'max' : a.statistic;
  if (statistic !== 'max' && statistic !== 'p99') err(h, 'statistic', CODE.BAD_ENUM, "statistic 'max' ya da 'p99' olmalı");
  if (h.length) return { decision: 'invalid', errors: h };
  const r = a.report, reasons = [];
  if (!(r.n > 0)) return { decision: 'invalid', errors: [{ path: 'report.n', code: CODE.POINTS_NOT_EVALUATED, message: 'değerlendirilmiş nokta yok' }] };
  const kat = r.uncertaintyContributions;
  if (kat.some((c) => !isObj(c) || !fin(c.uMm) || c.uMm < 0)) return { decision: 'invalid', errors: [{ path: 'report.uncertaintyContributions', code: CODE.UNKNOWN_UNCERTAINTY, message: 'ağ katkısı bilinmiyor (uMm null): yüzey kararı verilemez' }] };
  const su = a.scanUncertainty;
  const uScan = su.expandedMm / su.k;
  const U = su.k * Math.sqrt(uScan * uScan + kat.reduce((s, c) => s + c.uMm * c.uMm, 0));
  const G = r.stats.signed, A = r.stats.abs;
  let lo, hi;
  const sym = simetrikMi(a.tolerance);
  if (!r.reference.quality.signReliable) {
    if (!sym) return { decision: 'indeterminate', U, reasons: [{ code: CODE.SIGN_UNRELIABLE, message: 'ağ yönü güvenilmez, asimetrik tolerans değerlendirilemez' }] };
    const m = statistic === 'max' ? A.max : A.p99; lo = -m; hi = m;
    reasons.push({ code: CODE.SIGN_UNRELIABLE, message: 'işaret güvenilmez: mutlak uçlar kullanıldı' });
  } else {
    lo = statistic === 'max' ? G.min : G.p1; hi = statistic === 'max' ? G.max : G.p99;
    if (!fin(lo) || !fin(hi)) return { decision: 'invalid', errors: [{ path: 'report.stats.signed', code: CODE.MISSING, message: `${statistic} için işaretli uçlar yok` }] };
    if (r.ambiguousSign > 0) { const am = fin(r.ambiguousAbsMaxMm) ? r.ambiguousAbsMaxMm : A.max; lo = Math.min(lo, -am); hi = Math.max(hi, am); }
  }
  const d = karar4([ondalik(lo), ondalik(hi)], ondalik(U), a.tolerance);
  const eksik = r.unmatched + r.exactFailed + r.exactSkipped;
  if (eksik > 0) {
    reasons.push({ code: CODE.POINTS_NOT_EVALUATED, message: `${eksik} nokta değerlendirilmedi (eşleşmeyen ${r.unmatched}, kesin hesapta başarısız ${r.exactFailed}, atlanan ${r.exactSkipped})` });
    if (d.decision === 'accept') return { ...d, decision: 'indeterminate', U, lowMm: lo, highMm: hi, reasons };
  }
  return { ...d, U, lowMm: lo, highMm: hi, reasons };
}

// precision-gate V1 girdisi
// { contract:'olcum/1', unit:'mm', checks:[kontrol...], deviation: sapmaRaporu|null, surfaceTolerance?, coverage:{ratio,minRequired},
//   scale:{verified, source}, topology:{valid, source}, sources:[tarama kaydı...], features:[geometri öğesi...] }
export function kapiGirdisiDogrula(g) {
  const h = [];
  if (!isObj(g)) return sonuc(err(h, '', CODE.NOT_OBJECT, 'kapı girdisi nesne olmalı'));
  if (g.contract !== CONTRACT) err(h, 'contract', CODE.BAD_CONTRACT, `contract '${CONTRACT}' olmalı`);
  birimDogrula(h, 'unit', g.unit, UNIT.LENGTH);
  if (!Array.isArray(g.checks)) err(h, 'checks', CODE.MISSING, 'checks dizisi gerekli');
  const ids = new Set();
  (Array.isArray(g.checks) ? g.checks : []).forEach((c, i) => {
    h.push(...kontrolDogrula(c, `checks[${i}]`).errors);
    if (isObj(c) && typeof c.id === 'string') { if (ids.has(c.id)) err(h, `checks[${i}].id`, CODE.DUPLICATE_ID, `kimlik tekrar: ${c.id}`); ids.add(c.id); }
  });
  if (g.deviation !== null && g.deviation !== undefined) h.push(...sapmaRaporuDogrula(g.deviation).errors);
  if (g.surfaceTolerance !== undefined) h.push(...toleransDogrula(g.surfaceTolerance, 'surfaceTolerance').errors);
  for (const k of ['scale', 'topology']) if (!isObj(g[k]) || typeof g[k].source !== 'string') err(h, `${k}.source`, CODE.MISSING, `${k} kanıtının kaynağı belirtilmeli`);
  for (const k of ['sources', 'features']) if (g[k] !== undefined && !Array.isArray(g[k])) err(h, k, CODE.NOT_OBJECT, `${k} dizi olmalı`);
  const { dup } = kayitlar(g);
  for (const id of dup) err(h, 'sources/features', CODE.DUPLICATE_ID, `kaynak / öğe kimliği tekrar: ${id}`);
  return sonuc(h);
}

// precision-gate V0 (ChatGPT prototipi) girdisine dönüştürücü — yalnız geçiş dönemi için.
// V0 simetrik ve tek tolerans bekler; asimetrik ya da kontrol başına farklı tolerans V0'a aktarılamaz → null + neden.
export function v0Girdisi(g) {
  const d = kapiGirdisiDogrula(g);
  if (!d.valid) return { input: null, reason: 'V1 girdisi geçersiz', errors: d.errors };
  if (!g.checks.length) return { input: null, reason: 'kontrol yok' };
  const t0 = g.checks[0].tolerance;
  const ayni = (t) => { const { v: [a, b, c, e] } = hizala([ondalik(t.lowerMm), ondalik(t.upperMm), ondalik(t0.lowerMm), ondalik(t0.upperMm)]); return a === c && b === e; };
  if (!simetrikMi(t0) || g.checks.some((c) => !ayni(c.tolerance))) return { input: null, reason: 'V0 yalnız tek ve simetrik toleransı destekler' };
  return {
    input: {
      toleranceMm: t0.upperMm,
      checks: g.checks.map((c) => ({ id: c.id, independent: true, measuredMm: c.measuredMm, modelMm: c.modelMm, expandedUncertaintyMm: c.uncertainty.expandedMm })),
      coverageComplete: !!(g.coverage && fin(g.coverage.ratio) && fin(g.coverage.minRequired) && g.coverage.ratio >= g.coverage.minRequired),
      scaleVerified: g.scale.verified === true,
      topologyValid: g.topology.valid === true,
      inferredCriticalGeometry: ayir(g.features, { sources: g.sources, features: g.features }).estimated.length > 0,
    },
  };
}
