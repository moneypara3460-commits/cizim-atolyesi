// Usta gözü — talaşlı imalatta (CNC freze / delik) zaman ve para yakan çizim hatalarını çizim aşamasında yakalar.
// Saf hesap (tests/ustagozu.test.mjs). Üretilebilirlik sekmesi (mfg-ui.js) sonuçları kendi listesine ekler; app.js arka planda
// sayar ve ekranın köşesinde gösterir.
//
// Girdi parçaları dünya eksenlerine hizalı kutularla (AABB) değerlendirilir; 90°'nin katı olmayan açıyla döndürülmüş parçalar
// ölçülmez (kapsamda yazılır). Kurallar, talaşlı imalat tasarım kılavuzlarında yaygın kullanılan pratik sınırlardır:
//   iç dikey köşe: freze yuvarlaktır, keskin iç köşe (R = 0) frezeyle çıkmaz → erozyon. Önerilen köşe yarıçapı ≥ cep derinliği / 3
//     (takım boyu çapının ~3 katını geçmesin), en az 1 mm; takım çapı köşe çapından biraz küçük seçilir.
//   cep derinliği / dar genişlik: ≤ 4 rahat, 4–6 uzun boyunlu takım (yavaş), > 6 özel takım / erozyon riski.
//   delik derinliği / çap: ≤ 5 standart, 5–10 kademeli (gagalama) delme, > 10 uzun (namlu) matkap. Ø1 altı mikro matkap.
//   duvar kalınlığı: metalde ≥ 0,8 mm, plastik ve diğerlerinde ≥ 1,5 mm (altı titreşir, esner, ölçü tutmaz).
//   kapalı iç boşluk: hiçbir yüze açılmayan oyuk talaşlı imalatla yapılamaz.
//   tolerans: genel tolerans ISO 2768-f bütün toleranssız ölçüleri sıkar; H6 delik raybalama / honlama ister;
//     geçme toleranslı delikte geçen mil / pim yoksa tolerans büyük olasılıkla gereksizdir.
const EPS = 0.01;
const f1 = (v) => (Math.round(v * 10) / 10).toString().replace('.', ',');
const yukari = (v, adim = 0.5) => Math.ceil(v / adim - 1e-9) * adim;
const EKSEN = ['X', 'Y', 'Z'];

function kesisim(a, b) {
  const min = [0, 1, 2].map((i) => Math.max(a.min[i], b.min[i])), max = [0, 1, 2].map((i) => Math.min(a.max[i], b.max[i]));
  return [0, 1, 2].every((i) => max[i] - min[i] > EPS) ? { min, max } : null;
}
const hacim = (o) => (o.max[0] - o.min[0]) * (o.max[1] - o.min[1]) * (o.max[2] - o.min[2]);
const duvarSiniri = (kind) => (kind === 'metal' ? 0.8 : 1.5);

