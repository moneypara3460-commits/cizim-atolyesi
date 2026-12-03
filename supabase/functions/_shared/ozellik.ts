// Fotoğraftan model ve yazıyla düzenleme için makine özellikleri (foto-model, foto-model-multiview, model-duzenle ortak):
// standart delik (düz geçiş / kılavuz / kademeli / havşa — ISO ölçüleri uygulamadaki delik.js tablolarından),
// kama kanalı (mil ya da göbek — DIN 6885-1, kanal.js) ve silindir / boru üstünde dış diş.
// Uygulama bunları scan/ozellik-ac.js ile gerçek kesici parçalara açar. Yanıt güvenilmez girdidir: burada temizlenir.

// delik.js OLCULER ile aynı (tests/ozellik.test.mjs denetler)
export const DELIK_OLCULERI = ['M1.6', 'M2', 'M2.5', 'M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'M12', 'M14', 'M16', 'M18', 'M20', 'M24'];
export const DELIK_TURLERI = ['duz', 'klavuz', 'kademe', 'havsa'];

export const OZELLIK_ISTEGI = `- hole: {"type":"hole","kind":"duz|klavuz|kademe|havsa","std":"M8","axis":"x|y|z","dir":1|-1,"x","y","z","depth":mm,"through":true|false,"d"?: mm}  a STANDARD machined hole: duz = clearance hole for a bolt, klavuz = tapped (threaded) hole, kademe = counterbored hole for a socket head cap screw, havsa = 90° countersunk hole. std = metric screw size (${DELIK_OLCULERI.join(', ')}) that fits the hole; x,y,z = centre of the hole ON THE ENTRY SURFACE; axis + dir = drilling direction INTO the material (dir 1 = +axis, -1 = -axis); through = goes all the way through, else depth = drilled depth. Use "hole" (not a sub cylinder) for every bolt / screw hole; the app sizes the drill, counterbore, countersink and thread from ISO tables. Only for a non-standard plain hole give "d" instead of "std".
- keyway: {"type":"keyway","on":"shaft|hub","d":shaft or bore diameter,"axis":"x|y|z","x","y","z":point on the shaft / bore AXIS where the keyway starts,"l":length along +axis,"side":"+x|-x|+y|-y|+z|-z" direction from the axis towards the keyway}  DIN 6885 parallel key slot; width and depth come from the standard. "shaft" = slot milled into a shaft, "hub" = slot broached into a bore.
- On a cylinder or tube that carries an EXTERNAL thread (bolt shank, threaded shaft end, pipe thread) add "thread":"M12" (metric size); the thread is drawn cosmetically.`;

const N = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null);
const EKSEN = ['x', 'y', 'z'];
const YANLAR = ['+x', '-x', '+y', '-y', '+z', '-z'];
const STD = (v: unknown) => {
  if (typeof v !== 'string') return null;
  const s = v.trim().toUpperCase().replace(',', '.').replace(/^M\s*/, 'M').replace(/[X×].*$/, '');
  return DELIK_OLCULERI.includes(s) ? s : null;
};

// hole / keyway → temiz nesne ya da null (başka tür için undefined: çağıran kendi kurallarıyla devam eder)
// deno-lint-ignore no-explicit-any
export function ozellikTemizle(q: any): Record<string, unknown> | null | undefined {
  if (!q || typeof q !== 'object') return undefined;
  const konum = { x: N(q.x, -5000, 5000) ?? 0, y: N(q.y, -5000, 5000) ?? 0, z: N(q.z, -5000, 5000) ?? 0 };
  const axis = EKSEN.includes(q.axis) ? q.axis : 'y';
  if (q.type === 'hole') {
    const std = STD(q.std), d = N(q.d, 0.3, 500);
    if (!std && !d) return null;
    const through = q.through === true, depth = N(q.depth, 0.3, 5000);
    if (!through && !depth) return null;
    const kind = std ? (DELIK_TURLERI.includes(q.kind) ? q.kind : 'duz') : 'duz';
    const o: Record<string, unknown> = { type: 'hole', op: 'sub', kind, axis, dir: q.dir === -1 || q.dir === '-1' ? -1 : 1, ...konum, through };
    if (std) o.std = std; else o.d = d;
    if (!through) o.depth = depth;
    return o;
  }
  if (q.type === 'keyway') {
    const d = N(q.d, 6.5, 150), l = N(q.l, 1, 5000);
    if (!d || !l) return null;
    // kanal yönü eksene dik olmalı
    let side = YANLAR.includes(q.side) ? q.side : '+x';
    if (side[1] === axis) side = axis === 'x' ? '+y' : '+x';
    return { type: 'keyway', op: 'sub', on: q.on === 'hub' ? 'hub' : 'shaft', d, axis, ...konum, l, side };
  }
  return undefined;
}

// silindir / boru üstündeki dış diş alanı
export function disTemizle(v: unknown): string | null {
  return STD(v);
}
