// AI Mühendis — yük testi: uygulamanın sonlu elemanlar çekirdeği (fea.js, "Geleceğimi Göster" ile aynı) ile statik analiz.
// Girdi (yapay zekâdan, güvenilmez): { sabit: [{ yuz | nokta, yaricap }], yukler: [{ kuvvet_N, yon, yuz | nokta, yaricap }],
//   oz_agirlik, hassasiyet }. Çözüm Worker'da (arayüz donmaz); Node testlerinde doğrudan çağrılır.
import * as F from '../fea.js?v=20261112u';

const YUZLER = ['-y', '+y', '-x', '+x', '+z', '-z'];
const YON = { '-y': [0, -1, 0], '+y': [0, 1, 0], '-x': [-1, 0, 0], '+x': [1, 0, 0], '+z': [0, 0, 1], '-z': [0, 0, -1] };
const HEDEF = { hizli: 5000, normal: 15000, ince: 45000 };
const r = (v, n = 2) => (Number.isFinite(v) ? Math.round(v * 10 ** n) / 10 ** n : null);
const sayi = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

// yapay zekânın verdiği seçimi çözücü seçimine çevir; geçersizse hata yazısı
function secim(o, ne) {
  if (!o || typeof o !== 'object') return { hata: ne + ': yer belirtilmedi' };
  if (typeof o.yuz === 'string') { if (!YUZLER.includes(o.yuz)) return { hata: ne + ': geçersiz yüz ' + o.yuz }; return { sel: { face: o.yuz }, yazi: F.FACE_NAMES[o.yuz] }; }
  if (Array.isArray(o.nokta) && o.nokta.length === 3 && o.nokta.every((v) => sayi(v) != null && Math.abs(v) < 1e6)) {
    const rr = sayi(o.yaricap) != null ? Math.max(0, Math.min(1e4, o.yaricap)) : 0;
    return { sel: { p: o.nokta.map(Number), r: rr }, yazi: 'nokta (' + o.nokta.map((v) => r(v, 1)).join(', ') + ')' + (rr ? ' Ø' + r(2 * rr, 1) : '') };
  }
  return { hata: ne + ': "yuz" ya da 3 sayılık "nokta" gerekli' };
}

export function sinirKosullari(g) {
  const sabit = Array.isArray(g.sabit) ? g.sabit.slice(0, 6) : [], yukler = Array.isArray(g.yukler) ? g.yukler.slice(0, 6) : [];
  if (!sabit.length) return { hata: 'Mesnet (sabitlenen yer) gerekli. Kullanıcıya parçanın nereden bağlı / sabit olduğunu sor.' };
  const supports = [], loads = [], aciklama = { sabit: [], yukler: [] };
  for (const s of sabit) { const x = secim(s, 'mesnet'); if (x.hata) return { hata: x.hata }; supports.push(x.sel); aciklama.sabit.push(x.yazi); }
  for (const L of yukler) {
    const F_ = sayi(L && L.kuvvet_N);
    if (F_ == null || F_ <= 0 || F_ > 1e8) return { hata: 'yük: kuvvet_N pozitif bir sayı olmalı (N)' };
    if (!YON[L.yon]) return { hata: 'yük: yon şunlardan biri olmalı: ' + YUZLER.join(', ') };
    const x = secim(L, 'yük'); if (x.hata) return { hata: x.hata };
    loads.push({ sel: x.sel, F: F_, dir: YON[L.yon] }); aciklama.yukler.push(r(F_, 1) + ' N ' + L.yon + ' yönünde, ' + x.yazi);
  }
  const gravity = g.oz_agirlik !== false;
  if (!loads.length && !gravity) return { hata: 'Yük yok: en az bir kuvvet ver ya da öz ağırlığı aç.' };
  return { bc: { supports, loads, gravity }, aciklama, hedef: HEDEF[g.hassasiyet] || HEDEF.normal };
}

