// Ürün Kataloğu araması (saf fonksiyon): atölye dilindeki kısa yazıyı anlar — "m8 alyan 30", "havşa m6x20",
// "fiberli somun 10", "geniş pul m12". Ölçü (M8 / 8) ve boy (30 ya da 8x30) yazıdan ayrılır, aile adı ve
// eşanlamlılarıyla puanlanır.
import { AILELER, AILE, olculer, boylar, numaradanAile } from './tum.js?v=20261216j';
import { tesisatCoz, tesisatOlcuYazili } from './tesisat.js?v=20261216j';

export const katla = (s) => String(s || '').toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9.×x ]+/g, ' ');

// İngilizce ürün adları da aranır ("m8 socket screw 30", "bearing 6204"); Türkçe aramayı değiştirmez
const ING = [[/\bsocket head( cap)?( screws?)?\b|\bsocket screws?\b|\bhex socket\b/g, 'alyan vida'], [/\bcountersunk\b/g, 'havsa'], [/\bbutton head\b/g, 'bombe'], [/\bset screws?\b|\bgrub screws?\b/g, 'setskur'], [/\bthreaded rods?\b|\bstuds?\b/g, 'saplama'], [/\bhex(agon)?( head)? (bolt|screw)s?\b/g, 'altigen civata'], [/\bbolts?\b/g, 'civata'], [/\bscrews?\b/g, 'vida'],
  [/\b(lock ?nuts?|nylon nuts?|nyloc)\b/g, 'fiberli somun'], [/\b(jam|thin) nuts?\b/g, 'kontra somun'], [/\bnuts?\b/g, 'somun'], [/\bspring washers?\b/g, 'yayli pul'], [/\b(large|wide|fender) washers?\b/g, 'genis pul'], [/\bwashers?\b/g, 'pul'], [/\bbearings?\b/g, 'rulman'], [/\b(hollow section|box section|square tube|rectangular tube)s?\b/g, 'kutu'], [/\bangles?\b/g, 'kosebent'], [/\bbeams?\b/g, 'kiris'],
  [/\b(retaining|snap) rings?\b/g, 'segman'], [/\bdowel( pins?)?\b/g, 'pim'], [/\b(parallel )?keys?\b/g, 'kama'], [/\bo rings?\b/g, 'oring'], [/\bcylinders?\b/g, 'silindir'], [/\belbows?\b/g, 'dirsek'], [/\bvalves?\b/g, 'valf'], [/\bpneumatic\b/g, 'pnomatik']];
export function cozumle(q) {
  let t = ING.reduce((a, [r, y]) => a.replace(r, y), katla(q)).replace(/(\d)\s*[x×*]\s*(\d)/g, '$1 x $2');
  let olcu = null, boy = null, stdNo = null, rulman = null;
  t = t.replace(/\bh\s?profil/g, ' hea profil ').replace(/\bi\s?profil/g, ' ipe profil ');
  // demir profil: "ipe 200", "IPE200", "hea 160", "he 160 a"
  let profil = null;
  const pn = /\b(ipe|hea|he|upn|npu)\s?(\d{2,3})(\s?a)?\b/.exec(t);
  if (pn && (pn[1] !== 'he' || pn[3])) {
    const id = pn[1] === 'ipe' ? 'ipe' : pn[1] === 'upn' || pn[1] === 'npu' ? 'upn' : 'hea';
    profil = { aile: id, olcu: AILE[id] && AILE[id].tablo[pn[2]] ? pn[2] : null };
    t = t.replace(pn[0], ' ' + id + ' ');
  }
  // kutu / köşebent: "40x40x3", "kutu 60 x 40 x 3", "köşebent 50x50x5"
  const uc = !profil && /\b(\d{2,3}) x (\d{2,3}) x (\d{1,2})\b/.exec(t);
  if (uc) {
    const k = uc[1] + '×' + uc[2] + '×' + uc[3], kos = /\bkosebent|\bl profil|\baci demir/.test(t), kut = /\bkutu/.test(t);
    const ids = ['kutu', 'kosebent', 'kosebent-esitsiz'].filter((id) => AILE[id] && AILE[id].tablo[k]);
    const id = kos ? ids.find((i) => i !== 'kutu') || (AILE['kosebent'] && (+uc[1] === +uc[2] ? 'kosebent' : 'kosebent-esitsiz')) : kut ? 'kutu' : ids[0];
    if (id) { profil = { aile: id, olcu: AILE[id].tablo[k] ? k : null }; t = t.replace(uc[0], ' ' + (id === 'kutu' ? 'kutu' : 'kosebent') + ' '); }
  }
  const rn = /\b(6[0-3]\d\d)(?:\s?(?:2rs\w*|zz|2z|dd\w*|rs|z))?\b/.exec(t);   // rulman numarası: 6204, 6204 2rs, 6204zz
  if (!profil && rn && numaradanAile(rn[1])) { rulman = rn[1]; t = t.replace(rn[0], ' rulman '); }
  const sn = /\b(?:iso|din|en|ts)\s?(\d{3,5})(?:\s?-\s?\d)?\b/.exec(t);
  if (sn) { stdNo = sn[1]; t = t.replace(sn[0], ' '); }
  const ham = [...t.matchAll(/\b\d+(?:\.\d+)?\b/g)].map((x) => x[0]);   // pim / segman / kama / O-ring için ham sayılar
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
  return { sozler, olcu, boy, stdNo, rulman, mil, profil, ham };
}

