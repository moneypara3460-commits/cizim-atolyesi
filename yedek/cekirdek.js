// Bulut proje yedeği: saf mantık (tarayıcı ve sunucudan bağımsız; testler bellek depolarıyla çalışır).
// Yedek paketi, kullanıcının bu cihazdaki BÜTÜN bölüm verisini tek dosyada toplar:
//   - makine projeleri, son çalışma (otomatik kayıt), 2B çizim ve kullanıcı ayarları / kütüphaneleri (localStorage)
//   - tekstil ve ayakkabı projeleri, revizyonları ve malzeme kütüphanesi (IndexedDB "cizim-tx", "cizim-ayk")
// Oturum, erişim, cihaza özgü ayarlar (cetvel kalibrasyonu, el kontrolü) ve AI sohbetleri yedeğe GİRMEZ.
//
// Geri yükleme hiçbir zaman telefondaki işi silmez ya da üstüne yazmaz ("birleştirme"):
//   - telefonda olmayan proje eklenir; aynısı varsa atlanır;
//   - aynı adlı / kimlikli ama farklı proje "(yedek gg.aa)" ekiyle AYRI proje olarak eklenir;
//   - son çalışma ve 2B çizim yalnız telefondaki boşsa yerine konur; doluysa son çalışma ayrı proje olarak eklenir;
//   - ayarlar yalnız telefonda yoksa yazılır.

export const TUR = 'cizim-atolyesi-yedek';
export const SURUM = 1;
export const KOVA = 'yedek';
export const EN_BUYUK = 15 * 1024 * 1024;   // sıkıştırılmış paket üst sınırı (sunucudaki kova sınırıyla aynı)

// Yedeklenen localStorage anahtarları
export const LS_PROJELER = 'cizim:projects', LS_OTO = 'cizim:auto', LS_2D = 'cizim:2d';
export const LS_ANAHTARLAR = [LS_PROJELER, LS_OTO, LS_2D, 'cizim:settings', 'cizim:cutopt', 'cizim:cost', 'cizim:cam', 'cizim:lathe', 'cizim:meka', 'cizim:meka-lib', 'cizim:katalog'];
// Yedeklenen IndexedDB veritabanları (anahtar → değer, "kv" deposu)
export const IDB_ADLARI = ['cizim-tx', 'cizim-ayk'];
const BOLUM_ADI = { 'cizim-tx': 'tekstil', 'cizim-ayk': 'ayakkabi' };

// Sunucudaki dosyalar: son (her yedek), once (bu kurulumun ilk yedeğinden önceki son yedek), gun-0..6 (haftanın günü)
export const YUVA_DESENI = /^(son|once|gun-[0-6])\.gz$/;
export const gunYuvasi = (ms) => 'gun-' + new Date(ms).getDay();
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export function yuvaAdi(ad) {
  const y = String(ad).replace(/\.gz$/, '');
  if (y === 'son') return 'En son yedek';
  if (y === 'once') return 'Önceki kurulumdan kalan yedek';
  const m = /^gun-([0-6])$/.exec(y);
  return m ? GUNLER[+m[1]] + ' günü yedeği' : y;
}

const jsonOku = (s, yedek) => { if (s == null) return yedek; try { const v = JSON.parse(s); return v == null ? yedek : v; } catch (e) { return yedek; } };

// ls: { get(k) → string|null }   idb: { [ad]: { entries() → Promise<[k, v][]> } }
export async function topla({ ls, idb = {}, now = Date.now(), cihaz = '' }) {
  const p = { tur: TUR, v: SURUM, at: now, cihaz: String(cihaz || ''), ls: {}, idb: {} };
  for (const k of LS_ANAHTARLAR) { const v = ls.get(k); if (v != null && v !== '') p.ls[k] = String(v); }
  for (const ad of IDB_ADLARI) {
    if (!idb[ad]) continue;
    const e = await idb[ad].entries();
    if (e.length) p.idb[ad] = e.map(([k, v]) => [String(k), v]);
  }
  return p;
}

