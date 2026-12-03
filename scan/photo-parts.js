// Tek fotoğraftan tahmini model (Mod A): sunucunun (supabase/functions/foto-model) temizlenmiş yanıtını uygulama parçalarına
// çevirir, bilinen ölçüye göre ölçekler. Saf fonksiyonlar (tests/scan.test.mjs). Ölçüler TAHMİNDİR; parça adları bunu söyler.

import { sweepTris } from '../logic.js?v=20261202g';
import { gearOutline } from '../mech.js?v=20261112u';
import { delikParcalari, kamaParcasi, disEkle } from './ozellik-ac.js?v=20261203b';

const r2 = (v) => Math.round(v * 100) / 100;

// yanıttaki eksen gösterimi → uygulamanın yerleşimi (parça tabanı = ekseninin başlangıcı, +Y yönünde uzanır)
// x ekseni: rz = -90 (+Y → +X); z ekseni: rx = +90 (+Y → +Z)
function place(q, o) {
  if (q.type === 'box' || q.type === 'sphere' || q.type === 'sketch') return o;   // revolve: eksene göre döndürülür (aşağıda)
  if (q.axis === 'x') { o.rz = -90; } else if (q.axis === 'z') { o.rx = 90; }
  return o;
}

// Yanıttaki tek parçanın sınır kutusu: { min:[x,y,z], max:[x,y,z] } (döndürme profili: prof = [[yarıçap, eksen boyu], ...])
export function partBox(q) {
  // uygulamaya çevrilmiş döndürme parçası (kroki, mode: revolve): eksen döndürmeden okunur
  if (q.type === 'sketch' && q.mode === 'revolve') return partBox({ type: 'revolve', prof: q.pts, axis: q.rz === -90 ? 'x' : q.rx === 90 ? 'z' : 'y', x: q.x, y: q.y, z: q.z });
  if (q.type === 'box') return { min: [q.x - q.w / 2, q.y, q.z - q.l / 2], max: [q.x + q.w / 2, q.y + q.h, q.z + q.l / 2] };
  if (q.type === 'sphere') return { min: [q.x - q.d / 2, q.y, q.z - q.d / 2], max: [q.x + q.d / 2, q.y + q.d, q.z + q.d / 2] };
  if (q.type === 'sketch' && q.gear) return partBox({ type: 'cylinder', d: q.gm * (q.gz + 2), h: q.h, axis: q.rz === -90 ? 'x' : q.rx === 90 ? 'z' : 'y', x: q.x, y: q.y, z: q.z });
  if (q.type === 'sketch') {
    const u = q.pts.map((p) => p[0]), v = q.pts.map((p) => p[1]);
    return { min: [Math.min(...u), q.y, Math.min(...v)], max: [Math.max(...u), q.y + q.h, Math.max(...v)] };
  }
  if (q.type === 'sweep') {
    // bükülü çubuk (kulp): yol noktaları mutlak; uygulamaya çevrilmişse (pts, x/y/z = kutunun alt ortası) gerçek boyuttan
    if (Array.isArray(q.pts) && q.path === 'poly') {
      const sz = sweepTris(q).size;
      return { min: [q.x - sz[0] / 2, q.y, q.z - sz[2] / 2], max: [q.x + sz[0] / 2, q.y + sz[1], q.z + sz[2] / 2] };
    }
    const P = q.path || [], r = (q.d || 0) / 2;
    return { min: [0, 1, 2].map((k) => Math.min(...P.map((p) => p[k])) - r), max: [0, 1, 2].map((k) => Math.max(...P.map((p) => p[k])) + r) };
  }
  let R, a = 0, L;
  if (q.type === 'revolve') { R = Math.max(...q.prof.map((p) => Math.abs(p[0]))); a = Math.min(...q.prof.map((p) => p[1])); L = Math.max(...q.prof.map((p) => p[1])); }
  else { R = Math.max(q.d || 0, q.d2 || 0) / 2; L = q.h || 0; }
  const ax = q.axis || (q.rz === -90 ? 'x' : q.rx === 90 ? 'z' : 'y');   // uygulamaya çevrilmiş parçada eksen dönüşten okunur
  if (ax === 'y') return { min: [q.x - R, q.y + a, q.z - R], max: [q.x + R, q.y + L, q.z + R] };
  if (ax === 'x') return { min: [q.x + a, q.y - R, q.z - R], max: [q.x + L, q.y + R, q.z + R] };
  return { min: [q.x - R, q.y - R, q.z + a], max: [q.x + R, q.y + R, q.z + L] };
}
// Sınır kutusu (yaklaşık; ölçekleme ve yan yana koyma için)
export function partsBounds(parts) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const q of parts) {
    if (q.op === 'sub') continue;
    const b = partBox(q);
    for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], b.min[k]); mx[k] = Math.max(mx[k], b.max[k]); }
  }
  return { min: mn, max: mx, size: [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]] };
}

