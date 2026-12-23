// "Nasıl yaparım?" — Türkçe doğal dil yardım araması. Saf hesap (tests/yardim.test.mjs).
//
// Kullanıcı kendi cümlesini yazar ("mile kama kanalı nasıl açarım"). Cümle sadeleştirilir (küçük harf, Türkçe harfler korunarak
// karşılaştırma için katlanır), dolgu kelimeleri atılır (nasıl, istiyorum, bir…), kelimelerin ekleri kırpılır (kanalı, kanalın →
// kanal), eş anlamlılar aynı köke bağlanır (slot = kanal, vida = cıvata). Her konu başlık, örnek sorular, anahtar kelimeler ve
// metinle puanlanır; yazım hatası (bir harf) ve kelime başı eşleşmesi de sayılır.

const KATLA = { ç: 'c', ğ: 'g', ı: 'i', i: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
export function katla(s) {
  return String(s || '').replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().replace(/[çğıöşüâîû]/g, (c) => KATLA[c] || c)
    .replace(/[×x](?=\d)/g, ' x ').replace(/[^a-z0-9ø]+/g, ' ').trim();
}

// dolgu kelimeleri (katlanmış)
const DOLGU = new Set(('nasil nasıl ne neden nerede nereden niye hangi kac kaç mi mı mu mü mısın misin acaba lutfen bana beni ben sen biz bir bu su o ve ile icin için gibi '
  + 'istiyorum isterim istiyom istedim yapmak yapmam yapabilirim yapilir yapacagim yapcam yapicam edilir edebilirim etmek ediyorum olur olsun oluyor var yok '
  + 'nasil yaparim yaparım nasıl yapılır nerde lazim lazım gerek gerekiyor bilmiyorum ogren ogrenmek anlat goster göster '
  + 'de da ki ya veya ama fakat ise sonra once önce simdi şimdi hemen biraz cok çok tane adet herhangi').split(/\s+/).map(katla));

// ek kırpma: en uzun ekten başlayarak, kök en az 3 harf kalacak şekilde
const EKLER = ['lerinden', 'larindan', 'lerinin', 'larinin', 'lerini', 'larini', 'lerine', 'larina', 'lerden', 'lardan', 'lerde', 'larda', 'leri', 'lari', 'ler', 'lar',
  'mesi', 'masi', 'mek', 'mak', 'arim', 'erim', 'irim', 'urum', 'acagim', 'ecegim', 'yorum', 'iyor', 'uyor', 'nin', 'nun', 'inin', 'unun', 'nde', 'nda', 'den', 'dan', 'ten', 'tan',
  'yla', 'yle', 'ile', 'ini', 'unu', 'ina', 'ine', 'una', 'une', 'nı', 'ni', 'nu', 'nü', 'yi', 'yu', 'ya', 'ye', 'in', 'un', 'de', 'da', 'te', 'ta', 'i', 'u', 'a', 'e'];
export function kok(w) {
  if (w.length <= 4 || /\d/.test(w)) return w;
  for (const e of EKLER) if (w.endsWith(e) && w.length - e.length >= 3) return w.slice(0, -e.length);
  return w;
}

// eş anlamlılar: her grup aynı köke indirgenir (ilk kelime)
const ES = [
  ['kanal', 'slot', 'yuva', 'oluk', 'kanalli'], ['civata', 'vida', 'bulon', 'somun'], ['delik', 'delme', 'del', 'hole', 'oyuk'], ['kama', 'kamali'],
  ['olcu', 'boyut', 'ebat', 'mm', 'milimetre', 'uzunluk', 'genislik', 'yukseklik'], ['kaydet', 'kayit', 'sakla', 'save'], ['ac', 'acmak', 'yukle', 'open'],
  ['indir', 'disa', 'export', 'aktar', 'gonder', 'paylas'], ['teknik', 'resim', 'pafta', 'antet'], ['sase', 'iskelet', 'konstruksiyon', 'profil', 'kaynakli'],
  ['sac', 'sacmetal', 'bukum', 'abkant', 'kenet'], ['dondur', 'cevir', 'aci', 'rotate'], ['tasi', 'kaydir', 'konum', 'move'], ['kopyala', 'cogalt', 'dizi', 'desen', 'ayna', 'copy'],
  ['kenar', 'yuvarla', 'radyus', 'fillet', 'pah', 'chamfer'], ['montaj', 'birlestir', 'assembly', 'eslestir'], ['maliyet', 'fiyat', 'teklif', 'para', 'tutar', 'ucret'],
  ['agirlik', 'kilo', 'kg', 'kutle'], ['cnc', 'gkod', 'gcode', 'tezgah', 'freze', 'torna', 'cam'], ['sil', 'kaldir', 'temizle'], ['geri', 'undo', 'vazgec'],
  ['motor', 'servo'], ['rulman', 'yatak'], ['disli', 'pinyon', 'carklar'], ['yay', 'spring'], ['mil', 'saft', 'aks'], ['kayis', 'kasnak'], ['hesap', 'hesapla', 'hesaplama'],
  ['kabuk', 'icini', 'bosalt', 'shell'], ['kroki', 'sketch'], ['silindir', 'yuvarlak', 'cubuk'], ['kutu', 'blok', 'kup', 'dikdortgen'],
  ['stl', 'yazici', 'baski'], ['dxf', 'dwg', 'autocad'], ['step', 'stp'], ['ses', 'sesli', 'mikrofon', 'konus'], ['komut', 'kisayol', 'klavye'],
  ['usta', 'uretilebilirlik', 'hata', 'kontrol', 'uyari'], ['tolerans', 'gecme', 'h7'], ['malzeme', 'celik', 'aluminyum', 'paslanmaz'],
];
const ESMAP = new Map();
for (const g of ES) { const k = kok(g[0]); for (const w of g) ESMAP.set(kok(katla(w)), k); }
const es = (k) => ESMAP.get(k) || k;

// İngilizce arama: dolgu sözcükleri ve hafif ek kırpma; Türkçe kurallar uygulanmaz
const EN_DOLGU = new Set('a an the to of in on at for from with and or is are be do does did how what where when which why can could i you my me it its this that want need make get put use using please will would should have has am there way part parts much many long two'.split(' '));
const EN_ES = { slots: 'slot', groove: 'slot', bolt: 'bolt', screw: 'bolt', edges: 'edge', aluminum: 'aluminium', mould: 'mold', gcode: 'gcode', radius: 'fillet', bevel: 'chamfer', kilo: 'weight', kg: 'weight', weigh: 'weight', heavy: 'weight', mass: 'weight', price: 'cost', reducer: 'gearbox', pipe: 'tube' };
const enKok = (w) => { let x = w; if (x.length > 5 && x.endsWith('ing')) x = x.slice(0, -3).replace(/(.)\1$/, '$1'); else if (x.length > 4 && x.endsWith('ed')) x = x.slice(0, -2).replace(/(.)\1$/, '$1'); else if (x.length > 3 && x.endsWith('s') && !x.endsWith('ss')) x = x.slice(0, -1); return (EN_ES[w] || EN_ES[x] || x).replace(/e$/, ''); };
const enKelimeler = (s) => { const L = String(s || '').toLowerCase().replace(/g-code/g, 'gcode').replace(/[^a-z0-9ø]+/g, ' ').split(' ').filter(Boolean), A = L.filter((w) => !EN_DOLGU.has(w)); return (A.length ? A : L.length === 1 ? L : []).map(enKok); };

export function kelimeler(s, dil = 'tr') {
  if (dil !== 'tr') return enKelimeler(s);
  return katla(s).split(' ').filter((w) => w && !DOLGU.has(w)).map((w) => es(kok(w)));
}

// iki kelime bir harf farkla aynı mı (yer değiştirme, ekleme, silme)
function birHarf(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
  let i = 0, j = 0, fark = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++fark > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else if (a[i + 1] === b[j] && a[i] === b[j + 1]) { i += 2; j += 2; } else { i++; j++; }
  }
  return fark + (a.length - i) + (b.length - j) <= 1;
}
function eslesme(q, w) {
  if (q === w) return 1;
  if (q.length >= 3 && w.startsWith(q)) return 0.8;             // kelime başı: "kana" → "kanal"
  if ((w.length >= 4 || (w.length === 3 && q.length - w.length <= 1)) && q.startsWith(w)) return 0.7;   // "mile" → "mil"
  if (birHarf(q, w)) return 0.6;                                 // yazım hatası
  return 0;
}

