// AI Mühendis: Çizim Atölyesi'nin içindeki mühendislik ve kullanım asistanı.
// İstek: POST { mesajlar: [{ role, content }], parcaKimlikleri: [id…], bolum: 'makine' | 'tekstil' | 'ayakkabi' }  — konuşma istemcide tutulur (sunucu saklamaz).
// Yanıt: { ok, icerik: [metin | araç çağrısı], bitis: "end_turn" | "tool_use" | … }
// Araç çağrısı gelirse istemci aracı kendi cihazında çalıştırır (model tarayıcıdadır), sonucu konuşmaya ekleyip yeniden sorar.
// Gizli ayarlar: ANTHROPIC_API_KEY (zorunlu); isteğe bağlı MUHENDIS_MODEL (her soruyu bu modele zorlar),
// AI_GUNLUK_USD (herkesin günlük toplam yapay zekâ bütçesi, varsayılan 10), AI_KISI_GUNLUK_USD (kişi başı, varsayılan 1,5),
// AI_DENEME_GUNLUK_SORU (deneme süresinde günlük soru, varsayılan 10), AI_UCRETLI_GUNLUK_SORU (abonede, varsayılan 40),
// AI_YONETICI_UID (virgülle kullanıcı kimlikleri; sınırsız; ayrıca public.ai_yonetici tablosu). Abonelik ya da deneme
// süresi yoksa AI kapalıdır.
// Maliyet: soruya göre model (hızlı / normal / güçlü), önbellek, eski içeriğin kısaltılması; her çağrının token ve dolar
// karşılığı public.ai_maliyet'e yazılır. Yalnız giriş yapmış kullanıcı.
// Sınır (public.ai_take_user, tür "muhendis", her yapay zekâ çağrısı bir sayılır; bir soru araçlarla birkaç çağrı sürebilir):
// abone ve deneme günde 400 çağrı (hesap 24 saatten yeniyse 40), abone olmayanların ortak toplamı 6000 (kötüye kullanım
// koruması; asıl sınır ai_muhendis_hak'taki günlük soru sayısı ve ai_butce_kontrol'deki dolar bütçesidir).
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { jsonOku, kullanici, aiHataMesaji } from '../_shared/istek.ts';
import { aiSonrasi, butceAyir, butceBirak } from '../_shared/ai-ortak.ts';
import { SINIR, mesajlarTemizle, yanitTemizle, bolumOku, sistemFor, araclarFor, seviyeSec, eskiyiKisalt, onbellekli, soruBaslangici, MODEL } from '../_shared/muhendis.ts';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'Yalnız POST' });
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return json(503, { error: 'Yapay zekâ henüz açılmadı (anahtar ayarlanmadı).' });
  const uid = await kullanici(req, admin);
  if (!uid) return json(401, { error: 'AI Mühendis için önce Google ile giriş yap.' });
  const okunan = await jsonOku(req, SINIR.TOPLAM);
  if (okunan.status === 413) return json(413, { error: 'Mesaj çok büyük. Daha az fotoğraf ya da daha küçük PDF / video ekle, ya da yeni konuşma başlat.' });
  if (!okunan.body || typeof okunan.body !== 'object') return json(400, { error: 'Geçersiz istek' });
  const bolum = bolumOku(okunan.body.bolum);
  const { mesajlar, hata } = mesajlarTemizle(okunan.body.mesajlar, bolum);
  if (!mesajlar) return json(400, { error: 'Konuşma okunamadı (' + hata + '). Yeni konuşma başlatıp tekrar dene.' });

  // hak: yalnız ücretli abonelik ya da deneme süresi; günlük soru sınırı (araç turları soru sayılmaz)
  const sayi = (v: string | undefined, d: number) => (v && Number.isFinite(+v) && +v > 0 ? +v : d);
  const denemeSoru = sayi(Deno.env.get('AI_DENEME_GUNLUK_SORU'), 10), ucretliSoru = sayi(Deno.env.get('AI_UCRETLI_GUNLUK_SORU'), 40);
  const yonetici = (Deno.env.get('AI_YONETICI_UID') || '').split(',').map((x) => x.trim()).filter(Boolean).includes(uid);
  const yeniSoru = soruBaslangici(mesajlar) === mesajlar.length - 1;
  // cevap üretilemezse kullanıcının günlük soru hakkı geri verilir (başarısız istek haktan düşmez)
  const hakIade = async () => { if (!yeniSoru) return; const { error } = await admin.rpc('ai_muhendis_iade', { p_uid: uid }); if (error) console.error('iade', error.message); };
  const { data: hak, error: he } = await admin.rpc('ai_muhendis_hak', { p_uid: uid, p_yeni_soru: yeniSoru, p_deneme_soru: denemeSoru, p_ucretli_soru: ucretliSoru, p_sinirsiz: yonetici });
  if (he) { console.error(he); return json(500, { error: 'Sınır kontrolü yapılamadı' }); }
  if (!hak?.izin) {
    if (hak?.durum === 'kapali') return json(403, { error: 'AI Mühendis ücretli paketlerde ve deneme süresinde kullanılabilir. Deneme süren sona erdi; uygulamanın diğer bölümleri çalışmaya devam ediyor.', kod: 'ucretli' });
    if (hak?.durum === 'deneme') return json(429, { error: `Deneme süresinde günde ${denemeSoru} soru sorabilirsin; bugünkü hakkın doldu, yarın yenilenir.`, kod: 'deneme_sinir' });
    return json(429, { error: `Bugünkü AI Mühendis soru hakkın (${ucretliSoru}) doldu, yarın yenilenir.`, kod: 'sinir' });
  }

  const { data: allowed, error: le } = await admin.rpc('ai_take_user', { p_uid: uid, p_kind: 'muhendis', p_paid_limit: 400, p_trial_limit: 400, p_new_limit: 40, p_global: 6000 });
  if (le) { console.error(le); await hakIade(); return json(500, { error: 'Sınır kontrolü yapılamadı' }); }
  if (!allowed) { await hakIade(); return json(429, { error: 'Bugünkü AI Mühendis kullanım sınırına ulaşıldı, yarın tekrar dene.' }); }

  // günlük dolar bütçesi (kişi ve herkes): kredi bir kişinin ya da bir günün yüzünden bitmesin. Yer kilitle ayrılır:
  // aynı anda gelen istekler kontrolü birlikte geçip bütçeyi aşamaz (uçuştakiler sayılır)
  const butce = await butceAyir(admin, uid, 'muhendis', !!hak.sinirsiz);
  if (butce.red) {
    await hakIade();
    if (butce.red.status === 429) return json(429, { error: 'Bugünkü AI Mühendis kullanım hakkın doldu, yarın tekrar dene.' });
    if (butce.red.status === 503) return json(503, { error: 'Yapay zekâ bugün yoğunluk nedeniyle dinlenmede; yarın tekrar dene.' });
    return json(butce.red.status, butce.red.body);
  }

  // soruya göre model; bulunamazsa (ad değişmiş / hesapta yok) normal modele, o da yoksa uygulamanın genel modeline düşer
  const seviye = seviyeSec(mesajlar, bolum);
  const zorla = Deno.env.get('MUHENDIS_MODEL');
  const modeller = [...new Set([zorla || MODEL[seviye], MODEL.normal, Deno.env.get('AI_MODEL') || MODEL.normal])];
  const { system, messages } = onbellekli(sistemFor(bolum), eskiyiKisalt(mesajlar));
  // deno-lint-ignore no-explicit-any
  let r: Response | null = null, out: any = {}, kullanilan = '';
  for (const model of modeller) {
    try {
      r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model, max_tokens: 4000, system, tools: araclarFor(bolum), messages }),
        signal: AbortSignal.timeout(140_000),
      });
    } catch (e) { console.error('ag', String(e).slice(0, 120)); await butceBirak(admin, butce.id); await hakIade(); return json(504, { error: 'Yapay zekâ çok uzun sürdü ya da ulaşılamadı. Tekrar dene.' }); }
    out = await r.json().catch(() => ({}));
    kullanilan = model;
    if (r.status === 404 || out?.error?.type === 'not_found_error') { console.error('model yok', model); continue; }
    break;
  }
  if (!r || !r.ok) {
    console.error('anthropic', r?.status, out?.error?.type, String(out?.error?.message || '').slice(0, 200));
    await aiSonrasi(admin, uid, 'muhendis', kullanilan, false, out, butce.id);   // ayrılan yer bırakılır; bakiye bittiyse olay
    await hakIade();
    return json(502, { error: aiHataMesaji(r?.status || 502, out) });
  }
  await aiSonrasi(admin, uid, 'muhendis', kullanilan, true, out, butce.id, seviye);   // ayrılan satır gerçek maliyetle güncellenir
  const icerik = yanitTemizle(out.content, okunan.body.parcaKimlikleri, bolum);
  // araç sonucundan sonra boş yanıt: yapay zekâ söyleyeceğini önceki turda söyledi (ör. son araç "parçayı göster" düğmesiydi); hata değil
  const sonMesaj = mesajlar[mesajlar.length - 1];
  const aracSonrasi = !!sonMesaj && sonMesaj.role === 'user' && Array.isArray(sonMesaj.content) && sonMesaj.content.some((b: { type?: string }) => b && b.type === 'tool_result');
  if (!icerik.length && !aracSonrasi) { await hakIade(); return json(502, { error: 'Yapay zekâ boş yanıt verdi. Tekrar dene.' }); }
  return json(200, { ok: true, icerik, bitis: String(out.stop_reason || '') });
});
