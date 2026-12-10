// Ürün Kataloğu araması (saf fonksiyon): atölye dilindeki kısa yazıyı anlar — "m8 alyan 30", "havşa m6x20",
// "fiberli somun 10", "geniş pul m12". Ölçü (M8 / 8) ve boy (30 ya da 8x30) yazıdan ayrılır, aile adı ve
// eşanlamlılarıyla puanlanır.
import { AILELER, AILE, olculer, boylar } from './hirdavat.js?v=20261210a';

export const katla = (s) => String(s || '').toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9.×x ]+/g, ' ');

export function cozumle(q) {
  let t = katla(q).replace(/(\d)\s*[x×*]\s*(\d)/g, '$1 x $2');
  let olcu = null, boy = null, stdNo = null;
  const sn = /\b(?:iso|din|en|ts)\s?(\d{3,5})(?:\s?-\s?\d)?\b/.exec(t);
  if (sn) { stdNo = sn[1]; t = t.replace(sn[0], ' '); }
  const m = /\bm\s?(\d{1,2}(?:\.\d)?)\b/.exec(t);
  if (m) { olcu = 'M' + m[1]; t = t.replace(m[0], ' '); }
  const xb = /\bx (\d{1,4})\b/.exec(t);
  if (xb) { boy = +xb[1]; t = t.replace(xb[0], ' '); }
  const sayilar = [...t.matchAll(/\b(\d{1,4})\b/g)].map((x) => +x[1]);
  if (!olcu && sayilar.length && sayilar[0] <= 24) { olcu = 'M' + sayilar.shift(); }
  if (boy == null && sayilar.length) boy = sayilar.shift();
  const sozler = t.replace(/\b\d+\b/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !['x', 'mm', 'icin', 'bir', 've'].includes(w));
  return { sozler, olcu, boy, stdNo };
}

export function ara(q) {
  const { sozler, olcu, boy, stdNo } = cozumle(q);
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
    if (olcu && !olculer(a.id).includes(olcu)) puan -= 5;   // bu ölçü bu ailede yok
    if (puan > 0 || (!sozler.length && !stdNo && olcu && olculer(a.id).includes(olcu))) sonuc.push({ aile: a.id, puan });
  }
  sonuc.sort((x, y) => y.puan - x.puan || AILELER.indexOf(AILE[x.aile]) - AILELER.indexOf(AILE[y.aile]));
  // boy yalnız o ailede geçerliyse
  const ilk = sonuc[0] && AILE[sonuc[0].aile];
  const gecerliBoy = ilk && boy != null && (ilk.serbestBoy ? boy >= ilk.serbestBoy[0] && boy <= ilk.serbestBoy[1] : boylar(ilk.id, olcu || 'M8').includes(boy)) ? boy : null;
  return { sonuc, olcu, boy: gecerliBoy, ham: { sozler, boy } };
}
