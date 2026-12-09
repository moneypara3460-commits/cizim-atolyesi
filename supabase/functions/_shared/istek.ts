// Sunucu fonksiyonları için ortak istek yardımcıları.

// İstek gövdesini en çok `max` bayt okuyup JSON'a çevirir. Content-Length başlığına güvenmez (parça parça gönderilen
// isteklerde başlık olmayabilir): akış okunurken sınır aşılınca okuma kesilir. Dönüş: { body } | { status }.
export async function jsonOku(req: Request, max: number): Promise<{ body?: any; status?: number }> {
  const bildirilen = Number(req.headers.get('content-length') || 0);
  if (bildirilen > max) return { status: 413 };
  if (!req.body) return { status: 400 };
  const reader = req.body.getReader();
  const parcalar: Uint8Array[] = [];
  let toplam = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    toplam += value.byteLength;
    if (toplam > max) { try { await reader.cancel(); } catch { /* yok say */ } return { status: 413 }; }
    parcalar.push(value);
  }
  const buf = new Uint8Array(toplam);
  let o = 0;
  for (const p of parcalar) { buf.set(p, o); o += p.byteLength; }
  try { return { body: JSON.parse(new TextDecoder().decode(buf)) }; } catch { return { status: 400 }; }
}

// Authorization: Bearer <oturum> başlığındaki kullanıcıyı Supabase'e sorarak doğrular. Dönüş: kullanıcı kimliği ya da null.
// deno-lint-ignore no-explicit-any
export async function kullanici(req: Request, admin: any): Promise<string | null> {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tok) return null;
  const { data, error } = await admin.auth.getUser(tok);
  return error || !data?.user?.id ? null : data.user.id;
}

// Gizli anahtar karşılaştırması (süre farkından anahtar tahmin edilmesin)
export function esitMi(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let fark = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) fark |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return fark === 0;
}

// Anthropic hatasını kullanıcının anlayacağı Türkçe cümleye çevirir (ham "400" yerine sebep).
// deno-lint-ignore no-explicit-any
export function aiHataMesaji(status: number, out: any): string {
  const tip = String(out?.error?.type || ''), msg = String(out?.error?.message || '').toLowerCase();
  let m: string;
  if (/credit balance|billing|purchase credits/.test(msg)) m = 'Yapay zekâ şu an kullanılamıyor (bakımda). Uygulamanın diğer bölümleri çalışıyor; biraz sonra tekrar dene.';
  else if (status === 429 || tip === 'rate_limit_error') m = 'Yapay zekâ şu an çok yoğun. 1–2 dakika sonra tekrar dene.';
  else if (status === 529 || tip === 'overloaded_error') m = 'Yapay zekâ şu an çok yoğun. 1–2 dakika sonra tekrar dene.';
  else if (status === 401 || status === 403 || tip === 'authentication_error' || tip === 'permission_error') m = 'Yapay zekâ hizmetine bağlanılamadı (sunucu anahtarı). Lütfen bize bildir.';
  else if (status === 404 || tip === 'not_found_error') m = 'Yapay zekâ modeli bulunamadı. Lütfen bize bildir.';
  else if (status === 413 || tip === 'request_too_large' || /image/.test(msg)) m = 'Fotoğraf yapay zekâya gönderilemedi (çok büyük ya da okunamıyor). Daha küçük ya da farklı bir fotoğraf dene.';
  else if (status >= 500) m = 'Yapay zekâ hizmetinde geçici bir sorun var. Biraz sonra tekrar dene.';
  else m = 'Yapay zekâ isteği kabul etmedi. Biraz sonra farklı bir fotoğrafla tekrar dene.';
  return m + ' (kod ' + status + ')';
}