function otoParca(s) {
  const o = jsonOku(s, null);
  const snap = o && jsonOku(o.snap, null);
  return snap && Array.isArray(snap.parts) ? snap.parts.length : 0;
}
function ikiBoyutVar(s) { const d = jsonOku(s, null); return !!(d && Array.isArray(d.ents) && d.ents.length); }

// Paketteki iş miktarı (önizleme, boş paket kontrolü)
export function icerik(p) {
  const ls = (p && p.ls) || {}, idb = (p && p.idb) || {};
  const say = (ad) => (idb[ad] || []).filter(([k]) => String(k).startsWith('p:')).length;
  const o = {
    makine: Object.keys(jsonOku(ls[LS_PROJELER], {})).length,
    sonCalisma: otoParca(ls[LS_OTO]),
    ikiBoyut: ikiBoyutVar(ls[LS_2D]),
    tekstil: say('cizim-tx'),
    ayakkabi: say('cizim-ayk'),
  };
  o.toplam = o.makine + o.tekstil + o.ayakkabi + (o.sonCalisma ? 1 : 0) + (o.ikiBoyut ? 1 : 0);
  return o;
}
export function icerikYazi(c) {
  const s = [];
  if (c.makine) s.push(c.makine + ' makine projesi');
  if (c.tekstil) s.push(c.tekstil + ' tekstil projesi');
  if (c.ayakkabi) s.push(c.ayakkabi + ' ayakkabı projesi');
  if (c.sonCalisma) s.push('son çalışma (' + c.sonCalisma + ' parça)');
  if (c.ikiBoyut) s.push('2B çizim');
  return s.length ? s.join(', ') : 'proje yok';
}

// Paket doğrulama: başka dosya ya da bozuk veri geri yüklenmez
export function dogrula(p) {
  if (!p || typeof p !== 'object' || p.tur !== TUR) throw new Error('Bu bir Çizim Atölyesi yedeği değil.');
  if (!(p.v >= 1)) throw new Error('Yedek sürümü okunamadı.');
  if (p.v > SURUM) throw new Error('Bu yedek uygulamanın daha yeni bir sürümüyle alınmış. Önce uygulamayı güncelle.');
  if (typeof p.ls !== 'object' || typeof p.idb !== 'object' || !p.ls || !p.idb) throw new Error('Yedek dosyası bozuk.');
  for (const k of Object.keys(p.ls)) if (!LS_ANAHTARLAR.includes(k) || typeof p.ls[k] !== 'string') throw new Error('Yedek dosyası bozuk.');
  for (const ad of Object.keys(p.idb)) if (!IDB_ADLARI.includes(ad) || !Array.isArray(p.idb[ad])) throw new Error('Yedek dosyası bozuk.');
  return p;
}

