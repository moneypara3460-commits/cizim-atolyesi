// İş emri: modelden atölyeye verilecek iş emri (parça listesi, önerilen işlem sırası, profil kesim listesi, satın alınacaklar,
// montaj sırası, kontrol listesi, imza alanları). Veri kısmı saftır (tests/isemri.test.mjs); sayfa çizimi tarayıcıda (canvas).
// İLKE: işlem sırası parça türünden çıkarılan ÖNERİDİR (ustanın onayı gerekir); süre ve fiyat yazılmaz (uydurulmaz).
import { partDims, frameCalc, sheetCalc, TYPE_LABEL } from './logic.js?v=20261204a';

const yuvar = (v) => Math.round(v * 10) / 10;
const sayi = (v) => String(yuvar(v)).replace('.', ',');

// Parça türünden işlem rotası (istasyon, iş). Hazır / standart parça üretilmez, satın alınır.
export function islemler(p) {
  const f = (v) => sayi(Number(v) || 0);
  if (p.std || p.eleman) return [['Satın alma', 'Standart / hazır parça: ' + (p.std && p.std.yazi ? p.std.yazi : p.eleman && p.eleman.ad ? p.eleman.ad : (p.name || 'parça'))]];
  switch (p.type) {
    case 'box': return [['Testere', 'Hammadde kesimi (blok / lama)'], ['Freze', 'Ölçüye getirme ' + partDims(p, f) + (p.r > 0 ? ', R' + f(p.r) + ' yuvarlama' : '') + (p.c > 0 ? ', ' + f(p.c) + ' pah' : '')]];
    case 'cylinder': case 'cone': return [['Testere', 'Çubuk kesimi'], ['Torna', 'Tornalama ' + partDims(p, f) + (p.thread ? ', dış diş ' + p.thread : '')]];
    case 'tube': return [['Testere', 'Boru kesimi'], ['Torna', 'Alın / iç-dış çap işleme ' + partDims(p, f)]];
    case 'sphere': return [['Torna', 'Küre tornalama Ø' + f(p.d)]];
    case 'sketch':
      if (p.gear) return [['Testere', 'Hammadde kesimi'], ['Torna', 'Dişli taslağı'], ['Dişli', 'Diş açma (azdırma / freze)']];
      if (p.mode === 'revolve') return [['Testere', 'Çubuk kesimi'], ['Torna', 'Profil tornalama']];
      return Number(p.h) <= 25
        ? [['Lazer / su jeti', 'Kontur kesim, kalınlık ' + f(p.h)]]
        : [['Testere', 'Hammadde kesimi'], ['Freze', 'Kontur işleme, kalınlık ' + f(p.h)]];
    case 'sweep': return [['Testere', 'Çubuk / boru kesimi'], ['Büküm', 'Çubuk / boru bükme (yol boyunca)']];
    case 'loft': return [['Freze', '3B yüzey işleme']];
    case 'sheet': {
      const c = sheetCalc(p);
      const r = [['Lazer / plazma', 'Açınım kesimi ' + f(c.flatL) + ' × ' + f(c.W) + ', sac ' + f(c.T)]];
      if (c.bends && c.bends.length) r.push(['Abkant', c.bends.length + ' büküm (iç R' + f(p.sr) + ')']);
      return r;
    }
    case 'frame': {
      const c = frameCalc(p);
      return [['Testere', 'Profil kesimi: ' + c.members.length + ' parça (kesim listesine bak)'], ['Kaynak', 'Konstrüksiyon kaynağı'], ['Taşlama / boya', 'Çapak, dikiş taşlama, yüzey hazırlığı']];
    }
    case 'mesh': return [['Belirlenmedi', 'Tarama / tek parça ağ: üretim yöntemini usta belirler']];
    default: return [['Belirlenmedi', 'Üretim yöntemini usta belirler']];
  }
}

