// AI Mühendis — cihazda çalışan araçlar. Yapay zekâ yalnız bu izin listesindeki araçları çağırabilir; her araç girdiyi
// kendisi doğrular, modeli DEĞİŞTİRMEZ (öneri aracı yalnız kart gösterir, değişikliği kullanıcı onaylayınca uygulama yapar).
// api (uygulamadan): {
//   baglamIzni() → bool, proje() → { ad, birim, surum }, parcalar() → parts, parcaAdi(p) → ad, malzeme(p) → { id, name, E, sy, rho? },
//   kutular() → Map(id → {min,max}), secili() → id|null, modelKutusu() → {min,max}|null, ozet() → modelOzeti listesi,
//   ekran() → { arayuz, sekme, sekmeAdi, ipucu, sekmeler, mesajlar, pencereler },
//   rehber(sorgu) → konular, komutlar(sorgu) → komutlar, sekmeVar(k), komutVar(id),
//   montaj(), agirlik(), uretim() (async), kalip(o), dayanim(p), yukTesti(g) (async),
//   saseBilgisi() → seçili konstrüksiyonun 3B düğüm ve profil özeti
//   dugme(tur, veri, kimlik) arayüze düğme / kart ekler
// }
import { EXAMPLES } from '../examples.js?v=20261216j';
const r2 = (v) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : v);
const kisalt = (s, n) => (typeof s === 'string' && s.length > n ? s.slice(0, n) + '…' : s);
const IZIN_YOK = { izin: false, not: 'Kullanıcı proje bilgisinin paylaşılmasını kapattı. Proje hakkında bilgi verme; gerekirse kullanıcıdan AI Mühendis panelindeki "Projemi görsün" anahtarını açmasını iste.' };

