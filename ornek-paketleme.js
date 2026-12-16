// Örnek proje: yatay akışlı paketleme makinesi (flow-pack) — gofret, çikolata, bisküvi gibi tek parça ürünler için.
// Çizim Atölyesi'nin kendi tasarımıdır; belirli bir üreticinin makinesi değildir, marka / logo yoktur.
// Ölçüler mm. X: ürün akışı (besleme −X, çıkış +X), Y: yukarı, Z: derinlik (+Z operatör / ön yüz).
//
// Tasarım esasları (ayrıntı: Docs tasarım raporu):
//  - Çalışma yüksekliği (ürün taşıma yüzü) Y0 = 900. Örnek ürün: 120 × 40 × 20 gofret; film genişliği 2·(40 + 20) + 2·10 = 140.
//  - Besleme: ISO 606 08B zincir, 203,2 mm (16 hatve) aralıklı papuçlar; zincir kılavuzu UHMW-PE; dönüş kolunda yaylı gergi
//    pabucu; arka dişlide uzun delikli gergi (zincirin dişliden atlamasına karşı: sarım ≥ 180°, z 19, kılavuzlu giriş).
//  - Boyuna (alt) kaynak: 3 çift düşey milli makara (çekme · ısıtmalı kaynak · baskı/soğutma), dişli kutusunda m2 dişlilerle
//    tek motordan; çiftler z40–z40 (eksen arası 80 = makara Ø80 temas), çiftler arası z25 ara dişlilerle aynı yönde döner.
//    Arka (−Z) miller eksantrik burçta: makara baskısı burcu döndürerek ayarlanır, skala ve kilit kolu ile sabitlenir.
//  - Enine kaynak: iki rotorlu döner çene (her rotorda 2 çene, uç yarıçapı 80). Üst rotor yatakları dikey kızakta; çene
//    baskısı 2 adet ISO 6432 Ø25 silindirle sabit kuvvet (basınç regülatörü + manometre): aşınma ve ısıl uzama baskıyı
//    değiştirmez. En küçük çene aralığı dayama bloğu ile sınırlı (film yokken çeneler birbirini ezmez).
//    Rotorlar arkada m4 z40 eş dişlilerle senkron, alt rotor triger kayışla servo motordan.
//  - Çıkış bandı: tahrik tamburu bombeli (taç) — bant kendiliğinden ortalanır; kuyruk tamburu uzun delikli gergi kızağında,
//    iki yandan M10 gergi cıvatası ile paralel gerilir.
// Satın alınan elemanlar (motorlar, redüktörler, yataklar, ayaklar) Makine elemanları kütüphanesinden standart ölçülüdür.
import { gearOutline } from './mech.js?v=20261203a';
import { circlePts } from './logic.js?v=20261204a';
import { zincirCevre, zincirOlcu } from './disliler.js?v=20261203a';
import { ISO6432, geometri as pnoGeo } from './katalog/pnomatik.js?v=20261216e';
import { IEC_MOTOR, IEC_B14, NMRV } from './elemanlar.js?v=20261213c';

const r3 = (v) => Math.round(v * 1000) / 1000;

// Dişli dizisinde kavrama: komşuya doğru dişliyse karşısı boşluk göstermeli. Diş yönü (dünya açısı):
//  düşey eksenli (plane top) dişlide θ = −ry + k·360/z (X'ten Z'ye); rx 90 ile Z eksenli dişlide θ = ry + k·360/z (X'ten Y'ye).
const dis = (ry, z, eks) => (eks === 'y' ? -ry : ry);
export function disMi(g, aci) {   // g: { ry, z, eks }; aci: dünya açısı (derece) — o yönde diş mi?
  const t = 360 / g.z, f = ((((aci - dis(g.ry, g.z, g.eks)) % t) + t) % t) / t;
  return Math.min(f, 1 - f) < 1e-6;
}
export function bosMu(g, aci) { const t = 360 / g.z, f = ((((aci - dis(g.ry, g.z, g.eks)) % t) + t) % t) / t; return Math.abs(f - 0.5) < 1e-6; }
// b dişlisini a'ya kavrat: a'nın b'ye bakan yeri diş ise b orada boşluk, boşluk ise diş gösterir
function kavrat(a, b, aciAB) {
  const ters = aciAB + 180, isDis = disMi(a, aciAB);
  const hedef = isDis ? ters + 180 / b.z : ters;   // b'nin a'ya bakan yönü: boşluk (yarım adım kaydır) ya da diş
  b.ry = r3(b.eks === 'y' ? -hedef : hedef);
}

