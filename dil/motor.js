// Çeviri motoru (saf: tarayıcıya bağlı değil, testte doğrudan çalışır). Sözlük: { Türkçe metin: çeviri }.
// Kurallar: 1) tam metin, 2) baştaki / sondaki simge ve sayı soyulmuş metin, 3) değişkenli kalıp ("Kaydedildi: {0}"),
// {0!}: kullanıcının verdiği ad, çevrilmeden konur. 4) " · " ile birleşmiş parçalar ayrı ayrı. Bulunamazsa metin olduğu gibi (Türkçe) kalır.
const HARF = /\p{L}/u;
const KABUK = /^((?:[^\p{L}\p{N}{]|\p{N}+(?![\p{N}\p{L}]))*)([\s\S]*?)([^\p{L}}\p{N})%.!?…:]*)$/u;
const kacis = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const EN_COK = 4000;   // önbellek boyu

// Ondalık virgülü noktaya çevirir ("12,5 mm" → "12.5 mm"). Koordinat yazımına ("@100,50", "1,2,3") dokunmaz.
const noktala = (s) => s.replace(/(?<![\d.,@])(\d+),(\d+)(?![\d,])/g, '$1.$2');

export function motor(sozluk, { nokta = false } = {}) {
  const say = nokta ? noktala : (s) => s;
  const tam = new Map(Object.entries(sozluk).filter(([k]) => !/\{\d+\}/.test(k)));
  const dizin = new Map(), genel = [];   // sözcük → kalıplar (her metinde binlerce kalıp denenmesin)
  for (const [k, v] of Object.entries(sozluk)) {
    if (!/\{\d+\}/.test(k)) continue;
    const p = k.split(/\{(\d+)\}/), sira = []; let re = '', sabit = 0;
    p.forEach((x, i) => {
      if (i % 2) { sira.push(+x); re += '([\\s\\S]*?)'; return; }
      // sözcük ortasından bölme: "{0} parça{1}" kalıbı "3 parçanın" metnine uymamalı
      if (i > 0 && /^\p{L}/u.test(x)) re += '(?<!\\p{L})';
      re += kacis(x); sabit += x.length;
      if (i < p.length - 1 && /\p{L}$/u.test(x)) re += '(?!\\p{L})';
    });
    const kalip = { re: new RegExp('^' + re + '$', 'u'), v, sira, sabit };
    // değişkene bitişik olmayan en uzun sözcük
    const soz = [...k.matchAll(/(?<![\p{L}}])\p{L}{2,}(?![\p{L}{])/gu)].map((m) => m[0]).sort((a, b) => b.length - a.length)[0];
    if (soz) { if (!dizin.has(soz)) dizin.set(soz, []); dizin.get(soz).push(kalip); } else if (HARF.test(k.replace(/\{\d+\}/g, ''))) genel.push(kalip);
  }
  const onb = new Map();
  function kalipla(s, d) {
    let en = null;
    const bak = (L) => { for (const k of L) if (!en || k.sabit > en.k.sabit) { const m = k.re.exec(s); if (m) en = { k, m }; } };
    for (const w of new Set(s.match(/\p{L}{2,}/gu) || [])) { const L = dizin.get(w); if (L) bak(L); }
    if (!en) bak(genel);
    if (!en) return null;
    let yari = false;
    const y = en.k.v.replace(/\{(\d+)(!?)\}/g, (_, n, ham) => { const x = en.m[en.k.sira.indexOf(+n) + 1] || ''; if (ham) return x; const c = cekirdek(x, d + 1); if (c == null && en.k.sabit < 14 && x.length > 30 && HARF.test(x)) yari = true; return c ?? say(x); });
    return yari ? null : y;   // kısa kalıp uzun bir cümlenin ortasına denk gelmiş: yarı çevrilmiş cümle yerine olduğu gibi bırak
  }
  function cekirdek(ham, d) {   // null: çeviri yok
    if (d > 4 || !ham || !HARF.test(ham)) return null;
    const bas = /^\s*/.exec(ham)[0], son = /\s*$/.exec(ham)[0], s = ham.trim().replace(/\s+/g, ' ');
    const sar = (x) => bas + x + (x && son);
    if (tam.has(s)) return sar(tam.get(s));
    const m = KABUK.exec(s);
    if (m && m[2] !== s && tam.has(m[2])) return sar(say(m[1]) + tam.get(m[2]) + say(m[3]));
    // etiket + birim: "Genişlik (mm)"
    const b = /^(.+?)(\s\((?:mm|cm|in|inç|m|kg|g|N|kN|MPa|°|%)\))$/u.exec(s);
    if (b) { const x = cekirdek(b[1], d + 1); if (x != null) return sar(x + b[2].replace('inç', 'in')); }
    // başta simge: "ℹ 3 parçanın…" → simge kalıbın içine karışmasın
    const g = /^((?:[\p{So}\p{Sk}\uFE0F\u200D]+\s*)+)(\S[\s\S]*)$/u.exec(s);
    if (g) { const x = cekirdek(g[2], d + 1); if (x != null) return sar(g[1] + x); }
    let r = kalipla(s, d); if (r != null) return sar(r);
    if (m && m[2] && m[2] !== s) { r = kalipla(m[2], d); if (r != null) return sar(say(m[1]) + r + say(m[3])); }
    for (const a of ['\n', ' · ', ' → ', ' — ']) {
      if (!ham.includes(a)) continue;
      let var_ = false; const L = ham.split(a).map((x) => { const y = cekirdek(x, d + 1); if (y != null) var_ = true; return y ?? say(x); });
      if (var_) return L.join(a);
    }
    return null;
  }
  return function cevir(ham) {
    if (typeof ham !== 'string' || ham.length > 3000) return ham;
    if (onb.has(ham)) return onb.get(ham);
    const r = cekirdek(ham, 0) ?? say(ham);
    if (onb.size >= EN_COK) onb.clear();
    onb.set(ham, r);
    return r;
  };
}

// Hangi dil? secim: kullanıcının kayıtlı seçimi; diller: sistemin dil listesi.
// eskiTr: uygulamayı bu güncellemeden önce kullanan, Türkiye saatindeki kullanıcı (telefonu İngilizce olsa da Türkçe kalır)
export const DILLER = { tr: 'Türkçe', en: 'English' };
export const NOKTALI = new Set(['en']);   // ondalık ayırıcısı nokta olan diller
export function dilSec({ secim, diller = [], eskiTr = false }) {
  if (DILLER[secim]) return secim;
  for (const d of diller) { const k = String(d).toLowerCase().split(/[-_]/)[0]; if (DILLER[k]) return k === 'en' && eskiTr ? 'tr' : k; }
  return eskiTr ? 'tr' : 'en';
}
