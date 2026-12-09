// AI Mühendis: Çizim Atölyesi'nin içindeki mühendislik ve kullanım asistanı.
// İstek: POST { mesajlar: [{ role, content }], parcaKimlikleri: [id…], bolum: 'makine' | 'tekstil' | 'ayakkabi' }  — konuşma istemcide tutulur (sunucu saklamaz).
// Yanıt: { ok, icerik: [metin | araç çağrısı], bitis: "end_turn" | "tool_use" | … }
// Araç çağrısı gelirse istemci aracı kendi cihazında çalıştırır (model tarayıcıdadır), sonucu konuşmaya ekleyip yeniden sorar.
// Gizli ayarlar: ANTHROPIC_API_KEY (zorunlu); isteğe bağlı MUHENDIS_MODEL (her soruyu bu modele zorlar),
// AI_GUNLUK_USD (herkesin günlük toplam yapay zekâ bütçesi, varsayılan 10), AI_KISI_GUNLUK_USD (kişi başı, varsayılan 1,5).
// Maliyet: soruya göre model (hızlı / normal / güçlü), önbellek, eski içeriğin kısaltılması; her çağrının token ve dolar
// karşılığı public.ai_maliyet'e yazılır. Yalnız giriş yapmış kullanıcı.
// Sınır (public.ai_take_user, tür "muhendis", her yapay zekâ çağrısı bir sayılır; bir soru araçlarla birkaç çağrı sürebilir):
// abone günde 400, abone olmayan günde 120 (hesap 24 saatten yeniyse 40), abone olmayanların ortak toplamı 6000.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { jsonOku, kullanici, aiHataMesaji } from '../_shared/istek.ts';
import { SINIR, mesajlarTemizle, yanitTemizle, bolumOku, sistemFor, araclarFor, seviyeSec, eskiyiKisalt, onbellekli, maliyet, MODEL } from '../_shared/muhendis.ts';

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

  const { data: allowed, error: le } = await admin.rpc('ai_take_user', { p_uid: uid, p_kind: 'muhendis', p_paid_limit: 400, p_trial_limit: 120, p_new_limit: 40, p_global: 6000 });
  if (le) { console.error(le); return json(500, { error: 'Sınır kontrolü yapılamadı' }); }
  if (!allowed) return json(429, { error: 'Bugünkü AI Mühendis kullanım sınırına ulaşıldı, yarın tekrar dene.' });

  // günlük dolar bütçesi (kişi ve herkes): kredi bir kişinin ya da bir günün yüzünden bitmesin
  const sayi = (v: string | undefined, d: number) => (v && Number.isFinite(+v) && +v > 0 ? +v : d);
  const { data: butce, error: be } = await admin.rpc('ai_butce_kontrol', { p_uid: uid, p_kisi_usd: sayi(Deno.env.get('AI_KISI_GUNLUK_USD'), 1.5), p_toplam_usd: sayi(Deno.env.get('AI_GUNLUK_USD'), 10) });
  if (be) { console.error(be); return json(500, { error: 'Sınır kontrolü yapılamadı' }); }
  if (butce === 'kisi') return json(429, { error: 'Bugünkü AI Mühendis kullanım hakkın doldu, yarın tekrar dene.' });
  if (butce === 'toplam') return json(503, { error: 'Yapay zekâ bugün yoğunluk nedeniyle dinlenmede; yarın tekrar dene.' });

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
    } catch (e) { console.error('ag', String(e).slice(0, 120)); return json(504, { error: 'Yapay zekâ çok uzun sürdü ya da ulaşılamadı. Tekrar dene.' }); }
    out = await r.json().catch(() => ({}));
    kullanilan = model;
    if (r.status === 404 || out?.error?.type === 'not_found_error') { console.error('model yok', model); continue; }
    break;
  }
  if (!r || !r.ok) {
    console.error('anthropic', r?.status, out?.error?.type, String(out?.error?.message || '').slice(0, 200));
    if (/credit balance|billing|purchase credits/i.test(String(out?.error?.message || ''))) {
      const { error: ge } = await admin.from('guvenlik_olaylari').insert({ tur: 'ai_bakiye_bitti', kim: 'sistem', detay: 'Anthropic bakiyesi bitti' });
      if (ge) console.error('olay', ge.message);
    }
    return json(502, { error: aiHataMesaji(r?.status || 502, out) });
  }
  const m = maliyet(kullanilan, out.usage);
  const { error: me } = await admin.from('ai_maliyet').insert({ uid, tur: 'muhendis', model: kullanilan, seviye, ...m });
  if (me) console.error('maliyet', me.message);
  const icerik = yanitTemizle(out.content, okunan.body.parcaKimlikleri, bolum);
  if (!icerik.length) return json(502, { error: 'Yapay zekâ boş yanıt verdi. Tekrar dene.' });
  return json(200, { ok: true, icerik, bitis: String(out.stop_reason || '') });
});