// Pim / segman / kama / O-ring: ölçü ve boy ham sayılardan ("pim 6x30", "segman 20", "kama 8x7 40", "kama mil 25", "oring 112")
export function elemanCoz(a, ham) {
  const n = ham.map(Number), T = a.tablo;
  if (a.id === 'pim') { const k = ham[0] && ham[0].replace('.', ','); return { olcu: T[k] ? k : null, boy: n[1] ?? null }; }
  if (a.id === 'oring') { const k = ham[0] && ham[0].padStart(3, '0'); return { olcu: T[k] ? k : null, boy: null }; }
  if (a.id === 'kama') {
    const k = ham.length >= 2 && ham[0] + '×' + ham[1];
    if (k && T[k]) return { olcu: k, boy: n[2] ?? null };
    const d = n[0], m = d != null && Object.keys(T).find((x) => d > T[x][0] && d <= T[x][1]);
    return { olcu: m || null, boy: null };
  }
  return { olcu: ham[0] && T[ham[0]] ? ham[0] : null, boy: null };
}

// Pnömatik silindir: ilk ham sayı piston çapı, ikincisi strok ("silindir 50x100", "mini silindir 16 50", "iso 15552 63 x 200")
export function pnomatikCoz(a, ham) {
  const k = ham[0] && a.tablo[ham[0]] ? ham[0] : null;
  return { olcu: k, boy: k && ham[1] != null ? +ham[1] : null };
}

export function ara(q) {
  const { sozler, olcu, boy, stdNo, rulman, mil, profil, ham } = cozumle(q);
  const mYazili = /\bm\s?\d/.test(katla(q));   // "m8x30" gibi diş ölçüsü yazıldıysa pnömatik silindir değildir
  const rAile = rulman && numaradanAile(rulman).aile;
  // rulmanda ölçü rulman numarasıdır; "rulman 20" gibi yazılırsa mil çapı (d) 20 olan satır alınır
  const rOlcu = (a) => {
    if (a.grup === 'profil') return profil && a.id === profil.aile ? profil.olcu : olcu;
    if (a.grup === 'eleman') return elemanCoz(a, ham).olcu;
    if (a.grup === 'pnomatik') return mYazili ? null : pnomatikCoz(a, ham).olcu;
    if (a.grup === 'tesisat') return tesisatCoz(a, q, ham);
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
    // pnömatik: çap tabloda varsa öne geç ("silindir başlı" vidadan ayırır); diş ölçüsü (M8) yazıldıysa geri çekil
    if (a.grup === 'pnomatik' && puan > 0) puan += mYazili ? -5 : pnomatikCoz(a, ham).olcu ? 4 : 0;
    if (a.grup === 'tesisat' && puan > 0 && tesisatCoz(a, q, ham)) puan += 4;
    const ao = rOlcu(a);
    const yazili = a.grup === 'tesisat' ? tesisatOlcuYazili(q) : olcu || rulman || mil != null || (profil && profil.olcu);
    if (yazili && !olculer(a.id).includes(ao)) puan -= 5;   // bu ölçü bu ailede yok
    if (puan > 0 || (!sozler.length && !stdNo && ao && olculer(a.id).includes(ao))) sonuc.push({ aile: a.id, puan });
  }
  sonuc.sort((x, y) => y.puan - x.puan || AILELER.indexOf(AILE[x.aile]) - AILELER.indexOf(AILE[y.aile]));
  // boy yalnız o ailede geçerliyse
  const ilk = sonuc[0] && AILE[sonuc[0].aile];
  const by = ilk && ilk.grup === 'eleman' ? elemanCoz(ilk, ham).boy : ilk && ilk.grup === 'pnomatik' ? pnomatikCoz(ilk, ham).boy : ilk && ilk.grup === 'tesisat' ? null : boy;
  const gecerliBoy = ilk && by != null && (ilk.serbestBoy ? by >= ilk.serbestBoy[0] && by <= ilk.serbestBoy[1] : boylar(ilk.id, olcu || 'M8').includes(by)) ? by : null;
  return { sonuc, olcu: ilk ? rOlcu(ilk) : olcu, boy: gecerliBoy, ham: { sozler, boy } };
}
