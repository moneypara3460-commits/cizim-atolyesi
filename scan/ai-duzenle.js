// Yazıyla model düzenleme (sunucu: supabase/functions/model-duzenle). Saf fonksiyonlar (tests/ai-duzenle.test.mjs):
// modelin yapay zekâya giden özeti ve dönen değişiklik listesinin parçalara uygulanması.

import { photoToParts } from './photo-parts.js?v=20261204a';

const ALANLAR = ['w', 'h', 'l', 'd', 'd2', 'di', 'x', 'y', 'z', 'r', 'c', 'rx', 'ry', 'rz'];
// türün anlamlı alanları (parçada DEFAULTS'tan gelen diğer alanlar yapay zekâyı yanıltmasın)
const KONUM = ['x', 'y', 'z', 'rx', 'ry', 'rz'];
const TUR_ALANI = {
  box: ['w', 'h', 'l', 'r', 'c', ...KONUM], cylinder: ['d', 'h', 'r', 'c', ...KONUM], cone: ['d', 'd2', 'h', ...KONUM],
  tube: ['d', 'di', 'h', ...KONUM], sphere: ['d', ...KONUM],
};
const r2 = (v) => Math.round(v * 100) / 100;
const sayi = (v) => typeof v === 'number' && Number.isFinite(v);

// kutular: Map(id → { min:[x,y,z], max:[x,y,z] }) — çizilen parçanın dünya sınır kutusu
export function modelOzeti(parts, kutular = new Map()) {
  return parts.filter((p) => !p.hidden && !p.aux).slice(0, 200).map((p) => {
    const o = { id: p.id, name: String(p.name || '').slice(0, 50), type: p.type, op: p.op === 'sub' ? 'sub' : 'add' };
    // ölçüleri anlamlı olan temel şekiller; diğerleri (kroki, süpürme, şase, sac…) yalnız sınır kutusuyla tarif edilir
    const alan = TUR_ALANI[p.type] || ['x', 'y', 'z', 'h', 'rx', 'ry', 'rz'];
    for (const k of alan) if (sayi(p[k]) && p[k] !== 0) o[k] = r2(p[k]);
    if (p.gear) { o.gear = true; o.gm = p.gm; o.gz = p.gz; }
    const b = kutular.get(p.id);
    if (b && b.min.every(sayi) && b.max.every(sayi)) o.box = [b.min.map(r2), b.max.map(r2)];
    return o;
  });
}