// çözüm özeti: tekil noktalar (mesnet / yük kenarı) dışındaki en büyük gerilme esas alınır (sim-ui ile aynı yaklaşım)
export function ozetle(fe, grid, mats, res) {
  const bset = new Set([...res.supN, ...res.loadN]), h = fe.h;
  // mesnet / yük düğümlerine 2 eleman yakın elemanlar: ızgara üzerinde işaretle
  const yakin = new Uint8Array(fe.ne);
  const dugumYakin = new Uint8Array(fe.nn);
  for (const n of bset) dugumYakin[n] = 1;
  for (let tur = 0; tur < 2; tur++) {
    const yeni = Uint8Array.from(dugumYakin);
    for (let e = 0; e < fe.ne; e++) {
      let v = false; for (let a = 0; a < 8 && !v; a++) if (dugumYakin[fe.elN[e * 8 + a]]) v = true;
      if (v) { yakin[e] = 1; for (let a = 0; a < 8; a++) yeni[fe.elN[e * 8 + a]] = 1; }
    }
    dugumYakin.set(yeni);
  }
  let vmax = 0, eMax = -1, vmEx = 0, eEx = -1;
  for (let e = 0; e < fe.ne; e++) {
    const v = res.vm[e];
    if (v > vmax) { vmax = v; eMax = e; }
    if (!yakin[e] && v > vmEx) { vmEx = v; eEx = e; }
  }
  if (eEx < 0) { vmEx = vmax; eEx = eMax; }
  let fos = Infinity, fosHam = Infinity, eFos = eEx;
  for (let e = 0; e < fe.ne; e++) {
    const sy = mats[fe.elMat[e]].sy, f = sy / Math.max(res.vm[e], 1e-9);
    if (f < fosHam) fosHam = f;
    if (!yakin[e] && f < fos) { fos = f; eFos = e; }
  }
  if (!Number.isFinite(fos)) { fos = fosHam; }
  const merkez = (e) => { const n = fe.elN[e * 8], m = fe.elN[e * 8 + 6]; return [0, 1, 2].map((k) => r((fe.xyz[n * 3 + k] + fe.xyz[m * 3 + k]) / 2, 1)); };
  const parcaOf = (e) => { const p = grid.parts[grid.part[fe.elCell[e]]]; return p ? p.name : null; };
  const mOf = (e) => mats[fe.elMat[e]];
  const Fapp = res.applied, R = res.reaction, Fn = Math.hypot(...Fapp), Rn = Math.hypot(...R);
  const denge = Fn > 1e-9 ? Math.hypot(Fapp[0] + R[0], Fapp[1] + R[1], Fapp[2] + R[2]) / Fn * 100 : 0;
  const n = res.maxUnode;
  return {
    en_buyuk_gerilme_MPa: r(vmEx, 1), en_buyuk_gerilme_tekil_dahil_MPa: r(vmax, 1),
    kritik_bolge: eFos >= 0 ? { konum_mm: merkez(eFos), parca: parcaOf(eFos), malzeme: mOf(eFos).name || null, akma_MPa: r(mOf(eFos).sy, 0), gerilme_MPa: r(res.vm[eFos], 1) } : null,
    guvenlik_katsayisi: r(fos, 2), guvenlik_katsayisi_tekil_dahil: r(fosHam, 2),
    en_buyuk_sehim_mm: Number.isFinite(res.maxU) ? Number(res.maxU.toPrecision(3)) : null, sehim_konumu_mm: n >= 0 ? [0, 1, 2].map((k) => r(fe.xyz[n * 3 + k], 1)) : null,
    uygulanan_kuvvet_N: Fapp.map((v) => r(v, 1)), mesnet_tepkisi_N: R.map((v) => r(v, 1)), oz_agirlik_N: r(res.weightN, 1),
    denge_hatasi_yuzde: r(denge, 2), tepki_buyuklugu_N: r(Rn, 1),
  };
}

