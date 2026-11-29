// Çalıştır: node tests/yardim.test.mjs — "Nasıl yaparım?" araması (Türkçe cümle → konu)
import assert from 'node:assert/strict';
import { ara, dizinle, kelimeler, katla, kok } from '../yardim/ara.js';
import { KONULAR } from '../yardim/konular.js';
import { kilavuzBolumleri, pdfYazi } from '../yardim/kilavuz-pdf.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', String(e.message).split('\n')[0].slice(0, 300)); } };
const D = KONULAR.map(dizinle);
const ilk = (q, bolum = 'makine') => { const r = ara(q, D, { bolum }); return r.length ? r[0].k.id : null; };
const ilk3 = (q) => ara(q, D, { bolum: 'makine' }).slice(0, 3).map((x) => x.k.id);

t('Sadeleştirme: Türkçe harf katlama, dolgu kelimeleri, ek kırpma, eş anlam', () => {
  assert.equal(katla('İĞNE Çıkışı Şöyle'), 'igne cikisi soyle');
  assert.deepEqual(kelimeler('Kama kanalı nasıl açarım?'), kelimeler('kama kanal açarım'));
  assert.equal(kok(katla('kanalı')), 'kanal'); assert.equal(kok(katla('kanalın')), 'kanal'); assert.equal(kok(katla('delikleri')), 'delik');
  assert.deepEqual(kelimeler('slot'), kelimeler('kanal')); assert.deepEqual(kelimeler('vida'), kelimeler('cıvata'));
  assert.deepEqual(kelimeler('nasıl yapılır bana göster'), []);
});
t('Konu verisi eksiksiz: benzersiz kimlik, başlık, özet, en az iki adım, geçerli ilgili konular', () => {
  const ids = new Set();
  for (const k of KONULAR) {
    assert.ok(!ids.has(k.id), 'çift kimlik ' + k.id); ids.add(k.id);
    assert.ok(k.baslik && k.ozet && Array.isArray(k.adimlar) && k.adimlar.length >= 2, 'eksik konu ' + k.id);
    assert.ok(['makine', 'tekstil', 'ayakkabi', 'genel'].includes(k.bolum), 'bölüm ' + k.id);
  }
  for (const k of KONULAR) for (const i of k.ilgili || []) assert.ok(ids.has(i), k.id + ' → ' + i);
  assert.ok(KONULAR.length >= 50);
});
t('Kullanıcı cümleleri doğru konuyu ilk sıraya getirir', () => {
  const D2 = [
    ['mile kama kanalı nasıl açarım', 'm-kama-kanali'], ['slot açmak istiyorum', 'm-kanal'], ['M8 vida dişi açmak', 'm-delik-sihirbazi'],
    ['şase çizmek istiyorum', 'm-sase'], ['bu parça kaç kilo gelir', 'm-agirlik'], ['çizimimi nasıl kaydederim', 'm-proje-kaydet'],
    ['solidworks ile açmak için step', 'm-disa-aktar'], ['teknik resim pdf almak', 'm-teknik-resim'], ['parçanın maliyetini hesaplamak', 'm-maliyet'],
    ['kenarı yuvarlatmak', 'm-kenar'], ['kutunun içini boşaltmak', 'm-kabuk'], ['flanşa 6 delik eşit aralıkla', 'm-desen'],
    ['sac bükmek açınım', 'm-sac'], ['konuşarak çizmek', 'm-ses'], ['iki dişli kavraşsın', 'm-disli'], ['yanlış yaptım geri al', 'm-geri'],
    ['parçayı 90 derece çevirmek', 'm-dondur'], ['kaç boy profil almalıyım', 'm-kesim'], ['keskin iç köşe erozyon', 'm-usta'],
  ];
  D2.push(['servo motor seçimi', 'k-motor-sec'], ['kablo kesiti hesabı', 'k-elektrik'], ['plc programı yazmak', 'k-plc'], ['rulman kaç saat dayanır', 'k-rulman'],
    ['g kodu çıkarmak', 'c-cnc3'], ['torna programı', 'c-torna'], ['5 eksen işleme', 'c-cnc5'], ['çekme yayı hesabı', 'k-yay'], ['ce belgesi teknik dosya', 'k-ce'],
    ['konveyör motoru', 'k-konveyor'], ['cıvata sıkma torku', 'k-elemanlar']);
  for (const [q, id] of D2) assert.ok(ilk3(q).includes(id) && ilk(q) === id, `"${q}" → ${ilk3(q).join(', ')} (beklenen ${id})`);
});
t('Yazım hatası ve ekler: "kama kanalını", "kanl", "deilk" yine bulur; boş ve anlamsız sorgu', () => {
  assert.equal(ilk('kama kanalını mile açmak'), 'm-kama-kanali');
  assert.ok(ilk3('uzun delk açmak').includes('m-kanal'));
  assert.ok(ilk3('teknk resim').includes('m-teknik-resim'));
  assert.deepEqual(ara('', D), []); assert.deepEqual(ara('nasıl yapılır', D), []);
  assert.deepEqual(ara('zxqwv', D), []);
});

t('Tekstil ve ayakkabı: bulunduğun bölümün konusu öne gelir', () => {
  const il = (q, b) => ara(q, D, { bolum: b })[0].k.id;
  assert.equal(il('kalıp çıkarmak pens', 'tekstil'), 't-kalip'); assert.equal(il('pastal planı kaç metre kumaş', 'tekstil'), 't-pastal');
  assert.equal(il('triko örgü çizelgesi', 'tekstil'), 't-triko'); assert.equal(il('üretim föyü pdf', 'tekstil'), 't-foy');
  assert.equal(il('saya parçası dikiş payı', 'ayakkabi'), 'a-parca'); assert.equal(il('stampa çizmek', 'ayakkabi'), 'a-stampa');
  assert.equal(il('kalıp fotoğrafı yüklemek mat', 'ayakkabi'), 'a-kalip'); assert.equal(il('1:1 pdf yazdırmak', 'ayakkabi'), 'a-disa');
  assert.equal(il('numara serisi', 'ayakkabi'), 'a-numara');
});

t('PDF kılavuz: her konu bir bölümde, emojiler atılır, Türkçe harfler kalır', () => {
  const B = kilavuzBolumleri(KONULAR);
  assert.equal(B.length, 5);
  const say = B.reduce((n, b) => n + b.satirlar.filter((x) => x && x === x.toLocaleUpperCase('tr-TR') && !/^\s/.test(x)).length, 0);
  assert.equal(say, KONULAR.length);
  assert.equal(pdfYazi('🔎 Kanal → aç ✓ ğüşıöçİ'), 'Kanal -> aç tamam ğüşıöçİ');
  for (const b of B) for (const x of b.satirlar) assert.ok(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(x), 'emoji kaldı: ' + x);
});

if (fail) { console.log(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
