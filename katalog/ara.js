// Ürün Kataloğu araması (saf fonksiyon): atölye dilindeki kısa yazıyı anlar — "m8 alyan 30", "havşa m6x20",
// "fiberli somun 10", "geniş pul m12". Ölçü (M8 / 8) ve boy (30 ya da 8x30) yazıdan ayrılır, aile adı ve
// eşanlamlılarıyla puanlanır.
import { AILELER, AILE, olculer, boylar, numaradanAile } from './tum.js?v=20261210d';

export const katla = (s) => String(s || '').toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9.×x ]+/g, ' ');

export function cozumle(q) {
  let t = katla(q).replace(/(\d)\s*[x×*]\s*(\d)/g, '$1 x $2');
  let olcu = null, boy = null, stdNo = null, rulman = null;
  t = t.replace(/\bh\s?profil/g, ' hea profil ').replace(/\bi\s?profil/g, ' ipe profil ');
  // demir profil: "ipe 200", "IPE200", "hea 160", "he 160 a"
  let profil = null;
  const pn = /\b(ipe|hea|he)\s?(\d{2,3})(\s?a)?\b/.exec(t);
  if (pn && (pn[1] !== 'he' || pn[3])) {
    const id = pn[1] === 'ipe' ? 'ipe' : 'hea';
    profil = { aile: id, olcu: AILE[id] && AILE[id].tablo[pn[2]] ? pn[2] : null };
    t = t.replace(pn[0], ' ' + id + ' ');
  }
  const rn = /\b(6[0-3]\d\d)(?:\s?(?:2rs\w*|zz|2z|dd\w*|rs|z))?\b/.exec(t);   // rulman numarası: 6204, 6204 2rs, 6204zz
  if (!profil && rn && numaradanAile(rn[1])) { rulman = rn[1]; t = t.replace(rn[0], ' rulman '); }
  const sn = /\b(?:iso|din|en|ts)\s?(\d{3,5})(?:\s?-\s?\d)?\b/.exec(t);
  if (sn) { stdNo = sn[1]; t = t.replace(sn[0], ' '); }
  const m = /\bm\s?(\d{1,2}(?:\.\d)?)\b/.exec(t);
  if (m) { olcu = 'M' + m[1]; t = t.replace(m[0], ' '); }
  const xb = /\bx (\d{1,5})\b/.exec(t);
  if (xb) { boy = +xb[1]; t = t.replace(xb[0], ' '); }
  const sayilar = [...t.matchAll(/\b(\d{1,5})\b/g)].map((x) => +x[1]);
  if (!olcu && !profil && sayilar.length && sayilar[0] <= 24) { olcu = 'M' + sayilar.shift(); }
  if (boy == null && sayilar.length) boy = sayilar.shift();
  const sozler = t.replace(/\b\d+\b/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !['x', 'mm', 'icin', 'bir', 've'].includes(w));
  // "rulman 25" / "25 mil rulman": sayı mil çapıdır (M ölçüsü ya da boy değil)
  let mil = null;
  if (!rulman && /\brulman/.test(t)) { const n = olcu ? parseFloat(olcu.slice(1)) : boy; if (n != null) { mil = n; olcu = null; boy = null; } }
  return { sozler, olcu, boy, stdNo, rulman, mil, profil };
}

export function ara(q) {
  const { sozler, olcu, boy, stdNo, rulman, mil, profil } = cozumle(q);
  const rAile = rulman && numaradanAile(rulman).aile;
  // rulmanda ölçü rulman numarasıdır; "rulman 20" gibi yazılırsa mil çapı (d) 20 olan satır alınır
  const rOlcu = (a) => {
    if (a.grup === 'profil') return profil && a.id === profil.aile ? profil.olcu : olcu;
    return a.grup !== 'rulman' ? olcu : a.id === rAile ? rulman : mil != null ? olculer(a.id).find((n) => a.tablo[n][0] === mil) || null : null;
  };
  const sonuc = [];
  for (const a of AILELER) {
    const metin = katla([a.ad, a.ara, a.std, a.es].join(' '));
    let puan = 0;
    for (const w of sozler) {
      if (new RegExp('\\b' + w).test(metin)) puan += w.length >= 4 ? 3 : 2;
      else if (w.length >= 4 && metin.includes(w.slice(0, -1))) puan += 1;   // "civatasi" → "civata"
    }
    if (stdNo && new RegExp('\\b' + stdNo + '\\b').test(katla(a.std + ' ' + a.es))) puan += 10;   // "DIN 933", "ISO 4017"
    else if (stdNo) puan -= 3;
    if (rAile) puan += a.id === rAile ? 10 : -10;
    if (profil) puan += a.id === profil.aile ? 10 : -10;
    const ao = rOlcu(a);
    if ((olcu || rulman || mil != null || (profil && profil.olcu)) && !olculer(a.id).includes(ao)) puan -= 5;   // bu ölçü bu ailede yok
    if (puan > 0 || (!sozler.length && !stdNo && ao && olculer(a.id).includes(ao))) sonuc.push({ aile: a.id, puan });
  }
  sonuc.sort((x, y) => y.puan - x.puan || AILELER.indexOf(AILE[x.aile]) - AILELER.indexOf(AILE[y.aile]));
  // boy yalnız o ailede geçerliyse
  const ilk = sonuc[0] && AILE[sonuc[0].aile];
  const gecerliBoy = ilk && boy != null && (ilk.serbestBoy ? boy >= ilk.serbestBoy[0] && boy <= ilk.serbestBoy[1] : boylar(ilk.id, olcu || 'M8').includes(boy)) ? boy : null;
  return { sonuc, olcu: ilk ? rOlcu(ilk) : olcu, boy: gecerliBoy, ham: { sozler, boy } };
}
