// Tersine mühendislik ölçüm kontrolü — tarama, CAD'e çevrilen model ve bağımsız ölçümler arasındaki köprü.
// Saf hesap: DOM / ağ / dosya yok (arayüz: scan/olcum-kontrol-ui.js). Sözleşme: scan/olcum-sozlesmesi.js ('olcum/1' r2),
// karar: scan/precision-gate.js (Precision Gate V1).
//
// Kurallar:
//  - Taramadan uydurulan (fit) her ölçü bir "özellik" kaydıdır; dayanağı tarama kaynağıdır. Tarayıcının doğruluğu
//    kalibrasyon belgesine dayanmıyorsa tarama kaynağı 'estimate' bütçelidir → bütün uydurma ölçüler TAHMİNİ kalır.
//  - Kontrol ölçüsü yalnız kullanıcının bağımsız aletle (kumpas, mikrometre…) ölçtüğü değerdir; belge numarası ve
//    "ölçeklemede kullanılmadı" onayı olmadan kontrol geçersizdir (kapı bunu reddeder, burada gizlenmez).
//  - Kapı hiçbir durumda üretim izni vermez (productionAuthorized her zaman false).

import { CONTRACT, ayir } from './olcum-sozlesmesi.js';
import { evaluatePrecisionV1 } from './precision-gate.js';

export const TARAMA_ID = 'tarama-1';

// Parça türü → ölçülebilir parametreler: [alan, ad, ölçü türü]
const PARAM = {
  box: [['w', 'genişlik (X)', 'length'], ['h', 'yükseklik (Y)', 'length'], ['l', 'derinlik (Z)', 'length'], ['r', 'kenar yuvarlama R', 'radius'], ['c', 'kenar pahı', 'length']],
  tube: [['d', 'dış çap', 'diameter'], ['di', 'iç çap', 'diameter'], ['h', 'boy', 'length']],
  cylinder: [['d', 'çap', 'diameter'], ['h', 'boy', 'length']],
  cone: [['d', 'alt çap', 'diameter'], ['d2', 'üst çap', 'diameter'], ['h', 'boy', 'length']],
  sphere: [['d', 'çap', 'diameter']],
  sketch: [['depth', 'derinlik', 'length'], ['h', 'yükseklik', 'length']],
};
const fin = (v) => typeof v === 'number' && Number.isFinite(v);

// Uydurulan parçaların adları: ilk katı "Gövde", çıkarılan silindirler "Delik n", diğerleri "Parça n"
export function parcaAdlari(parts) {
  let h = 0, k = 0;
  return parts.map((p, i) => (p.op === 'sub' ? (p.type === 'cylinder' ? 'Delik ' : 'Boşluk ') + (++h) : i === 0 ? 'Gövde' : 'Parça ' + (++k + 1)));
}

// Ölçülebilir parametre listesi (arayüzdeki seçim kutusu ve özellik kayıtları için)
// → [{ id: 'p0.d', part: 0, key: 'd', label: 'Gövde · dış çap', quantity: 'diameter', value }]
export function parametreler(parts) {
  const ad = parcaAdlari(parts), out = [];
  parts.forEach((p, i) => {
    for (const [k, l, q] of PARAM[p.type] || []) {
      if (!fin(p[k]) || !(p[k] > 0)) continue;
      if (p.type === 'cylinder' && p.op === 'sub' && k === 'd') out.push({ id: `p${i}.${k}`, part: i, key: k, label: ad[i] + ' · çap', quantity: 'diameter', value: p[k] });
      else out.push({ id: `p${i}.${k}`, part: i, key: k, label: ad[i] + ' · ' + l, quantity: q, value: p[k] });
    }
  });
  return out;
}

