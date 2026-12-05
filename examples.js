// Hazır örnek projeler: tek dokunuşla yüklenir, özellikleri denemek ve öğrenmek için.
// buildExample(key) -> { parts, nextId, sel, name, tip, anim? }
import { newPart } from './logic.js?v=20261204a';
import { IEC_MOTOR, IEC_B14, NMRV } from './elemanlar.js?v=20261205b';

export const EXAMPLES = [
  { key: 'braket', name: 'L braket', icon: '📐', about: 'Kutu + delikler, pah ve yuvarlama. Teknik resim ve Dayanım için iyi örnek.' },
  { key: 'flans', name: 'Flanş', icon: '⚙️', about: 'Daire üzerinde 6 delik (dairesel dizi), göbek ve mil deliği.' },
  { key: 'kutu', name: 'Menteşeli kutu', icon: '📦', about: 'Kabuk (içi boş) kutu ve menteşeli kapak. Hareket sekmesinde kapağı açıp kapat.' },
  { key: 'mil', name: 'Mil ve burç', icon: '🔩', about: 'Eş merkezli eşleşme: mili sürükle, burcun ekseninde kayar.' },
  { key: 'sac', name: 'Sac U kanal', icon: '⌐', about: 'Sac metal: açınım boyu, düz gösterim, açınım DXF ve büküm uyarısı.' },
  { key: 'masa', name: 'Masa iskeleti', icon: '▦', about: 'Kaynak konstrüksiyon: kesim listesi, ağırlık ve yük testi.' },
  { key: 'dirsek', name: 'Boru dirseği', icon: '⤴', about: 'Süpürme: 90° boru dirseği; malzemeye göre büküm yarıçapı uyarısı.' },
  { key: 'konveyor', name: 'Bantlı konveyör', icon: '🏭', about: 'Gerçek makine elemanlarıyla: IEC 80M B14 motor, NMRV063 redüktör, UCF205 yataklar, sigma ayaklar, ayarlı ayaklar. Sunum görünümünde bak.' },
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
