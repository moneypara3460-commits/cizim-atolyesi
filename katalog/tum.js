// Ürün Kataloğu: bütün bölümleri tek arayüzde toplar. Her bölüm modülü aynı fonksiyonları verir
// (GRUPLAR, AILELER, AILE, olculer, normal, boylar, bilgi, ad, tarif, hacim); burada aile kimliğine göre doğru
// modüle yönlendirilir. Yeni bölüm: modülü yaz, BOLUMLER'e ekle.
import * as H from './hirdavat.js?v=20261216j';
import * as R from './rulman.js?v=20261216j';
import * as P from './profil.js?v=20261211a';
import * as E from './eleman.js?v=20261211a';
import * as N from './pnomatik.js?v=20261216j';
import * as V from './tesisat.js?v=20261216j';

// [kimlik, başlık, modül] — yalnız içi dolu bölümler (bitmemiş bölüm "var" gibi gösterilmez)
export const BOLUMLER = [['hirdavat', '🧰 Hırdavat (bağlantı elemanları)', H], ['rulman', '⚙️ Rulmanlar', R], ['profil', '🏗️ Demir profiller', P], ['eleman', '🔩 Pim, segman, kama, O-ring', E], ['pnomatik', '💨 Pnömatik silindirler', N], ['tesisat', '🔧 Valf ve rakor', V]];
export const GRUPLAR = BOLUMLER.flatMap(([, , M]) => M.GRUPLAR);
export const AILELER = BOLUMLER.flatMap(([, , M]) => M.AILELER);
export const AILE = Object.fromEntries(AILELER.map((a) => [a.id, a]));
const MOD = Object.fromEntries(BOLUMLER.flatMap(([, , M]) => M.AILELER.map((a) => [a.id, M])));
const mod = (id) => MOD[id] || H;

export const olculer = (id) => mod(id).olculer(id);
export const boylar = (id, olcu) => mod(id).boylar(id, olcu);
export const normal = (o = {}) => mod(o.aile).normal(o);
export const bilgi = (o) => mod(o.aile).bilgi(o);
export const ad = (o) => mod(o.aile).ad(o);
export const tarif = (o) => mod(o.aile).tarif(o);
export const hacim = (o) => mod(o.aile).hacim(o);
export const numaradanAile = R.numaradanAile;
