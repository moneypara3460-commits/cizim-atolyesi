// MOTION LINK — mühendislik olay yolu. Uygulamanın hesap motorları (çarpışma, üretilebilirlik, CAM, tolerans, mekatronik,
// proje kaydı, AI Mühendis) sonuç bulunca buraya tek satırla bildirir. Motion Link kapalıysa ya da saat bağlı değilse
// hiçbir şey olmaz: bildiren kodun davranışı değişmez, hata fırlatılmaz.
export const OLAY_ADI = 'cizim:muhendislik';
const sonOlaylar = [];

export function muhendislikOlayi(tur, veri = {}) {
  try {
    const o = { tur: String(tur), veri: veri && typeof veri === 'object' ? veri : {}, zaman: Date.now() };
    sonOlaylar.push(o); if (sonOlaylar.length > 50) sonOlaylar.shift();
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function')
      window.dispatchEvent(new CustomEvent(OLAY_ADI, { detail: o }));
  } catch (e) { /* bildirim, asıl işi asla bozmaz */ }
}
export function olayDinle(fn) {
  if (typeof window === 'undefined') return () => {};
  const h = (e) => { try { fn(e.detail); } catch (x) { /* */ } };
  window.addEventListener(OLAY_ADI, h);
  return () => window.removeEventListener(OLAY_ADI, h);
}
export const sonMuhendislikOlaylari = () => sonOlaylar.slice();