// konuyu bir kez dizinle
export function dizinle(k, { dil = 'tr', cevir = null, ek = null } = {}) {
  if (dil !== 'tr') {   // çevrilmiş başlık ve adımlar + ek İngilizce sözcükler
    const al = (s) => kelimeler(s, dil);
    return { k, baslik: al(cevir(k.baslik)), sor: al((ek && ek[k.id]) || ''), anahtar: [], metin: al([k.ozet, ...(k.adimlar || []), ...(k.ipucu || [])].map(cevir).join(' ')) };
  }
  const al = (s) => kelimeler(s);
  return {
    k,
    baslik: al(k.baslik),
    sor: al((k.sor || []).join(' ')),
    anahtar: al((k.anahtar || []).join(' ')),
    metin: al([k.ozet, ...(k.adimlar || []), ...(k.ipucu || [])].join(' ')),
  };
}
const AGIRLIK = { baslik: 4, sor: 3, anahtar: 3, metin: 1 };

export function ara(sorgu, dizin, { en = 8, bolum = null, dil = 'tr' } = {}) {
  const Q = [...new Set(kelimeler(sorgu, dil))];
  if (!Q.length) return [];
  const out = [];
  for (const D of dizin) {
    let puan = 0, bulunan = 0;
    for (const q of Q) {
      let best = 0;
      for (const alan of ['baslik', 'sor', 'anahtar', 'metin']) {
        let m = 0;
        for (const w of D[alan]) { const e = eslesme(q, w); if (e > m) { m = e; if (m === 1) break; } }
        best = Math.max(best, m * AGIRLIK[alan]);
      }
      if (best > 0) bulunan++;
      puan += best;
    }
    if (!puan) continue;
    puan *= 0.5 + 0.5 * (bulunan / Q.length);                   // sorgudaki kelimelerin çoğunu içeren konu öne
    if (bolum && D.k.bolum === bolum) puan *= 1.15;               // bulunduğun bölümün konuları biraz öne
    out.push({ k: D.k, puan, bulunan });
  }
  out.sort((a, b) => b.puan - a.puan);
  const tepe = out.length ? out[0].puan : 0;
  return out.filter((x) => x.puan >= tepe * 0.25).slice(0, en);
}
