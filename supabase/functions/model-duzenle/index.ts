// Yazıyla model düzenleme: kullanıcının Türkçe komutu ("üstüne kapak ekle", "ortasına Ø8 delik aç") ve modelin
// parça özetiyle yapay zekâdan değişiklik listesi ister. Model uygulamada değiştirilir (scan/ai-duzenle.js), geri alınabilir.
// İstek: POST { komut: "…", parcalar: [{ id, name, type, op, w, h, l, d, x, y, z, rx, ry, rz, box: [[min],[max]] }] }
// Yanıt: { ok, result: { notes, ops: [{ action: add|set|move|delete, … }] } }
// Gizli ayarlar: ANTHROPIC_API_KEY (zorunlu), AI_MODEL (isteğe bağlı). Yalnız giriş yapmış kullanıcı.
// Sınır (public.ai_take_user, tür "duzen"): abone günde 40; abone olmayan günde 15 (hesap 24 saatten yeniyse 5); ortak toplam 300.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { jsonOku, kullanici, aiHataMesaji } from '../_shared/istek.ts';
import { aiKapisi, aiSonrasi, butceBirak } from '../_shared/ai-ortak.ts';
import { duzenIstegi, duzenTemizle, ozetTemizle } from '../_shared/duzen.ts';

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
  if (!uid) return json(401, { error: 'Yapay zekâ için önce Google ile giriş yap.' });
  const okunan = await jsonOku(req, 400_000);
  if (okunan.status === 413) return json(413, { error: 'Model çok büyük (en çok 200 parça).' });
  if (!okunan.body || typeof okunan.body !== 'object') return json(400, { error: 'Geçersiz istek' });
  const body: { komut?: unknown; parcalar?: unknown } = okunan.body;
  const komut = typeof body.komut === 'string' ? body.komut.replace(/[<>"\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 300) : '';
  if (komut.length < 3) return json(400, { error: 'Ne yapılacağını yaz (ör. "üstüne kapak ekle").' });
  const ozet = ozetTemizle(body.parcalar);
  if (!ozet.length) return json(400, { error: 'Önce bir parça ekle.' });

  const kapi = await aiKapisi(admin, uid, 'duzen');   // erişim + bütçeden yer ayırma (yarışsız)

  if (kapi.red) return json(kapi.red.status, kapi.red.body);

  const { data: allowed, error: le } = await admin.rpc('ai_take_user', { p_uid: uid, p_kind: 'duzen', p_paid_limit: 40, p_trial_limit: 15, p_new_limit: 5, p_global: 300 });
  if (le) { console.error(le); await butceBirak(admin, kapi.id); return json(500, { error: 'Sınır kontrolü yapılamadı' }); }
  if (!allowed) { await butceBirak(admin, kapi.id); return json(429, { error: 'Bugünkü yazıyla düzenleme sınırına ulaşıldı, yarın tekrar dene.' }); }

  let r: Response;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: Deno.env.get('AI_MODEL') || 'claude-sonnet-5-5', max_tokens: 4000,
        messages: [{ role: 'user', content: duzenIstegi(komut, ozet) }],
      }),
    });
  } catch (e) { console.error(e); await butceBirak(admin, kapi.id); return json(502, { error: 'Yapay zekâ servisine ulaşılamadı' }); }
  const out = await r.json().catch(() => ({}));
  await aiSonrasi(admin, uid, 'duzen', Deno.env.get('AI_MODEL') || 'claude-sonnet-5-5', r.ok, out, kapi.id);
  if (!r.ok) { console.error('anthropic', r.status, out?.error?.type); return json(502, { error: aiHataMesaji(r.status, out) }); }
  const text = (out.content || []).filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('');
  const j = /\{[\s\S]*\}/.exec(text);
  if (!j) return json(502, { error: 'Yapay zekâ yanıtı anlaşılamadı' });
  let p: Record<string, unknown>;
  try { p = JSON.parse(j[0]); } catch { return json(502, { error: 'Yapay zekâ yanıtı anlaşılamadı' }); }
  return json(200, { ok: true, result: duzenTemizle(p, new Set(ozet.map((q) => q.id as number))) });
});