export function aracKatmani(api) {
  const izin = () => !!api.baglamIzni();
  const parcaBul = (id) => api.parcalar().find((q) => q.id === id);

  const A = {
    rehber_ara({ sorgu }) {
      const q = String(sorgu || '').slice(0, 200).trim();
      if (!q) return { hata: 'sorgu boş' };
      const r = api.rehber(q);
      return { sorgu: q, sonuc: r.length ? r : [], not: r.length ? 'Uygulamanın kendi rehberi. Adımları bu adlarla anlat.' : 'Rehberde bulunamadı: komut_ara dene; orada da yoksa özelliğin olmadığını söyle.' };
    },
    komut_ara({ sorgu }) {
      const q = String(sorgu || '').slice(0, 200).trim();
      if (!q) return { hata: 'sorgu boş' };
      return { sorgu: q, komutlar: api.komutlar(q) };
    },
    ekran_durumu() { return api.ekran(); },

    hazir_eleman_katalog({ sorgu }) {
      if (!izin()) return IZIN_YOK;
      const katalog = [
        ...EXAMPLES.map((e) => ({ tur:'makine', ad:'Hazır makine / örnek: '+e.name, olculer:[e.key], varyantlar:[], kaynak:'Uygulamanın hazır örnekleri', not:e.about })),
        { tur:'zincir', ad:'ISO 606 zincir dişlisi', olculer:['06B','08B','10B','12B','16B'], varyantlar:[], eksen:'Y', kaynak:'ISO 606 / DIN 8187 B serisi' },
        { tur:'motor', ad:'IEC asenkron motor', olculer:['63M','71M','80M','90S','90L','100L','112M','132S','132M'], varyantlar:['b3','b5','b14','b35'], eksen:'X', kaynak:'IEC 60072-1 bağlantı ölçüleri; gövde ölçüleri tipik' },
        { tur:'nmrv', ad:'NMRV sonsuz vidalı redüktör', olculer:['040','050','063'], varyantlar:[], eksen:'Çıkış Z, motor girişi X', kaynak:'Motovario NMRV; gövde ayrıntısı temsilî' },
        { tur:'ucp', ad:'UCP ayaklı yataklı rulman', olculer:['204','205','206','207','208'], varyantlar:[], eksen:'Z', kaynak:'HPC / FYH / XSY katalog ölçüleri' },
        { tur:'ucf', ad:'UCF flanşlı yataklı rulman', olculer:['204','205','206','207','208'], varyantlar:[], eksen:'Y', kaynak:'HPC / NSK / Schaeffler katalog ölçüleri' },
        { tur:'sigma', ad:'Sigma alüminyum profil', olculer:['30x30','40x40','45x45'], varyantlar:[], eksen:'Y', kaynak:'Tipik 8/10 seri kesit' },
        { tur:'kama', ad:'DIN 6885 paralel kama', olculer:['4x4','5x5','6x6','8x7','10x8','12x8','14x9','16x10','18x11','20x12'], varyantlar:[], eksen:'X', kaynak:'DIN 6885-1 A' },
        { tur:'imbus', ad:'ISO 4762 imbus cıvata', olculer:['M4','M5','M6','M8','M10','M12','M16'], varyantlar:['pul','yok'], eksen:'Y', kaynak:'ISO 4762' },
        { tur:'ayak', ad:'Ayarlı makine ayağı', olculer:['M10','M12','M16'], varyantlar:[], eksen:'Y', kaynak:'Tipik katalog ölçüsü' },
        { tur:'teker', ad:'Endüstriyel tekerlek', olculer:['75','100','125'], varyantlar:['oynak','sabit'], eksen:'Y', kaynak:'EN 12532 sınıfı tipik ölçüler' }
      ];
      // sözcük sözcük ara ("yatay paketleme makinesini ekle" → paketleme makinesi); ekler için ilk 5 harf yeter
      const duz = (t) => String(t).toLocaleLowerCase('tr-TR');
      const soz = duz(sorgu || '').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !/^(hazır|hazir|ekle|bir|bul|için|ve|ile|çalışma|alan)/.test(w));
      const puan = (x) => { const m = duz(x.ad + ' ' + x.tur + ' ' + x.olculer.join(' ') + ' ' + (x.tur === 'makine' ? '' : x.kaynak)); return soz.filter((w) => m.includes(w) || (w.length > 5 && m.includes(w.slice(0, 5)))).length; };
      const enIyi = Math.max(0, ...katalog.map(puan));
      const sonuc = soz.length ? (enIyi ? katalog.filter((x) => puan(x) === enIyi) : []) : katalog;
      if (!sonuc.length) return { sonuc: [], hepsi: katalog.map((x) => x.tur + ': ' + x.ad), not: 'Bu adla hazır ürün yok. Listede uygun olan varsa onu öner; yoksa olmadığını açıkça söyle, yerine kutu / silindir çizme.' };
      return { sonuc, not:'Bunlar yerel 3B hazır eleman üreticisinde desteklenen seçeneklerdir. Üreticiye özgü kesin gövde geometrisi yerine geçmeyen/temsilî ölçüler kaynak notunda belirtilmiştir. Zincir dişlisi artık ISO 606 B serisi standart çevresinden 3B ön model olarak üretilebilir; kama/göbek ve üreticiye özgü bağlantı geometrisi ayrıca tamamlanmalıdır.' };
    },
    hazir_eleman_oner(g, kimlik) {
      if (!izin()) return IZIN_YOK;
      const izinli = { zincir:['06B','08B','10B','12B','16B'], motor:['63M','71M','80M','90S','90L','100L','112M','132S','132M'], nmrv:['040','050','063'], ucp:['204','205','206','207','208'], ucf:['204','205','206','207','208'], sigma:['30x30','40x40','45x45'], kama:['4x4','5x5','6x6','8x7','10x8','12x8','14x9','16x10','18x11','20x12'], imbus:['M4','M5','M6','M8','M10','M12','M16'], ayak:['M10','M12','M16'], teker:['75','100','125'] };
      const tur=String(g.tur||''), olcu=String(g.olcu||'');
      if (tur === 'makine') {   // komple hazır makine: ekrandaki modelin yanına eklenir, var olan silinmez
        const e = EXAMPLES.find((x) => x.key === olcu);
        if (!e) return { hata: 'Bu hazır makine yok. Anahtarı hazir_eleman_katalog aracından al.', makineler: EXAMPLES.map((x) => x.key + ': ' + x.name) };
        api.dugme('hazir', { o: { tur, olcu }, yer: null, yerler: null, adet: 1, ad: e.name, not: e.about + ' Ekrandaki modelin yanına eklenir.' }, kimlik);
        return { durum: 'Hazır makine onay kartı gösterildi. Kullanıcı Ekle düğmesine basmadan model değişmez.', makine: e.name };
      }
      if (tur === 'zincir' && (!Number.isInteger(+g.dis) || +g.dis < 10 || +g.dis > 80 || !Number.isFinite(+g.delik) || +g.delik <= 0)) return { hata:'Zincir dişlisi için diş sayısı ve gerçek mil deliği çapı zorunludur; tahmin etme, kullanıcıdan iste.' };
      if (!izinli[tur] || !izinli[tur].includes(olcu)) return { hata:'Bu hazır eleman türü/ölçüsü kütüphanede desteklenmiyor. Önce hazir_eleman_katalog aracını kullan.' };
      const varyantlar={ motor:['b3','b5','b14','b35'], imbus:['pul','yok'], teker:['oynak','sabit'] };
      const varyant=varyantlar[tur] ? (varyantlar[tur].includes(g.varyant) ? g.varyant : (tur==='motor'?'b3':tur==='teker'?'oynak':'pul')) : '';
      const o={tur,olcu,...(tur==='zincir'?{dis:+g.dis,delik:+g.delik}:{}),...(varyant?{varyant}:{}),...(['sigma','kama','imbus'].includes(tur)?{boy:Math.max(8,Math.min(6000,Number(g.boy)||(tur==='sigma'?500:tur==='kama'?40:20)))}:{}),...(tur==='ucf'&&Number.isFinite(+g.sac)?{sac:Math.max(0,Math.min(50,+g.sac))}:{})};
      const yerOku=(s)=>{ const y={}; for(const k of ['x','y','z','rx','ry','rz']) if(s && s[k]!=null && Number.isFinite(+s[k])) y[k]=Math.max(-100000,Math.min(100000,+s[k])); return y; };
      const yer=yerOku(g);
      const yerler=Array.isArray(g.konumlar)?g.konumlar.slice(0,24).map(yerOku).filter((y)=>Object.keys(y).length):[];
      if (Array.isArray(g.konumlar) && g.konumlar.length && !yerler.length) return { hata:'konumlar listesinde geçerli x/y/z yok.' };
      api.dugme('hazir',{o,yer:Object.keys(yer).length?yer:null,yerler:yerler.length?yerler:null,adet:yerler.length||1,ad:tur+' '+olcu+(yerler.length>1?' × '+yerler.length:''),not:String(g.not||'Uygulamanın hazır 3B makine elemanı kütüphanesinden eklenecek.')},kimlik);
      return {durum:'Hazır eleman onay kartı gösterildi'+(yerler.length>1?' ('+yerler.length+' konum, tek kart)':'')+'. Kullanıcı Ekle düğmesine basmadan model değişmez.',parca:o,adet:yerler.length||1};
    },
    sase_analiz(g) {
      if (!izin()) return IZIN_YOK;
      if (typeof api.saseBilgisi !== 'function') return { hata: 'Şase geometri verisi bu ekranda kullanılamıyor.' };
      return api.saseBilgisi(g || {});
    },
    proje_ozeti() {
      if (!izin()) return IZIN_YOK;
      const P = api.proje(), parts = api.parcalar(), oz = api.ozet(), kut = api.kutular();
      const ekle = new Map(parts.map((q) => [q.id, q]));
      const liste = oz.slice(0, 150).map((o) => {
        const q = ekle.get(o.id) || {};
        const m = api.malzeme(q);
        return { no: parts.indexOf(q) + 1, ...o, malzeme: m ? m.name : undefined, gizli: q.hidden ? true : undefined, eleman: q.eleman ? q.eleman.ad : undefined, standart: q.std ? q.std.yazi : undefined, alt_parca: q.aux ? true : undefined };
      });
      const sel = api.secili();
      return {
        proje: P.ad, surum: P.surum, birim: P.birim, parca_sayisi: parts.length, gosterilen: liste.length,
        secili_parca: sel != null && ekle.has(sel) ? { id: sel, no: parts.indexOf(ekle.get(sel)) + 1, ad: api.parcaAdi(ekle.get(sel)) } : null,
        model_sinir_kutusu: api.modelKutusu(), parcalar: liste,
        aciklama: 'no = kullanıcının ekrandaki parça çipinde gördüğü sıra numarası ("5. Sac"); kullanıcıya parçayı hep "no. ad" diye an, iç kimliği (id) söyleme; id yalnız araç çağrılarında kullanılır. Ölçüler mm. Y yukarı, model y=0 zemininde. op "sub" oyuk / delik demek; sıradaki oyuk kendinden önceki parçaları keser. box: parçanın dünya sınır kutusu.',
        kutusu_olmayan: kut.size < parts.length ? parts.length - kut.size : 0,
      };
    },
    parca_bilgisi({ id }) {
      if (!izin()) return IZIN_YOK;
      const q = parcaBul(Number(id));
      if (!q) return { hata: 'Bu kimlikte parça yok: ' + id };
      const o = {};
      for (const [k, v] of Object.entries(q)) {
        if (k === 'mk' || k.startsWith('__')) continue;
        if (Array.isArray(v)) o[k] = v.length > 60 ? { adet: v.length, ilk: v.slice(0, 20) } : v;
        else if (v && typeof v === 'object') o[k] = JSON.parse(JSON.stringify(v, (kk, vv) => (Array.isArray(vv) && vv.length > 60 ? '[' + vv.length + ' öğe]' : vv)));
        else o[k] = typeof v === 'number' ? r2(v) : v;
      }
      const m = api.malzeme(q), b = api.kutular().get(q.id);
      return { id: q.id, ad: api.parcaAdi(q), alanlar: o, malzeme: m ? { ad: m.name, E_GPa: m.E, akma_MPa: m.sy, yogunluk: m.rho } : null, sinir_kutusu: b ? { min: b.min.map(r2), max: b.max.map(r2), boyut: b.max.map((v, i) => r2(v - b.min[i])) } : null };
    },
    montaj_kontrol() { if (!izin()) return IZIN_YOK; return api.montaj(); },
    agirlik_hesapla() { if (!izin()) return IZIN_YOK; return api.agirlik(); },
    async uretilebilirlik() { if (!izin()) return IZIN_YOK; return api.uretim(); },
    kalip_analizi(g) {
      if (!izin()) return IZIN_YOK;
      const eksen = ['+y', '-y', '+x', '-x', '+z', '-z'].includes(g.eksen) ? g.eksen : '+y';
      const minAci = Number.isFinite(+g.min_aci) ? Math.max(0, Math.min(15, +g.min_aci)) : 1;
      return api.kalip({ eksen, minAci, plastik: typeof g.plastik === 'string' ? g.plastik : 'abs' });
    },
    parca_dayanim({ id }) {
      if (!izin()) return IZIN_YOK;
      const sid = id != null ? Number(id) : api.secili();
      const q = parcaBul(sid);
      if (!q) return { hata: sid == null ? 'Seçili parça yok; parça kimliği ver.' : 'Bu kimlikte parça yok: ' + sid };
      return api.dayanim(q);
    },
    async yuk_testi(g) {
      if (!izin()) return IZIN_YOK;
      if (!api.yukTesti) return { hata: 'Yük testi bu ekranda kullanılamıyor' };
      return await api.yukTesti(g);
    },
    arac_ac(g, kimlik) {
      const sekme = typeof g.sekme === 'string' && g.sekme ? g.sekme : null, komut = typeof g.komut === 'string' && g.komut ? g.komut : null;
      if (sekme && !api.sekmeVar(sekme)) return { hata: 'Böyle bir sekme yok: ' + sekme + '. ekran_durumu sekmeler listesine bak.' };
      if (komut && !api.komutVar(komut)) return { hata: 'Böyle bir komut yok: ' + komut + '. komut_ara ile kimliği bul.' };
      if (!sekme && !komut) return { hata: 'sekme ya da komut gerekli' };
      api.dugme('ac', { sekme, komut, etiket: kisalt(String(g.etiket || 'Aç'), 60) }, kimlik);
      return { durum: 'düğme gösterildi; kullanıcı dokunursa açılır' };
    },
    parca_goster(g, kimlik) {
      if (!izin()) return IZIN_YOK;
      const q = parcaBul(Number(g.id));
      if (!q) return { hata: 'Bu kimlikte parça yok: ' + g.id };
      api.dugme('goster', { id: q.id, etiket: kisalt(String(g.etiket || api.parcaAdi(q) + ' parçasını göster'), 60) }, kimlik);
      return { durum: 'düğme gösterildi' };
    },
    model_duzenleme_oner(g, kimlik) {
      if (!izin()) return IZIN_YOK;
      const ops = Array.isArray(g.ops) ? g.ops : [];
      if (!ops.length) return { hata: 'Geçerli işlem yok (sunucu temizleyicisi hepsini eledi: bilinmeyen parça kimliği ya da eksik ölçü). proje_ozeti ile kimlikleri kontrol edip yeniden öner.' };
      api.dugme('oneri', { notes: kisalt(String(g.notes || ''), 300), ops }, kimlik);
      return { durum: 'öneri kartı gösterildi', islem_sayisi: ops.length, not: 'Kullanıcı Uygula\'ya basmadıkça model değişmez. Uygulandı deme.' };
    },
  };

  return {
    adlar: Object.keys(A),
    async calistir(ad, girdi, kimlik) {
      const f = A[ad];
      if (!f) return { hata: 'Bilinmeyen araç: ' + ad };
      return await f(girdi && typeof girdi === 'object' ? girdi : {}, kimlik);
    },
  };
}

