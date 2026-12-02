// Fotoğraftan parça tanıma: istek metni ve yanıt temizleyici (foto-model, foto-model-multiview ortak).
import { PARCA_IDLER, PARCA_LISTESI } from './parca-listesi.ts';

export const KIMLIK_ISTEGI = `ALSO IDENTIFY what this part is, like an experienced machine-shop foreman. Pick the best matching family id from this catalogue (id: Turkish name [common standards]):
${PARCA_LISTESI}
Add to the JSON a field "identity": {"family": catalogue id, "name": precise Turkish name of the part, "designation": the standard designation if you can read or recognise it (e.g. "DIN 471 25x1,2", "6204-2RS", "ISO 4762 M8x30", "SPA 2 kanallı Ø125", "m2 z30 düz dişli") else "", "standard": the most likely standard (e.g. "DIN 471") or "", "confidence": "high"|"medium"|"low", "params": main dimensions in mm as {"key": number} (max 10 keys, e.g. {"d":25,"D":52,"B":15} or {"z":30,"da":64}), "alternatives": up to 3 other catalogue ids it could be, "why": short Turkish reason that names the visual clues (max 200 chars), "buy": true if it is a standard purchased item (bearing, circlip, bolt, seal, belt…) rather than a part to manufacture}.
Use family "diger" only if nothing fits. Read any visible markings (bearing numbers, DIN / ISO stamps, sizes) and use them.`;

const N = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(5000, v)) : null);
const T = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[<>]/g, '').slice(0, n) : '');

// deno-lint-ignore no-explicit-any
export function kimlikTemizle(k: any) {
  if (!k || typeof k !== 'object') return null;
  const family = typeof k.family === 'string' && PARCA_IDLER.includes(k.family) ? k.family : 'diger';
  const params: Record<string, number> = {};
  if (k.params && typeof k.params === 'object') {
    for (const [key, v] of Object.entries(k.params).slice(0, 10)) { const x = N(v); if (/^[A-Za-z0-9_]{1,16}$/.test(key) && x !== null) params[key] = x; }
  }
  const alternatives = (Array.isArray(k.alternatives) ? k.alternatives : []).filter((a: unknown) => typeof a === 'string' && PARCA_IDLER.includes(a) && a !== family).slice(0, 3);
  return {
    family, name: T(k.name, 80), designation: T(k.designation, 80), standard: T(k.standard, 60),
    confidence: ['high', 'medium', 'low'].includes(k.confidence) ? k.confidence : 'low',
    params, alternatives, why: T(k.why, 220), buy: k.buy === true,
  };
}
