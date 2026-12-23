// Bütün yapay zekâ fonksiyonlarının ortak kuralları: kim kullanabilir (ücretli / deneme / kapalı), günlük dolar bütçesi,
// her çağrının maliyet kaydı ve Anthropic bakiyesi biterse sahibine uyarı.
import { maliyet } from './maliyet.ts';

export const UCRETLI_MESAJ = 'Yapay zekâ özellikleri ücretli paketlerde ve deneme süresinde kullanılabilir. Deneme süren sona erdi; uygulamanın diğer bölümleri çalışmaya devam ediyor.';

const sayi = (v: string | undefined, d: number) => (v && Number.isFinite(+v) && +v > 0 ? +v : d);

// Bir çağrının bütçede ayrılan tahmini maliyeti (USD). Gerçek maliyet çağrı bitince yazılır; tahmin yalnız aynı anda
// uçuşta olan istekleri saymak içindir (yarış: N istek birlikte kontrolü geçip bütçeyi N kat aşamasın).
export const TAHMIN_USD: Record<string, number> = { muhendis: 0.08, foto: 0.05, foto_cok: 0.08, ayk_model: 0.05, ayk_parca: 0.05, duzen: 0.04 };

type Red = { status: number; body: Record<string, unknown> };
const BUTCE_RED: Record<string, Red> = {
  kisi: { status: 429, body: { error: 'Bugünkü yapay zekâ kullanım hakkın doldu, yarın tekrar dene.' } },
  toplam: { status: 503, body: { error: 'Yapay zekâ bugün yoğunluk nedeniyle dinlenmede; yarın tekrar dene.' } },
};

// Günlük dolar bütçesinden yer ayırır (kilitli kontrol + ayrılmış satır). Dönüş: { red } ya da { id } (id null: eski yol).
// Veritabanında ai_butce_ayir henüz yoksa (fonksiyon migration'dan önce dağıtıldıysa) eski kontrolle devam eder.
// deno-lint-ignore no-explicit-any
export async function butceAyir(admin: any, uid: string, tur: string, kisiSinirsiz: boolean): Promise<{ red?: Red; id?: number | null }> {
  const p_toplam_usd = sayi(Deno.env.get('AI_GUNLUK_USD'), 10);
  // Kişi sınırı toplamın yarısını geçemez: tek hesap günlük bütçenin tamamını bitirip herkesin yapay zekâsını kapatamasın
  const p_kisi_usd = kisiSinirsiz ? 1e6 : Math.min(sayi(Deno.env.get('AI_KISI_GUNLUK_USD'), 1.5), p_toplam_usd * 0.5);
  const { data, error } = await admin.rpc('ai_butce_ayir', { p_uid: uid, p_kisi_usd, p_toplam_usd, p_tahmin_usd: sayi(Deno.env.get('AI_TAHMIN_USD'), TAHMIN_USD[tur] || 0.05), p_tur: tur });
  if (error && /ai_butce_ayir|PGRST202|42883/.test(String(error.code || '') + ' ' + String(error.message || ''))) {
    const { data: butce, error: be } = await admin.rpc('ai_butce_kontrol', { p_uid: uid, p_kisi_usd, p_toplam_usd });
    if (be) { console.error('butce', be.message); return { red: { status: 500, body: { error: 'Sınır kontrolü yapılamadı' } } }; }
    return BUTCE_RED[butce] ? { red: BUTCE_RED[butce] } : { id: null };
  }
  if (error || !data) { console.error('butce', error?.message); return { red: { status: 500, body: { error: 'Sınır kontrolü yapılamadı' } } }; }
  if (data.durum !== 'tamam') return { red: BUTCE_RED[data.durum] || { status: 500, body: { error: 'Sınır kontrolü yapılamadı' } } };
  return { id: Number(data.id) };
}
// Ayrılan yer çağrı yapılmadan bırakılır (sayı sınırı doldu, ağ hatası…)
// deno-lint-ignore no-explicit-any
export async function butceBirak(admin: any, id: number | null | undefined) {
  if (id == null) return;
  const { error } = await admin.rpc('ai_butce_kapat', { p_id: id, p_ok: false, p_model: null, p_seviye: null, p_giris: 0, p_yazma: 0, p_okuma: 0, p_cikis: 0, p_usd: 0 });
  if (error) console.error('butce birak', error.message);
}

// Çağrıdan önce: erişim (ücretli / deneme / kapalı) ve bütçe. Dönüş: { red } ya da { id } (ayrılan bütçe satırı).
// deno-lint-ignore no-explicit-any
export async function aiKapisi(admin: any, uid: string, tur: string): Promise<{ red?: Red; id?: number | null }> {
  const { data: erisim, error: ee } = await admin.rpc('ai_erisim', { p_uid: uid });
  if (ee) { console.error('erisim', ee.message); return { red: { status: 500, body: { error: 'Sınır kontrolü yapılamadı' } } }; }
  if (erisim === 'kapali' || !erisim) return { red: { status: 403, body: { error: UCRETLI_MESAJ, kod: 'ucretli' } } };
  return butceAyir(admin, uid, tur, erisim === 'yonetici');
}

// Çağrıdan sonra: başarılıysa maliyeti yaz (ayrılmış satır gerçek maliyetle güncellenir; başarısızsa bırakılır);
// bakiye bittiyse güvenlik nöbetçisine olay bırak (sahibine e-posta gider).
// deno-lint-ignore no-explicit-any
export async function aiSonrasi(admin: any, uid: string, tur: string, model: string, ok: boolean, out: any, id: number | null = null, seviye = 'normal') {
  if (!ok) {
    await butceBirak(admin, id);
    if (/credit balance|billing|purchase credits/i.test(String(out?.error?.message || ''))) {
      const { error } = await admin.from('guvenlik_olaylari').insert({ tur: 'ai_bakiye_bitti', kim: 'sistem', detay: 'Anthropic bakiyesi bitti' });
      if (error) console.error('olay', error.message);
    }
    return;
  }
  const m = maliyet(model, out?.usage);
  if (id != null) {
    const { error } = await admin.rpc('ai_butce_kapat', { p_id: id, p_ok: true, p_model: model, p_seviye: seviye, p_giris: m.giris, p_yazma: m.yazma, p_okuma: m.okuma, p_cikis: m.cikis, p_usd: m.usd });
    if (error) console.error('maliyet', error.message);
    return;
  }
  const { error } = await admin.from('ai_maliyet').insert({ uid, tur, model, seviye, ...m });
  if (error) console.error('maliyet', error.message);
}
