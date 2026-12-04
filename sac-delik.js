// Sac açınımına delik ve dikdörtgen kesik aktarma + büküm / kenar yakınlığı denetimi. Saf hesap modülü; ölçüler mm.
//
// Girdi: sheetCalc sonucu (c.segs: düz kısımların ve bükümlerin orta hattı, açınımdaki başlangıçları) ve sac parçanın
// kendi koordinatlarındaki kesikler. Sacın kendi koordinatı: kesit (x, y) = sheetCalc kesit düzlemi (c.poly), z = 0..W (derinlik).
// Kesik: { ad, tur: 'daire', c: [x,y,z] (eksen üstünde bir nokta), n: [eksen birim vektörü], r }
//        { ad, tur: 'dikdortgen', c: [x,y,z] (merkez), n: [delme ekseni], e1: [birim], a1 (yarı boy), e2: [birim], a2 }
//        { ad, tur: 'kutu', c: [x,y,z] (merkez), eksenler: [[birim, yarı boy] × 3] } (yüze dik ekseni delme ekseni olur)
// Kesik bir düz kısmın yüzüne dik (en çok ~11° eğik) olmalı ve tamamen o düz kısmın içinde kalmalı; değilse aktarılmaz,
// nedeni söylenir (büküm bölgesinde, kenardan taşan çentik, eğik delik). Tahmin yok.
//
// Kurallar (en az iki kaynakla, 04.12.2026):
// - Delik kenarı ile büküm arası en az 2,5 × T + R (iç büküm yüzünden; burada büküm teğet çizgisinden 2,5 × T) —
//   Fictiv sac metal kılavuzu ("hole to bend ≥ 2.5× thickness + bend radius"), MetalForming dergisi (Ocak 2018, D = 2.5T + R),
//   Dassault Systèmes (3DS Make) büküm ipuçları. Uzun kanal (slot) için 4 × T + R — aynı kılavuzlar (slot-to-form 4T + R).
// - Delik kenarı ile sac kenarı arası en az T, önerilen 1,5–2 × T — MetalForming (Ocak 2018); Fictiv ≥ 2 × T.

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const tf = (v, n = 1) => String(Math.round(v * 10 ** n) / 10 ** n).replace('.', ',');
const DIK = 0.98;   // cos ~11°: delik ekseni yüze bu kadar dik olmalı

// düz kısım i: orta hat başlangıcı P0 (kesit), yönü d, yüz normali n, açınımdaki başlangıç s0, boy L
function duzler(c) {
  return (c.segs || []).filter((s) => s.tur === 'duz').map((s, i) => ({
    ...s, i, P0: [s.x, s.y, 0], d: [Math.cos(s.h), Math.sin(s.h), 0], n: [-Math.sin(s.h), Math.cos(s.h), 0],
  }));
}

// kesit noktasını (sac yüzündeki ya da orta hattaki) açınım koordinatına (s, z) çevir; yalnız düz kısımda
function acinimNoktasi(D, p) {
  const along = dot(sub(p, D.P0), D.d);
  return [D.s0 + along, p[2], along];
}

