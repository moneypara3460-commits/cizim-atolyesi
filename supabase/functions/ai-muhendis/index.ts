// AI Mühendis: Çizim Atölyesi'nin içindeki mühendislik ve kullanım asistanı.
// İstek: POST { mesajlar: [{ role, content }], parcaKimlikleri: [id…], bolum: 'makine' | 'tekstil' | 'ayakkabi' }  — konuşma istemcide tutulur (sunucu saklamaz).
// Yanıt: { ok, icerik: [metin | araç çağrısı], bitis: "end_turn" | "tool_use" | … }
// Araç çağrısı gelirse istemci aracı kendi cihazında çalıştırır (model tarayıcıdadır), sonucu konuşmaya ekleyip yeniden sorar.
// Gizli ayarlar: ANTHROPIC_API_KEY (zorunlu), MUHENDIS_MODEL (isteğe bağlı). Yalnız giriş yapmış kullanıcı.
// Sınır (public.ai_take_user, tür "muhendis", her yapay zekâ çağrısı bir sayılır; bir soru araçlarla birkaç çağrı sürebilir):
// abone günde 400, abone olmayan günde 120 (hesap 24 saatten yeniyse 40), abone olmayanların ortak toplamı 6000.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { jsonOku, kullanici, aiHataMesaji } from '../_shared/istek.ts';
import { SINIR, mesajlarTemizle, yanitTemizle, bolumOku, sistemFor, araclarFor } from '../_shared/muhendis.ts';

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

  // en iyi model; bulunamazsa (ad değişmiş / hesapta yok) uygulamanın genel modeline düşer
  const modeller = [...new Set([Deno.env.get('MUHENDIS_MODEL') || 'claude-opus-5-5', Deno.env.get('AI_MODEL') || 'claude-sonnet-5-5'])];
  // deno-lint-ignore no-explicit-any
  let r: Response | null = null, out: any = {};
  for (const model of modeller) {
    try {
      r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model, max_tokens: 8000, system: sistemFor(bolum), tools: araclarFor(bolum), messages: mesajlar }),
        signal: AbortSignal.timeout(140_000),
      });
    } catch (e) { console.error('ag', String(e).slice(0, 120)); return json(504, { error: 'Yapay zekâ çok uzun sürdü ya da ulaşılamadı. Tekrar dene.' }); }
    out = await r.json().catch(() => ({}));
    if (r.status === 404 || out?.error?.type === 'not_found_error') { console.error('model yok', model); continue; }
    break;
  }
  if (!r || !r.ok) { console.error('anthropic', r?.status, out?.error?.type, String(out?.error?.message || '').slice(0, 200)); return json(502, { error: aiHataMesaji(r?.status || 502, out) }); }
  const icerik = yanitTemizle(out.content, okunan.body.parcaKimlikleri, bolum);
  if (!icerik.length) return json(502, { error: 'Yapay zekâ boş yanıt verdi. Tekrar dene.' });
  return json(200, { ok: true, icerik, bitis: String(out.stop_reason || '') });
});
