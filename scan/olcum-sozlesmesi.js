// Ortak ölçüm veri sözleşmesi — sürüm 'olcum/1'.
// Claude (Çizim Atölyesi) ile ChatGPT (precision-gate V1) arasındaki ortak dil. Kuralların gerekçeleri:
// docs/OLCUM-SOZLESMESI.md. Bu modül saf hesaptır: DOM, ağ, dosya yok; hiçbir zaman istisna fırlatmaz
// (doğrulayıcılar hata listesi döndürür).
//
// Paylaşılan JSON alan adları İngilizcedir (precision-gate V0 ile aynı üslup); fonksiyon adları Türkçedir.
//
// Temel kurallar (kısaca):
//  - Uzunluk birimi her yerde mm, açı birimi radyan. Başka birim reddedilir; dönüştürme girişte yapılır.
//  - Koordinat: sağ el kuralı, +Y yukarı (uygulamanın sahnesi), parça çerçevesi.
//  - Hata işareti: errorMm = modelMm − measuredMm. Yüzey sapması: + = tarama noktası modelin dışında (fazla malzeme).
//  - Tolerans iki sınırlıdır: { lowerMm, upperMm } (işaretli; simetrik ±t için lowerMm = −t, upperMm = +t).
//  - Kabul kararı tamsayı nanometrede verilir (kayan nokta sınır hatası olmasın): girdi 6 ondalıktan
//    fazlasını taşıyorsa nanometreye yuvarlanır.
//  - Belirsizlik: bileşenler ilişkisiz varsayılarak kareler toplamının kökü (u_c), genişletilmiş U = k·u_c.
//  - "Ölçülen" durumu beyanla değil kaynaktan türetilir; türetilmiş bir değer girdilerinin en zayıfı kadar güçlüdür.

export const CONTRACT = 'olcum/1';

export const UNIT = Object.freeze({ LENGTH: 'mm', ANGLE: 'rad' });

export const FRAME = Object.freeze({ handedness: 'right', up: '+Y', lengthUnit: 'mm', angleUnit: 'rad', origin: 'part' });

// Verinin nereden geldiği. Yalnız bu listedekiler kabul edilir.
export const SOURCE = Object.freeze({
  REFERENCE: 'reference',   // izlenebilir alet ile bağımsız ölçüm (kumpas, mikrometre, CMM); taramada kullanılmamış olmalı
  SCAN: 'scan',             // tarama verisi (nokta / ağ); kendisi ölçümdür ama doğruluğu ayrıca kanıtlanmalı
  FIT: 'fit',               // tarama verisinden hesaplanmış (yüzey uydurma, ICP); girdileri kadar güçlü
  DESIGN: 'design',         // tasarım / nominal değer: ölçüm değildir
  ESTIMATE: 'estimate',     // yapay zekâ, fotoğraftan kestirim, varsayım
  DECLARED: 'declared',     // kullanıcı beyanı (belge yok)
});

// Ölçüm durumu. Sıralama güçten zayıfa: measured > derived > estimated. 'nominal' ölçüm zincirinin dışında.
export const STATUS = Object.freeze({ MEASURED: 'measured', DERIVED: 'derived', ESTIMATED: 'estimated', NOMINAL: 'nominal' });

export const QUANTITY = Object.freeze(['length', 'diameter', 'radius', 'position', 'distance', 'angle', 'flatness', 'surface']);

// Gerekçe kodları (kapı ve doğrulayıcılar ortak kullanır)
export const CODE = Object.freeze({
  NOT_OBJECT: 'NOT_OBJECT', MISSING: 'MISSING', NOT_FINITE: 'NOT_FINITE', NOT_POSITIVE: 'NOT_POSITIVE', NEGATIVE: 'NEGATIVE',
  BAD_UNIT: 'BAD_UNIT', BAD_ENUM: 'BAD_ENUM', BAD_CONTRACT: 'BAD_CONTRACT', DUPLICATE_ID: 'DUPLICATE_ID',
  TOLERANCE_ORDER: 'TOLERANCE_ORDER', NOT_INDEPENDENT: 'NOT_INDEPENDENT', NOT_REFERENCE: 'NOT_REFERENCE', NO_TRACEABILITY: 'NO_TRACEABILITY',
});

