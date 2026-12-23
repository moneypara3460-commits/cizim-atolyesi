// Çeviri motoru (saf: tarayıcıya bağlı değil, testte doğrudan çalışır). Sözlük: { Türkçe metin: çeviri }.
// Kurallar: 1) tam metin, 2) baştaki / sondaki simge ve sayı soyulmuş metin, 3) değişkenli kalıp ("Kaydedildi: {0}"),
// {0!}: kullanıcının verdiği ad, çevrilmeden konur. 4) " · " ile birleşmiş parçalar ayrı ayrı. Bulunamazsa metin olduğu gibi (Türkçe) kalır.
const HARF = /\p{L}/u;
const KABUK = /^((?:[^\p{L}\p{N}{]|\p{N}+(?![\p{N}\p{L}]))*)([\s\S]*?)([^\p{L}}\p{N})%.!?…:]*)$/u;
// yalnız sayı ve uluslararası birim: çevrilecek bir şey yok ("244 mm", "0,35 → 1,2 s (0,85 s)")
const BIRIM = /(?<![\p{L}\p{N}_])(?:[mckn]?m|µm|μm|mm[²³]|cm[²³]|m[²³]|k?g|[km]?N|[mk]?W|[mk]?V|m?A|[MG]?Pa|bar|[mk]?Hz|m?s|rad|s²|°C|k?J|[km]?Ω|dB|NL|[A-Z]{1,2}\d+)(?![\p{L}\p{N}_])/gu;
const NOTR = (s) => /\p{N}/u.test(s) && !HARF.test(s.replace(/(\p{N})(?=\p{L})/gu, '$1 ').replace(BIRIM, ''));
// formül: yalnız kısa simgeler ("tc = (s − v·ta) / v", "σ = M / Wb")
const FORMUL = (s) => /[=·√^≈]/.test(s) && !/[ğışçöüĞİŞÇÖÜ]/.test(s) && !(s.match(/(?<![\p{L}_])\p{L}{4,}/gu) || []).length;
const kacis = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const IS_SINIRI = 1e7;   // tek metin için iş birimi
const EN_COK = 4000;   // önbellek boyu

// İngilizce sayı yazımı: %50 → 50%, ondalık virgül nokta olur ("12,5 mm" → "12.5 mm"). Koordinat yazımına ("@100,50", "1,2,3") dokunmaz.
const noktala = (s) => s.replace(/(?<![\d.,@])(\d+),(\d+)(?![\d,])/g, '$1.$2').replace(/%(\d+(?:\.\d+)?)(?![\d%])/g, '$1%');

