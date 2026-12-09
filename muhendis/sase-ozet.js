// AI Mühendis için serbest şase geometrisinin güvenli, salt-okunur özeti.
// İki görünüm verir:
//  1) kaynak çizim (p.dg düğümleri, p.ck çubukları): düzenleme önerileri (frame_move_node / frame_add_member /
//     frame_delete_member) bu indekslerle ve bu koordinatlarla yapılır. Ön düzlem çizilir; fd ≥ 1 ise aynı çizim arka
//     düzleme kopyalanır ve kurala uyan düğümlere derinlik bağlantısı konur (sase.js saseUyeler ile aynı kural).
//  2) 3B üyeler (frameCalc(p).members): gerçek profil boyu ve kesiti. 3B koordinatlar kaydırılmıştır (x ve z ortada,
//     y tabanda 0), bu yüzden düzenleme için kaynak koordinatları kullanılır.
// Bu modül geometriyi değiştirmez.
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const finite3 = (v) => Array.isArray(v) && v.length === 3 && v.every(fin);
const round = (v) => Math.round(v * 100) / 100;
const face = (z) => (z > 0.5 ? 'ön' : z < -0.5 ? 'arka' : 'orta');
const sideX = (x) => (x < -0.5 ? 'sol' : x > 0.5 ? 'sağ' : 'orta');
const direction = (a, b) => {
  const d = b.map((v, i) => v - a[i]), ad = d.map(Math.abs), max = Math.max(...ad);
  if (max < 1e-9) return 'belirsiz';
  if (ad[1] >= max * 0.999) return 'dikey';
  if (ad[0] >= max * 0.999) return 'yatay-genişlik';
  if (ad[2] >= max * 0.999) return 'yatay-derinlik';
  return 'çapraz';
};
// yükseklik bandı: alt / orta / üst (toplam yüksekliğin üçte biri)
const seviyeAdi = (y, H) => (!(H > 0) ? 'kuşak' : y < H / 3 ? 'alt kuşak' : y > (2 * H) / 3 ? 'üst kuşak' : 'orta kuşak');

function memberName(m, mid, H) {
  const [x, y, z] = mid, axis = direction(m.a, m.b), rol = String(m.role || '');
  if (/Derinlik bağlantısı/i.test(rol)) return `${sideX(x)} ${seviyeAdi(y, H)} (derinlik bağlantısı)`;
  if (/Dikme/i.test(rol) || axis === 'dikey') return `${face(z)} ${sideX(x)} dikme`;
  if (/Çapraz/i.test(rol) || axis === 'çapraz') return `${face(z)} ${sideX(x)} çapraz`;
  if (axis === 'yatay-genişlik') return `${face(z)} ${seviyeAdi(y, H)}`;
  if (axis === 'yatay-derinlik') return `${sideX(x)} ${seviyeAdi(y, H)} (derinlik yönü)`;
  return `${face(z)} ${rol || 'profil'}`;
}

// kaynak çizimin geçerli düğüm ve çubukları (sase.js saseSanitize ile aynı eleme; indeksler ham dizinin indeksleridir)
function kaynakOku(source) {
  const rawNodes = Array.isArray(source.dg) ? source.dg.slice(0, 400) : [];
  const nodes = rawNodes.map((q, i) => ({ q, i })).filter(({ q }) => Array.isArray(q) && fin(q[0]) && fin(q[1]));
  const ok = new Set(nodes.map((n) => n.i));
  const bars = [], gor = new Set();
  (Array.isArray(source.ck) ? source.ck.slice(0, 800) : []).forEach((c, k) => {
    if (!Array.isArray(c)) return;
    const [i, j] = c;
    if (!(Number.isInteger(i) && Number.isInteger(j) && i !== j && ok.has(i) && ok.has(j))) return;
    const A = rawNodes[i], B = rawNodes[j];
    if (Math.hypot(A[0] - B[0], A[1] - B[1]) < 1) return;
    const key = Math.min(i, j) + '-' + Math.max(i, j);
    if (gor.has(key)) return;
    gor.add(key);
    bars.push({ k, i, j, A, B, pk: typeof c[2] === 'string' ? c[2] : null });
  });
  return { rawNodes, nodes, bars };
}

