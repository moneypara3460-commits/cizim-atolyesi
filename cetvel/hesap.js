// Telefon cetveli: saf hesaplar (tarayıcıya ve sensöre bağlı değil; tests/cetvel.test.mjs denetler).
// Eksenler cihazın kendi eksenleridir (W3C DeviceOrientation): x ekranın sağına, y ekranın üstüne, z ekrandan dışarı.
// Açılar derece.

const R = Math.PI / 180;
const D = 180 / Math.PI;

// Kart (ISO/IEC 7810 ID-1: banka / kimlik kartı) ve A4 (ISO 216) ölçüleri, mm
export const REFERANS = {
  kart: { ad: 'Banka / kimlik kartı (ISO/IEC 7810 ID-1)', uzun: 85.6, kisa: 53.98 },
  a4: { ad: 'A4 kâğıt (ISO 216)', uzun: 297, kisa: 210 },
};
export const GONYE_TOL = 0.5;            // gönye kabul toleransı (°)
export const HEDEFLER = [0, 45, 90];     // gönye hedefleri (°)

// (-180, 180]
export const sar180 = (a) => { let x = ((a + 180) % 360 + 360) % 360 - 180; return x === -180 ? 180 : x; };
// (-90, 90]: bir kenarın iki ucu aynı doğrudur (0° ile 180° aynı kenar)
export const sar90 = (a) => { let x = ((a + 90) % 180 + 180) % 180 - 90; return x === -90 ? 90 : x; };

// deviceorientation beta / gamma → cihaz ekseninde yerçekimi yönü (birim vektör).
// Düz masada ekran yukarı: (0, 0, -1); dik tutulan telefon (portre): (0, -1, 0); sağ kenar aşağı eğik: gx > 0.
export function yercekimi(beta, gamma) {
  const b = (+beta || 0) * R, g = (+gamma || 0) * R;
  return { gx: Math.cos(b) * Math.sin(g), gy: -Math.sin(b), gz: -Math.cos(b) * Math.cos(g) };
}

// Gürültü süzme: önceki ve yeni vektörün ağırlıklı ortalaması, birim uzunluğa getirilir (k: yeni okumanın payı)
export function yumusat(onceki, yeni, k = 0.2) {
  if (!onceki) return yeni;
  const x = onceki.gx + (yeni.gx - onceki.gx) * k, y = onceki.gy + (yeni.gy - onceki.gy) * k, z = onceki.gz + (yeni.gz - onceki.gz) * k;
  const n = Math.hypot(x, y, z) || 1;
  return { gx: x / n, gy: y / n, gz: z / n };
}

// Telefon masada mı (ekran yukarı / aşağı) yoksa kenarı üstünde mi duruyor
export const mod = (g) => (Math.abs(g.gz) > 0.7 ? 'duz' : 'kenar');

// Düz mod (su terazisi): eğim bileşenleri. egimX: sağ kenar aşağıdaysa +; egimY: üst kenar aşağıdaysa +.
// toplam: yüzeyin yatayla açısı. kabarcik: ekranda kabarcığın yönü (CSS ekseni, -1…1; kabarcık yüksek tarafa kaçar).
export function duzOlcum(g, kal = { x: 0, y: 0 }) {
  const yuz = g.gz <= 0 ? 1 : -1;  // ekran aşağı dönükse işaretler ters
  const egimX = Math.atan2(g.gx, -g.gz * yuz) * D * yuz - (kal.x || 0);
  const egimY = Math.atan2(g.gy, -g.gz * yuz) * D * yuz - (kal.y || 0);
  const toplam = Math.hypot(egimX, egimY);
  const s = (a) => Math.max(-1, Math.min(1, a / 10));   // ±10° kenara dayanır
  return { egimX, egimY, toplam, kabarcik: { x: -s(egimX), y: s(egimY) }, terazi: toplam <= GONYE_TOL };
}

// Kenar modu (açı ölçer / gönye): telefon bir kenarı üstünde, ekran düşey düzlemde.
// donus: portre-dikten saat yönünün tersine dönüş (°). kenar: yüzeye dayanan kenar ('uzun' ya da 'kisa'; kullanıcı seçer:
// 45°'nin üstündeki eğimde iki kenarın yatayla açıları birbirinin tümleri olduğundan sensör hangisinin dayandığını bilemez).
// aci: dayanan kenarın yatayla açısı 0…90. kal: kalibrasyon farkı, sifir: "sıfırla" ile alınan başlangıç (iki yüzey arası açı).
export function kenarOlcum(g, { kenar = 'uzun', kal = 0, sifir = null } = {}) {
  const donus = Math.atan2(-g.gx, -g.gy) * D;
  let egim = sar90((kenar === 'uzun' ? donus - 90 : donus) - kal);
  if (sifir !== null) egim = sar90(egim - sifir);
  const aci = Math.abs(egim);
  // en yakın gönye hedefi (0° yatay, 45°, 90° dikey)
  let hedef = HEDEFLER[0], sapma = Infinity;
  for (const h of HEDEFLER) { const d = Math.abs(aci - h); if (d < sapma) { sapma = d; hedef = h; } }
  return { donus, egim, aci, kenar, hedef, sapma, gonye: sapma <= GONYE_TOL };
}

// Kalibrasyon (ters çevirme yöntemi): aynı yüzeyde iki okuma; telefon kendi düzleminde 180° çevrilerek.
// Gerçek açı t, sensör hatası e: o1 = t + e, o2 = -t + e → e = (o1 + o2) / 2.
export const kalibre = (o1, o2) => (o1 + o2) / 2;