// Tekstil / ayakkabı sayfaları: yalnız rehber, ekran, proje özeti ve sekme kısayolu (proje değiştirilmez).
// api: { baglamIzni(), rehber(sorgu), ekran(), proje() → düz veri ya da null, sekmeler() → [{anahtar, ad}], dugme(tur, veri, kimlik) }
export function sayfaAraclari(api) {
  const izin = () => !!api.baglamIzni();
  const A = {
    rehber_ara({ sorgu }) {
      const q = String(sorgu || '').slice(0, 200).trim();
      if (!q) return { hata: 'sorgu boş' };
      const r = api.rehber(q);
      return { sorgu: q, sonuc: r, not: r.length ? 'Uygulamanın kendi rehberi. Adımları bu adlarla anlat.' : 'Rehberde bulunamadı; ekran_durumu ile ekrandaki düğmelere bak, orada da yoksa özelliğin olmadığını söyle.' };
    },
    ekran_durumu() { return api.ekran(); },
    proje_ozeti() {
      if (!izin()) return IZIN_YOK;
      const p = api.proje();
      if (!p) return { proje: null, not: 'Açık proje yok (kullanıcı proje listesinde ya da ana sayfada).' };
      return { proje: veriOzeti(p), not: 'Kayıtlı proje verisi; uzun listeler kısaltıldı. Alan adları uygulamanın iç adlarıdır, kullanıcıya ekrandaki adlarla anlat.' };
    },
    arac_ac(g, kimlik) {
      const k = typeof g.sekme === 'string' ? g.sekme : '';
      const s = api.sekmeler().find((x) => x.anahtar === k);
      if (!s) return { hata: 'Böyle bir sekme yok: ' + k + '. ekran_durumu\'ndaki gidilebilir_sekmeler listesine bak.' };
      api.dugme('ac', { sekme: k, etiket: kisalt(String(g.etiket || s.ad + ' sekmesini aç'), 60) }, kimlik);
      return { durum: 'düğme gösterildi; kullanıcı dokunursa açılır' };
    },
  };
  return {
    adlar: Object.keys(A),
    async calistir(ad, girdi, kimlik) {
      const f = A[ad];
      if (!f) return { hata: 'Bu araç bu bölümde yok: ' + ad };
      return await f(girdi && typeof girdi === 'object' ? girdi : {}, kimlik);
    },
  };
}

