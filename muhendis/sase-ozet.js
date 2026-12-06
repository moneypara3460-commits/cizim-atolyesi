// AI Mühendis için serbest şase geometrisinin güvenli, salt-okunur özeti.
// Kaynak: frameCalc(p).members; bu modül geometriyi değiştirmez.
const finite3 = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const round = (v) => Math.round(v * 100) / 100;
const key3 = (p) => p.map((v) => round(v)).join('|');
const face = (z) => z > 0.5 ? 'ön' : z < -0.5 ? 'arka' : 'orta düzlem';
const sideX = (x) => x < -0.5 ? 'sol' : x > 0.5 ? 'sağ' : 'orta';
const direction = (a, b) => {
  const d = b.map((v, i) => v - a[i]);
  const ad = d.map(Math.abs), max = Math.max(...ad);
  if (max < 1e-9) return 'belirsiz';
  if (ad[1] >= max * 0.999) return 'dikey';
  if (ad[0] >= max * 0.999) return 'yatay-genişlik';
  if (ad[2] >= max * 0.999) return 'yatay-derinlik';
  return 'çapraz';
};
function memberName(m, mid, dims) {
  const [x, y, z] = mid, axis = direction(m.a, m.b);
  if (/Derinlik bağlantısı/i.test(m.role || '')) return `${face(z)} derinlik bağlantısı`;
  if (/Dikme/i.test(m.role || '') || axis === 'dikey') return `${face(z)} ${sideX(x)} dikme`;
  if (/Çapraz/i.test(m.role || '') || axis === 'çapraz') return `${face(z)} ${sideX(x)} çapraz`;
  const seviye = y <= dims.H / 2 ? 'alt kuşak' : 'üst kuşak';
  if (axis === 'yatay-genişlik') return `${face(z)} ${seviye}`;
  if (axis === 'yatay-derinlik') return `${sideX(x)} ${seviye} (derinlik yönü)`;
  return `${face(z)} ${m.role || 'profil'}`;
}

/**
 * frameCalc çıktısını AI için küçük ve anlamlı bir 3B envantere dönüştürür.
 * Düğümler, gösterilen üyelerin uç noktalarından türetilir; koordinatlar mm ve Y yukarıdır.
 * options.baslangic sıfır tabanlı sayfa başlangıcı, options.adet en çok 80 üyedir.
 */
export function saseAIozeti(calc, options = {}) {
  if (!calc || !Array.isArray(calc.members)) return { hata: 'Şase geometrisi bu parça için bulunamadı.' };
  const total = calc.members.length;
  const rawStart = Number.isInteger(options.baslangic) ? options.baslangic : 0;
  const offset = Math.max(0, Math.min(total, rawStart));
  const rawCount = Number.isInteger(options.adet) ? options.adet : 80;
  const count = Math.max(1, Math.min(80, rawCount));
  const page = calc.members.slice(offset, offset + count);
  const members = [], nodes = new Map();
  const dims = { W: Number(calc.W) || 0, D: Number(calc.D) || 0, H: Number(calc.H) || 0 };
  for (let i = 0; i < page.length; i++) {
    const m = page[i];
    if (!finite3(m.a) || !finite3(m.b)) continue;
    const a = m.a.map(round), b = m.b.map(round);
    const delta = b.map((v, k) => v - a[k]);
    const mid = a.map((v, k) => (v + b[k]) / 2);
    const globalId = offset + i + 1;
    const profile = m.pr || calc.pr || {};
    members.push({
      id: globalId,
      ad: memberName(m, mid, dims),
      rol: String(m.role || 'profil'),
      baslangic: { x: a[0], y: a[1], z: a[2] },
      bitis: { x: b[0], y: b[1], z: b[2] },
      merkez: { x: round(mid[0]), y: round(mid[1]), z: round(mid[2]) },
      boy_mm: round(Number.isFinite(m.L) ? m.L : Math.hypot(...delta)),
      eksen_boyu_mm: round(Number.isFinite(m.Lc) ? m.Lc : Math.hypot(...delta)),
      yon: direction(a, b),
      yon_vektoru: delta.map((v) => round(v / (Math.hypot(...delta) || 1))),
      profil: {
        ad: String(profile.name || 'ana profil'),
        tur: String(profile.kind || 'bilinmiyor'),
        genislik_mm: Number.isFinite(profile.w) ? round(profile.w) : null,
        yukseklik_mm: Number.isFinite(profile.h) ? round(profile.h) : null,
        et_mm: Number.isFinite(profile.t) ? round(profile.t) : null,
      },
    });
    for (const p of [a, b]) {
      const k = key3(p);
      if (!nodes.has(k)) nodes.set(k, { nokta: { x: p[0], y: p[1], z: p[2] }, uye_ids: [] });
      nodes.get(k).uye_ids.push(globalId);
    }
  }
  const dugumler = [...nodes.values()].map((n, i) => ({ id: i + 1, ...n }));
  return {
    birim: 'mm',
    koordinat: 'X sağ-sol, Y yukarı, Z ön-arka',
    sinirlar: { genislik_mm: round(dims.W), derinlik_mm: round(dims.D), yukseklik_mm: round(dims.H) },
    toplam_uye_sayisi: total,
    baslangic: offset,
    gosterilen_uye_sayisi: members.length,
    kalan_uye_sayisi: Math.max(0, total - offset - members.length),
    dugum_sayisi: dugumler.length,
    dugumler,
    uyeler: members,
    uyarilar: Array.isArray(calc.uyarilar) ? calc.uyarilar.slice(0, 20) : [],
    not: 'Bu veri mevcut 3B şase üyelerinden okunmuştur. Öneri değildir ve modeli değiştirmez. kalan_uye_sayisi sıfır değilse sonraki sayfayı baslangic + gosterilen_uye_sayisi ile iste.',
  };
}
