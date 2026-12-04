// AI Mühendis — cihazda çalışan araçlar. Yapay zekâ yalnız bu izin listesindeki araçları çağırabilir; her araç girdiyi
// kendisi doğrular, modeli DEĞİŞTİRMEZ (öneri aracı yalnız kart gösterir, değişikliği kullanıcı onaylayınca uygulama yapar).
// api (uygulamadan): {
//   baglamIzni() → bool, proje() → { ad, birim, surum }, parcalar() → parts, parcaAdi(p) → ad, malzeme(p) → { id, name, E, sy, rho? },
//   kutular() → Map(id → {min,max}), secili() → id|null, modelKutusu() → {min,max}|null, ozet() → modelOzeti listesi,
//   ekran() → { arayuz, sekme, sekmeAdi, ipucu, sekmeler, mesajlar, pencereler },
//   rehber(sorgu) → konular, komutlar(sorgu) → komutlar, sekmeVar(k), komutVar(id),
//   montaj(), agirlik(), uretim() (async), kalip(o), dayanim(p),
//   dugme(tur, veri, kimlik) arayüze düğme / kart ekler
// }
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
    proje_ozeti() {
      if (!izin()) return IZIN_YOK;
      const P = api.proje(), parts = api.parcalar(), oz = api.ozet(), kut = api.kutular();
      const ekle = new Map(parts.map((q) => [q.id, q]));
      const liste = oz.slice(0, 150).map((o) => {
        const q = ekle.get(o.id) || {};
        const m = api.malzeme(q);
        return { ...o, malzeme: m ? m.name : undefined, gizli: q.hidden ? true : undefined, eleman: q.eleman ? q.eleman.ad : undefined, standart: q.std ? q.std.yazi : undefined, alt_parca: q.aux ? true : undefined };
      });
      const sel = api.secili();
      return {
        proje: P.ad, surum: P.surum, birim: P.birim, parca_sayisi: parts.length, gosterilen: liste.length,
        secili_parca: sel != null && ekle.has(sel) ? { id: sel, ad: api.parcaAdi(ekle.get(sel)) } : null,
        model_sinir_kutusu: api.modelKutusu(), parcalar: liste,
        aciklama: 'Ölçüler mm. Y yukarı, model y=0 zemininde. op "sub" oyuk / delik demek; sıradaki oyuk kendinden önceki parçaları keser. box: parçanın dünya sınır kutusu.',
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
