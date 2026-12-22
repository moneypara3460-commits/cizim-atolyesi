// Bulut proje yedeği: tarayıcı depoları ve Supabase Storage (özel "yedek" kovası, her kullanıcı yalnız kendi klasörü).
// Dosyalar: <kullanıcı>/son.gz, <kullanıcı>/once.gz, <kullanıcı>/gun-0..6.gz  (sunucu kuralı: supabase/migrations/…_proje_yedek.sql)
import { SUPABASE_URL as U, SUPABASE_KEY as K } from '../hesap/config.js';
import { validSession, getUser } from '../hesap/session.js';
import * as C from './cekirdek.js?v=20261210b';
import { acikDepo } from '../kayit-depo.js?v=20261222a';

const DURUM = 'cizim:yedek';
export const durumOku = () => { try { return JSON.parse(localStorage.getItem(DURUM)) || {}; } catch (e) { return {}; } };
export function durumYaz(o) { const d = { ...durumOku(), ...o }; try { localStorage.setItem(DURUM, JSON.stringify(d)); } catch (e) { /* dolu */ } return d; }
// Bu kurulumun kimliği (yedekte hangi cihazdan alındığını ayırmak için; kişisel veri değil, rastgele)
export function cihazKimligi() {
  let d = durumOku();
  if (!d.cihaz) d = durumYaz({ cihaz: Math.random().toString(36).slice(2, 10) + Date.now().toString(36) });
  return d.cihaz;
}
export const otomatikAcik = () => durumOku().oto !== false;

// ---------- Tarayıcı depoları ----------
export const lsDepo = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { localStorage.setItem(k, v); },   // hata yukarı çıkar: geri yükleme yarım kalırsa kullanıcı görür
};
function idbAc(ad) {
  return new Promise((res, rej) => {
    const r = indexedDB.open(ad, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('Veritabanı meşgul'));
  });
}
function idbDepo(ad) {
  let dbp = null;
  const db = () => dbp || (dbp = idbAc(ad));
  const islem = async (mod, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('kv', mod); const s = t.objectStore('kv'); let sonuc; fn(s, (v) => { sonuc = v; }); t.oncomplete = () => res(sonuc); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('Kayıt iptal edildi')); }); };
  return {
    entries: () => islem('readonly', (s, ver) => {
      const out = [];
      const c = s.openCursor();
      c.onsuccess = () => { const k = c.result; if (k) { out.push([k.key, k.value]); k.continue(); } else ver(out); };
    }),
    set: (k, v) => islem('readwrite', (s) => { s.put(v, k); }),
    kapat: async () => { if (dbp) { try { (await dbp).close(); } catch (e) { /* */ } dbp = null; } },
  };
}
export function idbDepolari() {
  const o = {};
  if (typeof indexedDB === 'undefined') return o;
  for (const ad of C.IDB_ADLARI) o[ad] = idbDepo(ad);
  return o;
}
async function kapat(idb) { for (const d of Object.values(idb)) if (d.kapat) await d.kapat(); }

export async function yerelPaket() {
  const idb = idbDepolari();
  try { return await C.topla({ ls: await acikDepo(lsDepo), idb, cihaz: cihazKimligi() }); } finally { await kapat(idb); }
}

// ---------- Sunucu ----------
function hata(m, kod, status) { return Object.assign(new Error(m), { code: kod, status }); }
async function oturum() {
  const s = await validSession().catch((e) => { throw hata(e.code === 'net' ? 'İnternet bağlantısı yok.' : 'Oturumun süresi dolmuş, yeniden giriş yap.', e.code === 'net' ? 'net' : 'auth'); });
  if (!s) throw hata('Yedek için hesabınla giriş yap.', 'auth');
  return s;
}
function jwtSub(t) {
  try { const p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return typeof p.sub === 'string' ? p.sub : null; } catch (e) { return null; }
}
async function kimlik() {
  const s = await oturum();
  let uid = jwtSub(s.access_token);
  if (!uid) { const u = await getUser(); uid = u && u.id; }
  if (!uid || !/^[0-9a-f-]{36}$/i.test(uid)) throw hata('Hesap bilgisi alınamadı, yeniden giriş yap.', 'auth');
  return { s, uid };
}
async function istek(yol, opts = {}, s) {
  let r;
  try {
    r = await fetch(U + yol, { ...opts, headers: { apikey: K, authorization: 'Bearer ' + s.access_token, ...(opts.headers || {}) } });
  } catch (e) { throw hata('İnternet bağlantısı yok.', 'net'); }
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    const m = j.message || j.error || '';
    const yok = r.status === 404 || /not.?found/i.test(m) || j.statusCode === '404';
    if (yok) throw hata('Yedek bulunamadı.', 'yok', 404);
    if (r.status === 401 || r.status === 403) throw hata('Yetki yok: yeniden giriş yap.', 'auth', r.status);
    if (r.status === 413 || /too large|exceeded/i.test(m)) throw hata('Yedek çok büyük (en çok ' + C.boyutYazi(C.EN_BUYUK) + ').', 'buyuk', 413);
    throw hata('Sunucu hatası (' + r.status + '). Biraz sonra tekrar dene.', 'srv', r.status);
  }
  return r;
}
const yol = (uid, yuva) => `/storage/v1/object/${C.KOVA}/${uid}/${yuva}.gz`;

