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
import { ISO6432, geometri as pnoGeo } from './katalog/pnomatik.js?v=20261216j';
import { IEC_MOTOR, IEC_B14, NMRV, SERVO, PLANET, KAPLIN } from './elemanlar.js?v=20261213c';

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
  // XY düzleminde kroki, Z boyunca h (rx 90: kroki (u, v) → dünya (u, −v)); dunya: [[X, Y]] dünya koordinatı, z0 taban
  const skZ = (name, dunya, delikler, h, z0, o = {}) => add(P('box', 'add', { name, type: 'sketch', mode: 'extrude', plane: 'top', h: r3(h), x: 0, y: 0, z: r3(z0), rx: 90,
    pts: dunya.map(([X, Y]) => [r3(X), r3(-Y)]), more: delikler.map((l) => l.map(([X, Y]) => [r3(X), r3(-Y)])), ...o }));
  // YZ düzleminde kroki, X boyunca L (rz −90: kroki (u, v) → dünya (Y = −u, Z = v)); yz: [[Y, Z]], x0 başlangıç
  const skX = (name, yz, delikler, L, x0, o = {}) => add(P('box', 'add', { name, type: 'sketch', mode: 'extrude', plane: 'top', h: r3(L), x: r3(x0), y: 0, z: 0, rz: -90,
    pts: yz.map(([Y, Z]) => [r3(-Y), r3(Z)]), more: delikler.map((l) => l.map(([Y, Z]) => [r3(-Y), r3(Z)])), ...o }));
  // XZ düzleminde kroki, Y boyunca h; xz: [[X, Z]], y0 taban
  const skY = (name, xz, h, y0, o = {}) => add(P('box', 'add', { name, type: 'sketch', mode: 'extrude', plane: 'top', h: r3(h), x: 0, y: r3(y0), z: 0, pts: xz.map(([X, Z]) => [r3(X), r3(Z)]), more: [], ...o }));
  const daireXY = (cx, cy, r, n = 24) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(2 * Math.PI * i / n), cy + r * Math.sin(2 * Math.PI * i / n)]);
  // kamalı delik (2B): yarıçap r, kanal genişliği b, göbek kanal derinliği t2 (delik yüzeyinden), kanal yönü aci (radyan)
  const kamaliDelik = (cx, cy, r, b, t2, aci, n = 48) => {
    const al = Math.asin(b / 2 / r), q = [], c = Math.cos(aci), sn = Math.sin(aci), W = (u, v) => [cx + u * c - v * sn, cy + u * sn + v * c];
    for (let i = 0; i <= n; i++) { const a = al + (2 * Math.PI - 2 * al) * i / n; q.push(W(r * Math.cos(a), r * Math.sin(a))); }
    q.push(W(r + t2, -b / 2), W(r + t2, b / 2));
    return q;
  };
  // delikli düz plaka / sac (XY düzleminde, Z kalınlığı t, z0 taban): delikler kroki içinde (oyuk işlemi yok)
  const delikXY = (cx, cy, d) => daireXY(cx, cy, d / 2, d > 30 ? 48 : 20);
  const uzunXY = (cx, cy, L, W, yatay = true) => {   // L uç uca boy, W genişlik
    const r = W / 2, a = (L - W) / 2, q = [];
    for (let i = 0; i <= 12; i++) { const t = -Math.PI / 2 + Math.PI * i / 12; q.push(yatay ? [cx + a + r * Math.cos(t), cy + r * Math.sin(t)] : [cx + r * Math.sin(t), cy + a + r * Math.cos(t)]); }
    for (let i = 0; i <= 12; i++) { const t = Math.PI / 2 + Math.PI * i / 12; q.push(yatay ? [cx - a + r * Math.cos(t), cy + r * Math.sin(t)] : [cx - r * Math.sin(t), cy - a - r * Math.cos(t)]); }
    return q;
  };
  const plaka = (name, x0, x1, y0, y1, z0, t, delikler, o) => skZ(name, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], delikler, t, z0, o);
  const UCF_JN = { 204: [64, 12], 205: [70, 12], 208: [102, 16] };
  const ucfD = (x, y, olcu, uzun = 0) => { const [J, N] = UCF_JN[olcu], q = []; for (const a of [-1, 1]) for (const b of [-1, 1]) q.push(uzun ? uzunXY(x + a * J / 2, y + b * J / 2, N + uzun, N) : delikXY(x + a * J / 2, y + b * J / 2, N)); return q; };
  // acil stop (IEC 60947-5-5 tipi mantar başlı, kilitli): sarı etiket halkası Ø60, gövde bileziği, kırmızı mantar Ø40; eksen +Z
  const acilStop = (x, y, z0, yon = 1) => {
    const z = (d) => (yon > 0 ? z0 + d : z0 - d);
    add(P('cylinder', 'add', { name: 'Acil stop etiket halkası (sarı, Ø60)', d: 60, h: 2, x: r3(x), y: r3(y), z: r3(yon > 0 ? z0 : z0 - 2), rx: 90, color: '#facc15' }));
    add(P('cylinder', 'add', { name: 'Acil stop gövde bileziği Ø28', d: 28, h: 12, x: r3(x), y: r3(y), z: r3(yon > 0 ? z(2) : z(14)), rx: 90, color: '#111827' }));
    add(P('cone', 'add', { name: 'Acil stop mantar başlığı Ø40 (kırmızı, kilitli)', d: 40, d2: 30, h: 10, x: r3(x), y: r3(y), z: r3(yon > 0 ? z(14) : z(24)), rx: yon > 0 ? 90 : -90, color: '#dc2626' }));
  };
  const buton = (ad, x, y, z0, renk) => {   // çerçeveli Ø22 buton, eksen +Z
    add(P('cylinder', 'add', { name: ad + ' çerçevesi Ø30', d: 30, h: 4, x: r3(x), y: r3(y), z: r3(z0), rx: 90, color: '#d1d5db', mat: 'celik' }));
    add(P('cylinder', 'add', { name: ad + ' Ø22', d: 22, h: 6, x: r3(x), y: r3(y), z: r3(z0 + 4), rx: 90, color: renk }));
  };
  // hazır elemanlar (kama, cıvata) burada toplanır, en sonda elemanlara eklenir
  const ekEl = [];
  // DIN 6885-1 paralel kama: [b, h, t1 (mil), t2 (göbek)]
  const KAMA_T = { 20: [6, 6, 3.5, 2.8], 25: [8, 7, 4, 3.3], 40: [12, 8, 5, 3.3] };
  // Z eksenli mil (xs, ys), Ø d; göbek z0 … z0 + Lg; kama üstte (+Y), boy Lk. Kanal: mil t1 + göbek t2, göbek boyunca (broşlu)
  // mil kama kanalı: parmak frezeyle (A biçimi, uçlar yuvarlak), boy = kama boyu; göbek kanalı göbeğin krokisinde
  const kanalAd = (ad, d) => ad + ' mil kama kanalı ' + KAMA_T[d][0] + ' × ' + String(KAMA_T[d][2]).replace('.', ',') + ' (DIN 6885-1)';
  const kamaZ = (ad, xs, ys, d, z0, Lg, Lk) => {
    const [b, h, t1] = KAMA_T[d], zc = z0 + Lg / 2;
    add(P('box', 'sub', { name: kanalAd(ad, d), w: b, l: Lk, h: t1 + 1, x: xs, y: r3(ys + d / 2 - t1), z: r3(zc), rv: b / 2, kanal: { tur: 'kama-mil', label: b + ' × ' + t1 } }));
    ekEl.push({ o: { tur: 'kama', olcu: b + 'x' + h, boy: Lk }, yer: { x: xs, y: r3(ys + d / 2 - t1), z: r3(zc), ry: 90 } });
  };
  // Y eksenli (dik) mil (xs, zs), Ø d; göbek y0 … y0 + Lg; kama +X yanında
  const kamaY = (ad, xs, zs, d, y0, Lg, Lk) => {   // kanal +X yönünde; kutu: w b, l boy, h derinlik → rz −90, rx −90
    const [b, h, t1] = KAMA_T[d], yc = y0 + Lg / 2;
    add(P('box', 'sub', { name: kanalAd(ad, d), w: b, l: Lk, h: t1 + 1, x: r3(xs + d / 2 - t1), y: r3(yc), z: zs, rx: -90, rz: -90, rv: b / 2, kanal: { tur: 'kama-mil', label: b + ' × ' + t1 } }));
    ekEl.push({ o: { tur: 'kama', olcu: b + 'x' + h, boy: Lk }, yer: { x: r3(xs + d / 2 - t1), y: r3(yc), z: zs, rz: -90 } });
  };
  // dişli (düz, ISO 53 evolvent profili mech.js) ve zincir dişlisi (ISO 606 B)
  const disli = (name, m, z, b, bore, x, y, zz, o = {}) => add(P('box', 'add', { name, type: 'sketch', mode: 'extrude', plane: 'top', h: b, x: r3(x), y: r3(y), z: r3(zz), gear: true, gm: m, gz: z, gb: bore,
    pts: gearOutline(m, z).map(([u, v]) => [r3(u), r3(v)]), more: [(o.kama ? kamaliDelik(0, 0, bore / 2, o.kama[0], o.kama[1], o.kaci) : circlePts(0, 0, bore / 2, 48)).map(([u, v]) => [r3(u), r3(v)])], ...CELIK, ...o, kama: undefined, kaci: undefined }));
  const zincirDisli = (name, z, bore, x, y, z0, ry = 0) => {
    const o = zincirOlcu('08B', z);
    return add(P('box', 'add', { name, type: 'sketch', mode: 'extrude', plane: 'top', h: r3(o.bf), x: r3(x), y: r3(y), z: r3(z0), rx: 90, ry: r3(ry), gear: true, gt: 'zincir', zn: '08B', gm: 2, gz: z, gb: bore,
      pts: zincirCevre('08B', z).map(([u, v]) => [r3(u), r3(v)]), more: [circlePts(0, 0, bore / 2, 48).map(([u, v]) => [r3(u), r3(v)])], ...CELIK }));
  };

  const Y0 = 900;                                         // ürün taşıma yüzü
  const yTop = 770;                                      // gövde üst tablası (alt yüzü); üst yüzü 780
  const URUN_L = 120, URUN_W = 40, URUN_H = 20;          // örnek ürün (gofret)
  const xJ = 380, Ys = Y0 + URUN_H / 2, Rj = 80, yJu = Ys + Rj, yJa = Ys - Rj;   // çene istasyonu: kaynak düzlemi, rotor eksenleri
  const xS1 = -790, xS0 = xS1 - 341 * 12.7 / 2, ySp = 831.4;   // besleme zinciri: tahrik ve arka dişli ekseni (08B z19 bölüm Ø77,16); C = 170,5 hatve → 360 bakla
  const rSp = zincirOlcu('08B', 19).d / 2, yUstZ = ySp + rSp, yAltZ = ySp - rSp;   // zincir bölüm hattı: üst ve dönüş kolu
  const finX = [-330, -200, -70], finR = 39.9, finZ = 40;   // boyuna kaynak makara çiftleri (Ø79,8: 0,2 film aralığı)
  const xT0 = 560, xT1 = 2160;                           // çıkış bandı: kuyruk (Ø40) ve tahrik (Ø80 bombeli) tamburu
  const ADIM = 12 * 12.7;                                // ürün aralığı = film kesim boyu 152,4 (12 zincir hatvesi)
  const URUN0 = xS1 - 3.5 * 12.7 + 4;                    // ürün başlangıç fazı: k = 3 asker baklasının önü (+ n · ADIM)

  // ================= 1) YAPI (önce: delikler bunları keser, sonra gelen mil / makara kesilmez) =================
  // gövde iskeleti: 40×40×2 kutu profil, X −700…1100, Z ±380, y 100…770
  add(P('frame', 'add', { name: 'Gövde iskeleti (kutu profil 40×40×2)', fr: 'table', pf: 'k40', fw: 1800, fd: 760, fh: yTop - 100, fs: 150, x: 200, y: 100, z: 0, ...PAS }));
  const tabla = B('Üst tabla 10 mm', 1800, 760, 10, 200, yTop, 0, PAS);
  B('Arka kapak sacı 1,5 mm', 1800, 1.5, yTop - 100, 200, 100, -380.75, PAS);
  B('Dekor şeridi', 1800, 1, 36, 200, 640, -382, { color: '#334155' });
  // ön yüz: 3 kapı (1,5 mm sac, 3 mm aralık), kapı aralarında dikme (kutu 40×40, kuşaklar arasında)
  const kapilar = [[-697, -101.5], [-98.5, 550.5], [553.5, 1100]];
  for (const x of [-100, 552]) B('Kapı dikmesi (kutu 40×40)', 40, 40, 730 - 270, x, 270, 360, PAS);
  B('Uç kapak sacı 1,5 mm', 1.5, 760, yTop - 100, 1100.75, 100, 0, PAS);
  kapilar.forEach(([x0, x1], i) => {
    B('Dolap kapısı ' + (i + 1) + ' (1,5 mm, kenarları bükümlü)', x1 - x0, 1.5, yTop - 100, (x0 + x1) / 2, 100, 380.75, PAS);
    B('Dekor şeridi (kapı ' + (i + 1) + ')', x1 - x0, 1, 36, (x0 + x1) / 2, 640, 382, { color: '#334155' });
    // menteşe (kapı kanadı + topuz + gövde kanadı tek kesit, Y boyunca 60): topuz Ø10 kapının sol kenarında
    for (const y of [300, 560]) {
      const q = [[-2.5, 380], [-0.5, 380], [-0.5, 385.5]];
      for (let k = 0; k <= 10; k++) { const a = (191.54 + (270 - 191.54) * k / 10) * Math.PI / 180; q.push([5 + 5 * Math.cos(a), 386.5 + 5 * Math.sin(a)]); }
      q.push([25, 381.5], [25, 383.5]);
      for (let k = 0; k <= 24; k++) { const a = (-36.87 + (168.46 + 36.87) * k / 24) * Math.PI / 180; q.push([5 + 5 * Math.cos(a), 386.5 + 5 * Math.sin(a)]); }
      q.push([-2.5, 387.5]);
      skY('Kapı menteşesi (pimli, 60 mm)', q.map(([u, z]) => [x0 + u, z]), 60, y, CELIK);
    }
    // kol ve kilit: sağ kenarda
    for (const y of [390, 500]) cZ('Kapı kolu ayağı', 10, 24, x1 - 35, y, 381.5, SIYAH);
    cY('Kapı kolu Ø12', 12, 150, x1 - 35, 370, 411.5, SIYAH);
    cZ('Kapı kilidi (çeyrek tur)', 22, 8, x1 - 35, 300, 381.5, SIYAH);
  });
  // dolap içi güç panosu: montaj plakası arka kuşaklara, DIN rayları ve kablo kanalları (cihazlar yerleşim zarfı)
  B('Pano montaj plakası 3 mm', 340, 3, 520, -470, 240, -338.5, { color: '#f59e0b', mat: 'celik' });
  for (const y of [640, 470, 300]) B('DIN rayı 35 mm', 230, 7.5, 35, -515, y, -333.25, CELIK);
  for (const y of [555, 360]) B('Kablo kanalı 40×60', 230, 60, 40, -515, y, -307, { color: '#9ca3af', mat: 'naylon' });
  B('PLC (yerleşim zarfı)', 100, 70, 100, -580, 607.5, -294.5, { color: '#e5e7eb' });
  B('24 V güç kaynağı (yerleşim zarfı)', 60, 110, 95, -490, 610, -274.5, { color: '#cbd5e1' });
  for (const x of [-605, -558, -511]) B('Kontaktör (yerleşim zarfı)', 45, 80, 80, x, 447.5, -289.5, { color: '#e5e7eb' });
  for (const x of [-470, -452, -434]) B('Motor koruma şalteri (yerleşim zarfı)', 18, 70, 85, x, 445, -294.5, { color: '#f8fafc' });
  B('Klemens sırası', 220, 50, 55, -515, 290, -304.5, { color: '#64748b' });
  B('Servo sürücü (yerleşim zarfı)', 70, 160, 260, -355, 300, -257, { color: '#1f2937' });
  B('Motor taşıyıcı sacı', 300, 760, 10, xJ, 270, 0, PAS);
  // dişli kutusu (boyuna kaynak), tablanın altına asılı: taban 10 mm, duvarlar 8 mm
  B('Dişli kutusu tabanı', 400, 280, 10, -200, 690, 0, PAS);
  for (const s of [-1, 1]) B('Dişli kutusu yan duvarı', 400, 8, 70, -200, 700, s * 136, PAS);
  for (const x of [-396, -4]) B('Dişli kutusu alın duvarı', 8, 264, 70, x, 700, 0, PAS);
  // besleme kanalı: iki yan sac (3 mm), y 740…900
    // çene istasyonu yan plakaları (20 mm, işlenmiş) ve üst rotor kızakları (30 mm)
  for (const x of [250, 510]) B('Çene istasyonu traversi (gövdede)', 20, 680, 40, x, 730, 0, PAS);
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
    for (const x of kilX) oyZ('Kılavuz mili deliği Ø10,5', 10.5, 42, x, 915, s > 0 ? 132 : -174);
  }
  oyZ('Bobin mili geçişi Ø78', 78, 17, -400, 1500, -346);
  // ================= 3) BESLEME (papuçlu zincir) =================
  // yan saclar (3 mm): zincir mili geçişleri Ø26 ve UCF205 cıvata delikleri krokide (oyuklardan sonra: tabla oyukları kesmez)
  for (const s of [-1, 1]) plaka('Besleme yan sacı 3 mm', -3010, -702, 740, 900, s > 0 ? 150 : -153, 3, [xS1, xS0].flatMap((x) => [delikXY(x, ySp, 26), ...ucfD(x, ySp, 205)]), PAS);
  for (const s of [-1, 1]) B('Ürün kayma tablası 2 mm', 2305, 143, 2, -1847.5, Y0 - 2, s * 78.5, PAS);
  for (const x of [-2700, -2100, -1500, -900]) B('Kanal traversi', 30, 300, 20, x, 824, 0, PAS);
  B('Zincir kılavuzu (UHMW-PE)', 2030, 30, 20, -1865, 844, 0, UHMW);
  // zincir 08B (ISO 606): iki dişliye sarılı, 360 bakla (2C/p + z = 341 + 19). Tahrik dişlisinin tepesinde yuva, arkadakinin
  // tepesinde diş: makaralar düz kollarda 12,7 aralıklı, dişlilerde yuva merkezlerinde (bölüm dairesinde) oturur.
  // Baklalar tek tek: iç lamalar (makara burçlu, z ±3,875 … ±5,475) ve dış lamalar (pimli, ±5,475 … ±7,075), lama yüksekliği 11,8,
  // kalınlık 1,6; pim Ø4,45 dış lamalardan 1,2 taşar. Askerli baklalar 08B K1 (iki yanda bükük kulak, kulak yüzü pim ekseninden
  // 8,9 yukarıda, Ø4,5 delik): Mädler ve Donghua katalogları
  const ZN = zincirOlcu('08B', 19), ZP = ZN.p, mk = [];
  {
    const r = rSp, adim = 360 / 19;
    for (let k = 0; k <= 170; k++) mk.push([xS1 - k * ZP, ySp + r]);
    for (let j = 0; j <= 9; j++) { const a = (90 + adim / 2 + j * adim) * Math.PI / 180; mk.push([xS0 + r * Math.cos(a), ySp + r * Math.sin(a)]); }
    for (let k = 1; k <= 170; k++) mk.push([xS0 + k * ZP, ySp - r]);
    for (let j = 0; j <= 8; j++) { const a = (270 + adim / 2 + j * adim) * Math.PI / 180; mk.push([xS1 + r * Math.cos(a), ySp + r * Math.sin(a)]); }
  }
  // asker baklaları: üst kolda k ≡ 3 (mod 12) makarasından sonraki dış bakla (k tek → dış)
  const askerK = []; for (let k = 3; k <= 169; k += 12) askerK.push(k);
  const askerX = askerK.map((k) => xS1 - (k + 0.5) * ZP);
  {
    const lama = (A, Bp, R, ust = 0) => {   // iki pim merkezi arası bel verilmiş lama; ust > 0: üst kenar o yüksekliğe (K1 kulak kökü)
      const dx = Bp[0] - A[0], dy = Bp[1] - A[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy, ny = ux, a = Math.atan2(uy, ux), w = 0.45, q = [];
      for (let i = 0; i <= 5; i++) { const t = a + Math.PI / 2 + w + (Math.PI - 2 * w) * i / 5; q.push([A[0] + R * Math.cos(t), A[1] + R * Math.sin(t)]); }
      q.push([(A[0] + Bp[0]) / 2 - nx * R * 0.8, (A[1] + Bp[1]) / 2 - ny * R * 0.8]);
      for (let i = 0; i <= 5; i++) { const t = a - Math.PI / 2 + w + (Math.PI - 2 * w) * i / 5; q.push([Bp[0] + R * Math.cos(t), Bp[1] + R * Math.sin(t)]); }
      if (ust) q.push([Bp[0], Bp[1] + ust], [A[0], A[1] + ust]);
      else q.push([(A[0] + Bp[0]) / 2 + nx * R * 0.8, (A[1] + Bp[1]) / 2 + ny * R * 0.8]);
      return q;
    };
    // iç lama sırası (dış lamaların arkasında kalır): bütün baklalar boyunca bel verilmiş şerit (dış ve iç kenar: lama sırasının
    // gördüğü çevre) — tek parça, aynı görünüm, çok daha hafif
    const serit = (yon) => {
      const q = [];
      for (let k = 0; k < mk.length; k++) {
        const A = mk[k], Bp = mk[(k + 1) % mk.length], dx = Bp[0] - A[0], dy = Bp[1] - A[1], L = Math.hypot(dx, dy), nx = (dy / L) * yon, ny = (-dx / L) * yon;
        for (let i = 0; i < 6; i++) { const t = i / 6, h = 5.9 * (0.9 + 0.1 * Math.cos(2 * Math.PI * t)); q.push([A[0] + dx * t + nx * h, A[1] + dy * t + ny * h]); }
      }
      return q;
    };
    const ic = [serit(1), serit(-1)], dis = [], disK = [];
    for (let k = 0; k < mk.length; k++) {
      const A = mk[k], Bp = mk[(k + 1) % mk.length];
      if (k % 2 === 0) continue;
      else if (askerK.includes(k)) disK.push(lama(A, Bp, 5.9, 8.9 - 1.6));
      else dis.push(lama(A, Bp, 5.9));
    }
    const dl = [...dis, ...disK];
    for (const sg of [-1, 1]) {
      const yan = sg > 0 ? 'ön' : 'arka';
      skZ('Zincir iç lamaları 08B (' + yan + ', 180 bakla, sıra hâlinde)', ic[0], ic.slice(1), 1.5, sg > 0 ? 3.925 : -5.425, KOYU);
      skZ('Zincir dış lamaları 08B (' + yan + ', K1 kulak kökleri dahil)', dl[0], dl.slice(1), 1.6, sg > 0 ? 5.475 : -7.075, KOYU);
      const pm = mk.map(([x, y]) => daireXY(x, y, 4.45 / 2, 6));
      skZ('Zincir pim başları Ø4,45 (' + yan + ')', pm[0], pm.slice(1), 1.15, sg > 0 ? 7.125 : -8.275, CELIK);
    }
    const dm = mk.map(([x, y]) => daireXY(x, y, ZN.d1 / 2, 6));
    skZ('Zincir makaraları 08B Ø' + String(ZN.d1).replace('.', ',') + ' (' + mk.length + ' adet)', dm[0], dm.slice(1), 7.75, -3.875, KOYU);
  }
  // K1 kulakları (yatay, 1,6) + asker tabanı (3 mm) + 2 × M4 imbus (pullu) ve somun; asker dikmesi tablanın orta yarığından geçer
  {
    const yK = yUstZ + 8.9 - 1.6, yT = yUstZ + 8.9, kul = [], tab = [], som = [], dik = [];
    for (const x of askerX) for (const sg of [-1, 1]) {
      kul.push([[x - 6, sg * 5.475], [x + 6, sg * 5.475], [x + 6, sg * 18.2], [x - 6, sg * 18.2]]);
      kul.push(daireXY(x, sg * 12.7, 2.25, 16).map(([a, b]) => [a, b]));
      som.push(Array.from({ length: 6 }, (_, i) => [x + 3.5 * Math.cos(Math.PI / 6 + i * Math.PI / 3), sg * 12.7 + 3.5 * Math.sin(Math.PI / 6 + i * Math.PI / 3)]));
      ekEl.push({ o: { tur: 'imbus', olcu: 'M4', boy: 10 }, yer: { x: r3(x), y: r3(yT + 3), z: sg * 12.7 } });
    }
    for (const x of askerX) {
      tab.push([[x - 6, -18.2], [x + 6, -18.2], [x + 6, 18.2], [x - 6, 18.2]]);
      for (const sg of [-1, 1]) tab.push(daireXY(x, sg * 12.7, 2.25, 16));
      dik.push([[x - 4, -4], [x + 4, -4], [x + 4, 4], [x - 4, 4]]);
    }
    skY('K1 bükük kulaklar (08B, Ø4,5 delikli)', kul[0], 1.6, yK, KOYU); parts[parts.length - 1].more = kul.slice(1).map((l) => l.map(([a, b]) => [r3(a), r3(b)]));
    skY('Asker tabanları 3 mm (kulaklara M4 cıvatalı)', tab[0], 3, yT, PAS); parts[parts.length - 1].more = tab.slice(1).map((l) => l.map(([a, b]) => [r3(a), r3(b)]));
    skY('M4 somunlar (DIN 934, kulak altında)', som[0], 3.2, yK - 3.2, CELIK); parts[parts.length - 1].more = som.slice(1).map((l) => l.map(([a, b]) => [r3(a), r3(b)]));
    skY('Asker dikmeleri 8 × 8', dik[0], Y0 + 2 - (yT + 3), yT + 3, KOYU); parts[parts.length - 1].more = dik.slice(1).map((l) => l.map(([a, b]) => [r3(a), r3(b)]));
  }
  B('Gergi pabucu (UHMW-PE)', 300, 30, 10, -1000, yAltZ - 16, 0, UHMW);
  B('Gergi pabucu taşıyıcısı', 20, 300, 20, -1000, 740, 0, PAS);
  cY('Gergi yayı Ø16', 16, yAltZ - 16 - 760, -1000, 760, 0, { mat: 'celik', color: '#64748b' });
  cZ('Tahrik mili Ø25', 25, 430, xS1, ySp, -200, CELIK);
  cZ('Arka zincir mili Ø25', 25, 400, xS0, ySp, -200, CELIK);
  for (const x of [xS1, xS0]) kamaZ(x === xS1 ? 'Tahrik zincir dişlisi' : 'Arka zincir dişlisi', x, ySp, 25, -28.6, 25, 22);   // kanal milde, göbekten önce
  for (const x of [xS1, xS0]) {
    zincirDisli(x === xS1 ? 'Tahrik zincir dişlisi 08B z19' : 'Arka (gergi) zincir dişlisi 08B z19', 19, 25.2, x, ySp, -3.6, x === xS1 ? 90 : 90 - 180 / 19);
    skZ('Zincir dişlisi göbeği Ø45 (kaynaklı, kamalı)', daireXY(x, ySp, 22.5, 48), [kamaliDelik(x, ySp, 12.6, 8, 3.3 - 0.1, Math.PI / 2)], 25, -28.6, CELIK);
  }
  // asker itici plakaları ve ürünler (ürün askerin 4 mm önünde; aralık 12 hatve = 152,4 = film kesim boyu)
  for (const x of askerX) {
    B('Asker itici plakası', 8, 30, 28, x, Y0 + 2, 0, KOYU);
    B('Gofret 120×40×20', URUN_L, URUN_W, URUN_H, x + 4 + URUN_L / 2, Y0, 0, URUN);
  }
  for (const s of [-1, 1]) B('Ürün kılavuzu (ayarlı)', 2000, 3, 25, -1850, Y0, s * (URUN_W / 2 + 3.5), PAS);
  for (const x of kilX) for (const s of [-1, 1]) {
    cZ('Kılavuz ayar mili Ø10', 10, 175, x, 915, s > 0 ? URUN_W / 2 + 5 : -(URUN_W / 2 + 5) - 175, CELIK);
    cZ('Kılavuz ayar topuzu', 40, 18, x, 915, s > 0 ? 200 : -218, SIYAH);
  }
  B('Acil stop kutusu (besleme, gri)', 70, 50, 70, -2800, 815, 178, { color: '#9ca3af' });
  acilStop(-2800, 850, 203);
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
  add(P('sweep', 'add', { name: 'Dans kolu yayı (helis basma yayı, tel Ø1,5, Ø13,5, 4 sarım)', prof: 'circle', path: 'helix', d: 1.5, hr: 6, pitch: 2.875, turns: 4, x: -235, y: 1692, z: -322.5, color: '#64748b', mat: 'celik' }));
  B('Yay askısı', 30, 15, 15, -235, 1705, -322.5, PAS);
  // film ağı: şekillendirme kutusu tanımından sonra (omuz ucuna kadar) çizilir
  // baskı işareti fotoseli: dikdörtgen gövde, mercek filme bakar (film yüzeyine ~16 mm), işaret izinin üstünde (z −50); duvara milli bağlantı
  B('Baskı işareti fotoseli (kontrast sensörü gövdesi)', 20, 30, 32, -495, 1134, -50, SIYAH);
  cX('Fotosel merceği', 12, 3, -485, 1150, -50, { color: '#38bdf8' });
  cY('Fotosel kablo konnektörü M12', 12, 14, -495, 1120, -50, { color: '#9ca3af', mat: 'celik' });
  cZ('Fotosel bağlantı mili Ø10 (duvara)', 10, 330 - 65, -495, 1158, -330, PAS);
  // tarih kodlayıcı (sıcak baskı): dans makarasından alt makaraya inen dik film kolunda; kafa filme dışarıdan değer, arkada silikon
  // karşı yastık. Gövde, baskı kafası, şerit kaseti (iki makara), itme silindiri; ikisi de film duvarına braketli
  const xf = -180 + 25.6;   // film yolu (dans makarasının sağ teğeti)
  B('Tarih kodlayıcı gövdesi', 66, 90, 110, xf + 0.5 + 15 + 33, 1435, 0, { color: '#475569' });
  B('Tarih kodlayıcı baskı kafası (ısıtmalı)', 15.2, 40, 70, xf + 0.3 + 7.6, 1465, 0, { color: '#b45309', mat: 'celik' });
  for (const y of [1495, 1445]) cZ('Baskı şeridi makarası', 34, 50, xf + 0.5 + 15 + 33, y + 20, 45, { color: '#111827' });
  cY('Kafa itme silindiri (mini pnömatik)', 16, 30, xf + 0.5 + 15 + 55, 1545, 0, { color: '#cbd5e1', mat: 'aluminyum' });
  B('Karşı yastık (silikon)', 12, 50, 80, xf - 0.3 - 6, 1475, 0, { color: '#dc2626' });
  B('Karşı yastık braketi', 10, 330 - 25, 20, xf - 0.3 - 13, 1490, -177.5, PAS);
  B('Kodlayıcı braketi (duvara)', 10, 330 - 72, 20, xf - 0.3 - 1.5, 1440, -201, PAS);
  B('Kodlayıcı braketi (gövdeye)', 26, 45, 20, xf + 0.5 + 13, 1440, -49.5, PAS);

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
  // film yolu: bobinden çıkar, her makarayı s yönünde sarar (+1 saat yönü tersi, −1 saat yönü), omuzun üst ucundan omuz
  // yüzeyi boyunca aşağı iner. Yol makara yüzeyinden 0,6 mm dışta, film 0,4 mm (yolun iki yanına 0,2)
  {
    const C = [{ x: -400, y: 1500, r: 150.2, s: -1 }, ...mak.map(([x, y], i) => ({ x, y, r: 25.6, s: [-1, -1, -1, 1, 1][i] }))];
    const oa = omuzA * Math.PI / 180, oc = Math.cos(oa), os = Math.sin(oa), xc = xK0 + (omuzL / 2) * oc, yc = Y0 + 32 + (omuzL / 2) * os;
    const omuzUst = (u) => [xc + u * oc - 3.6 * os, yc + u * os + 3.6 * oc];      // omuz üst yüzü + 0,6
    const E = omuzUst(omuzL / 2), L = omuzUst(-omuzL / 2);
    const tegA = (A, Bc) => { const Dx = Bc.x - A.x, Dy = Bc.y - A.y, k = (Bc.s || 0) * (Bc.r || 0) - A.s * A.r; return Math.atan2(Dy, Dx) - Math.asin(k / Math.hypot(Dx, Dy)); };
    const temasA = (Cc, t) => Math.atan2(-Cc.s * Math.cos(t), Cc.s * Math.sin(t));   // temas noktasının merkezden açısı
    const yol = [];
    const nokta = (Cc, a) => yol.push([Cc.x + Cc.r * Math.cos(a), Cc.y + Cc.r * Math.sin(a)]);
    let t = tegA(C[0], C[1]);
    nokta(C[0], temasA(C[0], t));
    for (let i = 1; i < C.length; i++) {
      const Cc = C[i], tIn = t, tOut = i + 1 < C.length ? tegA(Cc, C[i + 1]) : tegA(Cc, { x: E[0], y: E[1], r: 0, s: 0 });
      let a0 = temasA(Cc, tIn), a1 = temasA(Cc, tOut);
      if (Cc.s > 0) { while (a1 < a0) a1 += 2 * Math.PI; } else { while (a1 > a0) a1 -= 2 * Math.PI; }
      const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / (6 * Math.PI / 180)));
      for (let k = 0; k <= n; k++) nokta(Cc, a0 + (a1 - a0) * k / n);
      t = tOut;
    }
    yol.push(E, L);
    // yolun iki yanına 0,2: köşelerde gönye (açıortay) ofseti
    const sol = [], sag = [];
    for (let i = 0; i < yol.length; i++) {
      const d = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [-dy / l, dx / l]; };
      const n1 = i > 0 ? d(yol[i - 1], yol[i]) : null, n2 = i + 1 < yol.length ? d(yol[i], yol[i + 1]) : null;
      let n = n1 && n2 ? [n1[0] + n2[0], n1[1] + n2[1]] : (n1 || n2);
      const l = Math.hypot(n[0], n[1]); n = [n[0] / l, n[1] / l];
      const k = n1 && n2 ? 0.2 / Math.max(0.3, n[0] * n1[0] + n[1] * n1[1]) : 0.2;
      sol.push([yol[i][0] + n[0] * k, yol[i][1] + n[1] * k]); sag.push([yol[i][0] - n[0] * k, yol[i][1] - n[1] * k]);
    }
    skZ('Film şeridi 140 mm (bobin → makaralar → omuz)', [...sol, ...sag.reverse()], [], 140, -70, FILM);
  }
  B('Volan kolu', 12, 12, 30, -530, 840, 88, SIYAH);

  // ================= 6) BOYUNA KAYNAK (3 çift makara + dişli kutusu) =================
  // taşıma köprüsü: arka yarı boydan; ön yarı fin yatırma bölgesinde (x 75 … 325) açık
  const xF0 = 75, xF1 = 325;                              // fin yatırma bölgesi (ürün arası boşlukta başlar)
  B('Ürün kayma sacı (arka yarım; film tüpü üstünde kayar, çekiş boyuna kaynak makaralarından)', 710, 77, 3, -65, Y0 - 3, -41.5, PAS);
  B('Ürün kayma sacı (ön yarım, fin yatırmaya kadar)', xF0 + 420, 77, 3, (xF0 - 420) / 2, Y0 - 3, 41.5, PAS);
  for (const x of [-395, -135, 250]) for (const s of [-1, 1]) if (!(x === 250 && s > 0)) B('Köprü dikmesi', 30, 30, Y0 - 3 - 780, x, 780, s * 60, PAS);
  const rolAd = ['Çekme makarası (tırtıllı, soğuk)', 'Kaynak makarası (ısıtmalı, desenli)', 'Baskı makarası (soğutmalı)'];
  finX.forEach((x, i) => {
    for (const s of [-1, 1]) {
      cY('Makara mili Ø20', 20, 870 - 700, x, 700, s * finZ, CELIK);
      kamaY('Makara', x, s * finZ, 20, 870, 25, 20); kamaY('Dişli', x, s * finZ, 20, 715, 20, 16);   // kanallar milde, göbeklerden önce
      skY(rolAd[i] + ' Ø' + String(2 * finR).replace('.', ','), Array.from({ length: 192 }, (_, k) => { const a = Math.PI * k / 96, rr = k % 2 ? finR - 0.6 : finR; return [x + rr * Math.cos(a), s * finZ + rr * Math.sin(a)]; }), 25, 870, i === 0 ? CELIK : { color: '#b87333', mat: 'celik' });
      parts[parts.length - 1].more = [kamaliDelik(x, s * finZ, 10.1, 6, 2.8 - 0.1, 0).map(([u, v]) => [r3(u), r3(v)])];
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
  const pin = gDef('Pinyon m2 z20 (planet redüktör milinde, 34 mm geniş)', 20, finX[2], -100, 14.2);
  const yon = (a, b) => Math.atan2(b.zz - a.zz, b.x - a.x) * 180 / Math.PI;
  for (const [a, b] of [[g1, g1b], [g1, i1], [i1, g2], [g2, g2b], [g2, i2], [i2, g3], [g3, g3b], [g3b, pin]]) kavrat(a, b, yon(a, b));
  for (const g of G) disli(g.ad, 2, g.z, g === pin ? 34 : 20, g.bore, g.x, g === pin ? 701 : 715, g.zz, { ry: g.ry, ...(g.z === 40 ? { kama: [6, 2.7], kaci: g.ry * Math.PI / 180 } : g === pin ? { kama: [5, 2.2], kaci: (180 + g.ry) * Math.PI / 180 } : {}) });   // kanal dünyada +X (pinyonda −X)
  for (const x of [(finX[0] + finX[1]) / 2, (finX[1] + finX[2]) / 2]) cY('Ara dişli mili Ø15', 15, 60, x, 700, finZ, CELIK);
  // boyuna kaynak (ısı) grubu koruma kapağı: makaraların iki yanında 2 mm paslanmaz yan saclar (tabladan kayma sacının altına),
  // uçlarda fin geçiş yarıklı alın sacları; yanlarda tırtıllı söküm topuzları ve "sıcak yüzey" etiketi
  {
    const xa = -375, xb = -20, zK = 80;
    for (const sg of [-1, 1]) {
      plaka('Isı grubu kapağı yan sacı 2 mm (sökülebilir)', xa, xb, yTop + 10, Y0 - 3, sg > 0 ? zK : -zK - 2, 2, [], PAS);
      for (const x of [xa + 60, xb - 60]) cZ('Kapak söküm topuzu (tırtıllı)', 24, 12, x, 840, sg > 0 ? zK + 2 : -zK - 14, SIYAH);
      plaka('Sıcak yüzey uyarı etiketi', (xa + xb) / 2 - 40, (xa + xb) / 2 + 40, 830, 870, sg > 0 ? zK + 2 : -zK - 2.5, 0.5, [], { color: '#facc15' });
    }
    for (const [x0, ad] of [[xa - 2, 'giriş'], [xb, 'çıkış']]) skX('Isı grubu kapağı alın sacı 2 mm (' + ad + ', fin yarıklı)',
      [[yTop + 10, -zK - 2], [Y0 - 3, -zK - 2], [Y0 - 3, -4], [855, -4], [855, 4], [Y0 - 3, 4], [Y0 - 3, zK + 2], [yTop + 10, zK + 2]], [], 2, x0, PAS);
  }
  // ara dişliler milde rulmanla döner (kamasız); motor pinyonu motor milinde (motor elemanının kendi kaması)

  // ================= 7) ENİNE KAYNAK (döner çeneler) =================
  // yan plakalar (20 mm, tabla açıklığından geçer) ve üst rotor kızakları (30 mm): mil geçişleri, kızak boşluğu, UCF208 delikleri krokide
  for (const s of [-1, 1]) {
    plaka('Çene yan plakası 20 mm', xJ - 120, xJ + 120, 600, 1260, s > 0 ? 150 : -170, 20, [delikXY(xJ, yJa, 41), uzunXY(xJ, yJu, 90, 42, false), ...ucfD(xJ, yJa, 208)], PAS);
    plaka('Üst rotor kızağı (yatak taşıyıcı) 30 mm', xJ - 95, xJ + 95, 925, 1080, s > 0 ? 185 : -215, 30, [delikXY(xJ, yJu, 41), ...ucfD(xJ, yJu, 208)], PAS);
  }
  cZ('Üst rotor mili Ø40', 40, 610, xJ, yJu, -300, CELIK);
  cZ('Alt rotor mili Ø40', 40, 650, xJ, yJa, -340, CELIK);
  // kamalar (DIN 6885-1): rotorlar, senkron dişlileri, rotor kasnağı — mil kanalları göbeklerden önce
  kamaZ('Üst rotor', xJ, yJu, 40, -140, 280, 140); kamaZ('Alt rotor', xJ, yJa, 40, -140, 280, 140);
  kamaZ('Üst senkron dişlisi', xJ, yJu, 40, -300, 30, 28); kamaZ('Alt senkron dişlisi', xJ, yJa, 40, -300, 30, 28);
  kamaZ('Rotor kasnağı', xJ, yJa, 40, -336, 32, 28);
  for (const [ad, y] of [['Üst', yJu], ['Alt', yJa]]) {
    skZ(ad + ' çene rotoru Ø100 (mile kamalı)', daireXY(xJ, y, 50, 96), [kamaliDelik(xJ, y, 20.1, 12, 3.3 - 0.1, Math.PI / 2)], 280, -140, CELIK);
    // çene kesiti (rotor merkezine göre t teğet, r yarıçap): taban r 50, yüz r 80; yüzde 2 mm hatveli 0,8 derin tırtık;
    // üst çenede yüzün ortasında 2 mm bıçak (3 mm çıkık), alt çenede 5 × 5 bıçak oluğu; iki Ø10 ısıtıcı kartuş deliği
    for (const a of [0, 180]) {
      const ar = a * Math.PI / 180, W = (tt, rr) => [xJ + rr * Math.cos(ar) - tt * Math.sin(ar), y + rr * Math.sin(ar) + tt * Math.cos(ar)];
      const k = [[-15, 50], [15, 50], [15, 79.2]];
      for (let j = 0; j <= 30; j++) {
        const tt = 15 - j, rr = j % 2 ? 79.2 : 80;
        if (ad === 'Üst' && Math.abs(tt) <= 1) { if (tt === 1) k.push([1, 80], [1, 83], [-1, 83], [-1, 80]); continue; }
        if (ad === 'Alt' && Math.abs(tt) <= 2.5) { if (tt === 2) k.push([2.5, 79.6], [2.5, 75], [-2.5, 75], [-2.5, 79.6]); continue; }
        k.push([tt, rr]);
      }
      k.push([-15, 79.2]);
      const dl = [-8, 8].map((tt) => Array.from({ length: 20 }, (_, i) => { const q = 2 * Math.PI * i / 20; return W(tt + 5 * Math.cos(q), 63 + 5 * Math.sin(q)); }));
      skZ(ad + ' kaynak çenesi (ısıtmalı, ' + (ad === 'Üst' ? 'tırtıklı yüz, ortada bıçak)' : 'tırtıklı yüz, bıçak oluğu)'), k.map(([tt, rr]) => W(tt, rr)), dl, 260, -130, { color: '#9a3412', mat: 'celik' });
    }
  }
  // döner kontak (bilezikli, çene ısıtıcısı ve termokupl): mile sıkmalı dönen göbek, sabit gövde, dönmeyi önleyen kol + pim (yan
  // plakada / kızakta), gövdeden radyal kablo rakoru ve kablo
  for (const [y, zP] of [[yJu, 215], [yJa, 170]]) {
    tZ('Döner kontak sıkma bileziği (dönen)', 56, 40.2, 8, xJ, y, 267, CELIK);
    tZ('Döner kontak gövdesi (sabit, Ø70)', 70, 40.2, 34, xJ, y, 275, { color: '#475569' });
    tZ('Döner kontak arka kapağı', 60, 40.2, 4, xJ, y, 309, { color: '#1f2937' });
    B('Döner kontak dönme önleme kolu', 45, 8, 10, xJ + 35 + 22.5, y - 5, 289, PAS);
    cZ('Dönme önleme pimi Ø8', 8, 293 - zP, xJ + 72, y, zP, CELIK);
    cY('Döner kontak kablo rakoru M16', 16, 14, xJ, y + 35, 292, { color: '#111827' });
    cY('Isıtıcı / termokupl kablosu Ø8', 8, 40, xJ, y + 49, 292, { color: '#111827' });
  }
  // senkron dişlileri: m4 z40 (eksen arası 160 = 2·Rj)
  const su = { z: 40, ry: 0, eks: 'z' }, sa = { z: 40, ry: 0, eks: 'z' };
  kavrat(sa, su, 90);
  disli('Rotor senkron dişlisi m4 z40 (alt)', 4, 40, 30, 40.4, xJ, yJa, -300, { rx: 90, ry: sa.ry, kama: [12, 3.1], kaci: (sa.ry - 90) * Math.PI / 180 });   // kanal dünyada +Y
  disli('Rotor senkron dişlisi m4 z40 (üst)', 4, 40, 30, 40.4, xJ, yJu, -300, { rx: 90, ry: su.ry, kama: [12, 3.1], kaci: (su.ry - 90) * Math.PI / 180 });
  // triger kasnakları HTD 8M z32 (bölüm Ø81,49, dış Ø80,12) ve kayış (147 diş = 1176 mm; eksen arası 460 = 57,5 hatve)
  const yMot = 280 + IEC_MOTOR['90L'][0];
  {
    const zk = 32, pH = 8, rp = zk * pH / Math.PI / 2, ro = rp - 0.686, Cb = yJa - yMot, adA = 2 * Math.PI / zk;
    const yuvaDer = (f, w, h) => (Math.abs(f) < w ? h * Math.sqrt(1 - (f / w) ** 2) : 0);   // diş / yuva kesiti (elips yaklaşımı)
    const kasnak = (ad, cy, faz, bore) => {
      const q = [];
      for (let i = 0; i < zk * 16; i++) {
        const a = 2 * Math.PI * i / (zk * 16); let f = ((a - faz) % adA + adA) % adA; if (f > adA / 2) f -= adA;
        const rr = ro - yuvaDer(f * ro, 2.8, 3.6); q.push([xJ + rr * Math.cos(a), cy + rr * Math.sin(a)]);
      }
      skZ(ad, q, [bore > 30 ? kamaliDelik(xJ, cy, bore / 2, 12, 3.1, Math.PI / 2) : kamaliDelik(xJ, cy, bore / 2, 6, 2.7, Math.PI / 2)], 32, -336, CELIK);
    };
    kasnak('Triger kasnağı HTD 8M z32 (rotor)', yJa, 0, 40.4);
    kasnak('Triger kasnağı HTD 8M z32 (servo redüktöründe)', yMot, adA / 2, 20.2);
    // kayış: bölüm çizgisi boyunca s (0 = üst kasnakta açı 0); dişler s ≡ 0 (mod 8); iç yüz bölüm − 0,686 − diş, sırt + 1,514
    const Ltop = Math.PI * rp, Ltoplam = 2 * Ltop + 2 * Cb;
    const yer = (sv) => {
      if (sv < Ltop) { const a = sv / rp; return [[xJ + rp * Math.cos(a), yJa + rp * Math.sin(a)], [Math.cos(a), Math.sin(a)]]; }
      if (sv < Ltop + Cb) return [[xJ - rp, yJa - (sv - Ltop)], [-1, 0]];
      if (sv < 2 * Ltop + Cb) { const a = Math.PI + (sv - Ltop - Cb) / rp; return [[xJ + rp * Math.cos(a), yMot + rp * Math.sin(a)], [Math.cos(a), Math.sin(a)]]; }
      return [[xJ + rp, yMot + (sv - 2 * Ltop - Cb)], [1, 0]];
    };
    const ic = [], dis = [];
    for (let sv = 0; sv < Ltoplam - 1e-9; sv += 0.5) {
      const [[px, py], [nx, ny]] = yer(sv); let f = sv % pH; if (f > pH / 2) f -= pH;
      const dr = 0.686 + yuvaDer(f, 2.6, 3.4); ic.push([px - nx * dr, py - ny * dr]);
      if (Math.abs((sv * 4) % 8) < 1e-6) dis.push([px + nx * 1.514, py + ny * 1.514]);
    }
    skZ('Triger kayışı HTD 8M-1176-30 (147 diş)', dis, [ic], 30, -335, SIYAH);
  }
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
  B('Aktarma köprüsü', 68, 300, 3, 504, Y0 - 3, 0, PAS);
  add(P('frame', 'add', { name: 'Çene koruma kafesi çerçevesi (kutu profil 20×20)', fr: 'box', pf: 'k20', fw: 520, fd: 760, fh: 540, x: xJ, y: 780, z: 0, ...PAS }));
  // polikarbonat paneller (4 mm, saydam): ön panel menteşeli kapı; yanlarda ürün / film geçiş açıklıkları
  const PC = { color: '#bfdbfe', saydam: 0.28 };
  plaka('Polikarbonat kapı 4 mm (ön, menteşeli)', xJ - 239.9, xJ + 239.9, 800.1, 1299.9, 366, 4, [], PC);
  plaka('Polikarbonat panel 4 mm (arka)', xJ - 239.9, xJ + 239.9, 800.1, 1299.9, -370, 4, [], PC);
  add(P('box', 'add', { name: 'Polikarbonat panel 4 mm (üst)', w: 479.8, l: 719.8, h: 4, x: xJ, y: 1314, z: 0, ...PC }));
  skX('Polikarbonat panel 4 mm (giriş yanı, film tüpü açıklıklı)', [[800.1, -359.9], [1299.9, -359.9], [1299.9, 359.9], [800.1, 359.9]], [[[870, -90], [965, -90], [965, 90], [870, 90]]], 4, xJ - 254, PC);
  skX('Polikarbonat panel 4 mm (çıkış yanı, bant açıklıklı)', [[800.1, -359.9], [1299.9, -359.9], [1299.9, 359.9], [800.1, 359.9]], [[[800.6, -195], [965, -195], [965, 195], [800.5, 195]]], 4, xJ + 250, PC);
  for (const y of [860, 1240]) { cY('Kafes kapısı menteşe topuzu Ø10', 10, 50, xJ - 250, y - 25, 375, CELIK); B('Menteşe kanadı', 24, 2, 50, xJ - 238, y - 25, 371, CELIK); }
  cY('Kafes kapısı kolu Ø12', 12, 120, xJ + 215, 990, 395, SIYAH);
  for (const y of [1000, 1100]) cZ('Kafes kapısı kolu ayağı', 10, 25, xJ + 215, y, 370, SIYAH);
  B('Kapı sürgüsü gövdesi', 40, 8, 16, xJ + 200, 1270, 374, CELIK);
  cX('Kapı sürgüsü pimi Ø8', 8, 40, xJ + 190, 1278, 378, CELIK);
  B('Sürgü karşılığı (çerçevede)', 12, 8, 16, xJ + 248, 1270, 374, CELIK);
  B('Kapak emniyet şalteri', 25, 20, 60, 107.5, 900, 370, { color: '#facc15' });
  // çene köprüsü → yan plakalar: 8 × ISO 4762 M10 × 35 (köprü 15 + plakada 20 diş)
  for (const x of [xJ - 100, xJ - 40, xJ + 40, xJ + 100]) for (const z of [-160, 160]) {
    oyY('Köprü cıvata deliği M10', 10, 37, x, 1239, z);
    ekEl.push({ o: { tur: 'imbus', olcu: 'M10', boy: 35 }, yer: { x, y: 1275, z } });
  }

  // ================= 8) ÇIKIŞ BANDI =================
  // yan saclar (3 mm; yatak flanşlarını tam taşır, üstte paket kenar koruması): gergi uzun deliği, tahrik mili Ø26,
  // UCF204 uzun delikleri (gergi yolu 38) ve UCF205 delikleri krokide
  for (const s of [-1, 1]) plaka('Çıkış bandı yan sacı 3 mm', 505, 2215, 800.5, 935, s > 0 ? 165 : -168, 3,
    [uzunXY(xT0, Y0 - 22, 60, 22), ...ucfD(xT0, Y0 - 22, 204, 38), delikXY(xT1, Y0 - 42, 26), ...ucfD(xT1, Y0 - 42, 205)], PAS);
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
  // paketler: 152,4 boy (ürün 120 + iki uçta 16,2 kaynak), fin altta yatık
  for (const x of [700, 1150, 1650]) {
    B('Paket gövdesi (ürün içinde)', URUN_L + 2, 2 * (URUN_W / 2 + 1.4), URUN_H + 1.8, x, Y0 + 0.2, 0, FILM);
    for (const k of [-1, 1]) B('Paket uç kaynağı (tırtıklı, 2 kat)', 15.2, 2 * (URUN_W / 2 + 1.4), 0.8, x + k * (URUN_L / 2 + 1 + 7.6), Y0 + 0.2 + (URUN_H + 1.8) / 2 - 0.4, 0, FILM);
    B('Paket fini (yatık)', ADIM - 0.2, 19, 0.2, x, Y0, 9.5, FILM);
  }
  for (const s of [-1, 1]) B('Çıkış ayağı (kutu 40×40, yan saca cıvatalı)', 40, 40, 860 - 60, 1900, 60, s * 188, PAS);
  B('Çıkış ayağı bağlantısı', 40, 336, 40, 1900, 300, 0, PAS);

  // ================= 9) FİLM TÜPÜ (kutudan çeneye): içi boş, ürünler içinde, altta fin =================
  // kesit: alt kat yb … yb + 0,4; ürün üstünde ve yanlarında 1 mm boşluk; duvar 0,4. Fin (iki kat, 0,2) x xF0'a kadar dik,
  // xF0 … xF1 arasında 5 adımda yatırılır (yatırma kılavuzu), sonra tüpün altında yatık; tüp o bölgede 0,2 yukarıda
  const tupKesit = (yb) => {
    const zo = URUN_W / 2 + 1.4, zi = URUN_W / 2 + 1, yo = yb + 0.4 + URUN_H + 1.4, yi = yb + 0.4 + URUN_H + 1;
    return [[[yb, -zo], [yo, -zo], [yo, zo], [yb, zo]], [[yb + 0.4, -zi], [yi, -zi], [yi, zi], [yb + 0.4, zi]]];
  };
  { const [d, i] = tupKesit(Y0); skX('Film tüpü (içi boş, şekillendirmeden fin yatırmaya)', d, [i], xF0 - xK0, xK0, FILM); }
  const xTupSon = URUN0 + 8 * ADIM + URUN_L;   // çenenin ötesindeki ürünün (henüz kesilmemiş ön paket) arka ucu
  { const [d, i] = tupKesit(Y0 + 0.2); skX('Film tüpü (fin yatık; çeneden geçer, ön paket henüz kesilmedi)', d, [i], xTupSon - xF0, xF0, FILM); }
  B('Ön paketin uç kaynağı (önceki çevrimde kesildi, tırtıklı, 2 kat)', 16.2, 2 * (URUN_W / 2 + 1.4), 0.8, xTupSon + 8.1, Y0 + 0.2 + (URUN_H + 1.8) / 2 - 0.4, 0, FILM);
  for (let n = 1; n <= 8; n++) {
    const x0 = URUN0 + ADIM * n, yb = x0 > xF0 ? Y0 + 0.2 : Y0;
    B('Gofret 120×40×20 (film tüpünde)', URUN_L, URUN_W, URUN_H, x0 + URUN_L / 2, yb + 0.4, 0, URUN);
  }
  B('Fin (boyuna kaynak, iki kat film, dik)', xF0 - xK0, 0.2, 19, (xK0 + xF0) / 2, Y0 - 19, 0, FILM);
  const finA = [18, 36, 54, 72, 90], fw = (xF1 - xF0) / finA.length;
  finA.forEach((f, i) => {
    const a = f * Math.PI / 180, x = xF0 + fw * (i + 0.5), yr = Y0 + 0.1, ofs = 1.4;
    add(P('box', 'add', { name: 'Fin (yatırılıyor, ' + f + '°)', w: r3(fw), l: 0.2, h: 19, x: r3(x), y: r3(yr - 19 * Math.cos(a)), z: r3(19 * Math.sin(a)), rx: -f, ...FILM }));
    const gy = yr - ofs * Math.sin(a), gz = -ofs * Math.cos(a);
    add(P('box', 'add', { name: 'Fin yatırma kılavuzu (helis sac, ' + f + '°)', w: r3(fw), l: 2, h: 19, x: r3(x), y: r3(gy - 19 * Math.cos(a)), z: r3(gz + 19 * Math.sin(a)), rx: -f, ...PAS }));
  });
  B('Kılavuz bağlantı lamaı (köprüye kaynaklı)', 290 - (xF1 - fw), 3, 2, (290 + xF1 - fw) / 2, Y0 + 0.1 - 1.4 - 1, -1.5, PAS);
  B('Fin (yatık)', xTupSon + 16.2 - xF1, 19, 0.2, (xF1 + xTupSon + 16.2) / 2, Y0, 9.5, FILM);

  // ================= 10) PANO, HMI, PNÖMATİK =================
  B('Elektrik panosu kolonu', 400, 180, 1700 - 780, 850, 780, -290, PAS);
  B('HMI paneli (dokunmatik)', 320, 50, 230, 850, 1380, -175, { color: '#1f2937' });
  B('HMI ekranı', 280, 3, 180, 850, 1405, -148.5, { color: '#0ea5e9' });
  acilStop(1000, 1250, -200);
  buton('Başlat butonu (yeşil)', 760, 1250, -200, '#16a34a'); buton('Durdur butonu (siyah)', 820, 1250, -200, '#111827'); buton('Arıza sıfırla (mavi)', 880, 1250, -200, '#2563eb');
  // ana şalter (döner tip, kapı kilitli): sarı kare plaka, kırmızı göbek ve tabanca kol; panonun yan yüzünde (eksen +X)
  B('Ana şalter plakası (sarı 64 × 64)', 3, 64, 64, 1051.5, 1268, -290, { color: '#facc15' });
  cX('Ana şalter göbeği Ø36', 36, 14, 1053, 1300, -290, { color: '#dc2626' });
  B('Ana şalter kolu (tabanca)', 18, 14, 58, 1074, 1286, -290, { color: '#dc2626' });
  cY('Işıklı kule tabanı', 40, 40, 1000, 1700, -290, KOYU);
  [['#16a34a', 'yeşil'], ['#f59e0b', 'sarı'], ['#dc2626', 'kırmızı']].forEach(([c, ad], k) => cY('Işıklı kule (' + ad + ')', 60, 50, 1000, 1740 + 50 * k, -290, { color: c }));
  // 5/2 valf ISO 5599-1 boyut 1 (genişlik 43): alt taban (portlar altta), gövde, iki pilot başı, iki bobin ve DIN 43650 A fişleri
  {
    const ALU = { color: '#cbd5e1', mat: 'aluminyum' };
    B('Valf alt tabanı ISO 5599-1 boyut 1 (P, A, B, R, S portları)', 15, 129, 43, 1109, 600, 160, ALU);
    B('Valf gövdesi 5/2 (çift bobinli)', 30, 89, 43, 1131.5, 600, 160, { color: '#334155' });
    for (const sg of [-1, 1]) {
      B('Valf pilot başı', 30, 20, 43, 1131.5, 600, 160 + sg * 54.5, ALU);
      B('Valf bobini 22 mm', 28, 30, 30, 1131.5, 606, 160 + sg * 79.5, { color: '#111827' });
      B('Bobin fişi DIN 43650 A', 27, 27, 30, 1131.5, 636, 160 + sg * 79.5, { color: '#111827' });
    }
    [112, 136, 160, 184, 208].forEach((z, i) => cY('Valf portu rakoru (' + 'PABRS'[i] + ')', 14, 12, 1109, 588, z, { color: '#9ca3af', mat: 'celik' }));
    // şartlandırıcı: filtre-regülatör + yağlayıcı (modüler, giriş / çıkış rakorlu), haznede tahliye
    for (const [z, ad, sz] of [[-120, 'Filtre-regülatör', 1], [-60, 'Yağlayıcı', 0]]) {
      B(ad + ' başlığı', 50, 50, 55, 1126.5, 560, z, ALU);
      cY(ad + ' haznesi Ø44', 44, 85, 1126.5, 475, z, sz ? { color: '#9ca3af', mat: 'aluminyum' } : { color: '#fde68a', saydam: 0.45 });
      cY(ad + ' hazne bileziği', 50, 10, 1126.5, 545, z, ALU);
      if (sz) { cY('Filtre-regülatör ayar topuzu Ø40', 40, 25, 1126.5, 615, z, SIYAH); cY('Tahliye vanası', 10, 15, 1126.5, 460, z, { color: '#111827' }); cX('Şartlandırıcı manometresi Ø40', 40, 16, 1151.5, 587, z, { color: '#111827' }); cX('Manometre kadranı', 36, 1, 1167.5, 587, z, { color: '#f8fafc' }); }
      else cY('Yağ doldurma tapası', 16, 10, 1126.5, 615, z, { color: '#111827' });
    }
    B('Modül bağlantı parçası', 40, 10, 40, 1121.5, 567, -90, ALU);
    cZ('Şartlandırıcı giriş rakoru 1/4', 16, 14, 1126.5, 587, -159, { color: '#9ca3af', mat: 'celik' });
    cZ('Şartlandırıcı çıkış rakoru 1/4', 16, 14, 1126.5, 587, -35, { color: '#9ca3af', mat: 'celik' });
    // çene baskısı hassas regülatörü + manometre (eskiden çene köprüsündeydi): pnömatik panoda
    B('Hassas basınç regülatörü (çene baskısı)', 40, 40, 50, 1121.5, 470, 40, ALU);
    cY('Hassas regülatör ayar topuzu Ø32', 32, 22, 1121.5, 520, 40, SIYAH);
    cX('Çene baskısı manometresi Ø40', 40, 16, 1141.5, 495, 40, { color: '#111827' });
    cX('Manometre kadranı', 36, 1, 1157.5, 495, 40, { color: '#f8fafc' });
  }

  // servo braketleri
  {
    const pD5 = PLANET[80][1];
    plaka('Besleme servo braketi 10 mm', xS1 - 60, xS1 + 60, ySp - 60, ySp + 60, 278, 10, [delikXY(xS1, ySp, pD5 + 1)], PAS);
    for (const sg of [-1, 1]) B('Servo braketi yan lamaı 8 mm', 8, 278 - 153, 120, xS1 + sg * 56, ySp - 60, (153 + 278) / 2, PAS);
    plaka('Çene servo braketi 10 mm', xJ - 60, xJ + 60, 280, yMot + 60, -300, 10, [delikXY(xJ, yMot, pD5 + 1)], PAS);
  }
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
  // besleme tahriki: servo □80 + planet 80 (çıkış Ø20) → çeneli kaplin 24 (Ø20 / Ø25) → tahrik mili. Redüktör flanşı braket
  // plakasına (z 278 … 288), plaka iki yan lama ile besleme yan sacına
  const pl80 = PLANET[80], Lg80 = pl80[4] - pl80[3];
  el.push({ o: { tur: 'servo', olcu: '80' }, yer: { x: xS1, y: ySp - 40, z: 288 + Lg80, ry: 90 } });
  el.push({ o: { tur: 'planet', olcu: '80', motor: 80 }, yer: { x: xS1, y: ySp - 40, z: 288 + Lg80, ry: 90 } });
  el.push({ o: { tur: 'kaplin', olcu: '24', d1: 20, d2: 25 }, yer: { x: xS1, y: ySp - KAPLIN[24][4] / 2, z: 278, ry: 90 } });
  // çene rotoru yatakları UCF208: alt rotor yan plakada (z ±170), üst rotor kızakta (z ±215)
  for (const s of [-1, 1]) {
    el.push({ o: { tur: 'ucf', olcu: 208, sac: 20 }, yer: { x: xJ, y: yJa, z: s * 170, rx: s * 90 } });
    el.push({ o: { tur: 'ucf', olcu: 208, sac: 30 }, yer: { x: xJ, y: yJu, z: s * 215, rx: s * 90 } });
  }
  // çene tahriki: servo □80 + planet 80, çıkış mili −Z (kasnakta), redüktör flanşı motor braketine (z −300 … −290)
  el.push({ o: { tur: 'servo', olcu: '80' }, yer: { x: xJ, y: yMot - 40, z: -290 + Lg80, ry: 90 } });
  el.push({ o: { tur: 'planet', olcu: '80', motor: 80 }, yer: { x: xJ, y: yMot - 40, z: -290 + Lg80, ry: 90 } });
  // boyuna kaynak tahriki: servo □60 + planet 60, mil yukarı, redüktör flanşı dişli kutusu tabanının altına
  const Lg60 = PLANET[60][4] - PLANET[60][3];
  for (const tur of ['servo', 'planet']) el.push({ o: { tur, olcu: '60', ...(tur === 'planet' ? { motor: 60 } : {}) }, yer: { x: finX[2] + 30, y: 690 - Lg60, z: -100, rz: 90 } });
  // çıkış bandı yatakları ve tahrik
  for (const s of [-1, 1]) {
    el.push({ o: { tur: 'ucf', olcu: 204, sac: 3 }, yer: { x: xT0, y: yTk, z: s * 168, rx: s * 90 } });
    el.push({ o: { tur: 'ucf', olcu: 205, sac: 3 }, yer: { x: xT1, y: yTt, z: s * 168, rx: s * 90 } });
  }
  nm(xT1, yTt, 300, '71M');
  el.push(...ekEl);

  const tip = 'Kendi tasarımımız yatay paketleme makinesi (flow-pack). Görünüm sekmesinde "Sunum görünümü"nü aç. Besleme zinciri → film açma → şekillendirme kutusu → 3 çift boyuna kaynak makarası → döner çeneler → çıkış bandı. Motorlar, redüktörler ve yataklar standart ölçülüdür (🧰 Makine elemanları). Çene baskısı pnömatik (sabit kuvvet), makara baskısı eksantrik burçla ayarlanır. Zincir ve triger kayışı sarılı, film makaraları sarar; tüp içi boş, fin yatırılır. Pano cihazları yerleşim zarfıdır; polikarbonat koruma panelleri çizilmez.';
  return { parts, elemanlar: el, tip, disliler: G };
}
