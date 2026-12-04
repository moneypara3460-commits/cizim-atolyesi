// Erkek / dişi kalıp ayırma (CSG). Parça, çekme payıyla büyütülür; kalıp bloğu ayırma düzleminde ikiye bölünür;
// parçanın "gölge prizmaları" (ör. bardağın içi) ait olduğu yarıya eklenir, öteki yarıdan çıkarılır; sonra parça boşaltılır.
//   erkek = (alt blok ∪ erkek gölgesi) − parça − dişi gölgesi
//   dişi  = (üst blok ∪ dişi gölgesi) − parça − erkek gölgesi
// Ters açı yoksa iki yarı kesişmez ve aralarında boşluk kalmaz (yalnız parça boşluğu). Ters açı varsa sonuç güvenilmez.
import * as THREE from 'three';
import { Brush, Evaluator, ADDITION, SUBTRACTION } from 'three-bvh-csg';
import { olcekle, golgePrizma, kalipBlogu, sinirKutu, hacim, eksenCoz, sisir } from './kalip.js?v=20261204a';

// sıfır alanlı üçgenler atılır (CSG ışın testinde normal üretilemez)
export function temiz(t, minAlan = 0) {
  const out = new Float32Array(t.length); let w = 0;
  for (let b = 0; b + 8 < t.length; b += 9) {
    const ax = t[b + 3] - t[b], ay = t[b + 4] - t[b + 1], az = t[b + 5] - t[b + 2], bx = t[b + 6] - t[b], by = t[b + 7] - t[b + 1], bz = t[b + 8] - t[b + 2];
    const cx = bx - ax, cy = by - ay, cz = bz - az;
    const L2 = Math.max(ax * ax + ay * ay + az * az, bx * bx + by * by + bz * bz, cx * cx + cy * cy + cz * cz);
    const c2 = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
    if (!(c2 > L2 * 1e-6) || c2 <= 2 * minAlan) continue;   // iğne ya da kırıntı üçgen
    for (let j = 0; j < 9; j++) out[w++] = t[b + j];
  }
  return out.slice(0, w);
}
export function geo(tris) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(temiz(tris), 3));
  g.computeVertexNormals();
  const n = g.attributes.position.count;
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
function kutuGeo(b) {
  const s = [0, 1, 2].map((k) => b.max[k] - b.min[k]);
  const g = new THREE.BoxGeometry(s[0], s[1], s[2]).toNonIndexed();
  g.translate((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2);
  return g;
}
const firca = (g) => { const b = new Brush(g); b.updateMatrixWorld(); return b; };
function ucgenler(g) {
  const P = g.attributes.position, idx = g.index, n = idx ? idx.count : P.count, out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const v = idx ? idx.getX(i) : i; out[i * 3] = P.getX(v); out[i * 3 + 1] = P.getY(v); out[i * 3 + 2] = P.getZ(v); }
  return temiz(out);
}