// Büyük bir proje nesnesini yapay zekâya gidecek boyuta indirir: derinlik, dizi uzunluğu, metin uzunluğu sınırlı;
// resim / veri adresleri (data:) ve uzun sayı dizileri atılır.
export function veriOzeti(v, derinlik = 0, butce = { n: 0 }) {
  if (++butce.n > 4000) return '…';
  if (v == null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  if (typeof v === 'string') return v.startsWith('data:') ? '[resim]' : v.length > 300 ? v.slice(0, 300) + '…' : v;
  if (typeof v !== 'object') return undefined;
  if (derinlik >= 6) return Array.isArray(v) ? '[' + v.length + ' öğe]' : '{…}';
  if (Array.isArray(v) || ArrayBuffer.isView(v)) {
    const a = Array.from(v);
    if (a.length > 12 && a.every((x) => typeof x === 'number')) return '[' + a.length + ' sayı]';
    const out = a.slice(0, 30).map((x) => veriOzeti(x, derinlik + 1, butce));
    if (a.length > 30) out.push('… +' + (a.length - 30) + ' öğe');
    return out;
  }
  const o = {};
  for (const [k, x] of Object.entries(v).slice(0, 60)) {
    if (k.startsWith('_') || typeof x === 'function') continue;
    const y = veriOzeti(x, derinlik + 1, butce);
    if (y !== undefined) o[k] = y;
  }
  return o;
}
