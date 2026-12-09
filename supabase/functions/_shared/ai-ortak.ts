// Bütün yapay zekâ fonksiyonlarının ortak kuralları: kim kullanabilir (ücretli / deneme / kapalı), günlük dolar bütçesi,
// her çağrının maliyet kaydı ve Anthropic bakiyesi biterse sahibine uyarı.
import { maliyet } from './maliyet.ts';

export const UCRETLI_MESAJ = 'Yapay zekâ özellikleri ücretli paketlerde ve deneme süresinde kullanılabilir. Deneme süren sona erdi; uygulamanın diğer bölümleri çalışmaya devam ediyor.';

const sayi = (v: string | undefined, d: number) => (v && Number.isFinite(+v) && +v > 0 ? +v : d);

// Çağrıdan önce. Dönüş: null = devam; değilse gönderilecek { status, body }.
// deno-lint-ignore no-explicit-any
export async function aiKapisi(admin: any, uid: string): Promise<{ status: number; body: Record<string, unknown> } | null> {
  const { data: erisim, error: ee } = await admin.rpc('ai_erisim', { p_uid: uid });
  if (ee) { console.error('erisim', ee.message); return { status: 500, body: { error: 'Sınır kontrolü yapılamadı' } }; }
  if (erisim === 'kapali' || !erisim) return { status: 403, body: { error: UCRETLI_MESAJ, kod: 'ucretli' } };
  const { data: butce, error: be } = await admin.rpc('ai_butce_kontrol', {
    p_uid: uid,
    p_kisi_usd: erisim === 'yonetici' ? 1e6 : sayi(Deno.env.get('AI_KISI_GUNLUK_USD'), 1.5),
    p_toplam_usd: sayi(Deno.env.get('AI_GUNLUK_USD'), 10),
  });
  if (be) { console.error('butce', be.message); return { status: 500, body: { error: 'Sınır kontrolü yapılamadı' } }; }
  if (butce === 'kisi') return { status: 429, body: { error: 'Bugünkü yapay zekâ kullanım hakkın doldu, yarın tekrar dene.' } };
  if (butce === 'toplam') return { status: 503, body: { error: 'Yapay zekâ bugün yoğunluk nedeniyle dinlenmede; yarın tekrar dene.' } };
  return null;
}

// Çağrıdan sonra: başarılıysa maliyeti yaz; bakiye bittiyse güvenlik nöbetçisine olay bırak (sahibine e-posta gider).
// deno-lint-ignore no-explicit-any
export async function aiSonrasi(admin: any, uid: string, tur: string, model: string, ok: boolean, out: any) {
  if (!ok) {
    if (/credit balance|billing|purchase credits/i.test(String(out?.error?.message || ''))) {
      const { error } = await admin.from('guvenlik_olaylari').insert({ tur: 'ai_bakiye_bitti', kim: 'sistem', detay: 'Anthropic bakiyesi bitti' });
      if (error) console.error('olay', error.message);
    }
    return;
  }
  const { error } = await admin.from('ai_maliyet').insert({ uid, tur, model, seviye: 'normal', ...maliyet(model, out?.usage) });
  if (error) console.error('maliyet', error.message);
}