// parcaTris: dünya koordinatında kapalı parça. o: { eksen, seviye (parça ölçüsünde), pay (mm), cekme (%) }
export function kalipAyir(parcaTris, o) {
  const { k } = eksenCoz(o.eksen);
  const kutu0 = sinirKutu(parcaTris);
  const merkez = [0, 1, 2].map((j) => (kutu0.min[j] + kutu0.max[j]) / 2);
  const s = 1 + (Number(o.cekme) || 0) / 100;
  const S = olcekle(parcaTris, o.cekme, merkez);
  const seviye = merkez[k] + (o.seviye - merkez[k]) * s;
  const kutu = sinirKutu(S);
  const boy = Math.max(...[0, 1, 2].map((j) => kutu.max[j] - kutu.min[j]));
  const asma = Math.max(0.05, boy * 1e-3);
  const B = kalipBlogu(kutu, o.eksen, seviye, o.pay);
  const PE = golgePrizma(S, o.eksen, seviye, 'erkek', asma, true), PD = golgePrizma(S, o.eksen, seviye, 'disi', asma, true);

  // boşluk, parçanın binde birkaç mm şişirilmiş hâliyle oyulur: çakışan yüzler (prizma tavanı = parça yüzü,
  // ayırma düzlemindeki düz taban = blok yüzü) CSG'de kararsızdır. Fark ölçü toleransının çok altında kalır.
  const delta = Math.max(0.002, boy * 2e-5);
  const ev = new Evaluator(); ev.useGroups = false;
  const adim = (ad, f) => { try { return f(); } catch (e) { const h = new Error('kalıp ayırma: ' + ad + ' adımı başarısız (' + e.message + ')'); h.adim = ad; throw h; } };
  let parca, SS;
  if (o.parcalar && o.parcalar.length > 1) {
    // modeldeki parçalar sırasıyla yeniden birleştirilir: eklenen parça δ şişer, oyan parça 2δ şişer. Böylece birbirine
    // yalnız değen parçalar (ör. flanşa oturan göbek) δ kadar iç içe girer, hizalı delikler δ kadar taşar: çakışık yüz kalmaz
    // ve modelin kendi birleşiminde kalabilen temas yüzleri boşluğa girmez. Delik / cep ölçüsü en çok 3δ değişir.
    let r = null;
    for (const q of o.parcalar) {
      const t = sisir(olcekle(q.tris, o.cekme, merkez), q.op === 'sub' ? 2 * delta : delta);
      if (!r) { r = firca(geo(t)); continue; }
      r = adim('boşluk (' + (q.op === 'sub' ? 'oyuk' : 'ekleme') + ')', () => firca(geo(ucgenler(ev.evaluate(r, firca(geo(t)), q.op === 'sub' ? SUBTRACTION : ADDITION).geometry))));
    }
    parca = r; SS = ucgenler(r.geometry);
  } else { SS = sisir(S, delta); parca = firca(geo(SS)); }

  const yap = (ad, blok, ekle, cikar) => {
    let r = firca(kutuGeo(blok));
    if (ekle.length) r = adim(ad + ' + gölge', () => firca(geo(ucgenler(ev.evaluate(r, firca(geo(ekle)), ADDITION).geometry))));
    r = adim(ad + ' − parça', () => firca(geo(ucgenler(ev.evaluate(r, parca, SUBTRACTION).geometry))));
    if (cikar.length) r = adim(ad + ' − karşı gölge', () => firca(geo(ucgenler(ev.evaluate(r, firca(geo(cikar)), SUBTRACTION).geometry))));
    return ucgenler(r.geometry);
  };
  // şişirmenin ayırma düzleminde bıraktığı binde iki mm'lik basamak düzleme oturtulur (sıfır alanlı kalan üçgenler atılır)
  // (oturtma ve CSG'nin bıraktığı 0,0001 mm²'den küçük kırıntı üçgenler de atılır: ters dönmüş olabilirler)
  const oturt = (t) => { const L = 4 * delta; for (let i = k; i < t.length; i += 3) if (Math.abs(t[i] - seviye) <= L) t[i] = seviye; return temiz(t, 1e-4); };
  const erkek = oturt(yap('erkek', B.erkek, PE, PD)), disi = oturt(yap('dişi', B.disi, PD, PE));
  const hb = (b) => (b.max[0] - b.min[0]) * (b.max[1] - b.min[1]) * (b.max[2] - b.min[2]);
  const vP = Math.abs(hacim(SS)), vE = hacim(erkek), vD = hacim(disi);
  // denetim: iki yarı + parça boşluğu = blok hacmi (kesişme ya da boşluk varsa tutmaz)
  const fark = Math.abs(vE + vD + vP - hb(B.erkek) - hb(B.disi)) / (hb(B.erkek) + hb(B.disi));
  return { erkek, disi, blok: B, seviye, olcek: s, sisirme: delta, hacim: { erkek: vE, disi: vD, parca: vP }, tutarlilik: fark, golge: { erkek: PE.length / 9, disi: PD.length / 9 } };
}