// p noktası a–b çubuğunun ucu değil de ortasına mı değiyor (0,5 mm içinde)
function ortasinda(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  if (L2 < 1) return false;
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2;
  if (t <= 1e-6 || t >= 1 - 1e-6) return false;
  return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]) < 0.5;
}

/**
 * frameCalc çıktısını ve kaynak çizimi (p) AI için küçük, anlamlı bir envantere dönüştürür.
 * options: { baslangic, adet } 3B üye sayfası; { kaynak_dugum_baslangic, kaynak_cubuk_baslangic } kaynak sayfaları.
 */
export function saseAIozeti(calc, options = {}, source = {}) {
  if (!calc || !Array.isArray(calc.members)) return { hata: 'Şase geometrisi bu parça için bulunamadı.' };
  options = options && typeof options === 'object' ? options : {};
  source = source && typeof source === 'object' ? source : {};
  const H = Number(calc.H ?? calc.h) || 0, W = Number(calc.W) || 0, D = Number(calc.D) || 0;

  // ---- 3B üyeler (sayfalı) ----
  const total = calc.members.length;
  const offset = Math.max(0, Math.min(total, Number.isInteger(options.baslangic) ? options.baslangic : 0));
  const count = Math.max(1, Math.min(80, Number.isInteger(options.adet) ? options.adet : 80));
  const uyeler = [];
  calc.members.slice(offset, offset + count).forEach((m, i) => {
    if (!finite3(m.a) || !finite3(m.b)) return;
    const a = m.a.map(round), b = m.b.map(round), mid = a.map((v, k) => (v + b[k]) / 2);
    const pr = m.pr || calc.pr || {};
    uyeler.push({
      id: offset + i + 1, ad: memberName(m, mid, H), rol: String(m.role || 'profil'), yon: direction(a, b),
      baslangic: { x: a[0], y: a[1], z: a[2] }, bitis: { x: b[0], y: b[1], z: b[2] },
      boy_mm: round(fin(m.L) ? m.L : Math.hypot(...b.map((v, k) => v - a[k]))),
      profil: String(pr.name || 'ana profil'),
    });
  });

  // ---- kaynak çizim ----
  const { nodes, bars } = kaynakOku(source);
  const iki = Number(source.fd) >= 1, fb = ['kose', 'hepsi', 'yok'].includes(source.fb) ? source.fb : 'kose';
  const derece = new Map();
  for (const c of bars) { derece.set(c.i, (derece.get(c.i) || 0) + 1); derece.set(c.j, (derece.get(c.j) || 0) + 1); }
  const derinVar = (i) => iki && (derece.get(i) || 0) > 0 && (fb === 'hepsi' || (fb === 'kose' && derece.get(i) >= 2));
  const dugumBilgi = nodes.map(({ q, i }) => {
    const deg = bars.find((c) => c.i !== i && c.j !== i && ortasinda(q, c.A, c.B));
    return {
      dugum_index: i, x_mm: round(q[0]), y_mm: round(q[1]),
      baglanan_cubuklar: bars.filter((c) => c.i === i || c.j === i).map((c) => c.k),
      derinlik_baglantisi: derinVar(i),
      ...(deg ? { ortasina_degdigi_cubuk: deg.k } : {}),
    };
  });
  const yonu = (c) => {
    const dx = Math.abs(c.B[0] - c.A[0]), dy = Math.abs(c.B[1] - c.A[1]);
    return dy < 0.5 ? 'yatay' : dx < 0.5 ? 'dikey' : 'çapraz';
  };
  const cubukBilgi = bars.map((c) => ({
    cubuk_index: c.k, baslangic_dugum_index: c.i, bitis_dugum_index: c.j,
    x1_mm: round(c.A[0]), y1_mm: round(c.A[1]), x2_mm: round(c.B[0]), y2_mm: round(c.B[1]),
    eksen_boyu_mm: round(Math.hypot(c.B[0] - c.A[0], c.B[1] - c.A[1])), yon: yonu(c),
    ...(c.pk ? { profil_anahtari: c.pk } : {}),
  }));

  // yükseklik seviyeleri: aynı olması beklenen yatayları ve derinlik bağlantılarını karşılaştırmak için
  const seviye = new Map();
  const ekle = (y, kayit) => { const k = round(y); if (!seviye.has(k)) seviye.set(k, { y_mm: k, on_yataylar: [], derinlik_baglantilari: [] }); seviye.get(k)[kayit.t].push(kayit.v); };
  for (const c of bars) if (yonu(c) === 'yatay') ekle(c.A[1], { t: 'on_yataylar', v: { cubuk_index: c.k, x1_mm: round(Math.min(c.A[0], c.B[0])), x2_mm: round(Math.max(c.A[0], c.B[0])) } });
  for (const d of dugumBilgi) if (d.derinlik_baglantisi) ekle(d.y_mm, { t: 'derinlik_baglantilari', v: { dugum_index: d.dugum_index, x_mm: d.x_mm } });
  const xs = nodes.map(({ q }) => q[0]), xOrta = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0;
  const seviyeler = [...seviye.values()].sort((a, b) => a.y_mm - b.y_mm).map((s) => ({
    ...s, derinlik_baglantilari: s.derinlik_baglantilari.map((v) => ({ ...v, taraf: sideX(v.x_mm - xOrta) })),
  }));

  const PS = 80;
  const nodeStart = Math.max(0, Math.min(dugumBilgi.length, Number.isInteger(options.kaynak_dugum_baslangic) ? options.kaynak_dugum_baslangic : 0));
  const barStart = Math.max(0, Math.min(cubukBilgi.length, Number.isInteger(options.kaynak_cubuk_baslangic) ? options.kaynak_cubuk_baslangic : 0));
  const kd = dugumBilgi.slice(nodeStart, nodeStart + PS), kc = cubukBilgi.slice(barStart, barStart + PS);
  return {
    birim: 'mm', koordinat: 'X sağ (+) / sol (−), Y yukarı, Z ön (+) / arka (−)',
    sinirlar: { genislik_mm: round(W), derinlik_mm: round(D), yukseklik_mm: round(H) },
    cizim: {
      duzlem: iki ? `ön düzlem çizilir, ${round(Number(source.fd))} mm arkasına aynısı kopyalanır` : 'tek düzlem',
      derinlik_kurali: !iki ? 'derinlik yok' : fb === 'hepsi' ? 'her bağlı düğümde derinlik bağlantısı' : fb === 'yok' ? 'derinlik bağlantısı yok' : 'en az 2 çubuğun birleştiği düğümde derinlik bağlantısı (çubuğun ortasına değip ona bağlı olmayan düğüm sayılmaz)',
    },
    seviyeler,
    kaynak_dugum_baslangic: nodeStart, gosterilen_kaynak_dugum_sayisi: kd.length,
    kalan_kaynak_dugum_sayisi: Math.max(0, dugumBilgi.length - nodeStart - kd.length), kaynak_dugumler: kd,
    kaynak_cubuk_baslangic: barStart, gosterilen_kaynak_cubuk_sayisi: kc.length,
    kalan_kaynak_cubuk_sayisi: Math.max(0, cubukBilgi.length - barStart - kc.length), kaynak_cubuklar: kc,
    toplam_uye_sayisi: total, baslangic: offset, gosterilen_uye_sayisi: uyeler.length,
    kalan_uye_sayisi: Math.max(0, total - offset - uyeler.length), uyeler,
    uyarilar: Array.isArray(calc.uyarilar) ? calc.uyarilar.slice(0, 20) : [],
    not: 'Düzenleme önerisinde yalnız kaynak düğüm / çubuk indekslerini ve kaynak koordinatlarını kullan (3B üye koordinatları kaydırılmıştır: x ortada, y tabanda 0). Bir düğümü başka bir düğümün üstüne taşırsan iki düğüm birleşir. Çubuğun ortasına değen ama bağlı olmayan düğümde derinlik bağlantısı oluşmaz; oluşması için o çubuğu silip düğümden geçen iki çubuk ekle. Bu veri salt okunurdur.',
  };
}