// Havada kalan parça olmasın: katı (add) parçalar sınır kutularıyla birbirine değen gruplara ayrılır; ana gruba
// (zemine en yakın, en büyük) değmeyen her grup en kısa yoldan ana gruba yaslanır. Gruba gömülü oyuklar (sub) da
// birlikte taşınır. Dönüş: taşınan grup sayısı. Parçalar yerinde değiştirilir (yanıt koordinatlarında, ölçeklemeden önce).
export function attachFloating(src, tol) {
  const adds = src.filter((q) => q.op !== 'sub');
  if (adds.length < 2) return 0;
  const box = (q) => partBox(q);
  const gap = (a, b) => [0, 1, 2].map((k) => Math.max(a.min[k] - b.max[k], b.min[k] - a.max[k], 0));
  const touch = (a, b) => gap(a, b).every((g) => g <= tol);
  let moved = 0;
  for (let it = 0; it < adds.length; it++) {
    const B = adds.map(box), comp = adds.map((_, i) => i);
    const find = (i) => (comp[i] === i ? i : (comp[i] = find(comp[i])));
    for (let i = 0; i < adds.length; i++) for (let j = i + 1; j < adds.length; j++) if (touch(B[i], B[j])) comp[find(i)] = find(j);
    const groups = new Map();
    adds.forEach((_, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); });
    if (groups.size < 2) break;
    const vol = (b) => (b.max[0] - b.min[0]) * (b.max[1] - b.min[1]) * (b.max[2] - b.min[2]);
    const gb = (ix) => ({ min: [0, 1, 2].map((k) => Math.min(...ix.map((i) => B[i].min[k]))), max: [0, 1, 2].map((k) => Math.max(...ix.map((i) => B[i].max[k]))) });
    const list = [...groups.values()];
    const key = (ix) => { const b = gb(ix); return [b.min[1], -ix.reduce((a, i) => a + vol(B[i]), 0)]; };
    list.sort((a, b) => { const ka = key(a), kb = key(b); return Math.abs(ka[0] - kb[0]) > tol ? ka[0] - kb[0] : ka[1] - kb[1]; });
    const main = list[0], g = list[1];
    // en kısa taşıma: ana gruptaki ve havadaki gruptaki parça çiftleri içinde boşluğu en az yolla kapatan öteleme
    const shift = (mb, bb) => [0, 1, 2].map((k) => (bb.min[k] - mb.max[k] > tol ? mb.max[k] - bb.min[k] : mb.min[k] - bb.max[k] > tol ? mb.min[k] - bb.max[k] : 0));
    let d = null;
    for (const i of main) for (const j of g) { const c = shift(B[i], B[j]); if (!d || Math.hypot(...c) < Math.hypot(...d)) d = c; }
    if (!d || !(Math.hypot(...d) > 0)) break;
    const subs = src.filter((q) => q.op === 'sub' && g.some((i) => touch(box(q), B[i])) && !main.some((i) => touch(box(q), B[i])));
    for (const q of [...g.map((i) => adds[i]), ...subs]) {
      q.x += d[0]; q.y += d[1]; q.z += d[2];
      if (q.type === 'sketch') q.pts = q.pts.map(([u, v]) => [u + d[0], v + d[2]]);
      if (q.type === 'sweep') q.path = q.path.map(([a, b, c]) => [a + d[0], b + d[1], c + d[2]]);
    }
    moved++;
  }
  return moved;
}

