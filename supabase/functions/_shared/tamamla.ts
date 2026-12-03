// Kırık / eksik parça tamamlama ve ölçü isteği (foto-model, foto-model-multiview ortak).
// Yapay zekâ parçanın SAĞLAM hâlini modeller, hasarı tarif eder ve kumpasla ölçülecek 2–6 kritik ölçüyü sıralar;
// uygulama bu ölçülerle modeli oturtur (scan/olcu-oturt.js). Yanıt güvenilmez girdidir: burada temizlenir.

export const OLCU_ALANLARI = ['d', 'd2', 'di', 'h', 'w', 'l', 'teeth'];

export const TAMAMLA_ISTEGI = (kirik: boolean) => `${kirik ? 'THE USER SAYS THIS PART IS BROKEN, WORN OR INCOMPLETE. ' : ''}If any region is broken, chipped, worn, cracked or missing, model the ORIGINAL INTACT part, not the damaged one: reconstruct the missing geometry from the intact regions using the part's symmetry and engineering logic (a gear keeps ALL its teeth over 360°, count the intact teeth and the tooth pitch to get the full count; a flange with one broken lug gets all lugs; a broken shaft end gets the same step / chamfer as the intact side; a mirror-symmetric bracket copies its intact half). Never model the fracture surface.
Also list the 2-6 MOST CRITICAL dimensions the user should measure with a caliper so the model can be fitted exactly: overall size first, then fits (bores, shaft seats, hole diameters, thickness, tooth count for gears). Each item refers to one primitive in "parts" by its 0-based index and one of its fields (${OLCU_ALANLARI.join(', ')}). Describe in Turkish exactly where to put the caliper (e.g. "Dış çap: sağlam iki dişin tepesinden", "Göbek deliği çapı", "Flanş kalınlığı").
Add to the JSON a field "repair": {"damaged": true|false, "damage": "Turkish description of what is broken / worn / missing, or empty", "completed": "Turkish: what you reconstructed and how, or empty", "symmetry": "gear|rotational|mirror|none", "count": number of repeated features around the axis (teeth, lugs, holes) or 0, "measure": [{"part": index, "field": "d", "label": "Turkish where to measure", "est": your estimate in mm (or tooth count)}]}.`;

const N = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null);
const T = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[<>]/g, '').slice(0, n) : '');

// Temizlenmiş parça listesinde boş (atılan) öğeler sonrası indeks kayması: ham sıra → yeni sıra (atılan → -1)
export function indeksHaritasi(ham: unknown[]): number[] {
  let k = 0;
  return ham.map((o) => (o ? k++ : -1));
}

// deno-lint-ignore no-explicit-any
export function onarimTemizle(r: any, harita: number[], parts: Record<string, unknown>[]) {
  if (!r || typeof r !== 'object') return null;
  const measure: Record<string, unknown>[] = [];
  const gorulen = new Set<string>();
  for (const m of (Array.isArray(r.measure) ? r.measure : []).slice(0, 10)) {
    if (!m || typeof m !== 'object' || typeof m.part !== 'number' || !Number.isInteger(m.part)) continue;
    const i = m.part >= 0 && m.part < harita.length ? harita[m.part] : -1;
    if (i < 0 || !OLCU_ALANLARI.includes(m.field)) continue;
    const p = parts[i];
    // alan o parçada olmalı (dişli dışında diş sayısı yok)
    if (m.field === 'teeth' ? p.type !== 'gear' : typeof p[m.field] !== 'number') continue;
    const key = i + ':' + m.field;
    if (gorulen.has(key)) continue;
    gorulen.add(key);
    const est = m.field === 'teeth' ? (p.teeth as number) : (p[m.field] as number);
    measure.push({ part: i, field: m.field, label: T(m.label, 80) || m.field, est });
    if (measure.length >= 6) break;
  }
  const sym = ['gear', 'rotational', 'mirror', 'none'].includes(r.symmetry) ? r.symmetry : 'none';
  const count = N(r.count, 0, 400);
  return {
    damaged: r.damaged === true, damage: T(r.damage, 220), completed: T(r.completed, 220),
    symmetry: sym, count: count ? Math.round(count) : 0, measure,
  };
}