export function sacDelikleri(c, kesikler, opts = {}) {
  const T = c.T, R = c.R, W = c.W;
  const D = duzler(c);
  const ok = [], disarida = [], uyarilar = [];
  const sonDuz = D.length - 1;
  for (const k0 of kesikler || []) {
    // ekseni hangi düz kısmın yüzüne dik ve ekseni o kısmın orta düzlemini nerede deliyor
    let bulundu = null, egik = true;
    for (const S of D) {
      // kutu: üç ekseninden yüze dik olanı delme ekseni, diğer ikisi dikdörtgenin kenarları
      let kk = k0;
      if (k0.tur === 'kutu') {
        const j = k0.eksenler.findIndex(([v]) => Math.abs(dot(v, S.n)) >= DIK);
        if (j < 0) continue;
        const [e1, e2] = k0.eksenler.filter((_, i) => i !== j);
        kk = { ...k0, tur: 'dikdortgen', n: k0.eksenler[j][0], e1: e1[0], a1: e1[1], e2: e2[0], a2: e2[1] };
      }
      const k = kk, n = k.n;
      const nn = dot(n, S.n);
      if (Math.abs(nn) < DIK) continue;
      egik = false;
      const t = -dot(sub(k.c, S.P0), S.n) / nn;
      const p = add(k.c, mul(n, t));
      // kesiğin bu düz kısımdaki ayak izi: daire → merkez ± r; dikdörtgen → 4 köşe
      const izler = k.tur === 'daire'
        ? null
        : [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => { const q = add(add(p, mul(k.e1, u * k.a1)), mul(k.e2, v * k.a2)); return add(q, mul(S.n, -dot(sub(q, S.P0), S.n))); });
      const along = dot(sub(p, S.P0), S.d);
      const yari = k.tur === 'daire' ? k.r : Math.max(...izler.map((q) => Math.abs(dot(sub(q, p), S.d))));
      const yariZ = k.tur === 'daire' ? k.r : Math.max(...izler.map((q) => Math.abs(q[2] - p[2])));
      // bu düz kısmın içinde mi (ekseni orta düzlemi düz kısım sınırında kesiyorsa o kısma aittir)
      if (along < -1e-6 || along > S.L + 1e-6 || p[2] < -1e-6 || p[2] > W + 1e-6) continue;
      bulundu = { S, p, along, yari, yariZ, izler, k };
      break;
    }
    if (!bulundu) { disarida.push({ ad: k0.ad, neden: egik ? 'sac yüzüne dik değil (eğik delik açınıma aktarılmaz)' : 'büküm bölgesinde ya da sacın dışında' }); continue; }
    const { S, p, along, yari, yariZ, izler, k } = bulundu;
    // düz kısmın dışına taşıyor mu (büküme giriyor ya da kenardan çentik)
    const bas = S.i > 0, son = S.i < sonDuz;   // bu düz kısmın başında / sonunda büküm var mı
    if (along - yari < -1e-6 && bas || along + yari > S.L + 1e-6 && son) { disarida.push({ ad: k.ad, neden: 'büküm bölgesine taşıyor (delik büküm çizgisinin üstünde)' }); continue; }
    if (along - yari < -1e-6 || along + yari > S.L + 1e-6 || p[2] - yariZ < -1e-6 || p[2] + yariZ > W + 1e-6) { disarida.push({ ad: k.ad, neden: 'sac kenarından taşıyor (çentik): açınımda dış kontur değişmez, henüz aktarılmıyor' }); continue; }
    const [s, z] = acinimNoktasi(S, p);
    const kayit = k.tur === 'daire'
      ? { ad: k.ad, tur: 'daire', s, z, r: k.r }
      : { ad: k.ad, tur: 'dikdortgen', koseler: izler.map((q) => acinimNoktasi(S, q).slice(0, 2)) };
    ok.push(kayit);
    // büküme uzaklık: kesik kenarı ile büküm teğet çizgisi arası ≥ 2,5 T (uzun kanal 4 T); iç yüzden ölçülünce + R
    const uzunKanal = k.tur === 'dikdortgen' && Math.max(k.a1, k.a2) > 3 * Math.min(k.a1, k.a2);
    const kat = uzunKanal ? 4 : 2.5, gerek = kat * T;
    for (const [var_, mesafe] of [[bas, along - yari], [son, S.L - along - yari]]) {
      if (!var_) continue;
      if (mesafe < gerek - 1e-6) uyarilar.push({ ad: k.ad, sev: 'warn', metin: k.ad + ' büküme çok yakın: kenarı büküm başlangıcına ' + tf(mesafe) + ' mm (en az ' + tf(gerek) + ' mm = ' + kat + ' × ' + tf(T) + '; iç yüzden ' + tf(gerek + R) + ' = ' + kat + 'T + R). Bükerken ' + (k.tur === 'daire' ? 'delik ovalleşir' : 'kesik şekli bozulur') + '; deliği uzaklaştır ya da büktükten sonra del.' });
    }
    // sac kenarına uzaklık (z kenarları ve uçtaki serbest kenarlar)
    const kenar = Math.min(p[2] - yariZ, W - p[2] - yariZ, ...(!bas ? [along - yari] : []), ...(!son ? [S.L - along - yari] : []));
    if (kenar < T - 1e-6) uyarilar.push({ ad: k.ad, sev: 'warn', metin: k.ad + ' sac kenarına ' + tf(kenar) + ' mm: en az kalınlık kadar (' + tf(T) + ' mm) olmalı, yoksa kenar yırtılabilir / şişer.' });
    else if (kenar < 2 * T - 1e-6) uyarilar.push({ ad: k.ad, sev: 'info', metin: k.ad + ' sac kenarına ' + tf(kenar) + ' mm: önerilen 1,5–2 × T (' + tf(1.5 * T) + '–' + tf(2 * T) + ' mm).' });
  }
  return { ok, disarida, uyarilar };
}

// açınım DXF / çizim için: daireler [cx, cy, r] ve dikdörtgen kenarları [x1, y1, x2, y2]
export function delikCizgileri(sonuc) {
  const daireler = [], cizgiler = [];
  for (const d of sonuc.ok) {
    if (d.tur === 'daire') daireler.push([d.s, d.z, d.r]);
    else for (let i = 0; i < d.koseler.length; i++) { const a = d.koseler[i], b = d.koseler[(i + 1) % d.koseler.length]; cizgiler.push([a[0], a[1], b[0], b[1]]); }
  }
  return { daireler, cizgiler };
}