// Yanıt → { parts, scale, notes }. known ölçü mm cinsinden, axis ise X/Y/Z referans eksenidir.
// opts.yerinde: yazıyla düzenlemede eklenen parça (scan/ai-duzenle.js) — koordinatlar zaten modelin dünyasında; ölçekleme,
// ortalama ve havada kalanı yaslama yapılmaz, yalnız oyuk (sub) parça da kabul edilir. opts.boydan: boydan boya delik boyu (mm).
export function photoToParts(res, known = null, axis = 'x', opts = {}) {
  const yerinde = !!opts.yerinde;
  const src = (res && Array.isArray(res.parts) ? res.parts : []).filter((q) => q && q.type);
  const notes = [];
  if (!yerinde && !src.some((q) => q.op !== 'sub')) return { parts: [], scale: 1, notes: ['Modelde katı parça yok'], ok: false };
  let s = 1;
  // döndürme profili: en az 3 nokta, yarıçap ≥ 0
  for (const q of src) if (q.type === 'revolve') q.prof = (q.prof || []).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(([r, v]) => [Math.max(0, r), v]);
  for (const q of src) if (q.type === 'sweep') { q.op = 'add'; q.path = (q.path || []).filter((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)); }
  for (let i = src.length - 1; i >= 0; i--) if ((src[i].type === 'revolve' && src[i].prof.length < 3) || (src[i].type === 'sweep' && (src[i].path.length < 2 || !(src[i].d > 0)))) src.splice(i, 1);
  const pre = partsBounds(src);
  const n = yerinde ? 0 : attachFloating(src, Math.max(0.5, Math.max(...pre.size.filter(Number.isFinite), 1) * 0.01));
  if (n) notes.push(n + ' parça grubu havada kalıyordu; en yakın parçaya yaslandı. Konumunu kontrol et.');
  const bb = partsBounds(src);
  const axisIndex = ({ x: 0, y: 1, z: 2 })[axis] ?? 0;
  const referenceSize = bb.size[axisIndex];
  if (yerinde) { /* dünya koordinatı, ölçek 1 */ }
  else if (known > 0 && referenceSize > 0) { s = known / referenceSize; if (Math.abs(s - 1) > 0.01) notes.push('Bilinen ' + axis.toUpperCase() + ' ölçüsüne göre ×' + r2(s) + ' ölçeklendi.'); }
  else notes.push('Ölçü bilinmiyor: boyutlar fotoğraftan tahmin edildi. Bir ölçüyü kumpasla doğrulayıp modeli ölçekle.');
  // zemine otur, ortala
  const cy = yerinde ? 0 : bb.min[1], cx = yerinde ? 0 : (bb.min[0] + bb.max[0]) / 2, cz = yerinde ? 0 : (bb.min[2] + bb.max[2]) / 2;
  const parts = [], gearNotes = [], ozNotlar = [];
  // boydan boya delik boyu: modelin köşegeni (ölçekli) + pay
  const boydan = opts.boydan > 0 ? opts.boydan : (Math.hypot(...bb.size.map((v) => (Number.isFinite(v) ? v : 0))) || 100) * s + 4;
  for (const q of src) {
    if (q.type === 'hole' || q.type === 'keyway') {
      // standart delik / kama kanalı: konum ve derinlik ölçeklenir, standart çaplar tablodan (ölçeklenmez)
      const E = [(q.x - cx) * s, (q.y - cy) * s, (q.z - cz) * s];
      if (q.type === 'hole') {
        const r = delikParcalari(q.std ? q : { ...q, d: q.d * s }, E, (q.depth || 0) * s, boydan);
        if (r.hata) { ozNotlar.push('Delik atlandı: ' + r.hata); continue; }
        parts.push(...r.parts); ozNotlar.push('Delik: ' + r.label);
      } else {
        const r = kamaParcasi(q, E, q.d * s, q.l * s);
        if (r.hata) { ozNotlar.push('Kama kanalı atlandı: ' + r.hata); continue; }
        parts.push(r.part); ozNotlar.push(r.label);
      }
      continue;
    }
    const o = { type: q.type, op: q.op === 'sub' ? 'sub' : 'add', x: r2((q.x - (q.type === 'sketch' ? 0 : cx)) * s), y: r2((q.y - cy) * s), z: r2((q.z - (q.type === 'sketch' ? 0 : cz)) * s) };
    for (const k of ['w', 'h', 'l', 'd', 'd2', 'di', 'r', 'c']) if (q[k] > 0) o[k] = r2(q[k] * s);
    if (q.type === 'tube' && !(o.di < o.d)) { o.type = 'cylinder'; delete o.di; }
    if (q.type === 'cone' && o.d2 == null) o.d2 = 0;
    if (q.type === 'sketch') {
      // kroki: noktalar merkeze göre (uygulama kuralı), parça x / z = sınır kutusu merkezi
      const P = q.pts.map(([u, v]) => [(u - cx) * s, (v - cz) * s]);
      let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
      for (const [u, v] of P) { a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); d = Math.max(d, v); }
      const mu = (a + b) / 2, mv = (c + d) / 2;
      Object.assign(o, { mode: 'extrude', plane: 'top', x: r2(mu), z: r2(mv), pts: P.map(([u, v]) => [r2(u - mu), r2(v - mv)]) });
    }
    if (q.type === 'gear') {
      // dişli: uygulamanın gerçek evolvent dişli parçası (kroki, üstten ekstrüzyon, gear: true); modül = dış çap / (z + 2)
      const zt = Math.max(6, Math.min(400, Math.round(q.teeth || 0))), da = q.d * s, gm = Math.round(da / (zt + 2) * 1000) / 1000;
      if (!(gm > 0.05 && q.h > 0)) continue;
      const g = { type: 'sketch', mode: 'extrude', plane: 'top', gear: true, gm, gz: zt, gb: 0, h: r2(q.h * s), op: o.op, x: o.x, y: o.y, z: o.z,
        pts: gearOutline(gm, zt).map(([a, b]) => [r2(a), r2(b)]), more: [], name: (o.op === 'sub' ? 'Kanal / iç diş m' : 'Dişli m') + gm + ' z' + zt };
      // sketch üstten ekstrüzyonda parça noktası taban merkezidir; eksen x / z ise silindir gibi döndürülür
      if (q.axis === 'x') g.rz = -90; else if (q.axis === 'z') g.rx = 90;
      parts.push(g);
      if (o.op !== 'sub') gearNotes.push(zt + ' dişli bölüm: modül ≈ ' + String(gm).replace('.', ',') + ' (dış çap Ø' + String(r2(da)).replace('.', ',') + '). Kesin modül için kumpasla dış çapı ölçüp dişli ekranındaki "kırık dişliden ölç" bölümünü kullan.');
      continue;
    }
    if (q.type === 'sweep') {
      // bükülü çubuk (kulp, tel, boru): uygulamanın süpürme parçası, çok noktalı yol, yuvarlak kesit.
      // Uygulama süpürme ağını kendi sınır kutusunun alt ortasına yerleştirir: x/z = kutu ortası, y = kutu altı.
      const pts = q.path.map(([a, b, c]) => [r2((a - cx) * s), r2((b - cy) * s), r2((c - cz) * s)]);
      const sw = { type: 'sweep', op: 'add', prof: 'circle', path: 'poly', pts, d: r2(q.d * s), br: r2(Math.min((q.r || 0) * s, q.d * s * 1.5)) };
      // ağın ortalanmadan önceki gerçek kutusu (köşe yuvarlaması ve uç kesitleri dahil)
      const { min: mn, max: mx } = sweepTris(sw);
      Object.assign(sw, { x: r2((mn[0] + mx[0]) / 2), y: r2(mn[1]), z: r2((mn[2] + mx[2]) / 2) });
      parts.push(sw);
      continue;
    }
    if (q.type === 'revolve') {
      // döndürme: uygulamadaki kroki-döndürme parçası; u = eksene uzaklık, v = tabandan eksen boyunca
      const v0 = Math.min(...q.prof.map((p) => p[1]));
      const ax = q.axis || 'y', sh = (v0 - 0) * s;
      Object.assign(o, { type: 'sketch', mode: 'revolve', plane: 'front', h: 0, pts: q.prof.map(([r, v]) => [r2(r * s), r2((v - v0) * s)]) });
      if (ax === 'y') o.y = r2(o.y + sh); else if (ax === 'x') o.x = r2(o.x + sh); else o.z = r2(o.z + sh);
      if (ax === 'x') o.rz = -90; else if (ax === 'z') o.rx = 90;
      if (!(Math.max(...o.pts.map((p) => p[0])) > 0 && Math.max(...o.pts.map((p) => p[1])) > 0)) continue;
      parts.push(o);
      continue;
    }
    if (!(['box', 'sketch'].includes(o.type) ? o.h > 0 : o.d > 0)) continue;   // ölçüsüz parça atlanır
    if (q.thread && (o.type === 'cylinder' || o.type === 'tube') && o.op === 'add' && disEkle(o, q.thread)) { o.name = 'Dişli bölüm ' + q.thread; ozNotlar.push('Dış diş: ' + q.thread + ' (ISO 261 kaba adım)'); }
    parts.push(place(q, o));
  }
  notes.push(...gearNotes, ...ozNotlar);
  if (res.confidence === 'low') notes.push('Yapay zekâ emin değil: modeli dikkatle kontrol et.');
  return { parts, scale: s, notes, ok: yerinde ? parts.length > 0 : parts.some((p) => p.op === 'add') };
}