// İstasyonların atölye sırası (önce kesim, sonra şekil verme, en son birleştirme ve yüzey)
const SIRA = ['Satın alma', 'Testere', 'Lazer / su jeti', 'Lazer / plazma', 'Abkant', 'Büküm', 'Torna', 'Freze', 'Dişli', 'Delik', 'Kaynak', 'Taşlama / boya', 'Belirlenmedi'];

// girdi: { proje, adet, parcalar (uygulamanın parça listesi), malzeme(p) → ad (sonu " *": parçaya seçilmemiş, genel ayar), kaynakDikis (sayı | null),
//          montaj ([metin] | null), tarih (Date), no (iş emri no) }
export function isEmriVerisi({ proje = 'model', adet = 1, parcalar = [], malzeme = () => '', kaynakDikis = null, montaj = null, tarih = new Date(), no = '' } = {}) {
  const N = Math.max(1, Math.round(Number(adet) || 1));
  const gorunur = parcalar.filter((q) => !q.hidden && !q.aux);
  const ana = gorunur[0];
  const liste = [], oyuklar = [], satin = new Map(), kesim = new Map(), uyarilar = [];
  gorunur.forEach((p, i) => {
    if (i > 0 && p.op === 'sub') { oyuklar.push(p); return; }
    const isl = islemler(p);
    const satir = { no: liste.length + 1, ad: p.name || (TYPE_LABEL[p.type] || p.type) + ' ' + (liste.length + 1), tur: p.std || p.eleman ? 'Hazır parça' : TYPE_LABEL[p.type] || p.type, olcu: partDims(p, sayi), malzeme: p.std || p.eleman ? '' : malzeme(p) || '', adet: N, islemler: isl };
    liste.push(satir);
    if (p.std || p.eleman) { const k = isl[0][1]; satin.set(k, (satin.get(k) || 0) + N); }
    if (p.type === 'frame') {
      const c = frameCalc(p);
      for (const g of c.cut) { const k = g.pr.name + '|' + g.len + '|' + g.cut; const o = kesim.get(k) || { profil: g.pr.name, boy: g.len, kesim: g.cut, adet: 0, rol: g.role }; o.adet += g.qty * N; kesim.set(k, o); }
      for (const u of c.uyarilar || []) uyarilar.push(satir.ad + ': ' + u);
    }
    if (p.type === 'sheet') { const c = sheetCalc(p); if (c.err) uyarilar.push(satir.ad + ': ' + c.err); }
  });
  // delik / oyuklar ana parçaya (ilk parça) ya da genel işlem olarak eklenir
  if (oyuklar.length) {
    const yazi = oyuklar.map((q) => (q.name ? q.name + ' ' : '') + partDims(q, sayi)).join('; ');
    const hedef = liste.find((s) => s.ad === (ana && ana.name)) || liste[0];
    if (hedef) hedef.islemler = [...hedef.islemler, ['Delik', 'Delik / oyuk: ' + yazi]];
  }
  // istasyonlara göre işlem sırası
  const ist = new Map();
  for (const s of liste) for (const [i, is] of s.islemler) { const a = ist.get(i) || []; a.push({ no: s.no, ad: s.ad, is }); ist.set(i, a); }
  // montaj kaynağı (Kaynak sekmesindeki onaylı plan)
  if (kaynakDikis > 0) ist.set('Kaynak', [...(ist.get('Kaynak') || []), { no: null, ad: 'Montaj', is: kaynakDikis + ' kaynak dikişi (Kaynak sekmesindeki plan)' }]);
  const operasyonlar = SIRA.filter((k) => ist.has(k)).map((k, i) => ({ sira: (i + 1) * 10, istasyon: k, isler: ist.get(k) }));
  const kontrol = [
    'Ölçüler teknik resme göre kontrol edildi (kumpas / mikrometre / metre)',
    'Çapaklar alındı, keskin kenarlar kırıldı',
    ...(ist.has('Kaynak') ? ['Kaynak dikişleri gözle kontrol edildi (çatlak, gözenek, yanma oluğu yok)'] : []),
    ...(ist.has('Abkant') ? ['Büküm açıları gönyeyle / açı ölçerle kontrol edildi'] : []),
    ...(satin.size ? ['Hazır parçalar (cıvata, rulman…) eksiksiz ve doğru ölçüde'] : []),
    'Montaj sonrası hareketli parçalar sıkışmadan çalışıyor',
    'Yüzey (boya / kaplama) ve etiketleme tamam',
  ];
  return {
    baslik: 'İŞ EMRİ', proje, no, adet: N, tarih,
    parcalar: liste,
    operasyonlar,
    kesim: [...kesim.values()].sort((a, b) => a.profil.localeCompare(b.profil, 'tr') || b.boy - a.boy),
    satinAlma: [...satin.entries()].map(([ad, adet]) => ({ ad, adet })),
    montaj: montaj && montaj.length ? montaj : null,
    kontrol,
    uyarilar,
    not: 'İşlem sırası parça türünden çıkarılmış bir öneridir; tezgâh, tolerans ve yöntem ustanın onayıyla kesinleşir. Süre ve fiyat bu belgede yoktur (Maliyet sekmesine bak).',
  };
}