// Tarama noktaları: ağın YÜZEYİNDEN alan orantılı, belirlenimci örnekleme (köşeler seyrek olabilir: büyük düz üçgenli
// ağda yalnız köşe kullanmak kapsamayı olduğundan düşük gösterir). mesh: { V, F } (scan/mesh-tools biçimi).
// Döner { points: Float64Array (x,y,z…), spacingMm: ortalama nokta aralığı, areaMm2 }
export function taramaNoktalari(mesh, hedef = 20000) {
  const V = mesh?.V, F = mesh?.F, nT = Math.floor((F?.length || 0) / 3);
  if (!nT) return { points: new Float64Array(0), spacingMm: null, areaMm2: 0 };
  const A = new Float64Array(nT); let top = 0;
  for (let t = 0; t < nT; t++) {
    const a = F[t * 3] * 3, b = F[t * 3 + 1] * 3, c = F[t * 3 + 2] * 3;
    const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
    A[t] = 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); top += A[t];
  }
  if (!(top > 0)) return { points: new Float64Array(0), spacingMm: null, areaMm2: 0 };
  const out = []; let birikim = 0, k = 0;
  const g = 1.32471795724474602596, a1 = 1 / g, a2 = 1 / (g * g);   // R2 düşük tutarsızlık dizisi
  for (let t = 0; t < nT; t++) {
    birikim += (A[t] / top) * hedef;
    let n = Math.floor(birikim); birikim -= n;
    if (n === 0 && A[t] > 0 && out.length === 0 && t === nT - 1) n = 1;
    const a = F[t * 3] * 3, b = F[t * 3 + 1] * 3, c = F[t * 3 + 2] * 3;
    for (let i = 0; i < n; i++, k++) {
      let u = (0.5 + a1 * k) % 1, v = (0.5 + a2 * k) % 1;
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const w = 1 - u - v;
      out.push(w * V[a] + u * V[b] + v * V[c], w * V[a + 1] + u * V[b + 1] + v * V[c + 1], w * V[a + 2] + u * V[b + 2] + v * V[c + 2]);
    }
  }
  const n = out.length / 3;
  return { points: Float64Array.from(out), spacingMm: n ? Math.sqrt(top / n) : null, areaMm2: top };
}

// Tarayıcı belirsizliği (genişletilmiş, k=2). dayanak: 'calibration' (kalibrasyon belgesi) | 'estimate' (üretici beyanı / bilinmiyor)
// Kalibrasyon dayanağı için belge numarası zorunlu; yoksa 'estimate' sayılır.
export function taramaBelirsizligi({ dogrulukMm, dayanak = 'estimate', belge = '' } = {}) {
  if (!fin(dogrulukMm) || !(dogrulukMm > 0)) return null;
  const kanitli = dayanak === 'calibration' && String(belge).trim().length > 0;
  return {
    expandedMm: dogrulukMm, k: 2,
    components: [{ name: kanitli ? 'tarayıcı (kalibrasyon belgesi ' + String(belge).trim() + ')' : 'tarayıcı (üretici beyanı / doğrulanmamış)', uMm: dogrulukMm / 2, type: 'B', basis: kanitli ? 'calibration' : 'estimate' }],
  };
}

// Uydurma ölçünün belirsizliği: tarama (k=2'den standart) + uydurma kalıntısı (sapma raporunun mutlak RMS'i, A tipi)
function uydurmaBelirsizligi(taramaU, rmsMm) {
  if (!taramaU || !fin(rmsMm)) return null;
  const c = [{ name: 'tarama', uMm: taramaU.expandedMm / taramaU.k, type: 'B', basis: taramaU.components[0].basis }, { name: 'uydurma kalıntısı (sapma RMS)', uMm: Math.max(rmsMm, 0), type: 'A', basis: 'algorithm' }];
  const uc = Math.sqrt(c.reduce((s, x) => s + x.uMm * x.uMm, 0));
  if (!(uc > 0)) return null;
  return { expandedMm: 2 * uc, k: 2, components: c };
}