const kisaTarih = (ms) => { const d = new Date(ms); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0'); };
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function bosAd(var_, temel) {
  if (!var_.has(temel)) return temel;
  for (let i = 2; i < 1000; i++) { const a = temel + ' ' + i; if (!var_.has(a)) return a; }
  return temel + ' ' + Date.now().toString(36);
}

// Geri yükleme (birleştirme). ls: { get, set }   idb: { [ad]: { entries(), set(k, v) } }
// Dönüş: { makine:{eklendi,kopya,ayni}, tekstil:{…}, ayakkabi:{…}, sonCalisma, ikiBoyut, ayar }
export async function birlestir(paket, { ls, idb = {}, now = Date.now() }) {
  const p = dogrula(paket);
  const ek = ' (yedek ' + kisaTarih(p.at || now) + ')';
  const r = { makine: { eklendi: 0, kopya: 0, ayni: 0 }, tekstil: { eklendi: 0, kopya: 0, ayni: 0 }, ayakkabi: { eklendi: 0, kopya: 0, ayni: 0 }, sonCalisma: 'yok', ikiBoyut: 'yok', ayar: 0 };

  // 1) Makine projeleri: ada göre
  const yerel = jsonOku(ls.get(LS_PROJELER), {});
  const gelen = jsonOku(p.ls[LS_PROJELER], {});
  let degisti = false;
  for (const ad of Object.keys(gelen)) {
    const g = gelen[ad];
    if (!g || typeof g.data !== 'string') continue;
    if (Object.values(yerel).some((x) => x && x.data === g.data)) { r.makine.ayni++; continue; }   // aynısı (başka adla da olsa) var
    if (!yerel[ad]) { yerel[ad] = g; r.makine.eklendi++; degisti = true; continue; }
    yerel[bosAd(new Set(Object.keys(yerel)), ad + ek)] = g; r.makine.kopya++; degisti = true;
  }

  // 2) Son çalışma (açılışta yüklenen model)
  const gOto = p.ls[LS_OTO];
  if (gOto && otoParca(gOto)) {
    const yOto = ls.get(LS_OTO);
    if (!otoParca(yOto)) { ls.set(LS_OTO, gOto); r.sonCalisma = 'yerine'; }
    else {
      const gSnap = jsonOku(gOto, {}).snap, ySnap = jsonOku(yOto, {}).snap;
      if (gSnap === ySnap || Object.values(yerel).some((x) => x && x.data === gSnap)) r.sonCalisma = 'ayni';
      else { yerel[bosAd(new Set(Object.keys(yerel)), 'Son çalışma' + ek)] = { data: gSnap, at: p.at || now }; r.sonCalisma = 'proje'; degisti = true; }
    }
  }
  if (degisti) ls.set(LS_PROJELER, JSON.stringify(yerel));

  // 3) 2B çizim: telefondaki boşsa
  if (ikiBoyutVar(p.ls[LS_2D])) {
    const y = ls.get(LS_2D);
    if (y === p.ls[LS_2D]) r.ikiBoyut = 'ayni';
    else if (!ikiBoyutVar(y)) { ls.set(LS_2D, p.ls[LS_2D]); r.ikiBoyut = 'yerine'; }
    else r.ikiBoyut = 'korundu';
  }

  // 4) Ayarlar ve kütüphaneler: yalnız telefonda yoksa
  for (const k of LS_ANAHTARLAR) {
    if (k === LS_PROJELER || k === LS_OTO || k === LS_2D || p.ls[k] == null) continue;
    if (ls.get(k) == null) { ls.set(k, p.ls[k]); r.ayar++; }
  }

  // 5) Tekstil ve ayakkabı: proje kimliğine göre; farklıysa yeni kimlikle kopya (revizyonlarıyla)
  for (const ad of IDB_ADLARI) {
    const gelenler = p.idb[ad];
    if (!gelenler || !idb[ad]) continue;
    const say = r[BOLUM_ADI[ad]];
    const yerelMap = new Map(await idb[ad].entries());
    const gMap = new Map(gelenler);
    for (const [k, v] of gelenler) {
      if (!String(k).startsWith('p:') || !v || typeof v !== 'object') continue;
      const id = String(k).slice(2), revs = gMap.get('r:' + id);
      const y = yerelMap.get(k);
      if (!y) {
        await idb[ad].set(k, v); if (revs) await idb[ad].set('r:' + id, revs);
        say.eklendi++; continue;
      }
      if (esit(y, v)) { say.ayni++; continue; }
      const yeniId = id + '-y' + (p.at || now).toString(36);
      if (yerelMap.has('p:' + yeniId)) { say.ayni++; continue; }   // bu yedekten daha önce kopyalanmış
      const kop = (o) => ({ ...o, id: yeniId, name: String((o.name || 'Proje') + ek).slice(0, 80) });
      await idb[ad].set('p:' + yeniId, kop(v));
      if (Array.isArray(revs)) await idb[ad].set('r:' + yeniId, revs.map((x) => ({ ...x, data: x && x.data ? kop(x.data) : x.data })));
      say.kopya++;
    }
    // Malzeme kütüphanesi (ayakkabı): telefonda olmayan malzemeler eklenir
    const gMal = gMap.get('lib:materials');
    if (Array.isArray(gMal)) {
      const yMal = yerelMap.get('lib:materials');
      if (!Array.isArray(yMal)) { await idb[ad].set('lib:materials', gMal); r.ayar++; }
      else {
        const ids = new Set(yMal.map((m) => m && m.id));
        const eksik = gMal.filter((m) => m && !ids.has(m.id));
        if (eksik.length) { await idb[ad].set('lib:materials', [...yMal, ...eksik]); r.ayar++; }
      }
    }
  }
  return r;
}

export function sonucYazi(r) {
  const s = [];
  const b = (ad, x) => {
    if (x.eklendi) s.push(`${x.eklendi} ${ad} projesi eklendi`);
    if (x.kopya) s.push(`${x.kopya} ${ad} projesi telefondakinden farklı olduğu için "(yedek)" ekiyle ayrıca eklendi`);
  };
  b('makine', r.makine); b('tekstil', r.tekstil); b('ayakkabı', r.ayakkabi);
  if (r.sonCalisma === 'yerine') s.push('son çalışma geri geldi');
  if (r.sonCalisma === 'proje') s.push('yedekteki son çalışma "Son çalışma (yedek)" adıyla projelere eklendi');
  if (r.ikiBoyut === 'yerine') s.push('2B çizim geri geldi');
  if (r.ikiBoyut === 'korundu') s.push('2B çizim: telefondaki dolu olduğu için korundu');
  if (r.ayar) s.push('ayarlar ve kütüphaneler tamamlandı');
  return s.length ? s.join('; ') + '.' : 'Yedekteki her şey telefonda zaten var, değişiklik yapılmadı.';
}

// ---------- Paket ↔ bayt ----------
const gzVar = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
async function akis(bayt, ds) { return new Uint8Array(await new Response(new Blob([bayt]).stream().pipeThrough(ds)).arrayBuffer()); }

export async function paketle(p) {
  const ham = new TextEncoder().encode(JSON.stringify(p));
  return gzVar() ? akis(ham, new CompressionStream('gzip')) : ham;
}
// Açılmış paketin üst sınırı: 15 MB'lık sıkıştırılmış dosya açılınca gigabaytlara büyüyebilir (gzip bombası → bellek tükenir,
// uygulama çöker). Gerçek yedeklerde JSON sıkıştırma oranı ~5–15 kat; 400 MB fazlasıyla yeter.
export const EN_BUYUK_ACIK = 400 * 1024 * 1024;
async function sinirliAc(bayt, enCok) {
  const r = new Blob([bayt]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const par = []; let n = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    n += value.length;
    if (n > enCok) { try { await r.cancel(); } catch (e) { /* */ } throw new Error('Yedek dosyası açılınca çok büyük (bozuk ya da zararlı dosya).'); }
    par.push(value);
  }
  const o = new Uint8Array(n); let k = 0;
  for (const p of par) { o.set(p, k); k += p.length; }
  return o;
}
export async function paketAc(bayt, { enCok = EN_BUYUK_ACIK } = {}) {
  let b = bayt instanceof Uint8Array ? bayt : new Uint8Array(bayt);
  if (b.length > EN_BUYUK) throw new Error('Yedek dosyası çok büyük.');
  if (b.length > 1 && b[0] === 0x1f && b[1] === 0x8b) {
    if (!gzVar()) throw new Error('Bu cihaz sıkıştırılmış yedeği açamıyor. Uygulamayı ve Android System WebView\'i güncelle.');
    b = await sinirliAc(b, enCok);
  }
  let p;
  try { p = JSON.parse(new TextDecoder().decode(b)); } catch (e) { throw new Error('Yedek dosyası okunamadı (bozuk).'); }
  return dogrula(p);
}

// Değişiklik kontrolü için özet (zaman ve cihaz alanları hariç)
export async function parmakIzi(p) {
  const b = new TextEncoder().encode(JSON.stringify({ ls: p.ls, idb: p.idb }));
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
  return [...d].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// Paket sınırı aşarsa revizyon geçmişi çıkarılarak küçültülür (projelerin kendisi kalır)
export function revizyonsuz(p) {
  const q = { ...p, idb: {}, revizyonsuz: true };
  for (const ad of Object.keys(p.idb)) q.idb[ad] = p.idb[ad].filter(([k]) => !String(k).startsWith('r:'));
  return q;
}

export const boyutYazi = (n) => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
