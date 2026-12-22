// Büyük kayıtlar (hazır makineler, taranmış ağlar) için cihaz deposu.
// localStorage yaklaşık 5 MB ile sınırlıdır: 644 parçalı bir makine sığmıyor, otomatik kayıt SESSİZCE eski projede kalıyordu.
// Belirli boydan büyük kayıt IndexedDB'ye yazılır; localStorage'daki yerinde yalnız bir işaret durur: { idb: anahtar, projName?, at }.
const AD = 'cizim-kayit';
export const ESIK = 400000;   // bu kadar karakterden uzun kayıt IndexedDB'ye gider
export const LS_OTO = 'cizim:auto', LS_PROJE = 'cizim:projects';
let dbp = null;
function ac() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') { rej(new Error('Cihaz deposu yok')); return; }
    const r = indexedDB.open(AD, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; res(r.result); };
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('Cihaz deposu meşgul'));
  });
  dbp.catch(() => { dbp = null; });
  return dbp;
}
async function islem(mod, fn) {
  const d = await ac();
  return new Promise((res, rej) => {
    const t = d.transaction('kv', mod), q = fn(t.objectStore('kv'));
    t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error || new Error('Yazılamadı'));
  });
}
export const yaz = (k, v) => islem('readwrite', (s) => s.put(v, k));
export const oku = (k) => islem('readonly', (s) => s.get(k));
export const sil = (k) => islem('readwrite', (s) => s.delete(k));

const json = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } };

// ---- otomatik kayıt ----
let sira = 0;
// metin: { snap, projName } JSON'u. Dönüş: true = yazıldı (eski sıradaki yazımlar yeninin üstüne geçmez)
export async function otoYaz(metin, projName) {
  const no = ++sira;
  if (metin.length <= ESIK) {
    try { localStorage.setItem(LS_OTO, metin); return true; } catch (e) { /* yer yok: aşağıda IndexedDB */ }
  }
  try {
    await yaz('oto', metin);
    if (no === sira) localStorage.setItem(LS_OTO, JSON.stringify({ idb: 'oto', projName, at: Date.now() }));
    return true;
  } catch (e) {
    if (no !== sira) return true;
    try { localStorage.setItem(LS_OTO, metin); return true; } catch (e2) { return false; }
  }
}

// ---- projeler: { ad: { data, at } } ya da { ad: { idb, at } } ----
export async function projeOku(kayit) {
  if (!kayit) return null;
  return kayit.idb ? (await oku(kayit.idb)) ?? null : kayit.data;
}
export async function projeKaydi(ad, data, at) {
  if (data.length <= ESIK) return { data, at };
  const idb = 'proje:' + ad;
  try { await yaz(idb, data); return { idb, at }; } catch (e) { return { data, at }; }   // depo yoksa eski yol
}
export const projeSil = (kayit) => (kayit && kayit.idb ? sil(kayit.idb).catch(() => {}) : Promise.resolve());

// ---- yedekleme: işaretleri gerçek verisiyle açan localStorage görünümü ----
export async function acikDepo(ls) {
  const ek = new Map(), bekleyen = [];
  const o = json(ls.get(LS_OTO), null);
  if (o && o.idb) { const v = await oku(o.idb).catch(() => null); if (v) ek.set(LS_OTO, v); }
  const p = json(ls.get(LS_PROJE), null);
  if (p && Object.values(p).some((x) => x && x.idb)) {
    for (const ad of Object.keys(p)) if (p[ad] && p[ad].idb) { const d = await oku(p[ad].idb).catch(() => null); if (d) p[ad] = { data: d, at: p[ad].at }; }
    ek.set(LS_PROJE, JSON.stringify(p));
  }
  return {
    get: (k) => (ek.has(k) ? ek.get(k) : ls.get(k)),
    set(k, v) {
      if (k !== LS_OTO && k !== LS_PROJE) { ls.set(k, v); return; }
      ek.set(k, v);
      bekleyen.push(async () => {
        if (k === LS_OTO) { if (!(await otoYaz(v, (json(v, {}) || {}).projName))) throw new Error('Telefonda yer yok.'); return; }
        const hepsi = json(v, {}), son = {};
        for (const ad of Object.keys(hepsi)) { const x = hepsi[ad]; son[ad] = x && typeof x.data === 'string' ? await projeKaydi(ad, x.data, x.at) : x; }
        ls.set(k, JSON.stringify(son));
      });
    },
    bitir: async () => { for (const f of bekleyen) await f(); },
  };
}