// girdi: { govdeler: [{ id, sira (parça listesindeki yeri, isteğe bağlı), ad, tip, aabb: { min, max }, malzeme ('metal' | 'plastic' | …), dik (90° katı mı) }],
//          kesiciler: [{ id, ad, tip ('box' | 'cylinder' | …), aabb, dik, r, rv, d, yEksen (yerel Y'nin dünya ekseni 0/1/2, -1), fit, klavuz }],
//          tol: genel tolerans sınıfı ('f' | 'm' | 'c' | 'v' | '') }
export function ustaGozu(girdi = {}) {
  const G = (girdi.govdeler || []).filter((g) => g && g.aabb), K = (girdi.kesiciler || []).filter((k) => k && k.aabb);
  const issues = [], coverage = [], atlanan = [];
  const ekle = (o) => issues.push({ cat: 'Usta gözü', ...o });
  // oyuk yalnız listede kendinden ÖNCE gelen gövdeleri keser (sonra eklenen gövde oyuktan etkilenmez)
  const govdeBul = (k) => { let best = null, bv = 0; for (const g of G) { if (k.sira != null && g.sira != null && g.sira > k.sira) continue; const o = kesisim(k.aabb, g.aabb); if (o && hacim(o) > bv) { bv = hacim(o); best = { g, o }; } } return best; };
  const analiz = [];   // ince duvar (kesici–kesici) için
  let cepSay = 0, delikSay = 0;
  for (const k of K) {
    if (!k.dik) { atlanan.push(k.ad); continue; }
    const B = govdeBul(k); if (!B) continue;
    const { g, o } = B, a0 = k.aabb, b0 = g.aabb;
    const acA = [0, 1, 2].map((i) => a0.min[i] <= b0.min[i] + EPS), acU = [0, 1, 2].map((i) => a0.max[i] >= b0.max[i] - EPS);
    const acik = [0, 1, 2].filter((i) => acA[i] || acU[i]);
    const yer = { parts: [k.id, g.id], partNames: [k.ad, g.ad], box: o };
    if (!acik.length) {
      ekle({ sev: 'crit', kural: 'kapali', title: 'İçte kapalı boşluk: talaşlı imalatla yapılamaz', ...yer,
        desc: `${k.ad}, ${g.ad} gövdesinin içinde hiçbir yüze açılmıyor. Takım oraya ulaşamaz.`,
        fix: 'Boşluğu bir yüze aç, parçayı ikiye bölüp birleştir (cıvata / kaynak) ya da döküm / 3B baskı düşün.', etki: 'Frezeyle ve matkapla yapılamaz.' });
      continue;
    }
    const t = acik.includes(k.yEksen) ? k.yEksen : acik.includes(1) ? 1 : acik[0];
    const yan = [0, 1, 2].filter((i) => i !== t), derin = o.max[t] - o.min[t], gecme = acA[t] && acU[t];
    const gen = yan.map((i) => o.max[i] - o.min[i]), dar = Math.min(...gen);
    analiz.push({ k, g, o, t });
    // ---- delik (silindir kendi ekseninde) ----
    if (k.tip === 'cylinder' && k.yEksen === t && k.d > 0) {
      delikSay++;
      const oran = derin / k.d;
      if (k.d < 1) ekle({ sev: 'warn', kural: 'mikro-delik', title: `Ø${f1(k.d)} mm delik: mikro matkap`, ...yer, desc: `${k.ad} çapı 1 mm'nin altında; matkap çok kolay kırılır.`, fix: 'Gerekmiyorsa çapı en az 1 mm yap; gerekiyorsa erozyon / lazer delme düşün.', etki: 'Çok yavaş ilerleme, kırılan matkap, ıskarta riski.' });
      if (oran > 10) ekle({ sev: 'warn', kural: 'derin-delik', title: `Çok derin delik (derinlik çapın ${f1(oran)} katı)`, ...yer, desc: `${k.ad}: Ø${f1(k.d)} mm, ${f1(derin)} mm derin. Standart matkaplar çapın ~10 katına kadar iner.`, fix: gecme ? 'Delik boydan boya: iki taraftan delinirse derinlik yarıya iner. Ya da çapı büyüt / derinliği kısalt.' : 'Derinliği kısalt ya da çapı büyüt; mümkün değilse uzun (namlu) matkap gerekir.', etki: 'Özel uzun matkap, yavaş kademeli delme, eksen kaçıklığı riski.' });
      else if (oran > 5) ekle({ sev: 'tip', kural: 'derin-delik', title: `Derin delik (derinlik çapın ${f1(oran)} katı)`, ...yer, desc: `${k.ad}: Ø${f1(k.d)} mm, ${f1(derin)} mm derin.`, fix: 'Kademeli (gagalama) delme gerekir; programda talaş boşaltma çevrimi (G83) kullan.', etki: 'Delme süresi uzar.' });
      if (k.klavuz && derin > 3 * k.d && !gecme) ekle({ sev: 'tip', kural: 'dis-boyu', title: 'Diş gereğinden derin', ...yer, desc: `${k.ad}: diş boyu çapın ${f1(derin / k.d)} katı. Çelikte 1,5×d, alüminyumda 2×d diş boyu cıvatanın tam dayanımını taşır.`, fix: 'Diş derinliğini 2×d civarına indir (delik daha derin kalabilir).', etki: 'Kılavuz çekme süresi ve kılavuz kırılma riski artar.' });
      continue;
    }
    if (k.tip !== 'box') continue;
    cepSay++;
    if (k.kanal === 'kama-gobek') continue;   // göbek kama kanalı broş / kama kanalı tezgâhıyla açılır: köşeli olması normaldir
    // ---- keskin iç köşe ----
    const duvar = (i) => (!acA[i] ? 1 : 0) + (!acU[i] ? 1 : 0);
    const kose = duvar(yan[0]) * duvar(yan[1]);
    const Rmev = k.r > 0.05 ? k.r : k.yEksen === t && k.rv > 0.05 ? k.rv : 0;
    const Rist = Math.max(derin / 3, 1), Rmax = dar / 2 - 0.05, R = Math.min(yukari(Rist), Math.floor(Rmax * 2) / 2);
    if (kose > 0 && Rmev <= 0.05) {
      const takim = R >= 0.5 ? Math.max(0.5, Math.floor(R * 2 * 0.8 * 2) / 2) : null;
      ekle({ sev: 'crit', kural: 'kose', title: `Keskin iç köşe (R = 0): ${kose} köşe frezeyle çıkmaz`, ...yer,
        desc: `${k.ad}: cebin ${EKSEN[t]} yönündeki ${kose} iç köşesi keskin. Freze yuvarlaktır; köşede takım yarıçapı kadar malzeme kalır.`,
        fix: R >= 0.5 ? `Köşelere R${f1(R)} mm yarıçap ver (cep derinliğinin üçte biri, en az 1 mm). Ø${f1(takim)} mm ya da daha küçük frezeyle çıkar.` + (R < yukari(Rist) - 1e-9 ? ' Cep dar olduğu için yarıçap genişliğe göre sınırlandı.' : '') + ' Köşede gerçekten keskinlik gerekiyorsa (karşı parça köşeli) köşeye kabartma (dog-bone) oyuğu aç.' : 'Cep yarıçap verilemeyecek kadar dar: genişliği artır.',
        etki: 'Frezeyle çıkmaz; tel ya da dalma erozyon gerekir (ayrı tezgâh, ayrı bağlama).',
        duzelt: R >= 0.5 && k.yEksen === t ? { tur: 'rv', id: k.id, deger: R, metin: `Köşeleri R${f1(R)} yap` } : null });
    }
    // ---- dar ve derin cep ----
    const oran = derin / dar;
    if (dar < 1) ekle({ sev: 'crit', kural: 'dar', title: `${f1(dar)} mm genişliğinde yuva: frezeyle zor`, ...yer, desc: `${k.ad}: en dar yer ${f1(dar)} mm. 1 mm'nin altındaki freze çok kırılgandır.`, fix: 'Genişliği artır; gerçekten bu kadar dar olmalıysa tel erozyonla kesilir.', etki: 'Mikro takım ya da erozyon; çok yavaş.' });
    else if (oran > 4) ekle({ sev: oran > 6 ? 'crit' : 'warn', kural: 'derin-cep', title: `Dar ve derin cep (derinlik genişliğin ${f1(oran)} katı)`, ...yer,
      desc: `${k.ad}: ${f1(dar)} mm genişlik, ${f1(derin)} mm derinlik. Bu cep için ince, uzun boyunlu takım gerekir; takım titreşir, yüzey bozulur, kırılabilir.`,
      fix: (gecme ? 'Pencere boydan boya: iki taraftan işlenirse derinlik yarıya iner. ' : '') + `Derinliği en çok ${f1(dar * 4)} mm yap ya da cebi genişlet (derinlik ≤ 4 × genişlik). Olmuyorsa parçayı iki parçadan yap.`,
      etki: oran > 6 ? 'Özel uzun takım ya da erozyon; işleme birkaç kat uzar, ıskarta riski yüksek.' : 'Uzun boyunlu takım: paso ve ilerleme düşer, işleme yavaşlar.' });
    // ---- ince duvar (gövde dış yüzüne) ----
    const sin = duvarSiniri(g.malzeme);
    const duvarlar = [];
    for (const i of [0, 1, 2]) {
      if (!acA[i]) duvarlar.push([a0.min[i] - b0.min[i], i]);
      if (!acU[i]) duvarlar.push([b0.max[i] - a0.max[i], i]);
    }
    const ince = duvarlar.filter(([v]) => v > EPS && v < sin).sort((p, q) => p[0] - q[0])[0];
    if (ince) ekle({ sev: ince[0] < sin / 2 ? 'crit' : 'warn', kural: 'ince-duvar', title: `İnce ${ince[1] === t ? 'taban' : 'duvar'} (${f1(ince[0])} mm)`, ...yer,
      desc: `${k.ad} ile ${g.ad} dış yüzü arasında ${f1(ince[0])} mm kalıyor. ${g.malzeme === 'metal' ? 'Metalde' : 'Bu malzemede'} en az ${f1(sin)} mm önerilir.`,
      fix: `${ince[1] === t ? 'Tabanı' : 'Duvarı'} en az ${f1(sin)} mm yap (cebi küçült ya da kaydır).`, etki: 'İnce duvar titreşir ve esner: ölçü tutmaz, çok yavaş paso gerekir, delinebilir.' });
  }
  // ---- iki cep / delik arasındaki ince duvar ----
  for (let x = 0; x < analiz.length; x++) for (let y = x + 1; y < analiz.length; y++) {
    const A = analiz[x], B2 = analiz[y]; if (A.g !== B2.g) continue;
    const sin = duvarSiniri(A.g.malzeme), a = A.k.aabb, b = B2.k.aabb;
    for (const i of [0, 1, 2]) {
      const gap = b.min[i] >= a.max[i] ? b.min[i] - a.max[i] : a.min[i] >= b.max[i] ? a.min[i] - b.max[i] : -1;
      if (!(gap > EPS && gap < sin)) continue;
      const ust = [0, 1, 2].filter((j) => j !== i).every((j) => Math.min(a.max[j], b.max[j]) - Math.max(a.min[j], b.min[j]) > EPS);
      if (!ust) continue;
      const box = { min: [0, 1, 2].map((j) => Math.min(a.min[j], b.min[j])), max: [0, 1, 2].map((j) => Math.max(a.max[j], b.max[j])) };
      ekle({ sev: gap < sin / 2 ? 'crit' : 'warn', kural: 'ara-duvar', title: `İki oyuk arasında ince duvar (${f1(gap)} mm)`, parts: [A.k.id, B2.k.id], partNames: [A.k.ad, B2.k.ad], box,
        desc: `${A.k.ad} ile ${B2.k.ad} arasında ${f1(gap)} mm duvar kalıyor (en az ${f1(sin)} mm önerilir).`, fix: 'Oyukları uzaklaştır ya da birleştir.', etki: 'Araya kalan duvar titreşir, eğilir ya da kırılır.' });
    }
  }
  // ---- tolerans ----
  if (girdi.tol === 'f') ekle({ sev: 'warn', kural: 'tol-f', title: 'Bütün ölçülere ince tolerans (ISO 2768-f)', parts: [], partNames: [],
    desc: 'Genel tolerans "f" seçili: resimde toleransı yazılmayan her ölçü ince sınıfta işlenmek zorunda.',
    fix: 'Genel toleransı "m" (orta) yap; sıkı ölçüyü yalnız geçme ve montaj yüzeylerine tek tek ver.', etki: 'Bütün ölçülerde yavaş finiş, ek ölçüm, ıskarta riski: maliyet katlanır.' });
  const fitli = K.filter((k) => k.tip === 'cylinder' && k.fit);
  const h6 = fitli.filter((k) => /^H[1-6]$/.test(k.fit));
  if (h6.length) ekle({ sev: 'warn', kural: 'tol-h6', title: `${h6.length} delikte H6 (çok sıkı)`, parts: h6.map((k) => k.id), partNames: h6.map((k) => k.ad),
    desc: 'H6 raybalama, honlama ya da taşlama ister; rulman yatağı gibi gerçekten gereken yerler dışında H7 yeterlidir.', fix: 'Gerekmiyorsa H7 yap.', etki: 'Ek işlem (raybalama / honlama) ve ölçüm.' });
  const milsiz = fitli.filter((k) => !G.some((g) => g.tip === 'cylinder' && [0, 1, 2].filter((i) => i !== k.yEksen).every((i) => g.aabb.min[i] >= k.aabb.min[i] - 0.5 && g.aabb.max[i] <= k.aabb.max[i] + 0.5) && kesisim(g.aabb, k.aabb)));
  if (milsiz.length) ekle({ sev: 'tip', kural: 'tol-gereksiz', title: `${milsiz.length} geçme toleranslı delikte geçen parça yok`, parts: milsiz.map((k) => k.id), partNames: milsiz.map((k) => k.ad),
    desc: `${milsiz.map((k) => k.ad + ' (' + k.fit + ')').join(', ')}: modelde bu deliklere giren mil / pim yok.`, fix: 'Delikten yalnız cıvata geçiyorsa geçme toleransına gerek yok: toleransı kaldır (genel tolerans yeter).', etki: 'Gereksiz raybalama ve ölçüm.' });
  coverage.push({ name: 'Usta gözü: iç köşe, cep derinliği, delik derinliği, ince duvar, kapalı boşluk', status: atlanan.length ? 'partial' : 'ok',
    detail: `${cepSay} cep / yuva, ${delikSay} delik incelendi.` + (atlanan.length ? ` Döndürülmüş (90° katı olmayan) ${atlanan.length} oyuk ölçülmedi: ${atlanan.join(', ')}.` : '') + ' Kroki ile oyulan ceplerin köşeleri ve iki kutunun birleşiminden doğan iç köşeler bu kontrolde yok.' });
  coverage.push({ name: 'Usta gözü: tolerans', status: 'ok', detail: `Genel tolerans ${girdi.tol ? 'ISO 2768-' + girdi.tol : 'yazılmamış'}; geçme toleranslı delik ${fitli.length}.` });
  const say = { crit: issues.filter((x) => x.sev === 'crit').length, warn: issues.filter((x) => x.sev === 'warn').length, tip: issues.filter((x) => x.sev === 'tip').length };
  return { issues, coverage, say };
}
