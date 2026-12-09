// Yapay zekâ çağrısının dolar karşılığı (bütün fonksiyonlar kullanır).
// Fiyatlar (USD / milyon token; giriş, önbelleğe yazma, önbellekten okuma, çıkış). Kaynak: Anthropic fiyat sayfası.
// Haiku 5.5: 100 bin tokenı aşan istekte üst fiyat.
export const FIYAT: Record<string, { g: number; y: number; o: number; c: number; buyuk?: { g: number; y: number; o: number; c: number } }> = {
  'claude-opus-5-5': { g: 4, y: 5, o: 0.2, c: 20 },
  'claude-sonnet-5-5': { g: 2, y: 2.5, o: 0.1, c: 10 },
  'claude-haiku-5-5': { g: 0.1, y: 0.125, o: 0.01, c: 0.5, buyuk: { g: 0.5, y: 0.625, o: 0.05, c: 2.5 } },
};
// usage: Anthropic yanıtındaki usage. Bilinmeyen model en pahalı (Opus) fiyatıyla hesaplanır (az gösterilmesin).
// deno-lint-ignore no-explicit-any
export function maliyet(model: string, usage: any) {
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);
  const giris = n(usage?.input_tokens), yazma = n(usage?.cache_creation_input_tokens), okuma = n(usage?.cache_read_input_tokens), cikis = n(usage?.output_tokens);
  const f0 = FIYAT[model] || FIYAT['claude-opus-5-5'];
  const f = f0.buyuk && giris + yazma + okuma > 100_000 ? f0.buyuk : f0;
  const usd = (giris * f.g + yazma * f.y + okuma * f.o + cikis * f.c) / 1e6;
  return { giris, yazma, okuma, cikis, usd: Math.round(usd * 1e6) / 1e6 };
}