const TEKIL = /(?<![\d.,\u202f\u2212-])(1 (?:part|hole|edge|face|bend|line|step|point|page|tool|node|element|move|weld|bar|cut|pass|day|project|dimension|layer|warning))(?:e?s)\b/g;
export function motor(sozluk, { nokta = false, tekil = false } = {}) {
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
  // İş sınırı: dosyadan gelen, özel hazırlanmış uzun bir ad kalıpları milyonlarca kez denetip ekranı kilitleyemez. Sınır aşılırsa metin çevrilmeden kalır.
  let is = 0; const ara = new Map();   // ara: tek çağrı içinde aynı parça ikinci kez çözülmez (üstel tekrar olmaz)
  function kalipla(s, d, enaz = 0) {
    let en = null;
    const bak = (L) => { for (const k of L) if (!en || k.sabit > en.k.sabit) { if ((is -= s.length * (k.sira.length > 2 ? k.sira.length : 1)) < 0) return; const m = k.re.exec(s); if (m) en = { k, m }; } };
    for (const w of new Set(s.match(/\p{L}{2,}/gu) || [])) { const L = dizin.get(w); if (L) bak(L); }
    if (!en) bak(genel);
    if (!en || en.k.sabit < enaz) return null;
    let yari = false;
    const y = en.k.v.replace(/\{(\d+)(!?)\}/g, (_, n, ham) => { const x = en.m[en.k.sira.indexOf(+n) + 1] || ''; if (ham) return x; const c = cekirdek(x, d + 1); if (c == null && en.k.sabit < 14 && HARF.test(x) && (x.length > 30 || (!en.k.v.includes(':') && /(^|[^\p{L}\p{N}-])\p{Ll}{3,}/u.test(x)))) yari = true; return c ?? say(x); });
    return yari ? null : y;   // kısa kalıp uzun bir cümlenin ortasına denk gelmiş: yarı çevrilmiş cümle yerine olduğu gibi bırak
  }
  // Birleşik metin: bütün parçaları çevrilebiliyorsa ayrı ayrı çevrilir ("Punta, Y ekseni", iki cümle)
  function hepsi(s, d, ayir = [' · ', '. ', '; ', ', ', ' — ', ' + ', ' / ', ' ⟂ ', ' ↔ ']) {
    for (const a of ayir) {
      if (!s.includes(a)) continue;
      const P = a === ': ' ? [s.slice(0, s.indexOf(a)), s.slice(s.indexOf(a) + 2)] : s.split(a); let n = 0;
      if (P.some((x) => x.split('(').length !== x.split(')').length)) continue;   // parantezin içinden bölme
      const L = P.map((x, i) => { const g = a === '. ' && i < P.length - 1 ? x + '.' : x; if (!HARF.test(g) || NOTR(g) || FORMUL(g)) return say(x); let y = cekirdek(g, d + 1); if (y == null && g !== x) y = cekirdek(x, d + 1); if (y == null) return null; n++; return g !== x && y.endsWith('.') ? y.slice(0, -1) : y; });
      if (n && !L.includes(null)) return L.join(a);
    }
    return null;
  }
  function cekirdek(ham, d) {   // null: çeviri yok
    if (ara.has(ham)) return ara.get(ham);
    const y = coz(ham, d); if (is >= 0 && (y != null || d < 7)) ara.set(ham, y);
    return y;
  }
  function coz(ham, d) {
    if (d > 10 || !ham || (is -= ham.length + 20) < 0 || !HARF.test(ham)) return null;
    const bas = /^\s*/.exec(ham)[0], son = /\s*$/.exec(ham)[0], s = ham.trim().replace(/\s+/g, ' ');
    const sar = (x) => bas + x + (x && son);
    if (tam.has(s)) return sar(tam.get(s));
    if (/[.:]$/.test(s) && tam.has(s.slice(0, -1))) return sar(tam.get(s.slice(0, -1)) + s.slice(-1));
    const m = KABUK.exec(s);
    if (/^[^\p{L}]*\d\s\p{L}/u.test(s)) { const x = kalipla(s, d); if (x != null) return sar(x); }   // "2 parça" → çoğul kalıp önce
    if (m && m[2] !== s && tam.has(m[2])) return sar(say(m[1]) + tam.get(m[2]) + say(m[3]));
    // etiket + birim: "Genişlik (mm)"
    const b = /^(.+?)(\s\((?:mm|cm|in|inç|m|kg|g|N|kN|MPa|°|%)\))$/u.exec(s);
    if (b) { const x = cekirdek(b[1], d + 1); if (x != null) return sar(x + b[2].replace('inç', 'in')); }
    // başta simge: "ℹ 3 parçanın…" → simge kalıbın içine karışmasın
    const g = /^((?:i (?=\p{Lu}\S)|[\p{So}\p{Sk}\u2139\uFE0F\u200D]+\s*|[+＋]\s)+)(\S[\s\S]*)$/u.exec(s);
    if (g) { const x = cekirdek(g[2], d + 1); if (x != null) return sar(g[1] + x); }
    const tk = /^(T\d{1,2}(?: ·)? (?:Ø[\d.,]+ )?)(\S.*)$/u.exec(s);   // takım numarası: "T1 Düz parmak freze"
    if (tk) { const x = cekirdek(tk[2], d + 1); if (x != null) return sar(tk[1] + x); }
    const kp = /^\[([^\]]+)\] (\S.*)$/u.exec(s);   // "[Uygun] 5.3 Madde metni"
    if (kp) { const x = cekirdek(kp[1], d + 1), y = cekirdek(kp[2], d + 1); if (y != null) return sar(`[${x ?? kp[1]}] ${y}`); }
    // rapor satırı parçaları: "metin  [kaynak]", "ad ×4", "UYARI metin", "formül = değer birim" (son eşitlikten ayrılır)
    const sk = /^(.*[^\s[])\s+\[([^[\]]+)\]$/u.exec(s);
    if (sk) { const x = cekirdek(sk[1], d + 1), y = cekirdek(sk[2], d + 1); if (x != null || (y != null && (NOTR(sk[1]) || FORMUL(sk[1])))) return sar(`${x ?? say(sk[1])}  [${y ?? sk[2]}]`); }
    const cr = /^(.+?)(\s×\s?\d+)$/u.exec(s); if (cr) { const x = cekirdek(cr[1], d + 1); if (x != null) return sar(x + cr[2]); }
    const uy = /^(UYARI|HATA) (\S.*)$/u.exec(s); if (uy) { const x = cekirdek(uy[2], d + 1); if (x != null) return sar((tam.get(uy[1]) || uy[1]) + ' ' + x); }
    const es = s.lastIndexOf(' = ');
    if (es > 0) { const r0 = kalipla(s, d); if (r0 != null) return sar(r0); const a = s.slice(0, es), b2 = s.slice(es + 3), x = cekirdek(a, d + 1), y = cekirdek(b2, d + 1), n = (v) => !HARF.test(v) || NOTR(v) || FORMUL(v); if ((x != null || y != null) && (x != null || n(a)) && (y != null || n(b2))) return sar((x ?? say(a)) + ' = ' + (y ?? say(b2))); }
    const gk = kalipla(s, d, 30); if (gk != null) return sar(gk);   // uzun ve belirgin kalıp, parçalara bölmekten güvenilir
    const h = hepsi(s, d); if (h != null) return sar(h);
    // sözlükteki çok cümleli metin + ardından gelen başka cümle
    for (let i = s.lastIndexOf('. '); i > 20; i = s.lastIndexOf('. ', i - 1)) if (tam.has(s.slice(0, i + 1))) { const x = cekirdek(s.slice(i + 2), d + 1); if (x != null) return sar(tam.get(s.slice(0, i + 1)) + ' ' + x); break; }
    let r = kalipla(s, d); if (r != null) return sar(r);
    if (m && m[2] && m[2] !== s) { r = kalipla(m[2], d); if (r != null) return sar(say(m[1]) + r + say(m[3])); }
    const ik = hepsi(s, d, [': ']); if (ik != null) return sar(ik);   // "2. Silindir: açıklama" (kalıplardan sonra: "Kaynak: …" = Source)
    const pr = /^([^()]*[^()\s]) \((.+)\)$/u.exec(s);   // "Ad (açıklama)"
    if (pr) { const x = cekirdek(pr[1], d + 1), y = cekirdek(pr[2], d + 1); if (y != null && (x != null || NOTR(pr[1])) || (x != null && NOTR(pr[2]))) return sar(`${x ?? say(pr[1])} (${y ?? say(pr[2])})`); }
    const pt = /^\(([^()]+)\)$/u.exec(s); if (pt) { const x = cekirdek(pt[1], d + 1); if (x != null) return sar(`(${x})`); }
    const so = /^(.+) \(([^()]*)\)$/u.exec(s);   // "Kama yuvası (parmak freze) (Kt 2,14)": yalnız kod / sayı taşıyan son ayraç
    if (so && (NOTR(so[2]) || /^[A-Z]\w{0,2} [\d.,]+$/.test(so[2]))) { const x = cekirdek(so[1], d + 1); if (x != null) return sar(`${x} (${say(so[2])})`); }
    if (so && so[1].endsWith(')')) { const x = cekirdek(so[1], d + 1), y = cekirdek(so[2], d + 1); if (x != null && y != null) return sar(`${x} (${y})`); }   // "Orta çizgi (eksen) (128 mm, Pay yok)"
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
    is = IS_SINIRI; ara.clear();
    let r = cekirdek(ham, 0) ?? say(ham);
    if (tekil && r !== ham) r = r.replace(TEKIL, '$1');   // "1 parts" → "1 part"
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
  if (Object.hasOwn(DILLER, String(secim))) return secim;
  for (const d of diller) { const k = String(d).toLowerCase().split(/[-_]/)[0]; if (DILLER[k]) return k === 'en' && eskiTr ? 'tr' : k; }
  return eskiTr ? 'tr' : 'en';
}