// items: [{ id, name, tris, matId }], materials: [{ id, name, E, sy, rho }], coz(fe, mats, bc) → Promise<sonuç>
export async function yukTesti(items, materials, g, coz) {
  const k = sinirKosullari(g || {});
  if (k.hata) return { hata: k.hata };
  const its = items.filter((x) => x.tris && x.tris.length >= 9);
  if (!its.length) return { hata: 'Görünür katı parça yok' };
  const ids = [...new Set(its.map((x) => x.matId))];
  const mats = ids.map((id) => F.matProps(materials.find((m) => m.id === id) || materials[0]));
  let grid, fe;
  try {
    grid = F.voxelize(its.map((x) => ({ id: x.id, name: x.name, tris: x.tris, mat: ids.indexOf(x.matId) })), { target: k.hedef });
    fe = F.buildFE(grid);
  } catch (e) { return { hata: 'Model ağa bölünemedi: ' + e.message }; }
  const bc = F.resolveBC(fe, k.bc);
  for (const [i, s] of bc.supports.entries()) if (!F.selectNodes(fe, s).length) return { hata: 'Mesnet ' + (i + 1) + ' (' + k.aciklama.sabit[i] + ') modelin yüzeyine denk gelmiyor. Koordinatı proje_ozeti sınır kutularına göre düzelt.' };
  for (const [i, L] of bc.loads.entries()) if (!F.selectNodes(fe, L.sel).length) return { hata: 'Yük ' + (i + 1) + ' (' + k.aciklama.yukler[i] + ') modelin yüzeyine denk gelmiyor.' };
  const t0 = Date.now();
  const res = await coz(fe, mats, bc);
  if (!res || res.error) return { hata: (res && res.text) || 'Çözüm yapılamadı' };
  const oz = ozetle(fe, grid, mats, res);
  const uyari = [];
  if (!res.converged) uyari.push('Çözücü tam yakınsamadı: sonuç yaklaşıktır, hassasiyeti değiştirip yeniden dene.');
  if (oz.denge_hatasi_yuzde > 2) uyari.push('Kuvvet dengesi hatası %' + oz.denge_hatasi_yuzde + ': sonuç güvenilmez olabilir.');
  const kotu = grid.parts.filter((p) => p.poor).map((p) => p.name);
  if (kotu.length) uyari.push('Şu parçalar bu eleman boyunda iyi temsil edilmiyor (çok ince / küçük): ' + kotu.slice(0, 6).join(', ') + '. "ince" hassasiyetle yeniden dene.');
  if (oz.guvenlik_katsayisi != null && oz.guvenlik_katsayisi < 1) uyari.push('Güvenlik katsayısı 1\'in altında: bu yükte akma (kalıcı şekil değişimi) bekleniyor.');
  return {
    sonuc: oz, uyarilar: uyari,
    model: { eleman: fe.ne, dugum: fe.nn, eleman_boyu_mm: r(fe.h, 2), kutle_kg: r(F.gridMass(grid, mats), 3), malzemeler: mats.map((m) => ({ ad: m.name, E_GPa: r(m.E / 1000, 1), akma_MPa: m.sy })) },
    sinir_kosullari: { ...k.aciklama, oz_agirlik: k.bc.gravity },
    sure_sn: r((Date.now() - t0) / 1000, 1),
    kaynak: 'Uygulamanın sonlu elemanlar çekirdeği: gerçek 3B geometri küp elemanlara bölündü, doğrusal-elastik statik çözüm. "en_buyuk_gerilme_MPa" mesnet / yük kenarındaki tekil noktalar hariçtir; güvenlik katsayısı = akma / von Mises. Dinamik, darbe, yorulma, kaynak dikişi ve cıvata ön yükü dahil değildir. Ayrıntılı görsel sonuç için Geleceğimi Göster sekmesi.',
  };
}

// Tarayıcıda çözüm: fea-worker.js (arayüz donmaz); Worker yoksa ana iş parçacığında
let W = null, wid = 0; const bek = new Map();
export function cozWorker(fe, mats, bc) {
  const msg = { fe: { ne: fe.ne, nn: fe.nn, elN: fe.elN, elCell: fe.elCell, elMat: fe.elMat, xyz: fe.xyz, surf: fe.surf, h: fe.h, nx: fe.nx, ny: fe.ny, nz: fe.nz, origin: fe.origin }, mats, bc };
  const dogrudan = () => new Promise((res) => setTimeout(() => { try { res(F.solveStatic(fe, mats, bc)); } catch (e) { res({ error: 'exc', text: e.message }); } }, 20));
  if (W === false || typeof Worker === 'undefined') return dogrudan();
  try {
    if (!W) {
      W = new Worker(new URL('../fea-worker.js?v=20261112u', import.meta.url), { type: 'module' });
      W.onmessage = (ev) => { const m = ev.data, p = bek.get(m.id); if (!p || m.progress) return; bek.delete(m.id); p(m.error ? { error: 'exc', text: m.error } : m.result); };
      W.onerror = () => { W = false; for (const [id, p] of bek) { bek.delete(id); p({ error: 'exc', text: 'Hesap işçisi çalışmadı' }); } };
    }
  } catch (e) { W = false; return dogrudan(); }
  return new Promise((res) => { const id = ++wid; bek.set(id, res); W.postMessage({ id, cmd: 'static', a: msg }); });
}