// Hesaptaki yedekler: [{ yuva, ad, at, boyut }] (en yeniden eskiye)
export async function listele() {
  const { s, uid } = await kimlik();
  const r = await istek(`/storage/v1/object/list/${C.KOVA}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prefix: uid, limit: 20, offset: 0, sortBy: { column: 'name', order: 'asc' } }) }, s);
  const j = await r.json().catch(() => []);
  return (Array.isArray(j) ? j : []).filter((o) => o && C.YUVA_DESENI.test(o.name)).map((o) => ({
    yuva: o.name.replace(/\.gz$/, ''), ad: C.yuvaAdi(o.name), at: Date.parse(o.updated_at || o.created_at) || 0, boyut: (o.metadata && +o.metadata.size) || 0,
  })).sort((a, b) => (a.yuva === 'son' ? -1 : b.yuva === 'son' ? 1 : b.at - a.at));
}

export async function indir(yuva) {
  if (!C.YUVA_DESENI.test(yuva + '.gz')) throw hata('Geçersiz yedek.', 'srv');
  const { s, uid } = await kimlik();
  const r = await istek(`/storage/v1/object/authenticated/${C.KOVA}/${uid}/${yuva}.gz`, { method: 'GET', cache: 'no-store' }, s);
  return C.paketAc(new Uint8Array(await r.arrayBuffer()));
}

async function yukleYuva(s, uid, yuva, bayt) {
  await istek(yol(uid, yuva), { method: 'POST', headers: { 'content-type': 'application/gzip', 'x-upsert': 'true', 'cache-control': 'no-cache' }, body: new Blob([bayt], { type: 'application/gzip' }) }, s);
}
// Bu kurulumun ilk yedeğinden önce, hesaptaki son yedek "once" olarak saklanır (yeniden kurulumda boş yedek eskisini ezmesin)
async function onceyiSakla(s, uid) {
  try { await istek(`/storage/v1/object/${C.KOVA}`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prefixes: [`${uid}/once.gz`] }) }, s); } catch (e) { if (e.code !== 'yok') throw e; }
  try {
    await istek('/storage/v1/object/copy', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bucketId: C.KOVA, sourceKey: `${uid}/son.gz`, destinationKey: `${uid}/once.gz` }) }, s);
  } catch (e) { if (e.code !== 'yok' && e.status !== 400) throw e; }   // hesapta henüz yedek yok
}

let calisiyor = null;
// Yedek al. zorla: değişiklik olmasa da yükle. Dönüş: { durum: 'yuklendi'|'ayni'|'bos', boyut, icerik }
export function yedekle({ zorla = false } = {}) {
  if (calisiyor) return calisiyor;
  calisiyor = (async () => {
    const p = await yerelPaket();
    const ic = C.icerik(p);
    if (!ic.toplam) return { durum: 'bos', icerik: ic };   // boş paket hesaptaki yedeği asla ezmez
    const iz = await C.parmakIzi(p);
    const d0 = durumOku();
    const { s, uid } = await kimlik();
    if (!zorla && d0.iz === iz && d0.uid === uid) return { durum: 'ayni', icerik: ic };
    let paket = p, bayt = await C.paketle(p);
    if (bayt.length > C.EN_BUYUK) { paket = C.revizyonsuz(p); bayt = await C.paketle(paket); }
    if (bayt.length > C.EN_BUYUK) throw hata('Projeler çok büyük (' + C.boyutYazi(bayt.length) + '); bulut yedeği en çok ' + C.boyutYazi(C.EN_BUYUK) + '. Büyük modelleri dosya olarak dışa aktar.', 'buyuk');
    if (d0.ilkYedekUid !== uid) await onceyiSakla(s, uid);
    await yukleYuva(s, uid, 'son', bayt);
    const gun = C.gunYuvasi(p.at), bugun = new Date(p.at).toDateString();
    if (d0.gunYuva !== gun || d0.gunTarih !== bugun || d0.uid !== uid) {
      await yukleYuva(s, uid, gun, bayt);
      durumYaz({ gunYuva: gun, gunTarih: bugun });
    }
    durumYaz({ iz, uid, ilkYedekUid: uid, sonYedek: Date.now(), sonBoyut: bayt.length, sonHata: null, revizyonsuz: !!paket.revizyonsuz });
    return { durum: 'yuklendi', boyut: bayt.length, icerik: ic, revizyonsuz: !!paket.revizyonsuz };
  })().catch((e) => { durumYaz({ sonHata: e.message, sonHataAt: Date.now() }); throw e; }).finally(() => { calisiyor = null; });
  return calisiyor;
}

// Geri yükle (birleştir). Telefondaki hiçbir proje silinmez.
export async function geriYukle(paket) {
  const idb = idbDepolari();
  try {
    const ls = await acikDepo(lsDepo);   // büyük projeler IndexedDB'de durur
    const r = await C.birlestir(paket, { ls, idb });
    await ls.bitir();
    durumYaz({ iz: null, teklif: 'yuklendi' });   // birleşen veri bir sonraki yedekte hesaba da gider
    return r;
  } finally { await kapat(idb); }
}