// Kaynak ve özellik kayıtları (olcum/1): her parametre ayrı bir özellik (kontrol ölçüsü bir özelliğe bağlanır)
export function kayitlar(parts, { taramaU = null, sapmaRmsMm = null } = {}) {
  const sources = [{ id: TARAMA_ID, source: 'scan', ...(taramaU ? { uncertainty: taramaU } : {}) }];
  const uu = uydurmaBelirsizligi(taramaU, sapmaRmsMm);
  const features = parametreler(parts).map((p) => ({
    id: p.id, type: p.quantity, label: p.label, derivedFrom: [TARAMA_ID],
    params: { value: { value: p.value, unit: 'mm', source: 'fit', ...(uu ? { uncertainty: uu } : {}) } },
  }));
  return { sources, features };
}

// Ölçülen / türetilen / tahmini ayrımı (arayüz listesi). Döner { measured:[etiket], derived:[], estimated:[], nominal:[] }
export function ayrim(parts, opt = {}) {
  const { sources, features } = kayitlar(parts, opt);
  const s = ayir(features, { sources, features });
  const etiket = new Map(features.map((f) => [f.id, f.label]));
  const map = (l) => l.map((x) => etiket.get(String(x).replace(/\.value$/, '')) || x);
  return { measured: map(s.measured || []), derived: map(s.derived || []), estimated: map(s.estimated || []), nominal: map(s.nominal || []) };
}

// Bağımsız kontrol ölçüsü (kullanıcının kumpas / mikrometre ölçümü)
// k: { id, param: parametreler() öğesi, olculenMm, tolAltMm, tolUstMm, alet, belge, aletUMm (genişletilmiş, k=2), bagimsiz }
export function kontrol(k) {
  const U = k.aletUMm;
  return {
    id: k.id, feature: k.param.id, quantity: k.param.quantity,
    nominalMm: k.param.value, modelMm: k.param.value, measuredMm: k.olculenMm, unit: 'mm',
    tolerance: { lowerMm: k.tolAltMm, upperMm: k.tolUstMm },
    uncertainty: { expandedMm: U, k: 2, components: [{ name: 'ölçü aleti (' + (k.alet || '?') + ')', uMm: fin(U) ? U / 2 : NaN, type: 'B', basis: 'calibration' }] },
    independent: k.bagimsiz === true, source: 'reference',
    traceability: { instrument: String(k.alet || '').trim(), certificate: String(k.belge || '').trim() },
  };
}

// Ölçek kanıtı: en uzun bağımsız uzunluk / çap kontrolünden göreli hata (ppm). Kontrol yoksa doğrulanmamış.
export function olcekKaniti(checks, { kaynak = 'kumpas', sinirPpm = 1000 } = {}) {
  const uz = checks.filter((c) => (c.quantity === 'length' || c.quantity === 'diameter') && c.independent && fin(c.measuredMm) && c.measuredMm > 0);
  if (!uz.length) return { verified: false, source: kaynak, note: 'Ölçeği doğrulayacak bağımsız uzunluk ya da çap ölçümü yok' };
  const c = uz.reduce((a, b) => (b.measuredMm > a.measuredMm ? b : a));
  const errorPpm = ((c.modelMm - c.measuredMm) / c.measuredMm) * 1e6;
  return { verified: true, source: kaynak, errorPpm, maxErrorPpm: sinirPpm, basedOn: c.id };
}

// Tarama ağının bütünlüğü (mesh-tools measure() çıktısı)
export function topoloji(olcu) {
  const valid = !!olcu && olcu.closed === true && olcu.openEdges === 0;
  return { valid, source: 'tarama-agi-denetimi', note: valid ? 'kapalı, boş kenar yok' : 'açık ağ: ' + (olcu?.openEdges ?? '?') + ' boş kenar' };
}