// Dengede mi: son okumaların yayılımı eşikten küçükse ölçü sabittir
export function sabitMi(son, esik = 0.15) {
  if (!son || son.length < 8) return false;
  let a = Infinity, b = -Infinity;
  for (const v of son) { if (v < a) a = v; if (v > b) b = v; }
  return b - a <= esik;
}

// ---------------- ekran cetveli ----------------
// Kart ekrana konup çerçeve kartın kenarına oturtulunca: 1 mm kaç CSS pikseli
export const pxMm = (kartGenislikPx, kartMm = REFERANS.kart.uzun) => kartGenislikPx / kartMm;
// Telefon ekranında makul aralık (yaklaşık 2–12 px/mm); dışındaysa kalibrasyon yanlış
export const pxMmGecerli = (v) => Number.isFinite(v) && v >= 2 && v <= 12;

// ---------------- fotoğraftan ölçü ----------------
const mesafe = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// 8x8 doğrusal denklem (Gauss, kısmi pivot)
function coz(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}

// 4 nokta eşlemesinden izdüşüm dönüşümü (homografi): kaynak [x,y] → hedef [u,v]. Dönüş: 3x3 (h33 = 1) ya da null.
export function homografi(kaynak, hedef) {
  if (kaynak.length !== 4 || hedef.length !== 4) return null;
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = kaynak[i], [u, v] = hedef[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const h = coz(A, b);
  return h ? [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]] : null;
}
export function uygula(H, [x, y]) {
  const w = H[2][0] * x + H[2][1] * y + H[2][2];
  return [(H[0][0] * x + H[0][1] * y + H[0][2]) / w, (H[1][0] * x + H[1][1] * y + H[1][2]) / w];
}

// Dört köşe hangi sırayla işaretlenirse işaretlensin: merkez etrafında açıya göre dizer, sol üste en yakın olandan başlar
export function koseSirala(k) {
  const cx = k.reduce((s, p) => s + p[0], 0) / 4, cy = k.reduce((s, p) => s + p[1], 0) / 4;
  const d = [...k].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  let bas = 0, en = Infinity;
  d.forEach((p, i) => { const s = p[0] + p[1]; if (s < en) { en = s; bas = i; } });
  return [...d.slice(bas), ...d.slice(0, bas)];   // görüntüde y aşağı: sol üst, sağ üst, sağ alt, sol alt
}

// İçbükey / üst üste köşe: dörtgen dışbükey mi (ve alanı yeterli mi)
export function disbukeyMi(k) {
  let isaret = 0;
  for (let i = 0; i < 4; i++) {
    const a = k[i], b = k[(i + 1) % 4], c = k[(i + 2) % 4];
    const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(z) < 1e-9) return false;
    if (!isaret) isaret = Math.sign(z); else if (Math.sign(z) !== isaret) return false;
  }
  return true;
}

// Referans dikdörtgenin (kart / A4) 4 köşesinden görüntü → mm düzlem dönüşümü. Görüntüde uzun görünen kenar
// referansın uzun kenarı sayılır. Dönüş: { H, koseler } ya da { hata }.
export function referansDonusum(koseler, ref) {
  if (!koseler || koseler.length !== 4) return { hata: 'Referansın 4 köşesini işaretle' };
  const k = koseSirala(koseler);
  if (!disbukeyMi(k)) return { hata: 'Köşeler bir dörtgen oluşturmuyor; köşeleri sırayla, tam köşeye koy' };
  const yatay = (mesafe(k[0], k[1]) + mesafe(k[3], k[2])) / 2, dusey = (mesafe(k[1], k[2]) + mesafe(k[0], k[3])) / 2;
  const [W, Hh] = yatay >= dusey ? [ref.uzun, ref.kisa] : [ref.kisa, ref.uzun];
  const H = homografi(k, [[0, 0], [W, 0], [W, Hh], [0, Hh]]);
  return H ? { H, koseler: k } : { hata: 'Dönüşüm hesaplanamadı; köşeleri yeniden işaretle' };
}

// İki noktanın düzlemdeki gerçek uzaklığı (mm) ve dokunma hatasından gelen belirsizlik (± mm).
// donustur: görüntü pikseli → mm düzlem noktası. hataPx: noktayı koyarken yapılabilecek kayma (görüntü pikseli).
export function olc(donustur, a, b, hataPx = 3) {
  const A = donustur(a), B = donustur(b);
  const mm = mesafe(A, B);
  let pay = 0;
  for (const [p, q] of [[a, b], [b, a]]) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const P = donustur([p[0] + dx * hataPx, p[1] + dy * hataPx]), Q = donustur(q);
      pay = Math.max(pay, Math.abs(mesafe(P, Q) - mm));
    }
  }
  return { mm, pay };
}

// İki noktalı referans (bilinen uzunluk): ölçek dönüşümü (eğik fotoğrafta düzeltme yapılamaz)
export function olcekDonusum(r1, r2, refMm) {
  const px = mesafe(r1, r2);
  if (!(px > 5) || !(refMm > 0)) return { hata: 'Referansın iki ucunu birbirinden uzak işaretle ve uzunluğunu yaz' };
  const k = refMm / px;
  return { donustur: (p) => [p[0] * k, p[1] * k], k };
}

// Ekranda gösterim: 0,1 mm hassasiyetle; belirsizlik yuvarlanarak (dürüst gösterim: "≈ 152 ± 2 mm")
export function olcuYazi(mm, pay) {
  const h = pay >= 5 ? 0 : 1;
  const f = (v, n) => v.toFixed(n).replace('.', ',');
  return '≈ ' + f(mm, h) + ' mm' + (pay > 0 ? ' ± ' + f(Math.max(pay, 0.1), pay >= 5 ? 0 : 1) + ' mm' : '');
}
