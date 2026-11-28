// Mekatronik Mühendisliği — montaj kolaylığı (DFA, el ile montaj). Saf hesap (tests/meka-dfa.test.mjs).
//
// Boothroyd–Dewhurst yaklaşımının sadeleştirilmiş biçimi:
//  • Gerekli parça (en az parça sayısı N_min): taban parçası ya da üç sorudan en az birine "evet" denen parça —
//    diğerlerine göre hareket ediyor mu? farklı malzemeden mi olmalı? bakım / değişim için ayrı sökülmesi gerekiyor mu?
//    Üçü de "hayır" ise parça komşusuyla birleştirilebilir (birleştirme adayı). Bağlantı elemanları (cıvata, pul, somun, pim…) gerekli sayılmaz.
//  • Her parça için yaklaşık süre (s) = tutma (simetri, boyut) + yerleştirme (kılavuz / hizalama / tutma) + bağlama (geçme, vida, pres) + yön eki;
//    montaj yönü sayısı kadar ürün çevirme süresi eklenir. Süre değerleri Boothroyd–Dewhurst el ile montaj tablolarının mertebesinde, yuvarlak
//    yaklaşık değerlerdir (kesin tablo değeri değildir): tasarım seçeneklerini karşılaştırmak içindir.
//  • DFA verimi E = 3·N_min / toplam süre (3 s: ideal bir parçanın tutulup takılma süresi).
const tf = (v, d) => v.toFixed(d).replace('.', ',');
const num = (v, d) => (Number.isFinite(+v) ? +v : d);
export const SIMETRI = [['tam', 'Her yönden aynı (yön bakmadan takılır)'], ['eksen', 'Bir yönü var (ucu / yüzü bakılır)'], ['yok', 'Asimetrik (iki yönü de bakılır)']];
export const BOYUT = [['normal', 'Normal'], ['kucuk', 'Çok küçük (cımbız / zor tutulur)'], ['buyuk', 'Büyük / ağır (iki el ya da kaldıraç)']];
export const YERLESIM = [['kilavuz', 'Pah / kılavuzla kendiliğinden oturur'], ['hizala', 'Hizalamak gerekir'], ['tut', 'Bağlanana kadar tutmak gerekir']];
export const BAGLAMA = [['yok', 'Yok (oturur / sonra bağlanır)'], ['gecme', 'Geçmeli tırnak / klips'], ['vida', 'Vida / cıvata / somun sıkma'], ['pres', 'Pres / çakma'], ['perçin', 'Perçin']];
export const YON = [['ust', 'Yukarıdan aşağı'], ['alt', 'Aşağıdan yukarı'], ['yanX', 'Sağdan / soldan'], ['yanZ', 'Önden / arkadan'], ['acili', 'Açılı']];
const T_TUT = { tam: 1.5, eksen: 1.9, yok: 2.6 }, T_BOY = { normal: 0, kucuk: 1.2, buyuk: 1.5 };
const T_YER = { kilavuz: 1.5, hizala: 3.5, tut: 6 }, T_BAG = { yok: 0, gecme: 0.7, vida: 6, pres: 3.5, 'perçin': 5 }, T_YON = { ust: 0, alt: 1.5, yanX: 1, yanZ: 1, acili: 2.5 };
export const CEVIRME = 4.5;   // ürünü çevirme / yeniden yerleştirme (s), ilk yön dışındaki her yön için
export const satirYeni = (o = {}) => ({ ad: 'Parça', adet: 1, tur: 'parca', taban: false, hareket: false, malzeme: false, bakim: false, simetri: 'eksen', boyut: 'normal', yerlesim: 'hizala', baglama: 'yok', yon: 'ust', ...o });
const K = (L) => new Set(L.map((x) => x[0]));
const KS = { simetri: K(SIMETRI), boyut: K(BOYUT), yerlesim: K(YERLESIM), baglama: K(BAGLAMA), yon: K(YON) };
// videodaki örnek: 6 cıvata + 6 pullu kapak (temsilî)
export const DFA_ORNEK = () => ({ satirlar: [
  satirYeni({ ad: 'Gövde', taban: true, simetri: 'yok', boyut: 'buyuk', yerlesim: 'kilavuz', yon: 'ust' }),
  satirYeni({ ad: 'Motor', hareket: true, simetri: 'eksen', yerlesim: 'hizala', baglama: 'yok', yon: 'yanX' }),
  satirYeni({ ad: 'Motor bağlantı cıvatası', adet: 4, tur: 'baglanti', simetri: 'eksen', yerlesim: 'hizala', baglama: 'vida', yon: 'yanX' }),
  satirYeni({ ad: 'Ara plaka', simetri: 'yok', yerlesim: 'hizala', yon: 'ust' }),
  satirYeni({ ad: 'Kart tutucu braket', simetri: 'yok', yerlesim: 'tut', baglama: 'yok', yon: 'ust' }),
  satirYeni({ ad: 'Kapak', bakim: true, simetri: 'yok', yerlesim: 'hizala', yon: 'ust' }),
  satirYeni({ ad: 'Kapak cıvatası', adet: 6, tur: 'baglanti', simetri: 'eksen', yerlesim: 'hizala', baglama: 'vida', yon: 'ust' }),
  satirYeni({ ad: 'Pul', adet: 6, tur: 'baglanti', simetri: 'tam', boyut: 'kucuk', yerlesim: 'hizala', yon: 'ust' }),
] });
export function dfaSanitize(o) {
  const x = o && typeof o === 'object' ? o : {};
  const satirlar = (Array.isArray(x.satirlar) ? x.satirlar : []).slice(0, 150).map((r) => {
    const y = r && typeof r === 'object' ? r : {}, d = satirYeni(), s = {};
    s.ad = typeof y.ad === 'string' ? y.ad.slice(0, 60) : d.ad;
    s.adet = Math.max(1, Math.round(num(y.adet, 1)));
    s.tur = y.tur === 'baglanti' ? 'baglanti' : 'parca';
    for (const b of ['taban', 'hareket', 'malzeme', 'bakim']) s[b] = y[b] === true;
    for (const k of Object.keys(KS)) s[k] = KS[k].has(y[k]) ? y[k] : d[k];
    return s;
  });
  let t = false; for (const s of satirlar) { if (s.taban && !t) t = true; else s.taban = false; }   // tek taban
  return { satirlar };
}
export const gerekli = (s) => s.tur !== 'baglanti' && (s.taban || s.hareket || s.malzeme || s.bakim);
export const sure = (s) => T_TUT[s.simetri] + T_BOY[s.boyut] + T_YER[s.yerlesim] + T_BAG[s.baglama] + (s.taban ? 0 : T_YON[s.yon]);

