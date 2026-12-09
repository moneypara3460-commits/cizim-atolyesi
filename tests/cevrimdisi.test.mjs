// Çalıştır: node tests/cevrimdisi.test.mjs
// İnternetsiz yardım (muhendis/cevrimdisi.js): sorunun niyeti, araç sonuçlarının Türkçe özeti (uydurma yok),
// izin kapalı / hata durumları, rehber cevabı ve hangi hatada yerel cevap verildiği.
import assert from 'node:assert/strict';
import { niyetler, yerelCevap, yerelNeden, BICIM, rehberMetni, NEDEN_BASLIK } from '../muhendis/cevrimdisi.js';

const tests = [];
const t = (n, f) => tests.push([n, f]);
const TUM = ['rehber_ara', 'agirlik_hesapla', 'montaj_kontrol', 'uretilebilirlik', 'parca_dayanim'];

t('Niyet: ustanın basit cümleleri doğru telefondaki hesaba gider; araç yoksa (tekstil) yalnız rehber', () => {
  assert.deepEqual(niyetler('Modelin ağırlığı ne kadar?', TUM), ['agirlik_hesapla']);
  assert.deepEqual(niyetler('bu kaç kilo gelir', TUM), ['agirlik_hesapla']);
  assert.deepEqual(niyetler('Bu parça 100 kg taşır mı?', TUM), ['parca_dayanim']);
  assert.deepEqual(niyetler('Bu modelde çakışan parça var mı?', TUM), ['montaj_kontrol']);
  assert.deepEqual(niyetler('üretilebilir mi bir kontrol et', TUM), ['uretilebilirlik']);
  assert.deepEqual(niyetler('Bu parça üretilebilir mi, ağırlığı ne kadar?', TUM), ['agirlik_hesapla', 'uretilebilirlik']);
  assert.deepEqual(niyetler('Sac açınımı nasıl alınır?', TUM), []);
  assert.deepEqual(niyetler('Modelin ağırlığı ne kadar?', ['rehber_ara', 'ekran_durumu']), [], 'tekstil / ayakkabıda hesap aracı yok');
});

t('Biçim: araçların gerçek sayıları yazılır; izin kapalıysa ve hata varsa açık cümle', () => {
  const a = BICIM.agirlik_hesapla({ toplam_kg: 12.345, hacim_cm3: 1572.6, tahmini: false, malzemeye_gore: [{ malzeme: 'Çelik', kg: 10 }, { malzeme: 'Alüminyum', kg: 2.345 }], parcalar: [{ ad: 'Gövde', kg: 10 }, { ad: 'Kapak', kg: 2.345 }], notlar: [] });
  assert.match(a, /Toplam: 12,35 kg/); assert.match(a, /Çelik: 10 kg/); assert.match(a, /Gövde: 10 kg/);
  assert.match(BICIM.agirlik_hesapla({ izin: false }), /Projemi görmez/);
  assert.match(BICIM.montaj_kontrol({ hata: 'Model yok' }), /yapılamadı: Model yok/);
  const u = BICIM.uretilebilirlik({ toplam: 3, bulgular: [{ onem: 'öneri', baslik: 'Pah', aciklama: 'Kenar keskin' }, { onem: 'kritik', baslik: 'Takım giremez', aciklama: 'Cep dar', cozum: 'Yarıçap 3 mm' }, { onem: 'uyarı', baslik: 'İnce et' }] });
  assert.match(u, /3 bulgu\*\* \(1 kritik, 1 uyarı, 1 öneri\)/);
  assert.ok(u.indexOf('Takım giremez') < u.indexOf('İnce et') && u.indexOf('İnce et') < u.indexOf('Pah'), 'önem sırası');
  assert.match(u, /→ Yarıçap 3 mm/);
  const m = BICIM.montaj_kontrol({ sorunlar: [], takilamayan: 0, cevap_bekleyen_soru: 2 });
  assert.match(m, /sorun bulmadı/); assert.match(m, /2 bağlantı sorusu/);
  const d = BICIM.parca_dayanim({ parca: 'Mil', malzeme: { ad: 'C45', akma_MPa: 430, E_GPa: 210 }, uyarilar: [] });
  assert.match(d, /Mil\*\* · C45 · akma 430 MPa · E 210 GPa/); assert.match(d, /Dayanım\*\* sekmesine yükü/);
});

