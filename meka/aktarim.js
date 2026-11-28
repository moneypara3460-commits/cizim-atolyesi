// Mekatronik Mühendisliği — hesaplar arası aktarım. Bir hesabın sonucunu bir sonrakinin girdisine çevirir (saf; tests/meka-aktarim.test.mjs).
// Zincir: kayış–kasnak / dişli → mil (kuvvet, tork) → rulman (yatak tepkisi, devir) ve kama (mil çapı, tork).
// Yalnız yük ve devir aktarılır; mil boyu, yük yeri, rulman C değeri gibi geometri ve katalog bilgisi kullanıcıda kalır.
const AL = 20 * Math.PI / 180;
const yuv = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;

// kayış–kasnak sonucu → tahrik edilen mil: mile gelen kayış yükü ve çıkış torku; rulmana çıkış devri
export function kasnaktanMile(r) {
  if (!r || r.hata) return null;
  return { mil: { F: yuv(r.Fw), T: yuv(r.T2, 2) }, rulman: { n: yuv(r.n2, 0) }, kaynak: 'Kayış–kasnak' };
}
// dişli sonucu → büyük çarkın mili: diş normal kuvveti F_n = F_t / cos α (nominal, yük katsayısız) ve çıkış torku
export function dislidenMile(r) {
  if (!r || r.hata) return null;
  return { mil: { F: yuv(r.Ft / Math.cos(AL)), T: yuv(r.T2, 2) }, rulman: { n: yuv(r.n2, 0) }, kaynak: 'Dişli' };
}
// konveyör sonucu → tahrik tamburu mili: bant kollarından gelen yük, kalkış torku; rulmana tambur devri
export function konveyordenMile(r) {
  if (!r || r.hata) return null;
  return { mil: { F: yuv(r.Fw), T: yuv(r.Mk, 2) }, rulman: { n: yuv(r.n, 0) }, kaynak: 'Konveyör' };
}
// mil sonucu → rulman: en çok yüklenen yatağın radyal yükü
export function midenRulmana(r) {
  if (!r || r.hata || !r.sonuc) return null;
  const s = r.sonuc, Fr = Math.max(s.R1 || 0, s.R2 || 0);
  return { rulman: { Fr: yuv(Fr) }, kaynak: 'Mil' };
}
// mil girdisi → kama: mil çapı ve iletilen tork
export function midenKamaya(g) {
  if (!g || !(g.d > 0)) return null;
  return { kama: { d: g.d, T: g.T }, kaynak: 'Mil' };
}
// hedef nesneye yalnız sayısal ve geçerli alanları yaz; değişen alanları döndür
export function uygula(hedef, yama) {
  const deg = [];
  for (const [k, v] of Object.entries(yama || {})) if (Number.isFinite(v) && hedef[k] !== v) { hedef[k] = v; deg.push(k); }
  return deg;
}

// Hesaplardan elektrik yük listesine (Elektrik sekmesi, P.elek). Güç, kullanıcının katalogdan girdiği motor anma torku ve devrinden
// hesaplanır (P = Tn·2π·n/60, mil gücü); verim 0,85 varsayılır ve kullanıcı düzeltebilir. Değeri bilinmeyen alan boş bırakılır (uydurulmaz).
export function motordanYuk(ad, g) {
  if (!g || !(g.Tn > 0) || !(g.nmax > 0)) return null;
  const P = Math.round(g.Tn * 2 * Math.PI * g.nmax / 60);
  return { ad: ('Servo: ' + ad).slice(0, 60), tur: P <= 1500 ? 'ac1' : 'ac3', giris: 'P', P, eta: 0.85 };
}
// pnömatik devre → her silindir için bir valf bobini (24 V DC); bobin gücü katalogdan girilir
export function valflerdenYukler(r) {
  if (!r || r.hata || !r.S) return [];
  return r.S.map((c) => ({ ad: ('Valf bobini: ' + c.ad).slice(0, 60), tur: 'dc', giris: 'P', P: NaN, eta: 1 }));
}
// aynı adlı yük varsa güncelle (yalnız bilinen değerler), yoksa ekle; { eklenen, guncellenen }
export function yukAktar(E, yukler, yukEkle) {
  let eklenen = 0, guncellenen = 0;
  for (const y of yukler) {
    const v = E.yukler.find((q) => q.ad === y.ad);
    if (v) { for (const [k, x] of Object.entries(y)) if (k !== 'ad' && (typeof x === 'string' || Number.isFinite(x))) v[k] = x; guncellenen++; }
    else { yukEkle(E, y.tur, y); eklenen++; }
  }
  return { eklenen, guncellenen };
}
