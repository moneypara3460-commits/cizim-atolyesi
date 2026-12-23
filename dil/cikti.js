// İndirilen dosyaların dili (CSV hücreleri, PLC ST açıklamaları, DXF yazıları, PDF satırları). Türkçede metin birebir aynı kalır.
// Biçim (ayırıcı, tırnak, sütun sırası), komutlar, katman adları ve değişken adları değişmez.
import { gkodAciklama } from './gkod.js?v=20261224a';
const D = () => { const d = globalThis.__dil; return d && d.dil !== 'tr' ? d : null; };
export const dilKodu = () => { const d = D(); return d ? d.dil : 'tr'; };
export const metinDil = (s) => { const d = D(); return d ? d.cevir(String(s)) : s; };
/** CSV formül koruması: "=", "@" ya da işlev / komut içeren "+", "-" ile başlayan hücre Excel'de formül olarak çalışmasın (başına ' konur).
 *  Sayılar ("-5,2") ve elektrik kodları ("-K1", "+24 V") değişmez. */
export const csvKoru = (csv) => String(csv).replace(/(^|[;\r\n\uFEFF])("?)(?=[=@\t]|[+-][^;\r\n]*[(|!])(?=[^;"\r\n])/g, "$1$2'");
/** Noktalı virgül ayırıcılı CSV: her hücre ayrı çevrilir */
export function csvDil(csv) {
  const d = D(); csv = csvKoru(csv); if (!d) return csv;
  return String(csv).replace(/"((?:[^"]|"")*)"|[^;"\r\n\uFEFF]+/g, (m, q) => (q === undefined ? d.cevir(m) : '"' + d.cevir(q.replace(/""/g, '"')).replace(/"/g, '""') + '"'));
}
/** IEC 61131-3 ST: yalnız (* açıklama *) metni çevrilir */
export function stDil(kod) {
  const d = D(); if (!d) return kod;
  return String(kod).replace(/\(\*([\s\S]*?)\*\)/g, (m, ic) => { const h = ic.trim(); let c = d.cevir(h + ' *)').replace(/\s*\*\)$/, ''); if (c === h) c = d.cevir(h); return '(* ' + c.replace(/\(\*|\*\)/g, '') + ' *)'; });
}
/** ISO G-kodu: yalnız parantez içi açıklama çevrilir, hareket satırları aynı kalır */
export function gkodDil(kod, dil = dilKodu()) {
  return dil === 'tr' ? kod : String(kod).replace(/\(([^()\n]*)\)/g, (m, ic) => '(' + gkodAciklama(ic, dil) + ')');
}
const DXF = [[/\bDISK ([12]) 0 DERECE$/gm, 'DISC $1 0 DEG'], [/\b0 DERECE\b/g, '0 DEG'], [/TAMBUR ACINIMI - DIS CAP/g, 'BARREL UNROLLED - OUTER DIA'], [/SOL ALIN Y=0/g, 'LEFT FACE Y=0'], [/MALTA HACI Z(?=\d)/g, 'GENEVA DRIVE Z'], [/MERKEZLER ARASI (?=\d)/g, 'CENTER DISTANCE ']];
/** DXF: yalnız yazı satırları; katman adları ve geometri aynı */
export const dxfDil = (s, dil = dilKodu()) => (dil === 'en' ? DXF.reduce((a, [r, y]) => a.replace(r, y), String(s)) : s);
/** SVG: yalnız etiketler arasındaki yazı (<text>, <tspan>, <title>, <desc>); çizim ve ölçüler aynı */
export function svgDil(svg) {
  const d = D(); if (!d) return svg;
  const ac = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&amp;': '&' }, kap = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
  return String(svg).replace(/(<(?:text|tspan|title|desc)\b[^>]*>)([^<]+)/g, (m, e, t) => e + d.cevir(t.replace(/&(?:lt|gt|quot|#39|amp);/g, (x) => ac[x])).replace(/[&<>]/g, (x) => kap[x]));
}
/** Satır satır okunan düz metin (yazılı örgü talimatı, operatör programı) */
export const satirDil = (L) => { const d = D(); return d ? L.map((s) => d.cevir(s)) : L; };
/** knitout: yalnız serbest açıklama satırı (";metin"); başlıklar (";!", ";;") ve komutlar aynı */
export const knitoutDil = (t) => { const d = D(); return d ? String(t).replace(/^;(?![!;])(\s*)(.+)$/gm, (m, b, x) => ';' + b + d.cevir(x)) : t; };