t('Rehber cevabı: ilk konu adımlarıyla, diğerleri başlıkla; sonuç yoksa boş', () => {
  const r = rehberMetni({ sonuc: [{ baslik: 'Sac açınımı', ozet: 'Düz hâli', adimlar: ['Sacı seç', 'Tür → Açınım'], ipucu: 'K faktörü' }, { baslik: 'Abkant', ozet: 'Büküm sırası' }] });
  assert.match(r, /\*\*Sac açınımı\*\*: Düz hâli/); assert.match(r, /1\. Sacı seç\n2\. Tür → Açınım/); assert.match(r, /İpucu: K faktörü/); assert.match(r, /- \*\*Abkant\*\*/);
  assert.equal(rehberMetni({ sonuc: [] }), ''); assert.equal(rehberMetni(null), '');
});

t('Yerel cevap: araç çalışır (girdi boş nesne), hesap yoksa rehber, hiçbiri yoksa dürüst cümle; araç hatası çökertmez', async () => {
  const cagri = [];
  const araclar = {
    adlar: TUM,
    async calistir(ad, g) {
      cagri.push([ad, g]);
      if (ad === 'agirlik_hesapla') return { toplam_kg: 5, hacim_cm3: 640, malzemeye_gore: [], parcalar: [], notlar: [] };
      if (ad === 'uretilebilirlik') throw new Error('çözücü düştü');
      if (ad === 'rehber_ara') return g.sorgu.includes('sac') ? { sonuc: [{ baslik: 'Sac açınımı', ozet: 'x', adimlar: ['a'] }] } : { sonuc: [] };
      return {};
    },
  };
  const c1 = await yerelCevap('ağırlığı ne kadar, üretilebilir mi', araclar);
  assert.match(c1, /Toplam: 5 kg/); assert.match(c1, /yapılamadı: çözücü düştü/);
  assert.deepEqual(cagri.map(([a]) => a), ['agirlik_hesapla', 'uretilebilirlik'], 'hesap varken rehbere gidilmez');
  assert.match(await yerelCevap('sac açınımı nasıl', araclar), /Rehberden/);
  assert.match(await yerelCevap('merhaba nasılsın', araclar), /hazır bir cevap bulamadım/);
});

t('Hangi hatada yerel cevap: internet, giriş, ücretli, günlük hak, kredi bitti / bütçe; diğerlerinde hayır', () => {
  assert.equal(yerelNeden({ ag: true }), 'internet');
  assert.equal(yerelNeden({ giris: true }), 'giris');
  assert.equal(yerelNeden({ status: 403, kod: 'ucretli' }), 'ucretli');
  assert.equal(yerelNeden({ status: 403 }), null, 'sunucu anahtarı hatası yerel cevaba dönmez');
  assert.equal(yerelNeden({ status: 429 }), 'sinir');
  assert.equal(yerelNeden({ status: 502, message: 'Yapay zekâ şu an kullanılamıyor (bakımda).' }), 'kapali');
  assert.equal(yerelNeden({ status: 503, message: 'Yapay zekâ bugün yoğunluk nedeniyle dinlenmede; yarın tekrar dene.' }), 'kapali');
  assert.equal(yerelNeden({ status: 502, message: 'Yapay zekâ boş yanıt verdi.' }), null);
  assert.equal(yerelNeden(null), null);
  for (const k of ['internet', 'giris', 'ucretli', 'sinir', 'kapali']) assert.ok(NEDEN_BASLIK[k], k);
  assert.match(NEDEN_BASLIK.internet, /internet gelince/);
});

t('Sunucunun kredi ve bütçe mesajları yerel cevabı tetikleyen kalıba uyar', async () => {
  const fs = await import('node:fs');
  const ist = fs.readFileSync(new URL('../supabase/functions/_shared/istek.ts', import.meta.url), 'utf8');
  const ort = fs.readFileSync(new URL('../supabase/functions/_shared/ai-ortak.ts', import.meta.url), 'utf8');
  const muh = fs.readFileSync(new URL('../supabase/functions/ai-muhendis/index.ts', import.meta.url), 'utf8');
  assert.match(ist, /şu an kullanılamıyor \(bakımda\)/);
  assert.match(ort, /dinlenmede/); assert.match(muh, /dinlenmede/);
  assert.match(muh, /kod: 'ucretli'/);
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
console.log(`\n${tests.length - fail}/${tests.length} geçti`);
process.exit(fail ? 1 : 0);