// ---------- küçük yardımcılar ----------
const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const err = (list, path, code, message) => { list.push({ path, code, message }); return list; };
const sonuc = (hatalar) => ({ valid: hatalar.length === 0, errors: hatalar });

// mm → tamsayı nanometre. 1e-6 mm altını yuvarlar. |x| > ~9e9 mm (9000 km) güvenli tamsayı sınırını aşar → null.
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
  if (!h.length && !(nm(t.lowerMm) < nm(t.upperMm))) err(h, yol, CODE.TOLERANCE_ORDER, 'lowerMm < upperMm olmalı');
  return sonuc(h);
}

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

// components: [{ name, uMm (standart belirsizlik, ≥0), type: 'A'|'B' }] → { standardMm, k, expandedMm, components }
// Varsayım: bileşenler ilişkisiz. İlişkili bileşen varsa bu fonksiyon kullanılmamalı (assumption alanı bunu kaydeder).
export function belirsizlikBirlestir(components, k = 2) {
  const h = [];
  if (!Array.isArray(components) || !components.length) err(h, 'components', CODE.MISSING, 'en az bir bileşen gerekli');
  if (!fin(k) || k <= 0) err(h, 'k', CODE.NOT_POSITIVE, 'k pozitif sayı olmalı');
  (Array.isArray(components) ? components : []).forEach((c, i) => {
    if (!isObj(c)) return err(h, `components[${i}]`, CODE.NOT_OBJECT, 'bileşen nesne olmalı');
    if (typeof c.name !== 'string' || !c.name.trim()) err(h, `components[${i}].name`, CODE.MISSING, 'bileşen adı gerekli');
    if (!fin(c.uMm) || c.uMm < 0) err(h, `components[${i}].uMm`, CODE.NOT_FINITE, 'uMm ≥ 0 sonlu sayı olmalı');
    if (c.type !== 'A' && c.type !== 'B') err(h, `components[${i}].type`, CODE.BAD_ENUM, "type 'A' ya da 'B' olmalı");
  });
  if (h.length) return { ok: false, errors: h };
  const u = Math.sqrt(components.reduce((a, c) => a + c.uMm * c.uMm, 0));
  return { ok: true, standardMm: u, k, expandedMm: k * u, assumption: 'uncorrelated', components: components.map((c) => ({ name: c.name, uMm: c.uMm, type: c.type })) };
}

export function belirsizlikDogrula(u, yol = 'uncertainty') {
  const h = [];
  if (!isObj(u)) return sonuc(err(h, yol, CODE.NOT_OBJECT, 'belirsizlik {expandedMm, k} olmalı'));
  if (!fin(u.expandedMm)) err(h, `${yol}.expandedMm`, u.expandedMm === undefined ? CODE.MISSING : CODE.NOT_FINITE, 'expandedMm sonlu sayı olmalı');
  else if (u.expandedMm <= 0) err(h, `${yol}.expandedMm`, CODE.NOT_POSITIVE, 'sıfır belirsizlik fiziksel ölçümde olamaz');
  if (!fin(u.k) || u.k <= 0) err(h, `${yol}.k`, u.k === undefined ? CODE.MISSING : CODE.NOT_POSITIVE, 'kapsam faktörü k pozitif olmalı');
  return sonuc(h);
}

