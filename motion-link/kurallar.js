// MOTION LINK — mühendislik sonuçlarını saate gidecek olaylara çeviren saf kurallar (tests/motion-link-kurallar.test.mjs).
// Bu dosya hesap yapmaz; mevcut motorların (mfgcheck, cam, cam5, meka, tolerans) kendi sonuçlarını okur. Tek yeni
// mühendislik kuralı dişli eşleşme uyumudur (disliUyumu): ISO 54 / temel dişli kinematiği.

const tf = (v, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toString().replace('.', ',');
const ayni = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const sayi = (v) => (Number.isFinite(Number(v)) ? Number(v) : NaN);

/* ---------------- Dişli eşleşme uyumu ----------------
   a, b: dişli parçaları (app.js: gear: true, gt: 'duz'|'helis'|'konik'|'vida'|'kremayer'|'zincir', gm modül, gz diş,
   gbeta helis açısı, gz2 konik eş diş, gz1 vida ağız, zn zincir no). bag: bağıntı { t: 'gear'|'igear'|'rack'|…, z1, z2, m }.
   Dönüş: [{ duzey: 'hata'|'uyari', metin }] — boş dizi: uyumsuzluk bulunmadı. */
export function disliUyumu(a, b, bag = {}) {
  const K = [];
  const h = (m) => K.push({ duzey: 'hata', metin: m }), u = (m) => K.push({ duzey: 'uyari', metin: m });
  if (!a || !b || !a.gear || !b.gear) return K;
  const ta = a.gt || 'duz', tb = b.gt || 'duz';
  const ma = sayi(a.gm), mb = sayi(b.gm);
  const tip = new Set([ta, tb]);
  const isim = { duz: 'düz dişli', helis: 'helis dişli', konik: 'konik dişli', vida: 'sonsuz vida', kremayer: 'kremayer', zincir: 'zincir dişlisi' };
  const uyumluCift = (tip.size === 1 && ta !== 'vida' && ta !== 'kremayer') || (tip.has('vida') && (tip.has('duz') || tip.has('helis')))
    || (tip.has('kremayer') && (tip.has('duz') || tip.has('helis')));
  if (tip.has('zincir') && tip.size > 1) { h(`Zincir dişlisi ${isim[ta === 'zincir' ? tb : ta]} ile kavramaz: zincir dişlileri yalnız zincirle aynı zincir numarasında çalışır.`); return K; }
  if (!uyumluCift) { h(`${isim[ta]} ile ${isim[tb]} birbiriyle kavramaz.`); return K; }
  if (ta === 'zincir') { if ((a.zn || '08B') !== (b.zn || '08B')) h(`Zincir numaraları farklı (${a.zn || '08B'} / ${b.zn || '08B'}): aynı zincire oturmaz.`); return K; }
  if (Number.isFinite(ma) && Number.isFinite(mb) && !ayni(ma, mb)) h(`Modüller farklı (m ${tf(ma, 3)} / m ${tf(mb, 3)}): bu dişliler kavramaz. İki dişlinin modülü aynı olmalı.`);
  if (ta === 'helis' && tb === 'helis') {
    const ba = sayi(a.gbeta), bb = sayi(b.gbeta);
    if (Number.isFinite(ba) && Number.isFinite(bb)) {
      if (!ayni(Math.abs(ba), Math.abs(bb), 1e-3)) h(`Helis açıları farklı (${tf(Math.abs(ba), 1)}° / ${tf(Math.abs(bb), 1)}°): paralel eksende kavramaz.`);
      const ic = bag.t === 'igear';
      if (ba !== 0 && bb !== 0 && (ic ? Math.sign(ba) !== Math.sign(bb) : Math.sign(ba) === Math.sign(bb)))
        h(ic ? 'İç dişli çiftinde helis yönleri aynı olmalı (ikisi de sağ ya da ikisi de sol).' : 'Dış dişli çiftinde helis yönleri zıt olmalı (biri sağ, biri sol).');
    }
  }
  if (ta === 'konik' && tb === 'konik') {
    const z2a = sayi(a.gz2), z2b = sayi(b.gz2), za = sayi(a.gz), zb = sayi(b.gz);
    if ([z2a, z2b, za, zb].every(Number.isFinite) && (z2a !== zb || z2b !== za)) h(`Konik dişliler birbirine göre çizilmemiş: ${za} dişlinin eşi ${z2a} diş, ${zb} dişlinin eşi ${z2b} diş olarak girilmiş. Koni açıları uyuşmaz.`);
  }
  if ((bag.t === 'gear' || bag.t === 'igear') && ta !== 'vida' && tb !== 'vida' && ta !== 'kremayer' && tb !== 'kremayer') {
    const z1 = sayi(bag.z1), z2 = sayi(bag.z2), za = sayi(a.gz), zb = sayi(b.gz);
    if (Number.isFinite(z1) && Number.isFinite(za) && z1 !== za) u(`Bağıntıda sürücü ${z1} diş, çizilen dişli ${za} diş: oran çizimle uyuşmuyor.`);
    if (Number.isFinite(z2) && Number.isFinite(zb) && z2 !== zb) u(`Bağıntıda sürülen ${z2} diş, çizilen dişli ${zb} diş: oran çizimle uyuşmuyor.`);
  }
  if (bag.t === 'rack') {
    const mm = sayi(bag.m), pin = ta === 'kremayer' ? b : a;
    if (Number.isFinite(mm) && Number.isFinite(sayi(pin.gm)) && !ayni(mm, sayi(pin.gm))) u(`Bağıntıdaki modül (${tf(mm, 3)}) çizilen pinyonun modülünden (${tf(sayi(pin.gm), 3)}) farklı.`);
  }
  return K;
}

/* ---------------- Mevcut motorların sonuçlarından olaylar ---------------- */
// Üretilebilirlik analizi (mfgcheck.js / mfg-ui.js): yalnız çözülmemiş kritik bulgular saate gider
export function mfgOlaylari(sonuc) {
  if (!sonuc || !Array.isArray(sonuc.issues)) return [];
  const say = (cat) => sonuc.issues.filter((x) => x.sev === 'crit' && x.cat === cat);
  const out = [];
  const c = say('Çakışma'); if (c.length) out.push({ tur: 'carpisma', veri: { adet: c.length, kaynak: 'Üretilebilirlik', ilk: c[0].title, anahtar: 'mfg:' + c.map((x) => x.title + (x.parts || []).join(',')).join('|') } });
  const m = say('Montaj'); if (m.length) out.push({ tur: 'montaj_hatasi', veri: { adet: m.length, ilk: m[0].title, anahtar: 'mfg:' + m.map((x) => x.title).join('|') } });
  const o = say('Ölçü'); if (o.length) out.push({ tur: 'olcu_ihlali', veri: { adet: o.length, ilk: o[0].title, anahtar: 'mfg:' + o.map((x) => x.title + (x.parts || []).join(',')).join('|') } });
  return out;
}
// Hareketli mekanizma çarpışma kontrolü (app.js mechCollision): R = { hits: [{ a, b, depth, n }], frames }
export function mekanizmaCarpismaOlayi(R) {
  if (!R || !Array.isArray(R.hits) || !R.hits.length) return null;
  const x = R.hits[0];
  return { tur: 'carpisma', veri: { adet: R.hits.length, a: x.a, b: x.b, derinlik: x.depth, kaynak: 'Hareket', anahtar: 'mek:' + R.hits.map((y) => y.a + '|' + y.b).join(';') } };
}
// 3 eksen CAM simülasyonu bitti (cam-ui.js)
export const camSimBittiOlayi = (ad = '') => ({ tur: 'cam_sim_bitti', veri: { ad, anahtar: 'cam3:' + ad + ':' + Date.now() } });
// 5 eksen CAM hesabı (cam5-ui.js): R.coll.safe, R.sim.gougeVol
export function cam5Olaylari(R, ad = '') {
  if (!R || !R.coll) return [];
  const out = [];
  if (!R.coll.safe) out.push({ tur: 'cam_carpisma', veri: { adet: R.coll.n, ad, anahtar: 'cam5c:' + ad + ':' + R.coll.n + ':' + Object.keys(R.coll.groups || {}).join(',') } });
  out.push({ tur: 'cam_hesap_bitti', veri: { guvenli: !!R.coll.safe, dalma: R.sim ? R.sim.gougeVol : null, ad, anahtar: 'cam5:' + ad + ':' + Date.now() } });
  return out;
}
// Tolerans zinciri (meka/tolerans.js tolHesap): istenen aralık verilmişse; hesap "düzeltilmeli" diyorsa (uygun değil) ya da
// en kötü durumda kapanan ölçü istenen aralıktan taşıyorsa
export function toleransOlayi(r, g) {
  if (!r || r.hata || !g || !(g.ust > g.alt)) return null;
  const tasar = r.wcMin < g.alt - 1e-12 || r.wcMax > g.ust + 1e-12;
  if (r.uygun && !tasar) return null;
  return { tur: 'tolerans_ihlali', veri: { min: r.wcMin, max: r.wcMax, alt: g.alt, ust: g.ust, kesin: !r.uygun, anahtar: 'tol:' + [g.alt, g.ust, r.wcMin, r.wcMax].map((v) => tf(v, 4)).join('|') } };
}
// Mekatronik hesap kartları (meka/ui.js run): 'hata' düzeyinde başarısız kontrol
const DISLI_KARTLARI = new Set(['reduktor', 'kremayer', 'tabla']);
export function mekaOlayi(kart, r) {
  if (!r || r.hata || !Array.isArray(r.kontroller)) return null;
  const k = r.kontroller.filter((c) => !c.ok && c.duzey === 'hata');
  if (!k.length) return null;
  return { tur: DISLI_KARTLARI.has(kart) ? 'disli_uyumsuz' : 'meka_hesap_hata', veri: { kart, ilk: k[0].metin, adet: k.length, anahtar: 'meka:' + kart + ':' + k.map((c) => c.metin).join('|') } };
}
