// Hazır örnek projeler: tek dokunuşla yüklenir, özellikleri denemek ve öğrenmek için.
// buildExample(key) -> { parts, nextId, sel, name, tip, anim? }
import { newPart } from './logic.js?v=20261204a';
import { IEC_MOTOR, IEC_B14, NMRV } from './elemanlar.js?v=20261213c';
import { paketlemeMakinesi } from './ornek-paketleme.js?v=20261216g';

export const EXAMPLES = [
  { key: 'braket', name: 'L braket', icon: '📐', about: 'Kutu + delikler, pah ve yuvarlama. Teknik resim ve Dayanım için iyi örnek.' },
  { key: 'flans', name: 'Flanş', icon: '⚙️', about: 'Daire üzerinde 6 delik (dairesel dizi), göbek ve mil deliği.' },
  { key: 'kutu', name: 'Menteşeli kutu', icon: '📦', about: 'Kabuk (içi boş) kutu ve menteşeli kapak. Hareket sekmesinde kapağı açıp kapat.' },
  { key: 'mil', name: 'Mil ve burç', icon: '🔩', about: 'Eş merkezli eşleşme: mili sürükle, burcun ekseninde kayar.' },
  { key: 'sac', name: 'Sac U kanal', icon: '⌐', about: 'Sac metal: açınım boyu, düz gösterim, açınım DXF ve büküm uyarısı.' },
  { key: 'masa', name: 'Masa iskeleti', icon: '▦', about: 'Kaynak konstrüksiyon: kesim listesi, ağırlık ve yük testi.' },
  { key: 'dirsek', name: 'Boru dirseği', icon: '⤴', about: 'Süpürme: 90° boru dirseği; malzemeye göre büküm yarıçapı uyarısı.' },
  { key: 'konveyor', name: 'Bantlı konveyör', icon: '🏭', about: 'Gerçek makine elemanlarıyla: IEC 80M B14 motor, NMRV063 redüktör, UCF205 yataklar, sigma ayaklar, ayarlı ayaklar. Sunum görünümünde bak.' },
  { key: 'paketleme', name: 'Yatay paketleme makinesi', icon: '🍫', about: 'Kendi tasarımımız flow-pack: papuçlu besleme zinciri, film bobini ve dans kolu, şekillendirme kutusu, 3 çift boyuna kaynak makarası ve dişli kutusu, pnömatik baskılı döner çeneler, bombeli tamburlu çıkış bandı, pano ve HMI. Sunum görünümünde bak.' },
  { key: 'ekstruder', name: 'Plastik ekstrüder', icon: '🧵', about: 'Tek vidalı ekstrüder: döküm redüktör, IEC 132M motor, besleme gövdesi ve huni, ısıtıcı muhafazalı kovan, vida, elek değiştirici, kalıp, hidrolik ünite, şase. Sunum görünümünde bak.' },
];