// ---------- karar kuralı (korumalı kabul) ----------
// errorMm: işaretli hata (model − ölçülen ya da yüzey sapması). U: genişletilmiş belirsizlik.
// accept        : errorMm − U ≥ lower  VE  errorMm + U ≤ upper     (belirsizlik dahil kesin içeride)
// reject        : errorMm + U < lower  YA DA  errorMm − U > upper   (belirsizlik dahil kesin dışarıda)
// indeterminate : arada kalan her durum (yeniden ölç / daha iyi alet)
// insufficient  : 2U ≥ (upper − lower): bu belirsizlikle hiçbir değer kabul edilemez — ölçüm yöntemi yetersiz
export function toleransKarari({ errorMm, expandedMm, tolerance } = {}) {
  const e = nm(errorMm), U = nm(expandedMm);
  const tv = toleransDogrula(tolerance);
  if (e === null || U === null || U < 0 || !tv.valid) return { decision: 'invalid', errors: [...(e === null ? [{ path: 'errorMm', code: CODE.NOT_FINITE }] : []), ...(U === null || U < 0 ? [{ path: 'expandedMm', code: CODE.NOT_FINITE }] : []), ...tv.errors] };
  const lo = nm(tolerance.lowerMm), hi = nm(tolerance.upperMm);
  const base = { errorNm: e, expandedNm: U, lowerNm: lo, upperNm: hi, lowerGuardMm: (lo + U) / 1e6, upperGuardMm: (hi - U) / 1e6 };
  if (2 * U >= hi - lo) return { decision: 'insufficient', ...base };
  if (e - U >= lo && e + U <= hi) return { decision: 'accept', ...base };
  if (e + U < lo || e - U > hi) return { decision: 'reject', ...base };
  return { decision: 'indeterminate', ...base };
}

// ---------- ölçülen / tahmin ayrımı ----------
const GUC = { measured: 3, derived: 2, estimated: 1 };

// İzlenebilirlik: hangi aletle, hangi kalibrasyon belgesiyle. Belge numarası metni zorunlu (içeriği doğrulanamaz;
// varlığı en az şart). Beyan tek başına izlenebilirlik değildir.
export function izlenebilirMi(t) {
  return isObj(t) && typeof t.instrument === 'string' && !!t.instrument.trim() && typeof t.certificate === 'string' && !!t.certificate.trim();
}

// Tek bir değerin durumu: kaynak + kanıt alanlarından türetilir; verilen 'status' alanı yok sayılır.
export function degerDurumu(v) {
  if (!isObj(v)) return STATUS.ESTIMATED;
  const uOk = belirsizlikDogrula(v.uncertainty).valid;
  switch (v.source) {
    case SOURCE.REFERENCE: return uOk && izlenebilirMi(v.traceability) ? STATUS.MEASURED : STATUS.ESTIMATED;
    case SOURCE.SCAN: return uOk ? STATUS.MEASURED : STATUS.ESTIMATED;
    case SOURCE.FIT: return uOk ? STATUS.DERIVED : STATUS.ESTIMATED;
    case SOURCE.DESIGN: return STATUS.NOMINAL;
    default: return STATUS.ESTIMATED;   // estimate, declared, bilinmeyen
  }
}

// Birden çok girdiden türetilen değerin durumu: en zayıf girdi. Nominal girdi ölçüm zincirine güç katmaz;
// yalnız nominal girdiyse sonuç nominal.
export function enZayifDurum(durumlar) {
  const l = (Array.isArray(durumlar) ? durumlar : []).filter((d) => d !== STATUS.NOMINAL);
  if (!l.length) return Array.isArray(durumlar) && durumlar.length ? STATUS.NOMINAL : STATUS.ESTIMATED;
  let w = STATUS.MEASURED;
  for (const d of l) { const g = GUC[d] ?? 0; if (g < GUC[w]) w = g ? d : STATUS.ESTIMATED; }
  return w;
}