// Değişiklik listesini uygular. parts değiştirilmez; yeni dizi döner.
// yeniId: () => yeni parça kimliği; varsayilan: yeni parçaya önce konan alanlar (uygulamanın DEFAULTS'u);
// boydan: boydan boya delik boyu (modelin köşegeni + pay). Dönüş: { parts, eklenen: [id], silinen, degisen, atlanan }
export function duzenUygula(parts, sonuc, yeniId, varsayilan = {}, boydan = 0) {
  let list = parts.map((p) => ({ ...p }));
  const eklenen = [];
  let silinen = 0, degisen = 0, atlanan = 0;
  const sase = new Map();   // serbest şase kimliği → { n0, c0, sil } (özgün düğüm / çubuk sayısı, silinecek çubuklar)
  for (const o of (sonuc && Array.isArray(sonuc.ops) ? sonuc.ops : [])) {
    if (o.action === 'add') {
      const conv = photoToParts({ parts: [o.part] }, null, 'x', { yerinde: true, boydan });
      if (!conv.ok) { atlanan++; continue; }
      for (const q of conv.parts) {
        // standart özelliklerin (delik, kama kanalı, dişli, diş) kendi adı korunur; yapay zekânın verdiği ad yanına eklenir
        const ad = String(o.name || '').trim(), std = q.hole || q.kama || / · /.test(q.name || '');
        const isim = q.name ? (ad && !std ? ad + ' (' + q.name + ')' : q.name) : ad || (q.op === 'sub' ? 'Yapay zekâ · delik' : 'Yapay zekâ · ekleme');
        const p = { ...varsayilan, ...q, id: yeniId(), name: isim };
        list.push(p); eklenen.push(p.id);
      }
      continue;
    }
    const p = list.find((q) => q.id === o.id);
    if (!p) { atlanan++; continue; }
    if (o.action === 'frame_move_node' || o.action === 'frame_add_member' || o.action === 'frame_delete_member') {
      // serbest şase: indeksler yapay zekânın gördüğü ÖZGÜN çizimin indeksleridir. Silinen çubuklar işaretlenir,
      // sonda topluca çıkarılır (önceki silme sonraki indeksleri kaydırmasın); üst üste gelen düğümler birleştirilir.
      if (p.type !== 'frame' || p.fr !== 'serbest' || !Array.isArray(p.dg) || !Array.isArray(p.ck)) { atlanan++; continue; }
      let S = sase.get(p.id);
      if (!S) {
        S = { n0: p.dg.length, c0: p.ck.length, sil: new Set() };
        sase.set(p.id, S);
        p.dg = p.dg.map((q) => (Array.isArray(q) ? q.slice() : q));
        p.ck = p.ck.map((q) => (Array.isArray(q) ? q.slice() : q));
      }
      const dugumOk = (i) => Number.isInteger(i) && i >= 0 && i < S.n0 && Array.isArray(p.dg[i]);
      if (o.action === 'frame_move_node') {
        if (!dugumOk(o.node_id)) { atlanan++; continue; }
        const q = p.dg[o.node_id], x = sayi(o.x) ? r2(o.x) : q[0], y = sayi(o.y) ? r2(o.y) : q[1];
        if (x === q[0] && y === q[1]) { atlanan++; continue; }
        p.dg[o.node_id] = [x, y];
      } else if (o.action === 'frame_add_member') {
        const a = o.start_node, b = o.end_node;
        if (!dugumOk(a) || !dugumOk(b) || a === b) { atlanan++; continue; }
        const ayni = p.ck.some((q, k) => !S.sil.has(k) && Array.isArray(q) && ((q[0] === a && q[1] === b) || (q[0] === b && q[1] === a)));
        if (ayni) { atlanan++; continue; }
        p.ck.push([a, b]);
      } else {
        const k = o.member_index;
        if (!Number.isInteger(k) || k < 0 || k >= S.c0 || S.sil.has(k)) { atlanan++; continue; }
        S.sil.add(k);
      }
      degisen++;
    } else if (o.action === 'delete') {
      // parçaya bağlı yardımcı parçalar (delik kademeleri, kabuk boşluğu) onunla gider
      const sil = new Set([p.id]);
      for (let degisti = true; degisti;) {
        degisti = false;
        for (const q of list) if (q.aux && sil.has(q.parent) && !sil.has(q.id)) { sil.add(q.id); degisti = true; }
      }
      list = list.filter((q) => !sil.has(q.id));
      silinen++;
    } else if (o.action === 'move') {
      for (const [k, d] of [['x', o.dx], ['y', o.dy], ['z', o.dz]]) if (sayi(d)) p[k] = r2((p[k] || 0) + d);
      degisen++;
    } else if (o.action === 'set' && o.set) {
      let n = 0;
      for (const k of ALANLAR) {
        if (!sayi(o.set[k])) continue;
        // konum ve açı her parçada; ölçü yalnız parçada zaten varsa (kroki / şase gibi türlerde w / d anlamsız)
        if (!['x', 'y', 'z', 'rx', 'ry', 'rz'].includes(k) && !(k in p) && !(k === 'r' || k === 'c')) continue;
        p[k] = r2(o.set[k]); n++;
      }
      if (n) degisen++; else atlanan++;
    } else atlanan++;
  }
  for (const [id, S] of sase) {
    const p = list.find((q) => q.id === id);
    if (p) saseToparla(p, S.sil);
  }
  return { parts: list, eklenen, silinen, degisen, atlanan };
}

// Şase düzenlemesinin sonu: işaretli çubuklar çıkar; 0,5 mm içinde üst üste gelen düğümler birleşir (önceki indeks
// kalır), boyu sıfırlanan ya da tekrarlanan çubuk atılır, birleşip boşta kalan düğüm silinir ve indeksler düzeltilir.
function saseToparla(p, sil) {
  const dg = p.dg, esle = dg.map((_, i) => i);
  for (let i = 0; i < dg.length; i++) {
    if (!Array.isArray(dg[i])) continue;
    for (let j = 0; j < i; j++) {
      if (esle[j] !== j || !Array.isArray(dg[j])) continue;
      if (Math.hypot(dg[i][0] - dg[j][0], dg[i][1] - dg[j][1]) < 0.5) { esle[i] = j; break; }
    }
  }
  const birlesen = new Set(esle.map((v, i) => (v !== i ? i : -1)).filter((i) => i >= 0));
  const yeniNo = [];
  let n = 0;
  for (let i = 0; i < dg.length; i++) yeniNo[i] = birlesen.has(i) ? -1 : n++;
  const gor = new Set(), ck = [];
  p.ck.forEach((c, k) => {
    if (sil.has(k) || !Array.isArray(c)) return;
    const a = yeniNo[esle[c[0]]], b = yeniNo[esle[c[1]]];
    if (!(a >= 0 && b >= 0) || a === b) return;
    const anahtar = Math.min(a, b) + '-' + Math.max(a, b);
    if (gor.has(anahtar)) return;
    gor.add(anahtar);
    ck.push(c.length > 2 ? [a, b, ...c.slice(2)] : [a, b]);
  });
  p.dg = dg.filter((_, i) => !birlesen.has(i));
  p.ck = ck;
}

// Kullanıcıya kısa özet
export function duzenOzeti(r) {
  const s = [];
  if (r.eklenen.length) s.push(r.eklenen.length + ' parça eklendi');
  if (r.degisen) s.push(r.degisen + ' parça değişti');
  if (r.silinen) s.push(r.silinen + ' parça silindi');
  return s.length ? s.join(' · ') : 'Değişiklik yok';
}