export function buildExample(key) {
  let id = 1;
  const P = (type, op, o = {}) => Object.assign(newPart(id++, type, op, null), o);
  const parts = [];
  let tip = '', anim = null, elemanlar = null;
  switch (key) {
    case 'braket': {
      parts.push(P('box', 'add', { name: 'Taban', w: 80, l: 40, h: 6, r: 0, c: 1 }));
      parts.push(P('box', 'add', { name: 'Dikme', w: 6, l: 40, h: 50, x: -37, y: 6 }));
      parts.push(P('box', 'add', { name: 'Destek', w: 20, l: 6, h: 20, x: -24, y: 6, rz: 0 }));
      for (const z of [-10, 10]) parts.push(P('cylinder', 'sub', { name: 'Taban deliği', d: 6.5, h: 8, x: 20, y: -1, z }));
      parts.push(P('cylinder', 'sub', { name: 'Dikme deliği', d: 8.5, h: 8, x: -41, y: 36, z: 0, rz: -90 }));
      tip = 'Resim sekmesinde teknik resim çıkar; Dayanım sekmesinde malzeme seçip yük testi yap.';
      break;
    }
    case 'flans': {
      parts.push(P('cylinder', 'add', { name: 'Flanş', d: 120, h: 12 }));
      parts.push(P('cylinder', 'add', { name: 'Göbek', d: 56, h: 30, y: 12 }));
      parts.push(P('cylinder', 'sub', { name: 'Mil deliği', d: 30, h: 44, y: -1 }));
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * Math.PI * 2;
        parts.push(P('cylinder', 'sub', { name: 'Cıvata deliği ' + (k + 1), d: 11, h: 14, x: Math.round(45 * Math.cos(a) * 1e4) / 1e4, z: Math.round(45 * Math.sin(a) * 1e4) / 1e4, y: -1 }));
      }
      tip = 'Delikler Ø11, 90 mm daire üzerinde. Resim → ✂ Kesit ile A-A kesitine bak.';
      break;
    }
    case 'kutu': {
      parts.push(P('box', 'add', { name: 'Kutu', w: 120, l: 80, h: 50, color: '#a16207' }));
      parts.push(P('box', 'sub', { name: 'Kutu içi', w: 112, l: 72, h: 50, y: 4 }));
      const lid = P('box', 'add', { name: 'Kapak', w: 120, l: 80, h: 6, y: 50, color: '#ca8a04' });
      lid.parent = 1;
      lid.joint = { type: 'hinge', axis: 'x', pv: [0, 50, -40], val: 0 };
      parts.push(lid);
      anim = { ['j' + lid.id]: { on: true, from: 0, to: -105 } };
      tip = 'Hareket sekmesinde ▶ Oynat: kapak arka kenardaki menteşeden açılıp kapanır. 🎬 ile video kaydet.';
      break;
    }
    case 'mil': {
      parts.push(P('tube', 'add', { name: 'Burç', d: 40, di: 20, h: 30, color: '#64748b' }));
      parts.push(P('box', 'add', { name: 'Gövde', w: 90, l: 60, h: 10, y: -10, color: '#334155' }));
      const shaft = P('cylinder', 'add', { name: 'Mil', d: 19.8, h: 90, x: 70, y: 0, color: '#e2e8f0' });
      shaft.mates = [{ t: 'conc', b: 1, pa: [0, 0, 0], na: [0, 1, 0], pb: [0, 0, 0], nb: [0, 1, 0] }];
      parts.push(shaft);
      tip = 'Mil, burçla eş merkezli eşleşmeli: Konum sekmesinden "Sadece yukarı-aşağı" seçip mili sürükle. Montaj sekmesinde eşleşmeyi gör.';
      break;
    }
    case 'sac': {
      parts.push(P('sheet', 'add', { name: 'U kanal', sh: 'U', sa0: -90, seg: [{ L: 30 }, { a: 90, L: 80 }, { a: 90, L: 30 }], st: 2, sr: 2, sw: 120, sk: 0.44, mat: 'celik' }));
      tip = 'Tür sekmesinde 📄 Düz göster ve ⬇ Açınım DXF. İç büküm yarıçapını 0,5 yapıp parça adının yanındaki ⚠ uyarısını gör.';
      break;
    }
    case 'masa': {
      parts.push(P('frame', 'add', { name: 'Masa iskeleti', fr: 'table', pf: 'k40', fw: 1200, fd: 700, fh: 750, fs: 150, mat: 'celik' }));
      tip = 'Tür sekmesinde kesim listesi; Dayanım sekmesinde masaya yük ver (ör. 150 kg).';
      break;
    }
    case 'dirsek': {
      parts.push(P('sweep', 'add', { name: 'Boru dirseği', prof: 'tube', path: 'arc', d: 33.7, di: 28.5, br: 60, ang: 90, s0: 40, s1: 40, mat: 'celik' }));
      tip = 'Ölçü sekmesinde eğri yarıçapını 30 yap: çelik boru için büküm uyarısı çıkar. Dayanım sekmesinde ayrıntısını gör.';
      break;
    }
    case 'ekstruder': {
      // Tek vidalı ekstrüder (Ø45 vida). Ölçüler mm; tasarım örneğidir, belirli bir üreticinin makinesi değildir.
      // X: makine ekseni (kalıp −X ucunda, redüktör +X ucunda), Y: yukarı, Z: derinlik. Vida ekseni y = Y0, z = 0.
      const Y0 = 1050, yP = 860, yT = 870, yM = 1180;      // vida ekseni, tabla altı ve üstü, motor ekseni                 // ekseni yüksekliği, tabla altı ve üstü
      const BEYAZ = { color: '#eef0f2', mat: 'celik' }, BEYAZ2 = { color: '#e2e5e9', mat: 'celik' }, SARI = { color: '#e3a72f', mat: 'celik' };
      const MAVI = { color: '#1f4e9c', mat: 'celik' }, KOYU = { color: '#4b5563', mat: 'celik' }, PIRINC = { mat: 'pirinc' };
      // X ekseni boyunca silindir / boru: taban merkezi (x0, y, z), +X yönünde h uzunluk (rz −90: yerel +Y → +X)
      const cX = (name, d, h, x0, y, z, o = {}) => parts.push(P('cylinder', 'add', { name, d, h, x: x0, y, z, rz: -90, ...o }));
      const tX = (name, d, di, h, x0, y, z, o = {}) => parts.push(P('tube', 'add', { name, d, di, h, x: x0, y, z, rz: -90, ...o }));
      const cZ = (name, d, h, x, y, z0, o = {}) => parts.push(P('cylinder', 'add', { name, d, h, x, y, z: z0, rx: 90, ...o }));
      const B = (name, w, l, h, x, y, z, o = {}) => parts.push(P('box', 'add', { name, w, l, h, x, y, z, ...o }));
      const daire = (n, r, f) => { for (let k = 0; k < n; k++) { const a = (k + 0.5) * 2 * Math.PI / n; f(Math.round(r * Math.cos(a) * 100) / 100, Math.round(r * Math.sin(a) * 100) / 100, k); } };

      // --- şase ve tabla ---
      parts.push(P('frame', 'add', { name: 'Şase (kutu profil 80×80×3)', fr: 'table', pf: 'k80', fw: 2200, fd: 640, fh: yP - 100, fs: 160, x: 200, y: 100, ...MAVI }));
      B('Tabla sacı 10 mm', 2200, 640, 10, 200, yP, 0, BEYAZ2);
      for (const s of [-1, 1]) for (const [x, w] of [[-475, 740], [280, 740]]) {   // iki kanatlı yan kapak ve tutamağı
        B('Yan kapak sacı', w, 2, 520, x, 280, s * 319, BEYAZ2);
        B('Kapak tutamağı', 16, 18, 110, x + (x < 0 ? w / 2 - 50 : -w / 2 + 50), 480, s * 328, KOYU);
      }
      B('Hidrolik ünite rafı', 500, 560, 6, 1030, 330, 0, BEYAZ2);

      // --- redüktör (döküm gövde) ---
      const xR = 590, yR = yT + 10;
      B('Redüktör taban flanşı', 480, 540, 28, xR, yT, 0, { ...BEYAZ, r: 6 });
      B('Redüktör gövdesi (döküm)', 420, 460, 520, xR, yR, 0, { ...BEYAZ, r: 16 });
      for (const s of [-1, 1]) for (const x of [395, 785]) B('Gövde kaburgası', 22, 36, 440, x, yR + 30, s * 246, { ...BEYAZ, r: 5 });
      // yatak yuvaları (döküm göbek) ve kapakları: çıkış mili vida ekseninde, ara mil üstte
      for (const s of [-1, 1]) for (const [x, y, d] of [[480, Y0, 210], [680, yM, 170]]) {
        cZ('Yatak yuvası göbeği', d, 38, x, y, s > 0 ? 226 : -264, { ...BEYAZ, r: 6 });   // gövdeye 4 mm gömülü: yüzler çakışmasın
        cZ('Yatak kapağı', d - 50, 12, x, y, s > 0 ? 262 : -272, BEYAZ2);
        daire(6, (d - 50) / 2 - 14, (a, b) => cZ('Yatak kapağı cıvatası M8', 13, 8, x + a, y + b, s > 0 ? 272 : -280, KOYU));
      }
      B('Üst kapak', 330, 370, 24, xR, yR + 520, 0, { ...BEYAZ2, r: 8 });
      for (const [x, z] of [[-140, -160], [0, -160], [140, -160], [-140, 160], [0, 160], [140, 160]]) parts.push(P('cylinder', 'add', { name: 'Kapak cıvatası M12', d: 18, h: 10, x: xR + x, y: yR + 544, z, ...KOYU }));
      for (const x of [480, 700]) {                         // DIN 580 mapa biçiminde kaldırma halkası
        parts.push(P('cylinder', 'add', { name: 'Mapa yakası', d: 44, h: 8, x, y: yR + 544, z: 0, mat: 'celik' }));
        parts.push(P('cylinder', 'add', { name: 'Mapa gövdesi', d: 26, h: 26, x, y: yR + 552, z: 0, mat: 'celik' }));
        parts.push(P('tube', 'add', { name: 'Mapa halkası', d: 72, di: 40, h: 14, x, y: yR + 610, z: -7, rx: 90, mat: 'celik' }));
      }
      cZ('Yağ gözetleme camı yuvası', 60, 10, 760, yR + 140, 230, PIRINC);
      cZ('Yağ gözetleme camı', 38, 3, 760, yR + 140, 240, { color: '#93c5fd' });
      cZ('Yağ boşaltma tapası', 30, 12, 760, yR + 40, 230, KOYU);
      parts.push(P('cylinder', 'add', { name: 'Havalandırma tapası', d: 26, h: 36, x: 700, y: yR + 544, z: 120, ...PIRINC }));
      // vida itme yatağı muhafazası ve flanşı (redüktör çıkışı, vida ekseninde)
      cX('İtme yatağı muhafazası', 320, 70, 310, Y0, 0, { ...BEYAZ, r: 6 });
      tX('Muhafaza flanşı', 370, 300, 20, 290, Y0, 0, BEYAZ2);
      daire(8, 168, (a, b) => cX('Flanş cıvatası M16', 26, 12, 278, Y0 + a, b, KOYU));
      // motor bağlantı fenerliği redüktörün arka yüzünde (IEC 132 B5 flanşı: P 300)
      cX('Motor fenerliği', 300, 50, 800, yM, 0, { ...BEYAZ, r: 4 });
      cX('Motor bağlantı flanşı', 330, 14, 836, yM, 0, BEYAZ2);

      // --- besleme gövdesi (su soğutmalı) ve huni ---
      const xF = 190;
      B('Besleme gövdesi ayağı', 210, 230, Y0 - 125 - yT, xF, yT, 0, { ...BEYAZ, r: 4 });
      B('Besleme gövdesi', 240, 260, 250, xF, Y0 - 125, 0, { ...BEYAZ, r: 8 });
      B('Tutamak', 150, 14, 14, xF, Y0 + 75, 146, SARI);
      for (const x of [-60, 60]) B('Tutamak ayağı', 14, 16, 14, xF + x, Y0 + 75, 138, SARI);
      B('Temizleme kapağı', 120, 8, 75, xF - 20, Y0 - 105, 134, SARI);
      B('Gözetleme penceresi çerçevesi', 70, 6, 100, xF + 80, Y0 - 60, 133, { color: '#cbd5e1', mat: 'aluminyum' });
      B('Gözetleme camı', 54, 3, 84, xF + 80, Y0 - 52, 136, { color: '#93c5fd' });
      for (const y of [Y0 - 60, Y0 + 40]) cZ('Soğutma suyu rakoru', 20, 40, xF - 70, y, -170, PIRINC);
      parts.push(P('cylinder', 'sub', { name: 'Vida yatağı Ø46', d: 46, h: 252, x: 64, y: Y0, z: 0, rz: -90, ...BEYAZ }));   // vidadan önce: vidayı kesmez
      parts.push(P('loft', 'add', { name: 'Huni (sac)', ls0: 'rect', ls1: 'rect', w: 150, l: 150, w2: 380, l2: 320, h: 230, x: xF, y: Y0 + 125, z: 0, ...SARI }));
      B('Huni ağız çerçevesi', 400, 340, 12, xF, Y0 + 355, 0, SARI);
      for (const s of [-1, 1]) B('Rulo taşıyıcı', 16, 40, 90, xF + s * 130, Y0 + 367, 150, SARI);
      for (const s of [-1, 1]) B('Rulo taşıyıcı', 16, 40, 90, xF + s * 130, Y0 + 367, -150, SARI);
      for (const s of [-1, 1]) cZ('Film besleme rulosu Ø50', 50, 330, xF + s * 130, Y0 + 432, -165, { mat: 'paslanmaz' });

      // --- kovan, ısıtıcı muhafazası, vida ---
      const xK0 = -700, xK1 = 70;
      tX('Kovan (nitrürlü)', 110, 45, xK1 - xK0, xK0, Y0, 0, { mat: 'celik' });
      tX('Kovan flanşı', 230, 110, 30, xK1 - 30, Y0, 0, BEYAZ2);
      daire(6, 92, (a, b) => cX('Kovan flanşı cıvatası M16', 26, 12, xK1 - 42, Y0 + a, b, KOYU));
      tX('Isıtıcı muhafazası', 236, 222, 560, -660, Y0, 0, BEYAZ);
      for (const x of [-668, -100]) tX('Muhafaza alın kapağı', 236, 112, 8, x, Y0, 0, BEYAZ2);
      for (const x of [-560, -380, -200]) tX('Muhafaza kelepçesi', 242, 236, 16, x, Y0, 0, { mat: 'paslanmaz' });
      for (const x of [-520, -340, -160]) parts.push(P('cylinder', 'add', { name: 'Termokupl yuvası', d: 16, h: 34, x, y: Y0 + 116, z: 0, ...PIRINC }));
      cX('Vida gövdesi Ø34', 34, xK1 - xK0 + 230, xK0 + 10, Y0, 0, { mat: 'paslanmaz' });
      parts.push(P('sweep', 'add', { name: 'Vida kanadı (adım 45)', prof: 'rect', path: 'helix', w: 6, l: 6, hr: 19.3, pitch: 45, turns: 16, x: xK0 + 20, y: Y0, z: 0, rz: -90, mat: 'paslanmaz' }));

      // --- elek değiştirici (sürgü plakalı) ve hidrolik silindiri ---
      const xE = -760;
      B('Elek değiştirici gövdesi', 120, 300, 280, xE, Y0 - 140, 0, { ...BEYAZ, r: 4 });
      B('Elek sürgü plakası', 50, 560, 200, xE, Y0 - 100, -120, { color: '#9ca3af', mat: 'celik' });
      cX('Elek tutucu (kırıcı plaka)', 140, 6, xE - 28, Y0, -280, KOYU);
      for (const [a, b] of [[-110, -120], [-110, 120], [110, -120], [110, 120]]) cX('Gövde cıvatası M20', 30, 12, xE - 72, Y0 + a, b, KOYU);
      B('Silindir bağlantı plakası', 140, 20, 180, xE, Y0 - 90, 150, { ...BEYAZ, r: 4 });
      for (const [a, b] of [[-55, -60], [-55, 60], [55, -60], [55, 60]]) parts.push(P('cylinder', 'add', { name: 'Gergi mili Ø20', d: 20, h: 260, x: xE + a, y: Y0 + b, z: 160, rx: 90, mat: 'paslanmaz' }));
      B('Silindir arka plakası', 140, 22, 180, xE, Y0 - 90, 420, { ...BEYAZ, r: 4 });
      cZ('Hidrolik silindir', 80, 200, xE, Y0, 442, { color: '#2b2f36', mat: 'celik' });
      cZ('Silindir arka kapağı', 96, 24, xE, Y0, 642, { color: '#2b2f36', mat: 'celik' });
      cZ('Piston kolu Ø40', 40, 270, xE, Y0, 170, { mat: 'paslanmaz' });

      // --- kalıp ---
      cX('Kalıp adaptörü', 210, 64, -880, Y0, 0, { ...BEYAZ, r: 3 });
      parts.push(P('cone', 'add', { name: 'Kalıp başlığı', d: 150, d2: 70, h: 70, x: -880, y: Y0, z: 0, rz: 90, ...BEYAZ2 }));
      daire(8, 88, (a, b) => cX('Kalıp cıvatası M12', 20, 10, -890, Y0 + a, b, KOYU));
      B('Kalıp taşıyıcı ayak', 70, 150, Y0 - 105 - yT, -850, yT, 0, { ...BEYAZ, r: 4 });
      B('Taşıyıcı ayak tabanı', 110, 190, 12, -850, yT, 0, MAVI);

      // --- acil stop çekme ipi ---
      B('Çekme ipli acil stop şalteri', 90, 50, 55, -600, Y0 + 130, 70, { color: '#1d4ed8' });
      cX('Acil stop çekme ipi', 5, 900, -555, Y0 + 160, 70, { color: '#dc2626' });
      B('İp gergi braketi', 14, 40, 80, 345, Y0 + 125, 70, { mat: 'paslanmaz' });

      // --- hidrolik ünite (şasenin içinde, rafta) ---
      const xH = 960, yH = 336;
      B('Hidrolik yağ tankı', 270, 220, 180, xH, yH, 0, { color: '#d1d5db', mat: 'aluminyum' });
      B('Valf plakası', 290, 240, 16, xH, yH + 180, 0, { color: '#cbd5e1', mat: 'aluminyum' });
      B('Valf bloğu', 80, 70, 60, xH + 70, yH + 196, 40, { color: '#374151' });
      cZ('Manometre', 63, 26, xH + 70, yH + 290, 80, { color: '#d4a017' });
      cZ('Manometre kadranı', 54, 2, xH + 70, yH + 290, 106, { color: '#f8fafc' });
      parts.push(P('cylinder', 'add', { name: 'Doldurma kapağı', d: 40, h: 30, x: xH + 100, y: yH + 196, z: -70, color: '#111827' }));

      // --- delikler (en sonda: yalnız ilgili parçayı keser, ortadaki oyuklar bütün gövdeyi yeniden işler) ---
      parts.push(P('loft', 'sub', { name: 'Huni içi', ls0: 'rect', ls1: 'rect', w: 138, l: 138, w2: 368, l2: 308, h: 242, x: xF, y: Y0 + 125, z: 0, ...SARI }));
      parts.push(P('box', 'sub', { name: 'Besleme ağzı 130×130', w: 130, l: 130, h: 160, rv: 12, x: xF, y: Y0 + 20, z: 0, ...BEYAZ }));
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {           // kırıcı plaka delikleri Ø7, 16 mm aralık, Ø120 içinde
        if (Math.hypot(i, j) * 16 > 56) continue;
        parts.push(P('cylinder', 'sub', { name: 'Kırıcı plaka deliği Ø7', d: 7, h: 10, x: xE - 30, y: Y0 + j * 16, z: -280 + i * 16, rz: -90 }));
      }

      // --- hazır elemanlar: motor, hidrolik motor, ayarlı ayaklar ---
      elemanlar = [];
      elemanlar.push({ o: { tur: 'motor', olcu: '132M', varyant: 'b5' }, yer: { x: 850, y: yM - 150, z: 0, ry: 180 } });
      elemanlar.push({ o: { tur: 'motor', olcu: '71M', varyant: 'b14' }, yer: { x: xH - 40, y: yH + 196, z: 0, ry: 180 } });
      for (const x of [-860, 200, 1260]) for (const s of [-1, 1]) elemanlar.push({ o: { tur: 'ayak', olcu: 'M16' }, yer: { x, y: 0, z: s * 280 } });
      tip = 'Görünüm sekmesinde "Sunum görünümü"nü aç. Resim sekmesinde kesit: kovanın içinde vida görünür. Motor ve ayaklar standart ölçülü hazır elemandır (🧰 Makine elemanları).';
      break;
    }
    case 'paketleme': {
      const m = paketlemeMakinesi(P);
      parts.push(...m.parts); elemanlar = m.elemanlar; tip = m.tip;
      break;
    }
    case 'konveyor': {
      // Ölçüler mm. X: bant yönü, Z: bant eni, Y: yukarı. Tambur eksen yüksekliği yD, eksenler arası 1800, bant 400.
      const yD = 745, xT = 900, Bz = 400, wz = 225, t = 3, Lt = 410;   // Lt: tambur boyu (yatak cıvatalarının somunlarına ~4 mm pay)
      const boyali = { mat: 'paslanmaz' };
      const bant = { color: '#1f3d2b', mat: 'naylon' };
      // Bant tambur sarımı: yarım boru (dışa bakan yarı). Oyuk kendinden öncekileri keser: bu yüzden sarım ve onu yarıya
      // indiren oyuk listenin başında; düz bant parçaları sarımın kesik yüzüne alından değer (teğet ya da çakışık yüz kalmaz).
      // Sarımın iç çapı tamburdan 0,4 mm büyük: iki yüzey üst üste binmez (ekranda titreşen çizgi olmaz).
      for (const x of [xT, -xT]) {
        parts.push(P('tube', 'add', { name: 'Bant (tambur sarımı)', d: 110, di: 102.4, h: Bz, x, y: yD, z: -Bz / 2, rx: 90, ...bant }));
        // oyuk kutusu bant halkasının içinde kalır (yan saclar arasında, tamburun arkasında görünmez); kalan ince uçlar düz bandın içindedir
        parts.push(P('box', 'sub', { name: 'Sarımın iç yarısı (oyuk)', w: 55, h: 109, l: Bz + 2, x: x - Math.sign(x) * 27.5, y: yD - 54.5, z: 0 }));
      }
      for (const s of [-1, 1]) {
        parts.push(P('box', 'add', { name: 'Yan sac ' + (s > 0 ? 'ön' : 'arka'), w: 2000, h: 170, l: t, x: 0, y: yD - 110, z: s * (wz + t / 2), ...boyali }));
        // mil geçiş delikleri (tambur mili Ø25 → Ø26, rulo mili Ø12 → Ø13): mil sacın içinden değil deliğinden geçer
        for (const [x, y, d] of [[-xT, yD, 26], [xT, yD, 26], [-450, yD - 80, 13], [450, yD - 80, 13]]) parts.push(P('cylinder', 'sub', { name: 'Mil geçiş deliği Ø' + d, d, h: t + 2, x, y, z: s > 0 ? wz - 1 : -(wz + t) - 1, rx: 90 }));
        parts.push(P('box', 'add', { name: 'Yan kılavuz', w: 1900, h: 40, l: 4, x: 0, y: yD + 65, z: s * 195, mat: 'naylon', color: '#e5e7eb' }));   // tutucuların üstüne oturur
        // kılavuz tutucu: üst kenara M6 cıvatayla bağlanır; uzun delik (20 mm ayar) sayesinde kılavuz ürün enine göre içeri / dışarı alınır
        for (const x of [-700, 0, 700]) parts.push(P('box', 'add', { name: 'Kılavuz tutucu', w: 30, h: 5, l: 70, x, y: yD + 60, z: s * 227, ...boyali }));
        parts.push(P('box', 'add', { name: 'Yan sac üst kenar', w: 2000, h: t, l: 35, x: 0, y: yD + 57, z: s * (wz + 17.5), ...boyali }));
        parts.push(P('box', 'add', { name: 'Yan sac alt kenar', w: 2000, h: t, l: 35, x: 0, y: yD - 110, z: s * (wz + 17.5), ...boyali }));
      }
      parts.push(P('box', 'add', { name: 'Kayma tablası', w: 1700, h: 3, l: 2 * wz, x: 0, y: yD + 47, z: 0, ...boyali }));
      for (const x of [-xT, xT]) {
        parts.push(P('cylinder', 'add', { name: x > 0 ? 'Tahrik tamburu Ø102' : 'Gergi tamburu Ø102', d: 102, h: Lt, x, y: yD, z: -Lt / 2, rx: 90, mat: 'celik' }));
        parts.push(P('cylinder', 'sub', { name: 'Tambur mil deliği Ø25', d: 25, h: Lt + 2, x, y: yD, z: -Lt / 2 - 1, rx: 90 }));
        parts.push(P('cylinder', 'add', { name: 'Tambur mili Ø25', d: 25, h: x > 0 ? 706 : 600, x, y: yD, z: -300, rx: 90, mat: 'celik' }));
      }
      for (const x of [-450, 450]) {
        parts.push(P('cylinder', 'add', { name: 'Dönüş rulosu Ø50', d: 50, h: 430, x, y: yD - 80, z: -215, rx: 90, mat: 'celik' }));
        parts.push(P('cylinder', 'sub', { name: 'Rulo mil deliği Ø12', d: 12, h: 432, x, y: yD - 80, z: -216, rx: 90 }));
        parts.push(P('cylinder', 'add', { name: 'Rulo mili Ø12', d: 12, h: 2 * wz + 6, x, y: yD - 80, z: -wz - 3, rx: 90, mat: 'celik' }));
      }
      parts.push(P('box', 'add', { name: 'Bant (üst)', w: 2 * xT, h: 3.8, l: Bz, x: 0, y: yD + 51.2, z: 0, ...bant }));
      parts.push(P('box', 'add', { name: 'Bant (dönüş)', w: 2 * xT, h: 3.8, l: Bz, x: 0, y: yD - 55, z: 0, ...bant }));
      for (const [x, w] of [[-520, 220], [120, 260]]) parts.push(P('box', 'add', { name: 'Koli', w, h: 170, l: 180, x, y: yD + 55, z: 0, color: '#c49a5c', mat: 'ahsap' }));
      // pano ve acil stop
      parts.push(P('box', 'add', { name: 'Kumanda panosu', w: 200, h: 250, l: 110, x: -800, y: 330, z: 330, color: '#d1d5db' }));
      parts.push(P('cylinder', 'add', { name: 'Acil stop halkası', d: 62, h: 4, x: -800, y: 520, z: 385, rx: 90, color: '#facc15' }));
      parts.push(P('cylinder', 'add', { name: 'Acil stop', d: 40, h: 22, x: -800, y: 520, z: 389, rx: 90, color: '#dc2626' }));
      for (const [y, c] of [[455, '#16a34a'], [400, '#1f2937']]) parts.push(P('cylinder', 'add', { name: 'Buton', d: 22, h: 12, x: -830, y, z: 385, rx: 90, color: c }));
      // Dönüş rulosu mili iki ucundan yan saca imbus cıvatayla sıkılır (rulo kendi rulmanlarında döner, mil dönmez)
      const ruloUc = [];
      for (const x of [-450, 450]) for (const s of [-1, 1]) ruloUc.push([x, s, (z, h) => (s > 0 ? z : -z - h)]);   // +z yanındaki [z, z + h] aralığının ayna karşılığı
      // UCF205 bağlantı cıvataları (M10) için Ø11 delikler (ISO 273 orta), 70 mm karede. Oyuklar en sonda: sac önce kenar
      // bantları ve tablayla birleşir, delikler sonra açılır (delikli uzun sacı her birleştirmede yeniden işlemek yavaştı).
      // Oyuk flanş ve kabartmasını da kapsar (1 + sac 3 + flanş 14 + kabartma 2,2 + 0,5): montaj analizi sıkma boyunu doğru bulur.
      for (const s of [-1, 1]) for (const x of [-xT, xT]) for (const a of [-35, 35]) for (const b of [-35, 35])
        parts.push(P('cylinder', 'sub', { name: 'Cıvata deliği Ø11 (M10)', d: 11, h: 1 + t + 16.2 + 0.5, x: x + a, y: yD + b, z: s > 0 ? wz - 1 : -(wz + t) - 16.7, rx: 90 }));
      // Ayrıntı oyukları ve bağlantı elemanları da en sonda (yukarıdaki gerekçeyle: listenin ortasındaki her oyuk, o ana kadar
      // birleşmiş bütün gövdeyi yeniden keser; sona alınca soğuk çizim ~3 kat hızlı).
      // Kılavuz tutucu: M6 uzun delik (20 mm ayar) — kılavuz ürün enine göre içeri / dışarı alınır. Oyuğun tabanı tutucunun
      // tabanıyla aynı düzlemde: alttaki üst kenarı oymaz. Üst kenarda Ø6,6 geçiş deliği (cıvata ikisini birlikte sıkar).
      for (const s of [-1, 1]) for (const x of [-700, 0, 700]) {
        parts.push(P('box', 'sub', { name: 'Kılavuz ayar deliği M6 (uzun delik 6,6 × 26,6)', w: 6.6, h: 6, l: 26.6, rv: 3.3, x, y: yD + 60, z: s * 243 }));
        parts.push(P('cylinder', 'sub', { name: 'Tutucu cıvata deliği Ø6,6 (M6)', d: 6.6, h: 10, x, y: yD + 56, z: s * 243 }));
      }
      // Tahrik mili, redüktör çıkışı: DIN 6885-1 kama (Ø25 → 8 × 7, mil kanalı t1 = 4, göbek t2 = 3,3). Kanal ve kama mil ekseninin
      // −X yanında (redüktör göbeğinin kanalı da o yönde); kama redüktör deliğinin (z 294 – 406) içinde kalır.
      // kanal toleransın içinde kamadan çok az geniş ve derin (b 8,04 — JS9 sınırında, t1 4,05 — +0,2 toleransın içinde):
      // kama yüzleri kanal yüzleriyle çakışık kalmaz (çakışık yüzler montaj / üretim kontrolünde sahte çakışma verir)
      const kp = { x: xT - 8.45, y: yD, z: 350, rx: 90, rz: 90 };     // yerel X → +Z (mil boyu), yerel Y → −X (kanal derinliği)
      parts.push(P('box', 'sub', { name: 'Kama kanalı 8 × 4 (DIN 6885-1, A biçimi)', w: 100, l: 8.04, h: 5.05, rv: 4.02, ...kp }));
      // Rulo mili ucunda M6 diş deliği (matkap Ø5, 12 derin: rulonun içine girmez); cıvata ve pul aşağıda hazır eleman olarak eklenir
      for (const [x, , bas] of ruloUc) parts.push(P('cylinder', 'sub', { name: 'Diş deliği M6 (kılavuz, Ø5 × 12)', d: 5, h: 13, x, y: yD - 80, z: bas(wz + t - 12, 13), rx: 90 }));
      // gerçek makine elemanları (uygulama ekler): yataklar, redüktör, motor, ayaklar, sigma iskelet
      const yE = Math.max(IEC_B14['80M'][2], IEC_MOTOR['80M'][9]) / 2, aR = NMRV['063'][0], Xr = NMRV['063'][1];
      const xFl = -(Xr * 0.84 / 2 + Xr * 0.12 + 8 + 10);            // NMRV kendi çerçevesinde giriş flanşı dış yüzü
      const zR = 350;
      elemanlar = [];
      for (const x of [-xT, xT]) for (const s of [-1, 1]) elemanlar.push({ o: { tur: 'ucf', olcu: 205, sac: t }, yer: { x, y: yD, z: s * (wz + t), rx: s * 90 } });
      elemanlar.push({ o: { tur: 'nmrv', olcu: '063' }, yer: { x: xT, y: yD, z: zR, rz: 90 } });
      elemanlar.push({ o: { tur: 'motor', olcu: '80M', varyant: 'b14' }, yer: { x: xT + aR, y: yD + xFl, z: zR - yE, rx: 90, rz: 90 } });   // mil yukarı, klemens kutusu dışa
      const yA = yD - 110, yB = 60, xL = 800, zL = wz + t + 22.5;
      for (const x of [-xL, xL]) for (const s of [-1, 1]) {
        elemanlar.push({ o: { tur: 'sigma', olcu: '45x45', boy: yA - yB }, yer: { x, y: yB, z: s * zL } });
        elemanlar.push({ o: { tur: 'ayak', olcu: 'M12' }, yer: { x, y: 0, z: s * zL } });
      }
      for (const s of [-1, 1]) elemanlar.push({ o: { tur: 'sigma', olcu: '45x45', boy: 2 * xL - 45 }, yer: { x: xL - 22.5, y: 250, z: s * zL, rz: 90 } });
      for (const x of [-xL, xL]) elemanlar.push({ o: { tur: 'sigma', olcu: '45x45', boy: 2 * zL - 45 }, yer: { x, y: 250, z: -(zL - 22.5), rx: 90 } });
      // kama ve rulo mili cıvataları hazır eleman (ayrı ağ): modelin birleşik gövdesine katılmaz, kanal / diş deliği oyukları onları kesmez
      elemanlar.push({ o: { tur: 'kama', olcu: '8x7', boy: 90 }, yer: { x: xT - 8.5, y: yD, z: 350, rx: 90, ry: -90 } });   // yerel Y → −X (kanal tabanından dışa), boy +Z
      for (const [x, s] of ruloUc) elemanlar.push({ o: { tur: 'imbus', olcu: 'M6', boy: 12, varyant: 'pul' }, yer: { x, y: yD - 80, z: s * (wz + t), rx: s * 90 } });   // ISO 4762 M6×12 + DIN 9021 pul (Ø18 > Ø13 geçiş deliği), baş dışa
      tip = 'Görünüm sekmesinde "Sunum görünümü"nü aç. Motor, redüktör ve yataklar standart ölçülüdür (🧰 Makine elemanları).';
      break;
    }
    default: return null;
  }
  const ex = EXAMPLES.find((e) => e.key === key);
  const ilk = parts.find((q) => q.op !== 'sub' && !/^Bant/.test(q.name || '')) || parts[0];   // açılışta seçili parça: bant sarımı değil gövde
  return { parts, nextId: id, sel: ilk.id, name: ex ? ex.name : key, tip, anim, elemanlar };
}