// Geometri öğesi: { id, type, params: { ad: { value, unit, source, uncertainty?, traceability? } }, derivedFrom?: [...] }
// Döner: { status, params: { ad: status } } — öğenin durumu parametrelerinin en zayıfı.
export function ogeDurumu(f) {
  if (!isObj(f) || !isObj(f.params)) return { status: STATUS.ESTIMATED, params: {} };
  const p = {};
  for (const [k, v] of Object.entries(f.params)) {
    let s = degerDurumu(v);
    // FIT kaynağı ancak dayandığı tarama verisi bilindiğinde 'derived' olabilir
    if (s === STATUS.DERIVED && !(Array.isArray(f.derivedFrom) && f.derivedFrom.length)) s = STATUS.ESTIMATED;
    p[k] = s;
  }
  const vals = Object.values(p);
  return { status: vals.length ? enZayifDurum(vals) : STATUS.ESTIMATED, params: p };
}

// Bir model parçasının hangi alanları ölçülmüş, hangileri tahmin: üretim kilidi ve arayüz bu listeyi kullanır.
export function ayir(features) {
  const out = { measured: [], derived: [], estimated: [], nominal: [] };
  for (const f of Array.isArray(features) ? features : []) {
    if (!isObj(f)) continue;
    const d = ogeDurumu(f);
    for (const [k, s] of Object.entries(d.params)) out[s].push(`${f.id}.${k}`);
  }
  return out;
}

// ---------- doğrulayıcılar ----------
function birimDogrula(h, yol, unit, beklenen) {
  if (unit !== beklenen) err(h, yol, CODE.BAD_UNIT, `birim '${beklenen}' olmalı (gelen: ${JSON.stringify(unit)})`);
}

// Bağımsız kontrol ölçüsü (kapının temel kanıtı)
// { id, feature?, quantity, nominalMm?, measuredMm, modelMm, unit:'mm', tolerance, uncertainty, independent:true,
//   source:'reference', traceability:{instrument, certificate, calibratedAt?} }
export function kontrolDogrula(c, yol = 'check') {
  const h = [];
  if (!isObj(c)) return sonuc(err(h, yol, CODE.NOT_OBJECT, 'kontrol nesne olmalı'));
  if (typeof c.id !== 'string' || !c.id.trim()) err(h, `${yol}.id`, CODE.MISSING, 'boş olmayan metin kimlik gerekli');
  if (!QUANTITY.includes(c.quantity)) err(h, `${yol}.quantity`, CODE.BAD_ENUM, `quantity şunlardan biri olmalı: ${QUANTITY.join(', ')}`);
  birimDogrula(h, `${yol}.unit`, c.unit, UNIT.LENGTH);
  for (const k of ['measuredMm', 'modelMm']) if (!fin(c[k])) err(h, `${yol}.${k}`, c[k] === undefined ? CODE.MISSING : CODE.NOT_FINITE, `${k} sonlu sayı olmalı`);
  if (c.nominalMm !== undefined && !fin(c.nominalMm)) err(h, `${yol}.nominalMm`, CODE.NOT_FINITE, 'nominalMm verildiyse sonlu sayı olmalı');
  // uzunluk / çap / yarıçap negatif olamaz; konum ve mesafe işaretli olabilir
  if (['length', 'diameter', 'radius', 'flatness'].includes(c.quantity)) for (const k of ['measuredMm', 'modelMm']) if (fin(c[k]) && c[k] < 0) err(h, `${yol}.${k}`, CODE.NEGATIVE, `${c.quantity} negatif olamaz`);
  h.push(...toleransDogrula(c.tolerance, `${yol}.tolerance`).errors);
  h.push(...belirsizlikDogrula(c.uncertainty, `${yol}.uncertainty`).errors);
  if (c.independent !== true) err(h, `${yol}.independent`, CODE.NOT_INDEPENDENT, 'kontrol ölçüsü taramada / ölçeklemede kullanılmamış olmalı (independent: true)');
  if (c.source !== SOURCE.REFERENCE) err(h, `${yol}.source`, CODE.NOT_REFERENCE, "kontrol ölçüsünün kaynağı 'reference' olmalı");
  if (!izlenebilirMi(c.traceability)) err(h, `${yol}.traceability`, CODE.NO_TRACEABILITY, 'alet ve kalibrasyon belgesi bilgisi gerekli');
  return sonuc(h);
}