export function dfaHesap(g0) {
  const g = dfaSanitize(g0), S = g.satirlar;
  if (!S.length) return { g, hata: 'Parça listesi boş: modelden al ya da parça ekle' };
  const R = S.map((s) => ({ ...s, t: sure(s), toplam: sure(s) * s.adet, gerekli: gerekli(s) }));
  const N = R.reduce((a, s) => a + s.adet, 0), Nmin = Math.max(1, R.reduce((a, s) => a + (s.gerekli ? s.adet : 0), 0));
  const yonler = [...new Set(R.filter((s) => !s.taban).map((s) => s.yon))], cevirme = Math.max(0, yonler.length - 1) * CEVIRME;
  const tParca = R.reduce((a, s) => a + s.toplam, 0), T = tParca + cevirme, E = 3 * Nmin / T;
  const bag = R.filter((s) => s.tur === 'baglanti'), bagAdet = bag.reduce((a, s) => a + s.adet, 0), bagSure = bag.reduce((a, s) => a + s.toplam, 0);
  const aday = R.filter((s) => !s.gerekli && s.tur !== 'baglanti');
  const yanlis = R.filter((s) => s.tur !== 'baglanti' && !s.taban && s.simetri !== 'tam' && s.yerlesim !== 'kilavuz');
  const uzun = [...R].sort((a, b) => b.toplam - a.toplam).slice(0, 3);
  const K = [], ok = (bb, duzey, kural, metin) => K.push({ ok: bb, duzey, kural, metin });
  ok(!aday.length, 'uyari', 1, !aday.length ? `Bütün parçalar gerekli görünüyor (${N} parça, en az ${Nmin}).` : `${aday.length} parça birleştirme adayı: ${aday.map((s) => s.ad + (s.adet > 1 ? ' ×' + s.adet : '')).join(', ')}. Üç soruya da "hayır" dedin; komşu parçayla tek parça yapılabilir.`);
  ok(bagAdet === 0, 'uyari', 2, bagAdet === 0 ? 'Bağlantı elemanı yok.' : `${bagAdet} bağlantı elemanı = ${bagAdet} ayrı montaj hareketi, ${tf(bagSure, 0)} s (toplamın %${tf(bagSure / T * 100, 0)}'i). Geçmeli tırnak, merkezleme pimi ya da daha az / daha büyük cıvata düşün.`);
  ok(!yanlis.length, 'uyari', 3, !yanlis.length ? 'Yanlış takılma riski düşük: yönü olan parçalarda kılavuz var.' : `Yanlış takılabilecek parçalar: ${yanlis.map((s) => s.ad).join(', ')}. Ya tam simetrik yap ya da pah, kılavuz, asimetrik pim ile tek doğru konumu zorunlu kıl.`);
  ok(yonler.length <= 1, 'uyari', 4, yonler.length <= 1 ? 'Montaj tek yönden yapılıyor.' : `${yonler.length} farklı montaj yönü (${yonler.map((y) => YON.find((q) => q[0] === y)[1].toLowerCase()).join(', ')}): ürün ${yonler.length - 1} kez çevrilir, +${tf(cevirme, 1)} s. Mümkünse hepsini yukarıdan aşağıya topla.`);
  ok(true, 'bilgi', 0, `En uzun süren: ${uzun.map((s) => `${s.ad}${s.adet > 1 ? ' ×' + s.adet : ''} (${tf(s.toplam, 1)} s)`).join(', ')}.`);
  return { g, R, N, Nmin, T, tParca, cevirme, E, yonler, bagAdet, bagSure, aday, yanlis, uzun, kontroller: K };
}
// dört kural uygulanırsa: birleştirme adayları komşusuyla tek parça olur, bağlantı elemanlarının yerine parçalar geçmeli olur,
// yönü olan parçalara kılavuz eklenir, montaj tek yönden (yukarıdan) yapılır
export function iyilestirilmis(r) {
  const bagVar = r.g.satirlar.some((s) => s.tur === 'baglanti');
  const yeni = r.g.satirlar.filter((s) => gerekli(s)).map((s) => ({
    ...s, yon: 'ust', yerlesim: s.simetri === 'tam' ? s.yerlesim : 'kilavuz', baglama: !s.taban && bagVar && s.baglama === 'yok' ? 'gecme' : s.baglama,
  }));
  return dfaHesap({ satirlar: yeni });
}
export function dfaRapor(r, ad = '') {
  const f = (v, d = 1) => v.toFixed(d), L = ['ÇİZİM ATÖLYESİ — MONTAJ KOLAYLIĞI (DFA) RAPORU', ad, ''];
  L.push('PARÇALAR', ...r.R.map((s, i) => `  ${i + 1}. ${s.ad}${s.adet > 1 ? ' ×' + s.adet : ''}${s.taban ? ' [taban]' : ''}${s.tur === 'baglanti' ? ' [bağlantı elemanı]' : ''} · ${s.gerekli ? 'gerekli' : 'birleştirilebilir'} · ${YON.find((q) => q[0] === s.yon)[1]} · ${f(s.t)} s/adet`));
  L.push('', 'SONUÇLAR', `  ${r.N} parça, teorik en az ${r.Nmin} · tahmini montaj süresi ${f(r.T)} s (çevirme ${f(r.cevirme)} s) · DFA verimi %${f(r.E * 100)}`,
    `  Bağlantı elemanı ${r.bagAdet} adet, ${f(r.bagSure)} s · montaj yönü ${r.yonler.length}`, '', 'DÖRT KURAL',
    ...r.kontroller.map((c) => '  ' + (c.kural ? c.kural + ') ' : '') + (c.ok ? (c.duzey === 'bilgi' ? 'ℹ ' : '✓ ') : '⚠ ') + c.metin),
    '', 'YÖNTEM', '  Boothroyd–Dewhurst el ile montaj yaklaşımının sadeleştirilmiş biçimi; süreler yuvarlak yaklaşık değerlerdir (kesin tablo değeri değildir),',
    '  tasarım seçeneklerini karşılaştırmak içindir. DFA verimi = 3·N_min / toplam süre.');
  return L;
}
// Montaj planı sonucundan satırlar (api.montaj()): sırayla parçalar, bağlantı elemanları tanınır, takılma yönü eşlenir
const EKSEN = ['yanX', 'yanX', 'alt', 'ust', 'yanZ', 'yanZ'];   // takma yönü indeksi (AX): +X, −X, +Y (yukarı → aşağıdan takılır), −Y (aşağı = yukarıdan), +Z, −Z
export function montajdan(m) {
  if (!m || !Array.isArray(m.steps)) return null;
  const tur = new Map((m.parts || []).map((p) => [p.id, p.kind || '']));
  const out = [];
  for (const s of m.steps) s.ids.forEach((id, k) => {
    const kind = tur.get(id) || '', bag = /Cıvata|Somun|Rondela|Pim/.test(kind), ad = s.names[k] || ('#' + id);
    out.push(satirYeni({ ad, taban: !!s.base && k === 0, tur: bag ? 'baglanti' : 'parca', simetri: /Rondela/.test(kind) ? 'tam' : 'eksen', boyut: /Rondela|Pim/.test(kind) ? 'kucuk' : 'normal', baglama: /Cıvata|Somun/.test(kind) ? 'vida' : 'yok', yon: s.base ? 'ust' : (s.ai >= 0 ? EKSEN[s.ai ^ 1] : 'ust') }));
  });
  return out;
}