export function paketlemeMakinesi(P) {
  const parts = [];
  const add = (p) => { parts.push(p); return p; };
  const PAS = { mat: 'paslanmaz' }, KOYU = { color: '#374151', mat: 'celik' }, CELIK = { mat: 'celik' };
  const UHMW = { color: '#f1f5f9', mat: 'naylon' }, BANT = { color: '#e2e8f0', mat: 'naylon' };
  const FILM = { color: '#7c3f1d' }, URUN = { color: '#c8945a' }, SIYAH = { color: '#111827' }, MAVI = { color: '#1d4ed8' };
  // kutu: w X, l Z, h Y; (x, z) taban merkezi, y taban
  const B = (name, w, l, h, x, y, z, o = {}) => add(P('box', 'add', { name, w: r3(w), l: r3(l), h: r3(h), x: r3(x), y: r3(y), z: r3(z), ...o }));
  const cY = (name, d, h, x, y, z, o = {}) => add(P('cylinder', 'add', { name, d, h: r3(h), x: r3(x), y: r3(y), z: r3(z), ...o }));
  const cZ = (name, d, h, x, y, z0, o = {}) => add(P('cylinder', 'add', { name, d, h: r3(h), x: r3(x), y: r3(y), z: r3(z0), rx: 90, ...o }));
  const cX = (name, d, h, x0, y, z, o = {}) => add(P('cylinder', 'add', { name, d, h: r3(h), x: r3(x0), y: r3(y), z: r3(z), rz: -90, ...o }));
  const tZ = (name, d, di, h, x, y, z0, o = {}) => add(P('tube', 'add', { name, d, di, h: r3(h), x: r3(x), y: r3(y), z: r3(z0), rx: 90, ...o }));
  const tY = (name, d, di, h, x, y, z, o = {}) => add(P('tube', 'add', { name, d, di, h: r3(h), x: r3(x), y: r3(y), z: r3(z), ...o }));
  const oyY = (name, d, h, x, y, z) => add(P('cylinder', 'sub', { name, d, h: r3(h), x: r3(x), y: r3(y), z: r3(z) }));
  const oyZ = (name, d, h, x, y, z0) => add(P('cylinder', 'sub', { name, d, h: r3(h), x: r3(x), y: r3(y), z: r3(z0), rx: 90 }));
  const oyB = (name, w, l, h, x, y, z, o = {}) => add(P('box', 'sub', { name, w, l, h, x: r3(x), y: r3(y), z: r3(z), ...o }));
  // dişli (düz, ISO 53 evolvent profili mech.js) ve zincir dişlisi (ISO 606 B)
  const disli = (name, m, z, b, bore, x, y, zz, o = {}) => add(P('box', 'add', { name, type: 'sketch', mode: 'extrude', plane: 'top', h: b, x: r3(x), y: r3(y), z: r3(zz), gear: true, gm: m, gz: z, gb: bore,
    pts: gearOutline(m, z).map(([u, v]) => [r3(u), r3(v)]), more: [circlePts(0, 0, bore / 2, 48).map(([u, v]) => [r3(u), r3(v)])], ...CELIK, ...o }));
  const zincirDisli = (name, z, bore, x, y, z0) => {
    const o = zincirOlcu('08B', z);
    return add(P('box', 'add', { name, type: 'sketch', mode: 'extrude', plane: 'top', h: r3(o.bf), x: r3(x), y: r3(y), z: r3(z0), rx: 90, gear: true, gt: 'zincir', zn: '08B', gm: 2, gz: z, gb: bore,
      pts: zincirCevre('08B', z).map(([u, v]) => [r3(u), r3(v)]), more: [circlePts(0, 0, bore / 2, 48).map(([u, v]) => [r3(u), r3(v)])], ...CELIK }));
  };

  const Y0 = 900;                                         // ürün taşıma yüzü
  const yTop = 770;                                      // gövde üst tablası (alt yüzü); üst yüzü 780
  const URUN_L = 120, URUN_W = 40, URUN_H = 20;          // örnek ürün (gofret)
  const xJ = 380, Ys = Y0 + URUN_H / 2, Rj = 80, yJu = Ys + Rj, yJa = Ys - Rj;   // çene istasyonu: kaynak düzlemi, rotor eksenleri
  const xS1 = -790, xS0 = -2960, ySp = 831.4;            // besleme zinciri: tahrik ve arka dişli ekseni (08B z19 bölüm Ø77,16)
  const rSp = zincirOlcu('08B', 19).d / 2, yUstZ = ySp + rSp, yAltZ = ySp - rSp;   // zincir bölüm hattı: üst ve dönüş kolu
  const finX = [-330, -200, -70], finR = 39.9, finZ = 40;   // boyuna kaynak makara çiftleri (Ø79,8: 0,2 film aralığı)
  const xT0 = 560, xT1 = 2160;                           // çıkış bandı: kuyruk (Ø40) ve tahrik (Ø80 bombeli) tamburu

  // ================= 1) YAPI (önce: delikler bunları keser, sonra gelen mil / makara kesilmez) =================
  // gövde iskeleti: 40×40×2 kutu profil, X −700…1100, Z ±380, y 100…770
  add(P('frame', 'add', { name: 'Gövde iskeleti (kutu profil 40×40×2)', fr: 'table', pf: 'k40', fw: 1800, fd: 760, fh: yTop - 100, fs: 150, x: 200, y: 100, z: 0, ...PAS }));
  const tabla = B('Üst tabla 10 mm', 1800, 760, 10, 200, yTop, 0, PAS);
  for (const s of [-1, 1]) {
    B(s > 0 ? 'Ön kapak sacı 1,5 mm' : 'Arka kapak sacı 1,5 mm', 1800, 1.5, yTop - 100, 200, 100, s * 380.75, PAS);
    B('Dekor şeridi', 1800, 1, 36, 200, 640, s * 382, { color: '#334155' });
  }
  B('Uç kapak sacı 1,5 mm', 1.5, 760, yTop - 100, 1100.75, 100, 0, PAS);
  B('Motor taşıyıcı sacı', 300, 760, 10, xJ, 270, 0, PAS);
  // dişli kutusu (boyuna kaynak), tablanın altına asılı: taban 10 mm, duvarlar 8 mm
  B('Dişli kutusu tabanı', 400, 280, 10, -200, 690, 0, PAS);
  for (const s of [-1, 1]) B('Dişli kutusu yan duvarı', 400, 8, 70, -200, 700, s * 136, PAS);
  for (const x of [-396, -4]) B('Dişli kutusu alın duvarı', 8, 264, 70, x, 700, 0, PAS);
  // besleme kanalı: iki yan sac (3 mm), y 740…900
  for (const s of [-1, 1]) B('Besleme yan sacı', 2298, 3, 160, -1851, 740, s * 151.5, PAS);
  // çene istasyonu yan plakaları (20 mm, işlenmiş) ve üst rotor kızakları (30 mm)
  for (const s of [-1, 1]) B('Çene yan plakası 20 mm', 240, 20, 1260 - 600, xJ, 600, s * 160, PAS);
  for (const x of [250, 510]) B('Çene istasyonu traversi (gövdede)', 20, 680, 40, x, 730, 0, PAS);
  for (const s of [-1, 1]) B('Üst rotor kızağı (yatak taşıyıcı)', 190, 30, 155, xJ, 925, s * 200, PAS);
  // çıkış bandı yan sacları
  for (const s of [-1, 1]) B('Çıkış bandı yan sacı', 1695, 3, 85, 505 + 1695 / 2, 820, s * 166.5, PAS);
  // film duvarı (bobin ve makaralar buna bağlı), 15 mm
  B('Film duvarı 15 mm', 500, 15, 940, -400, 780, -337.5, PAS);
  // bağlantı braketleri (besleme kılavuz ayarı)
  const kilX = [-2600, -1800, -1000];
  for (const x of kilX) for (const s of [-1, 1]) B('Kılavuz ayar braketi', 30, 40, 30, x, Y0, s * 153, PAS);

  // ================= 2) DELİKLER (yalnız yukarıdaki yapıyı keser) =================
  oyB('Çene istasyonu açıklığı (tablada, köşe R10)', 240, 580, 12, xJ, yTop - 1, -55, { rv: 10 });
  for (const x of finX) for (const s of [-1, 1]) oyY('Makara mili geçişi Ø22', 22, 12, x, yTop - 1, s * finZ);
  oyY('Motor mili geçişi Ø21', 21, 12, -70, 689, -100);
  for (const s of [-1, 1]) {
    for (const [x, y] of [[xS1, ySp], [xS0, ySp]]) oyZ('Zincir mili geçişi Ø26', 26, 5, x, y, s > 0 ? 149 : -154);
    oyZ('Alt rotor mili geçişi Ø41', 41, 22, xJ, yJa, s > 0 ? 149 : -171);
    oyB('Üst rotor mili uzun deliği 42 × 90 (kızak boşluğu)', 42, 90, 22, xJ, yJu, s > 0 ? 149 : -171, { rx: 90, rv: 21 });
    oyZ('Üst rotor mili geçişi Ø41', 41, 32, xJ, yJu, s > 0 ? 184 : -216);
    oyB('Gergi uzun deliği 60 × 22 (kuyruk tamburu mili)', 60, 22, 5, xT0, Y0 - 22, s > 0 ? 164 : -169, { rx: 90, rv: 11 });
    oyZ('Tahrik tamburu mili geçişi Ø26', 26, 5, xT1, Y0 - 42, s > 0 ? 164 : -169);
    for (const x of kilX) oyZ('Kılavuz mili deliği Ø10,5', 10.5, 42, x, 915, s > 0 ? 132 : -174);
  }
  oyZ('Bobin mili geçişi Ø78', 78, 17, -400, 1500, -346);

  // ================= 3) BESLEME (papuçlu zincir) =================
  for (const s of [-1, 1]) B('Ürün kayma tablası 2 mm', 2305, 143, 2, -1847.5, Y0 - 2, s * 78.5, PAS);
  for (const x of [-2700, -2100, -1500, -900]) B('Kanal traversi', 30, 300, 20, x, 824, 0, PAS);
  B('Zincir kılavuzu (UHMW-PE)', 2030, 30, 20, -1865, 844, 0, UHMW);
  B('Zincir üst kolu (08B)', 2080, 17, 12, (xS0 + 45 + xS1 - 45) / 2, yUstZ - 6, 0, KOYU);
  B('Zincir dönüş kolu (08B)', 2080, 17, 12, (xS0 + 45 + xS1 - 45) / 2, yAltZ - 6, 0, KOYU);
  B('Gergi pabucu (UHMW-PE)', 300, 30, 10, -1000, yAltZ - 16, 0, UHMW);
  B('Gergi pabucu taşıyıcısı', 20, 300, 20, -1000, 740, 0, PAS);
  cY('Gergi yayı Ø16', 16, yAltZ - 16 - 760, -1000, 760, 0, { mat: 'celik', color: '#64748b' });
  for (const x of [xS1, xS0]) {
    zincirDisli(x === xS1 ? 'Tahrik zincir dişlisi 08B z19' : 'Arka (gergi) zincir dişlisi 08B z19', 19, 25.2, x, ySp, -3.6);
  }
  cZ('Tahrik mili Ø25', 25, 545, xS1, ySp, -200, CELIK);
  cZ('Arka zincir mili Ø25', 25, 400, xS0, ySp, -200, CELIK);
  // papuçlar ve ürünler: 16 hatve (203,2 mm) aralık
  const papucX = [];
  for (let x = -2880; x <= -900; x += 203.2) papucX.push(r3(x));
  for (const x of papucX) {
    B('Papuç gövdesi', 8, 8, Y0 + 2 - (yUstZ + 6), x, yUstZ + 6, 0, KOYU);
    B('Papuç itici', 8, 30, 28, x, Y0 + 2, 0, KOYU);
    B('Gofret 120×40×20', URUN_L, URUN_W, URUN_H, x + 4 + URUN_L / 2, Y0, 0, URUN);
  }
  for (const s of [-1, 1]) B('Ürün kılavuzu (ayarlı)', 2000, 3, 25, -1850, Y0, s * (URUN_W / 2 + 3.5), PAS);
  for (const x of kilX) for (const s of [-1, 1]) {
    cZ('Kılavuz ayar mili Ø10', 10, 175, x, 915, s > 0 ? URUN_W / 2 + 5 : -(URUN_W / 2 + 5) - 175, CELIK);
    cZ('Kılavuz ayar topuzu', 40, 18, x, 915, s > 0 ? 200 : -218, SIYAH);
  }
  B('Acil stop kutusu (besleme)', 60, 40, 60, -2800, 820, 173, { color: '#facc15' });
  cZ('Acil stop (besleme)', 40, 20, -2800, 850, 193, { color: '#dc2626' });
  B('Ürün sensörü (fotosel)', 30, 30, 30, -880, Y0 + 5, 170, SIYAH);
  B('Fotosel braketi', 30, 17, 5, -880, Y0, 161.5, PAS);
  for (const x of [-2600, -1600]) for (const s of [-1, 1]) B('Besleme ayağı (kutu 40×40)', 40, 40, 740 - 60, x, 60, s * 151.5, PAS);
  for (const x of [-2600, -1600]) B('Ayak bağlantı lamaı', 40, 263, 40, x, 300, 0, PAS);

  // ================= 4) FİLM AÇMA (bobin, fren, dans kolu, makaralar, fotosel) =================
  for (const x of [-630, -170]) B('Film duvarı desteği', 40, 35, 1650 - 780, x, 780, -362.5, PAS);
  cZ('Havalı mil Ø76 (genleşen)', 76, 530, -400, 1500, -400, CELIK);
  tZ('Bobin kovanı Ø90/76', 90, 76, 160, -400, 1500, -80, { color: '#b45309' });
  tZ('Film bobini Ø300 × 140', 300, 90, 140, -400, 1500, -70, FILM);
  for (const z of [-95, 80]) tZ('Bobin kilit bileziği', 110, 76, 15, -400, 1500, z, CELIK);
  tZ('Mil yatağı gövdesi', 120, 76.4, 20, -400, 1500, -365, PAS);
  tZ('Bobin fren diski (pnömatik fren)', 200, 76.4, 10, -400, 1500, -380, CELIK);
  B('Fren kaliperi', 40, 13, 50, -320, 1475, -388.5, { color: '#dc2626' });
  const mak = [[-620, 1680], [-180, 1680], [-180, 1300], [-430, 1220], [-460, 1060]];   // film makaraları (Ø50 × 480, duvardan)
  mak.forEach(([x, y], i) => cZ(i === 1 ? 'Dans makarası Ø50 (dans kolunda)' : 'Film makarası Ø50', 50, i === 1 ? 465 : 480, x, y, i === 1 ? -315 : -330, PAS));
  B('Dans kolu (mafsalı duvarda, x −260)', 100, 15, 24, -220, 1668, -322.5, PAS);
  cY('Dans kolu yayı', 14, 1705 - 1692, -235, 1692, -322.5, { color: '#64748b', mat: 'celik' });
  B('Yay askısı', 30, 15, 15, -235, 1705, -322.5, PAS);
  // film ağı: makara yüzeylerine teğet (0,6 mm boşluk), Ø300 bobinden
  const ag = (ad, [x1, y1, r1], [x2, y2, r2], yon) => {   // yon: +1 sol, −1 sağ teğet (dış teğet)
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = (-dy / L) * yon, ny = (dx / L) * yon;
    const a = [x1 + nx * r1, y1 + ny * r1], b = [x2 + nx * r2, y2 + ny * r2], M = Math.hypot(b[0] - a[0], b[1] - a[1]);
    add(P('box', 'add', { name: ad, w: r3(M), l: 140, h: 0.4, x: r3((a[0] + b[0]) / 2), y: r3((a[1] + b[1]) / 2 - 0.2), z: 0, rz: r3(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI), ...FILM }));
  };
  const R = (i) => [mak[i][0], mak[i][1], 25.6];
  ag('Film (bobin → makara)', [-400, 1500, 150.6], R(0), 1);
  ag('Film (makara → dans)', R(0), R(1), -1);
  ag('Film (dans → makara)', R(1), R(2), -1);
  ag('Film (makara → fotosel makarası)', R(2), R(3), -1);
  ag('Film (fotosel → giriş makarası)', R(3), R(4), 1);
  {
    const ox = -690 + 250 * Math.cos(15 * Math.PI / 180), oy = Y0 + 32 + 250 * Math.sin(15 * Math.PI / 180) + 3.6;
    ag('Film (giriş makarası → omuz)', R(4), [ox, oy, 0], 1);
  }
  B('Baskı işareti fotoseli', 30, 30, 30, -520, 1185, -100, SIYAH);
  B('Fotosel kolu', 20, 215, 15, -520, 1200, -222.5, PAS);
  B('Tarih kodlayıcı (sıcak baskı)', 70, 60, 60, -300, 1150, -300, { color: '#475569' });

  // ================= 5) ŞEKİLLENDİRME KUTUSU =================
  const xK0 = -690, xK1 = -420, KL = xK1 - xK0, kZ = URUN_W / 2 + 2;   // ürün + 2 mm
  for (const s of [-1, 1]) B('Şekillendirme kutusu taban yarısı', KL, kZ + 4 - 3, 3, (xK0 + xK1) / 2, Y0 - 4, s * (3 + (kZ + 4 - 3) / 2), PAS);
  for (const s of [-1, 1]) B('Şekillendirme kutusu yan katlayıcısı', KL, 3, 30, (xK0 + xK1) / 2, Y0 - 1, s * (kZ + 5.5), PAS);
  for (const s of [-1, 1]) B('Kenar (fin) kılavuz plakası', KL, 2, 20, (xK0 + xK1) / 2, Y0 - 24, s * 3, PAS);
  // omuz (yaka): girişte filmin üstten ürünün çevresine katlandığı eğik sac; 15° eğim
  const omuzA = 15, omuzL = 250;
  add(P('box', 'add', { name: 'Şekillendirme omzu (yaka)', w: omuzL, l: 2 * (kZ + 7), h: 3, x: r3(xK0 + (omuzL / 2) * Math.cos(omuzA * Math.PI / 180)), y: r3(Y0 + 32 + (omuzL / 2) * Math.sin(omuzA * Math.PI / 180)), z: 0, rz: omuzA, ...PAS }));
  for (const s of [-1, 1]) B('Kutu taşıyıcı plaka', KL, 65, 3, (xK0 + xK1) / 2, Y0 - 7, s * 37.5, PAS);
  for (const s of [-1, 1]) B('Kutu taşıyıcı dikmesi', 40, 40, Y0 - 7 - 780, -555, 780, s * 50, PAS);
  cZ('Yükseklik ayar volanı', 80, 12, -555, 840, 70, SIYAH);
  B('Volan kolu', 12, 12, 30, -530, 840, 88, SIYAH);

  // ================= 6) BOYUNA KAYNAK (3 çift makara + dişli kutusu) =================
  for (const s of [-1, 1]) B('Taşıma köprüsü (yarım)', 710, 77, 3, -65, Y0 - 3, s * 41.5, PAS);
  for (const x of [-395, -135, 250]) for (const s of [-1, 1]) B('Köprü dikmesi', 30, 30, Y0 - 3 - 780, x, 780, s * 60, PAS);
  B('Kenar yatırma kılavuzu (son düzenleme)', 250, 6, 10, 115, Y0 - 13, 0, PAS);
  const rolAd = ['Çekme makarası (tırtıllı, soğuk)', 'Kaynak makarası (ısıtmalı, desenli)', 'Baskı makarası (soğutmalı)'];
  finX.forEach((x, i) => {
    for (const s of [-1, 1]) {
      cY('Makara mili Ø20', 20, 870 - 700, x, 700, s * finZ, CELIK);
      cY(rolAd[i] + ' Ø' + String(2 * finR).replace('.', ','), 2 * finR, 25, x, 870, s * finZ, i === 0 ? CELIK : { color: '#b87333', mat: 'celik' });
    }
    tY('Eksantrik ayar burcu (skala, kilitli)', 50, 20.4, 10, x, 780, -finZ, { color: '#fbbf24', mat: 'celik' });
    B('Eksantrik kilit kolu', 40, 8, 8, x + 45, 781, -finZ, SIYAH);
  });
  // dişliler: çift z40 (eksen arası 80), ara z25 (+Z yanında, çiftler arası 130 = 40 + 25 + 40 − …: 65 = 40 + 25)
  const G = [];
  const gDef = (ad, z, x, zz, bore) => { const g = { ad, z, x, zz, bore, ry: 0, eks: 'y' }; G.push(g); return g; };
  const g1 = gDef('Dişli m2 z40 (1. çift ön)', 40, finX[0], finZ, 20.2), g1b = gDef('Dişli m2 z40 (1. çift arka)', 40, finX[0], -finZ, 20.2);
  const i1 = gDef('Ara dişli m2 z25', 25, (finX[0] + finX[1]) / 2, finZ, 15.2);
  const g2 = gDef('Dişli m2 z40 (2. çift ön)', 40, finX[1], finZ, 20.2), g2b = gDef('Dişli m2 z40 (2. çift arka)', 40, finX[1], -finZ, 20.2);
  const i2 = gDef('Ara dişli m2 z25', 25, (finX[1] + finX[2]) / 2, finZ, 15.2);
  const g3 = gDef('Dişli m2 z40 (3. çift ön)', 40, finX[2], finZ, 20.2), g3b = gDef('Dişli m2 z40 (3. çift arka)', 40, finX[2], -finZ, 20.2);
  const pin = gDef('Motor pinyonu m2 z20', 20, finX[2], -100, 19.2);
  const yon = (a, b) => Math.atan2(b.zz - a.zz, b.x - a.x) * 180 / Math.PI;
  for (const [a, b] of [[g1, g1b], [g1, i1], [i1, g2], [g2, g2b], [g2, i2], [i2, g3], [g3, g3b], [g3b, pin]]) kavrat(a, b, yon(a, b));
  for (const g of G) disli(g.ad, 2, g.z, 20, g.bore, g.x, 715, g.zz, { ry: g.ry });
  for (const x of [(finX[0] + finX[1]) / 2, (finX[1] + finX[2]) / 2]) cY('Ara dişli mili Ø15', 15, 60, x, 700, finZ, CELIK);

  // ================= 7) ENİNE KAYNAK (döner çeneler) =================
  for (const [ad, y] of [['Üst', yJu], ['Alt', yJa]]) {
    tZ(ad + ' çene rotoru Ø100 (mile kamalı)', 100, 40, 280, xJ, y, -140, CELIK);
    for (const a of [0, 180]) {
      const r = a * Math.PI / 180;
      add(P('box', 'add', { name: ad + ' kaynak çenesi (ısıtmalı' + (ad === 'Üst' ? ', tırtıklı bıçaklı)' : ', bıçak oluklu)'), w: 30, l: 260, h: 30, x: r3(xJ + 50 * Math.cos(r)), y: r3(y + 50 * Math.sin(r)), z: 0, rz: a - 90, color: '#9a3412', mat: 'celik' }));
    }
  }
  cZ('Üst rotor mili Ø40', 40, 610, xJ, yJu, -300, CELIK);
  cZ('Alt rotor mili Ø40', 40, 650, xJ, yJa, -340, CELIK);
  for (const y of [yJu, yJa]) tZ('Döner kontak (çene ısıtıcısı)', 70, 40, 30, xJ, y, 275, { color: '#475569' });
  // senkron dişlileri: m4 z40 (eksen arası 160 = 2·Rj)
  const su = { z: 40, ry: 0, eks: 'z' }, sa = { z: 40, ry: 0, eks: 'z' };
  kavrat(sa, su, 90);
  disli('Rotor senkron dişlisi m4 z40 (alt)', 4, 40, 20, 40.4, xJ, yJa, -300, { rx: 90, ry: sa.ry });
  disli('Rotor senkron dişlisi m4 z40 (üst)', 4, 40, 20, 40.4, xJ, yJu, -300, { rx: 90, ry: su.ry });
  tZ('Triger kasnağı HTD 8M (rotor)', 80, 40.4, 30, xJ, yJa, -335);
  // çene baskısı: 2 × ISO 6432 Ø25 × 25 (ters, rot aşağı kızağa basar)
  const yRot = 925 + 155;   // kızak üst yüzü
  const cg = pnoGeo({ aile: 'iso6432', olcu: '25', boy: 25 }), Yp = yRot + cg.rot[1];   // pim merkezi
  for (const s of [-1, 1]) {
    const zc = s * 200, ters = (ad, d, [y0, y1]) => cY(ad, d, y1 - y0, xJ, Yp - y0, zc, { rx: 180, ...(ad.includes('rot') ? { mat: 'paslanmaz' } : { color: '#cbd5e1', mat: 'aluminyum' }) });
    ters('Baskı silindiri ISO 6432 Ø25×25 gövde', cg.Dg, cg.govde);
    ters('Baskı silindiri burun dişi M22×1,5', cg.BE, cg.burun);
    ters('Baskı silindiri rot Ø' + ISO6432[25][0], cg.MM, cg.rot);
    add(P('box', 'add', { name: 'Baskı silindiri arka göz', w: 2 * cg.CD, l: cg.EW, h: r3(cg.goz[1] - cg.goz[0]), x: xJ, y: r3(Yp - cg.goz[0]), z: zc, rx: 180, color: '#cbd5e1', mat: 'aluminyum' }));
    for (const k of [-1, 1]) B('Silindir mafsal yanağı', 30, 4, 1260 - (Yp - 2), xJ, Yp - 2, zc + k * (cg.EW / 2 + 2), PAS);
    for (const x of [300, 460]) B('Kızak rayı', 15, 15, 1150 - 930, x, 930, s * 177.5, CELIK);
    B('En küçük çene aralığı dayaması (M12 ayar vidası, verniye)', 30, 45, 30, 455, 895, s * 192.5, { color: '#fbbf24', mat: 'celik' });
  }
  B('Çene köprüsü 15 mm', 240, 460, 15, xJ, 1260, 0, PAS);
  B('Hassas basınç regülatörü', 50, 50, 60, xJ, 1275, 0, { color: '#cbd5e1', mat: 'aluminyum' });
  cZ('Manometre (çene baskısı)', 63, 26, xJ, 1360, 25, { color: '#d4a017' });
  B('Aktarma köprüsü', 68, 300, 3, 504, Y0 - 3, 0, PAS);
  add(P('frame', 'add', { name: 'Çene koruma kapağı çerçevesi (polikarbonat panel — saydam, çizimde gösterilmez)', fr: 'box', pf: 'k20', fw: 520, fd: 760, fh: 540, x: xJ, y: 780, z: 0, ...PAS }));
  B('Kapak emniyet şalteri', 25, 20, 60, 107.5, 900, 370, { color: '#facc15' });
  // kayış: motor kasnağı (y 370) ↔ rotor kasnağı
  const yMot = 280 + IEC_MOTOR['90L'][0];
  tZ('Triger kasnağı HTD 8M (motor)', 80, 24.2, 30, xJ, yMot, -335);
  for (const k of [-1, 1]) B('Triger kayışı HTD 8M 30 mm', 2, 30, yJa - yMot, xJ + k * 41, yMot, -320, SIYAH);

  // ================= 8) ÇIKIŞ BANDI =================
  const yTk = Y0 - 2 - 20, yTt = Y0 - 2 - 40;   // tambur eksenleri (bant 2 mm)
  cZ('Kuyruk tamburu Ø40', 40, 320, xT0, yTk, -160, CELIK);
  for (const [z0, h] of [[-210, 50], [160, 50]]) cZ('Kuyruk tamburu göbek mili Ø20', 20, h, xT0, yTk, z0, CELIK);
  add(P('cone', 'add', { name: 'Tahrik tamburu bombeli yarı (Ø79,6 → Ø80)', d: 79.6, d2: 80, h: 160, x: xT1, y: yTt, z: -160, rx: 90, ...CELIK }));
  add(P('cone', 'add', { name: 'Tahrik tamburu bombeli yarı (Ø80 → Ø79,6)', d: 80, d2: 79.6, h: 160, x: xT1, y: yTt, z: 0, rx: 90, ...CELIK }));
  cZ('Tahrik tamburu göbek mili Ø25 (arka)', 25, 50, xT1, yTt, -210, CELIK);
  cZ('Tahrik tamburu göbek mili Ø25 (redüktör)', 25, 190, xT1, yTt, 160, CELIK);
  B('Bant üst kolu', xT1 - xT0, 300, 2, (xT0 + xT1) / 2, Y0 - 2, 0, BANT);
  const dyb = (yTt - 40) - (yTk - 20), Lb = Math.hypot(xT1 - xT0, dyb);
  add(P('box', 'add', { name: 'Bant dönüş kolu', w: r3(Lb), l: 300, h: 2, x: (xT0 + xT1) / 2, y: r3((yTk - 20 + yTt - 40) / 2 - 2), z: 0, rz: r3(Math.atan2(dyb, xT1 - xT0) * 180 / Math.PI), ...BANT }));
  B('Kayma tablası', 1550, 300, 3, (xT0 + 25 + xT1 - 25) / 2, Y0 - 5, 0, PAS);
  for (const x of [800, 1300, 1800]) B('Bant traversi', 30, 330, 20, x, Y0 - 25, 0, PAS);
  for (const s of [-1, 1]) {
    B('Gergi bloğu', 20, 30, 30, 625, Y0 - 48, s * 183, PAS);
    cX('Gergi cıvatası M10', 10, 615 - (xT0 + 43), xT0 + 43, Y0 - 33, s * 183, CELIK);
  }
  for (const x of [600, 1100, 1700]) B('Paket 130×44×24', 130, 44, 24, x, Y0, 0, FILM);
  for (const s of [-1, 1]) B('Çıkış ayağı (kutu 40×40, yan saca cıvatalı)', 40, 40, 860 - 60, 1900, 60, s * 188, PAS);
  B('Çıkış ayağı bağlantısı', 40, 336, 40, 1900, 300, 0, PAS);

  // ================= 9) FİLM TÜPÜ (kutudan çeneye) =================
  B('Film tüpü (ürünler içinde)', xJ - xK0, 2 * kZ, URUN_H + 4, (xK0 + xJ) / 2, Y0, 0, FILM);

  // ================= 10) PANO, HMI, PNÖMATİK =================
  B('Elektrik panosu kolonu', 400, 180, 1700 - 780, 850, 780, -290, PAS);
  B('HMI paneli (dokunmatik)', 320, 50, 230, 850, 1380, -175, { color: '#1f2937' });
  B('HMI ekranı', 280, 3, 180, 850, 1405, -148.5, { color: '#0ea5e9' });
  cZ('Acil stop halkası', 62, 4, 1000, 1250, -200, { color: '#facc15' });
  cZ('Acil stop', 40, 22, 1000, 1250, -196, { color: '#dc2626' });
  for (const [x, c] of [[760, '#16a34a'], [820, '#111827']]) cZ('Buton', 22, 12, x, 1250, -200, { color: c });
  cX('Ana şalter', 70, 15, 1050, 1300, -290, { color: '#dc2626' });
  B('Ana şalter kolu', 10, 50, 12, 1072, 1294, -290, { color: '#111827' });
  cY('Işıklı kule tabanı', 40, 40, 1000, 1700, -290, KOYU);
  [['#16a34a', 'yeşil'], ['#f59e0b', 'sarı'], ['#dc2626', 'kırmızı']].forEach(([c, ad], k) => cY('Işıklı kule (' + ad + ')', 60, 50, 1000, 1740 + 50 * k, -290, { color: c }));
  B('Valf ISO 5599-1 boyut 1 (5/2, yerleşim zarfı)', 51.6, 129, 43, 1127.3, 600, 160, { color: '#334155' });
  B('Hava şartlandırıcı (filtre-regülatör)', 60, 120, 180, 1131.5, 450, -90, { color: '#cbd5e1', mat: 'aluminyum' });
  cX('Şartlandırıcı manometresi', 40, 15, 1161.5, 600, -90, { color: '#d4a017' });

  // ================= hazır elemanlar =================
  const el = [];
  for (const x of [-680, 1080]) for (const s of [-1, 1]) el.push({ o: { tur: 'ayak', olcu: 'M16' }, yer: { x, y: 0, z: s * 360 } });
  for (const x of [-2600, -1600]) for (const s of [-1, 1]) el.push({ o: { tur: 'ayak', olcu: 'M12' }, yer: { x, y: 0, z: s * 151.5 } });
  for (const s of [-1, 1]) el.push({ o: { tur: 'ayak', olcu: 'M12' }, yer: { x: 1900, y: 0, z: s * 188 } });
  // besleme zinciri yatakları ve tahrik (NMRV050 + 71M, motor aşağı)
  for (const x of [xS1, xS0]) for (const s of [-1, 1]) el.push({ o: { tur: 'ucf', olcu: 205, sac: 3 }, yer: { x, y: ySp, z: s * 153, rx: s * 90 } });
  const nm = (xs, ys, zR, mot) => {
    const yE = Math.max(IEC_B14[mot][2], IEC_MOTOR[mot][9]) / 2, aR = NMRV['050'][0], Xr = NMRV['050'][1];
    const xFl = -(Xr * 0.84 / 2 + Xr * 0.12 + 8 + 10);
    el.push({ o: { tur: 'nmrv', olcu: '050' }, yer: { x: xs, y: ys, z: zR, rz: 90 } });
    el.push({ o: { tur: 'motor', olcu: mot, varyant: 'b14' }, yer: { x: xs + aR, y: ys + xFl, z: zR - yE, rx: 90, rz: 90 } });
  };
  nm(xS1, ySp, 295, '71M');
  // çene rotoru yatakları UCF208: alt rotor yan plakada (z ±170), üst rotor kızakta (z ±215)
  for (const s of [-1, 1]) {
    el.push({ o: { tur: 'ucf', olcu: 208, sac: 20 }, yer: { x: xJ, y: yJa, z: s * 170, rx: s * 90 } });
    el.push({ o: { tur: 'ucf', olcu: 208, sac: 30 }, yer: { x: xJ, y: yJu, z: s * 215, rx: s * 90 } });
  }
  // çene servo motoru (IEC 90L gövde yer tutucu), mil −Z
  el.push({ o: { tur: 'motor', olcu: '90L', varyant: 'b3' }, yer: { x: xJ, y: 280, z: -300, ry: 90 } });
  // boyuna kaynak motoru: 80M B14, mil yukarı, dişli kutusu tabanına flanşlı
  el.push({ o: { tur: 'motor', olcu: '80M', varyant: 'b14' }, yer: { x: finX[2] + Math.max(IEC_B14['80M'][2], IEC_MOTOR['80M'][9]) / 2, y: 690, z: -100, rz: 90 } });
  // çıkış bandı yatakları ve tahrik
  for (const s of [-1, 1]) {
    el.push({ o: { tur: 'ucf', olcu: 204, sac: 3 }, yer: { x: xT0, y: yTk, z: s * 168, rx: s * 90 } });
    el.push({ o: { tur: 'ucf', olcu: 205, sac: 3 }, yer: { x: xT1, y: yTt, z: s * 168, rx: s * 90 } });
  }
  nm(xT1, yTt, 300, '71M');

  const tip = 'Kendi tasarımımız yatay paketleme makinesi (flow-pack). Görünüm sekmesinde "Sunum görünümü"nü aç. Besleme zinciri → film açma → şekillendirme kutusu → 3 çift boyuna kaynak makarası → döner çeneler → çıkış bandı. Motorlar, redüktörler ve yataklar standart ölçülüdür (🧰 Makine elemanları). Çene baskısı pnömatik (sabit kuvvet), makara baskısı eksantrik burçla ayarlanır.';
  return { parts, elemanlar: el, tip, disliler: G };
}