// A4 sayfaları (canvas). Dönüş: [HTMLCanvasElement]
export function isEmriSayfalari(V, belge = document) {
  const W = 1240, H = 1754, M = 70, sayfalar = [];
  let g, y;
  const tarih = V.tarih instanceof Date ? V.tarih.toLocaleDateString('tr-TR') : String(V.tarih || '');
  const yeni = () => {
    const c = belge.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); sayfalar.push(c); y = M;
    g.fillStyle = '#64748b'; g.font = '18px sans-serif';
    g.fillText('Çizim Atölyesi · İş emri ' + (V.no || '') + ' · ' + V.proje, M, H - 40);
    g.fillText('Sayfa ' + sayfalar.length, W - M - 90, H - 40);
  };
  const yer = (h) => { if (y + h > H - 90) yeni(); };
  const font = (s, b) => { g.font = (b ? 'bold ' : '') + s + 'px sans-serif'; };
  const sar = (txt, x, maxW, s, renk = '#0f172a', b = false) => {
    font(s, b); g.fillStyle = renk; const lh = s * 1.35; let satir = '';
    for (const k of String(txt).split(/\s+/)) {
      const t = satir ? satir + ' ' + k : k;
      if (g.measureText(t).width > maxW && satir) { yer(lh); g.fillText(satir, x, y + s); y += lh; satir = k; } else satir = t;
    }
    if (satir) { yer(lh); g.fillText(satir, x, y + s); y += lh; }
  };
  const baslik = (t) => { y += 18; yer(70); font(30, true); g.fillStyle = '#0f172a'; g.fillText(t, M, y + 30); y += 46; g.strokeStyle = '#cbd5e1'; g.beginPath(); g.moveTo(M, y - 6); g.lineTo(W - M, y - 6); g.stroke(); };
  const tablo = (kolonlar, satirlar) => {
    font(18, true); g.fillStyle = '#475569'; yer(34);
    kolonlar.forEach(([t, x]) => g.fillText(t, M + x, y + 18)); y += 30;
    for (const r of satirlar) {
      // satırın en uzun hücresine göre yükseklik (son kolon sarılır)
      font(18);
      const sonX = M + kolonlar[kolonlar.length - 1][1], sonW = W - M - sonX;
      const parca = []; let s = '';
      for (const k of String(r[r.length - 1]).split(/\s+/)) { const t = s ? s + ' ' + k : k; if (g.measureText(t).width > sonW && s) { parca.push(s); s = k; } else s = t; }
      if (s) parca.push(s);
      const h = Math.max(1, parca.length) * 24 + 8;
      yer(h); g.fillStyle = '#0f172a';
      r.slice(0, -1).forEach((v, i) => { let t = String(v); const mw = kolonlar[i + 1][1] - kolonlar[i][1] - 10; while (g.measureText(t).width > mw && t.length > 2) t = t.slice(0, -2); g.fillText(t === String(v) ? t : t + '…', M + kolonlar[i][1], y + 18); });
      parca.forEach((p, i) => g.fillText(p, sonX, y + 18 + i * 24));
      y += h; g.strokeStyle = '#e2e8f0'; g.beginPath(); g.moveTo(M, y - 4); g.lineTo(W - M, y - 4); g.stroke();
    }
  };
  yeni();
  font(48, true); g.fillStyle = '#0f172a'; g.fillText(V.baslik, M, y + 40); y += 70;
  const bilgi = [['Proje', V.proje], ['İş emri no', V.no || '—'], ['Tarih', tarih], ['Adet', String(V.adet)], ['Parça çeşidi', String(V.parcalar.length)]];
  font(22);
  for (const [k, v] of bilgi) { g.fillStyle = '#475569'; g.fillText(k, M, y + 22); g.fillStyle = '#0f172a'; font(22, true); g.fillText(String(v), M + 220, y + 22); font(22); y += 34; }
  if (V.uyarilar.length) { y += 6; for (const u of V.uyarilar) sar('⚠ ' + u, M, W - 2 * M, 20, '#b45309'); }
  baslik('Parça listesi');
  tablo([['No', 0], ['Parça', 60], ['Ölçü', 420], ['Malzeme', 760], ['Adet', 960], ['Tür', 1040]], V.parcalar.map((p) => [p.no, p.ad, p.olcu, p.malzeme || '—', p.adet, p.tur]));
  if (V.parcalar.some((p) => / \*$/.test(p.malzeme))) sar('* Bu parçaya malzeme seçilmemiş; genel malzeme ayarı yazıldı. Üretimden önce doğrula.', M, W - 2 * M, 17, '#b45309');
  baslik('İşlem sırası (öneri)');
  for (const o of V.operasyonlar) {
    yer(40); font(22, true); g.fillStyle = '#1d4ed8'; g.fillText(o.sira + '  ' + o.istasyon, M, y + 22); y += 34;
    for (const is of o.isler) sar((is.no ? is.no + '. ' + is.ad : is.ad) + ' — ' + is.is, M + 30, W - 2 * M - 30, 19);
    y += 4;
  }
  if (V.kesim.length) { baslik('Profil kesim listesi'); tablo([['Profil', 0], ['Boy (mm)', 380], ['Kesim', 560], ['Adet', 720], ['Yeri', 820]], V.kesim.map((k) => [k.profil, sayi(k.boy), k.kesim, k.adet, k.rol])); }
  if (V.satinAlma.length) { baslik('Satın alınacak hazır parçalar'); tablo([['Adet', 0], ['Parça', 100]], V.satinAlma.map((s) => [s.adet, s.ad])); }
  if (V.montaj) { baslik('Montaj sırası'); V.montaj.forEach((m, i) => sar((i + 1) + '. ' + m, M, W - 2 * M, 19)); }
  baslik('Kontrol listesi');
  for (const k of V.kontrol) { yer(34); g.strokeStyle = '#334155'; g.lineWidth = 2; g.strokeRect(M, y + 2, 22, 22); g.lineWidth = 1; sar(k, M + 40, W - 2 * M - 40, 20); y += 4; }
  baslik('Onay');
  yer(130);
  const kutu = (W - 2 * M - 30) / 4;
  ['Hazırlayan', 'Üreten', 'Kontrol eden', 'Teslim alan'].forEach((t, i) => {
    const x = M + i * (kutu + 10); g.strokeStyle = '#94a3b8'; g.strokeRect(x, y, kutu, 110);
    font(18, true); g.fillStyle = '#475569'; g.fillText(t, x + 10, y + 26); font(15); g.fillText('Ad / imza / tarih', x + 10, y + 100);
  });
  y += 130;
  sar(V.not, M, W - 2 * M, 17, '#64748b');
  return sayfalar;
}
