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