// Precision Gate V1 girdisi
export function kapiGirdisi({ parts, rapor, checks, taramaU, yuzeyTol, kapsamaAlt = 0.9, olcek, topo }) {
  const { sources, features } = kayitlar(parts, { taramaU, sapmaRmsMm: rapor?.stats?.abs?.rms });
  return {
    contract: CONTRACT, unit: 'mm', checks,
    deviation: rapor || null,
    ...(yuzeyTol ? { surfaceTolerance: yuzeyTol } : {}),
    ...(taramaU ? { scanUncertainty: taramaU } : {}),
    coverage: { ratio: rapor?.coverage?.ratio ?? 0, minRequired: kapsamaAlt },
    scale: olcek, topology: topo, sources, features,
  };
}

// Kapı kararı + Türkçe açıklamalar
const DURUM = {
  EVIDENCE_PASS: ['Kanıt yeterli', 'Bütün kontroller ve yüzey toleransı belirsizlik dahil sağlandı. Bu bir kanıt değerlendirmesidir; üretim onayı değildir.'],
  REJECTED: ['Reddedildi', 'En az bir ölçü ya da yüzey belirsizlik dahil toleransın dışında, ya da girdi geçersiz.'],
  INDETERMINATE: ['Belirsiz', 'Ölçü tolerans sınırına çok yakın: daha hassas aletle yeniden ölç ya da daha çok tara.'],
  NOT_MEASURED: ['Ölçülmüş sayılmaz', 'Eksik kanıt var (aşağıdaki listede). Eksikler tamamlanmadan model ölçülmüş kabul edilmez.'],
};
const NEDEN = {
  INSUFFICIENT_DIVERSITY: 'En az 3 bağımsız ölçü gerekli: en az 2 farklı özellik ve 2 farklı ölçü türü (ör. çap + boy).',
  SCALE_UNVERIFIED: 'Ölçek doğrulanmadı: kumpasla ölçülmüş bir uzunluk ya da çap girilmeli.',
  SCALE_OUT_OF_TOLERANCE: 'Ölçek hatası izin verilen sınırı aşıyor.',
  TOPOLOGY_UNVERIFIED: 'Tarama ağı açık (boş kenarlar var): taramada görünmeyen bölgeler var.',
  COVERAGE_UNVERIFIED: 'Kapsama ölçülemedi.',
  COVERAGE_LOW: 'Model yüzeyinin yeterli kısmı taranmamış.',
  SURFACE_EVIDENCE_REQUIRED: 'Yüzey kararı için sapma haritası, yüzey toleransı ve kalibrasyon belgeli tarayıcı doğruluğu gerekli.',
  MESH_BOUND_UNVERIFIED: 'CAD ağı hata sınırı doğrulanamadı.',
  MESH_BOUND_EXCEEDED: 'CAD ağı hata sınırı aşıldı.',
  EXACT_SURFACE_REQUIRED: 'Yüzey uzaklığı kesin (OCCT) hesaplanmalı.',
  UNVERIFIED_SURFACE_BUDGET: 'Yüzey belirsizlik katkıları doğrulanmamış.',
  POINTS_NOT_EVALUATED: 'Bazı tarama noktaları değerlendirilemedi (süre ya da eşleşme).',
  UNVERIFIED_GEOMETRY: 'Taramadan çıkan ölçüler tahmini durumda: tarayıcı doğruluğu kalibrasyon belgesine dayanmıyor.',
  MISSING_PROVENANCE: 'Geometri ve tarama kaynağı kaydı eksik.',
  UNKNOWN_FEATURE: 'Kontrol ölçüsü modeldeki bir özelliğe bağlı değil.',
  DUPLICATE_MEASURAND: 'Aynı özellik ve ölçü türü iki kez ölçülmüş: çeşitlilik sayılmaz.',
  ANGLE_NOT_SUPPORTED: 'Açı kontrolü bu sürümde desteklenmiyor.',
  FEATURE_REQUIRED: 'Kontrolün hangi özelliğe ait olduğu belirtilmeli.',
  COVERAGE_MISMATCH: 'Kapsama raporla uyuşmuyor.',
  CHECK_ACCEPT: 'Kontrol kabul.',
  CHECK_REJECT: 'Ölçü belirsizlik dahil toleransın dışında.',
  CHECK_INDETERMINATE: 'Ölçü sınıra çok yakın: daha hassas aletle yeniden ölç.',
  CHECK_INSUFFICIENT: 'Aletin belirsizliği bu tolerans için çok büyük (2U ≥ tolerans aralığı).',
  CHECK_INVALID: 'Kontrol girdisi geçersiz.',
  SURFACE_REJECT: 'Yüzey sapması belirsizlik dahil toleransın dışında.',
  SURFACE_INDETERMINATE: 'Yüzey sapması tolerans sınırına çok yakın.',
  SURFACE_INSUFFICIENT: 'Tarama belirsizliği bu yüzey toleransı için çok büyük.',
  SURFACE_INVALID: 'Yüzey kararı verilemedi (eksik belirsizlik bileşeni).',
};
// Sözleşme doğrulayıcısının alan kodları (kapı girdisi reddedildiğinde)
const ALAN = {
  'traceability.certificate': 'kalibrasyon belgesi numarası boş', 'traceability.instrument': 'ölçü aleti adı boş', traceability: 'ölçü aleti adı ve kalibrasyon belgesi numarası gerekli', independent: '"ölçeklemede kullanılmadı" onayı yok',
  measuredMm: 'ölçülen değer geçersiz', 'uncertainty.expandedMm': 'aletin belirsizliği (U) > 0 olmalı', tolerance: 'tolerans geçersiz (alt < üst olmalı)',
};