// Sapma raporu (scan/sapma.js üretir) — kapı tarafından okunur
export function sapmaRaporuDogrula(r, yol = 'deviation') {
  const h = [];
  if (!isObj(r)) return sonuc(err(h, yol, CODE.NOT_OBJECT, 'sapma raporu nesne olmalı'));
  if (r.contract !== CONTRACT) err(h, `${yol}.contract`, CODE.BAD_CONTRACT, `contract '${CONTRACT}' olmalı`);
  birimDogrula(h, `${yol}.unit`, r.unit, UNIT.LENGTH);
  if (!Number.isInteger(r.n) || r.n < 0) err(h, `${yol}.n`, CODE.NOT_FINITE, 'n ≥ 0 tamsayı olmalı');
  if (!isObj(r.stats) || !isObj(r.stats.abs) || !isObj(r.stats.signed)) err(h, `${yol}.stats`, CODE.MISSING, 'stats.abs ve stats.signed gerekli');
  else for (const k of ['max', 'p95', 'p99', 'rms']) if (r.n > 0 && !fin(r.stats.abs[k])) err(h, `${yol}.stats.abs.${k}`, CODE.NOT_FINITE, `${k} sonlu sayı olmalı`);
  if (!isObj(r.coverage) || !fin(r.coverage.ratio) || r.coverage.ratio < 0 || r.coverage.ratio > 1) err(h, `${yol}.coverage.ratio`, CODE.NOT_FINITE, 'kapsama oranı 0..1 olmalı');
  if (!['mesh', 'mesh+occt-exact'].includes(r.method)) err(h, `${yol}.method`, CODE.BAD_ENUM, "method 'mesh' ya da 'mesh+occt-exact' olmalı");
  return sonuc(h);
}

// precision-gate V1 girdisi
// { contract:'olcum/1', unit:'mm', checks:[kontrol...], deviation: sapmaRaporu|null, surfaceTolerance?, coverage:{ratio,minRequired},
//   scale:{verified, source}, topology:{valid, source}, features:[geometri öğesi...] }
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
  return sonuc(h);
}

// precision-gate V0 (ChatGPT prototipi) girdisine dönüştürücü — yalnız geçiş dönemi için.
// V0 simetrik ve tek tolerans bekler; asimetrik ya da kontrol başına farklı tolerans V0'a aktarılamaz → null + neden.
export function v0Girdisi(g) {
  const d = kapiGirdisiDogrula(g);
  if (!d.valid) return { input: null, reason: 'V1 girdisi geçersiz', errors: d.errors };
  const tl = g.checks.map((c) => [nm(c.tolerance.lowerMm), nm(c.tolerance.upperMm)]);
  const t0 = tl[0];
  if (!t0 || tl.some(([a, b]) => a !== -b || a !== t0[0] || b !== t0[1])) return { input: null, reason: 'V0 yalnız tek ve simetrik toleransı destekler' };
  return {
    input: {
      toleranceMm: t0[1] / 1e6,
      checks: g.checks.map((c) => ({ id: c.id, independent: true, measuredMm: c.measuredMm, modelMm: c.modelMm, expandedUncertaintyMm: c.uncertainty.expandedMm })),
      coverageComplete: !!(g.coverage && fin(g.coverage.ratio) && fin(g.coverage.minRequired) && g.coverage.ratio >= g.coverage.minRequired),
      scaleVerified: g.scale.verified === true,
      topologyValid: g.topology.valid === true,
      inferredCriticalGeometry: ayir(g.features).estimated.length > 0,
    },
  };
}