// Rehber konuları: { t: başlık, s: [adımlar] }
export const GUIDE = [
  { t: '1. İlk adımlar', s: [
    'Üstteki "+ Kutu", "+ Silindir"… ile parça ekle; alttaki sekmelerden ölçü, konum, döndürme ayarla.',
    'Ekranı tek parmakla döndür, iki parmakla yaklaştır / kaydır. "Sığdır" modeli ekrana sığdırır.',
    'Parça listesinden (yuvarlak düğmeler) parça seç. "Oyuk aç" ile parça diğerlerinden çıkarılır (delik).',
    '↶ Geri / ↷ İleri her işlemi geri alır. 💾 ile projeyi kaydet, ⬇ STL ile 3B yazıcıya gönder.',
  ] },
  { t: '2. Kroki ve şekiller', s: [
    '✎ Kroki: çokgen, dikdörtgen, daire, yay çiz; "Kalınlık ver" ya da "Döndür" ile 3B parça yap.',
    '📐 Kısıt: kenara dokun → yatay, dikey, ölçü kilidi; iki kenar → paralel, dik, eşit, açı.',
    '⤴ Süpürme (boru, yay, vida), ⏢ Loft (şekilden şekle), ⌐ Sac metal, ▦ Konstrüksiyon özel parçalardır.',
  ] },
  { t: '3. 2B çizim ve kağıttan çizim', s: [
    '📝 2B Çizim: AutoCAD gibi çizgi, daire, yay, ölçü; kırp, uzat, ofset, radyus; katmanlar; DXF aç / kaydet.',
    'Dosya → 📷 Fotoğraftan çizim: kağıda çizdiğin çizimin fotoğrafını çek, köşeleri kontrol et, Analiz et, aktar.',
    '📐 Ölçü ver ile çizgilere gerçek ölçülerini yaz; 🧊 3B ile kapalı şekilleri 3B parçaya çevir.',
  ] },
  { t: '4. Montaj ve hareket', s: [
    'Bağ sekmesi: parçayı başka parçaya bağla (sabit, menteşe, kayar).',
    'Montaj sekmesi: iki yüze dokunup kalıcı eşleşme ekle (çakışık, mesafe, paralel, açı, eş merkezli).',
    'Hareket sekmesi: menteşe / kayar / eşleşme değerlerini oynat, 🎬 ile video kaydet.',
  ] },
  { t: '5. Teknik resim, hesap, dayanım', s: [
    'Resim sekmesi: ön / yan / üst / izometrik ya da kesit, gizli çizgiler, delik ölçüleri; PNG ve PDF.',
    'Hesap sekmesi: malzeme seç, hacim, ağırlık, ağırlık merkezi; parça listesi CSV ve DXF.',
    'Dayanım sekmesi: parçanın malzemesi, büküm sınırı uyarıları, yük testi (en fazla taşıyacağı yük).',
  ] },
];