export function kapiDegerlendir(girdi) {
  const r = evaluatePrecisionV1(girdi);
  const [baslik, aciklama] = DURUM[r.status] || [r.status, ''];
  const nedenler = r.reasons.map((x) => {
    let m = NEDEN[x.code];
    if (!m) { const k = Object.keys(ALAN).find((a) => String(x.path || '').endsWith(a)); m = k ? ALAN[k] : x.message; }
    return { code: x.code, kontrol: x.checkId || (/checks\[(\d+)\]/.exec(x.path || '') || [])[1] || null, metin: m };
  });
  // aynı metni bir kez göster
  const gor = new Set(), tek = nedenler.filter((n) => { const k = n.code + '|' + n.kontrol + '|' + n.metin; if (gor.has(k)) return false; gor.add(k); return true; });
  return { ...r, baslik, aciklama, nedenler: tek };
}

// Sapma rengi: − mavi, 0 yeşil, + kırmızı; |d| ≥ sinir doygun. Döner [r,g,b] 0..255
export function sapmaRengi(d, sinir) {
  if (!fin(d)) return [148, 163, 184];
  const t = Math.max(-1, Math.min(1, d / (sinir > 0 ? sinir : 1)));
  const a = Math.abs(t);
  if (t >= 0) return [Math.round(34 + (239 - 34) * a), Math.round(197 + (68 - 197) * a), Math.round(94 + (68 - 94) * a)];
  return [Math.round(34 + (59 - 34) * a), Math.round(197 + (130 - 197) * a), Math.round(94 + (246 - 94) * a)];
}

// Projeye kaydedilen kısa özet (parçanın "olcum" alanı)
export function ozet({ rapor, karar, checks, tarih = new Date().toISOString() }) {
  return {
    contract: CONTRACT, tarih, durum: karar ? karar.status : null, uretimIzni: false,
    sapma: rapor ? { rmsMm: rapor.stats.abs.rms, maxMm: rapor.stats.abs.max, p99Mm: rapor.stats.abs.p99, nokta: rapor.n, yontem: rapor.method } : null,
    kapsama: rapor ? rapor.coverage.ratio : null,
    kontrol: (checks || []).length,
  };
}
