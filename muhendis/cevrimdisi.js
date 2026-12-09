// İnternetsiz yardım: internet yokken ya da yapay zekâ kullanılamazken (kredi, günlük hak, ücretsiz sürüm, giriş yok)
// AI Mühendis paneli soruyu TELEFONDAKİ hesaplarla cevaplar: ağırlık, montaj / çakışma, üretilebilirlik + Usta gözü,
// dayanım bilgisi ve uygulamanın kendi rehberi. Hiçbir şey uydurulmaz: yalnız araçların gerçek sonucu yazılır.
// araclar: aracKatmani / sayfaAraclari nesnesi ({ adlar, calistir(ad, girdi) }).

const kucuk = (s) => String(s || '').toLocaleLowerCase('tr-TR');
const sayi = (v, b = 1) => (Number.isFinite(+v) ? (+v).toLocaleString('tr-TR', { maximumFractionDigits: b }) : '—');
const tek = (s, n = 220) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

// Sırası önemli: ilk eşleşen iki araç çalışır
export const NIYETLER = [
  { arac: 'agirlik_hesapla', re: /a[ğg][ıi]rl[ıi][ğgk]|ka[çc] kilo|ka[çc] kg (gel|çek|tut|olur)|tart[ıi]/ },
  { arac: 'parca_dayanim', re: /dayan|ta[şs][ıi]r m|mukavemet|gerilme|k[ıi]r[ıi]l[ıi]r m|e[ğg]il(ir|me)|sehim|burkul|akma/ },
  { arac: 'montaj_kontrol', re: /[çc]ak[ıi][şs]|montaj|tak[ıi]l[ıa]b|birbirine (gir|de[ğg])|i[çc] i[çc]e/ },
  { arac: 'uretilebilirlik', re: /[üu]retil|[üu]retim|usta g[öo]z|imal|yap[ıi]labilir|kontrol et|incele|hata var|sorun var|eksik var|yanl[ıi][şs] var|kaynak|b[üu]k[üu]m|torna|freze|kesim/ },
];

export function niyetler(metin, adlar) {
  const t = kucuk(metin), var_ = new Set(adlar || []);
  return NIYETLER.filter((n) => var_.has(n.arac) && n.re.test(t)).map((n) => n.arac).slice(0, 2);
}

const IZIN_KAPALI = 'Projeni görme izni kapalı. Panelin üstündeki **🚫 Projemi görmez** düğmesine dokunup açarsan bu kontrolü telefondaki hesaplarla yaparım.';
const ust = (s) => (s && s.izin === false ? IZIN_KAPALI : s && s.hata ? 'Bu kontrol yapılamadı: ' + tek(s.hata) : null);

export const BICIM = {
  agirlik_hesapla(s) {
    const u = ust(s); if (u) return '### Ağırlık\n' + u;
    const l = [`### Ağırlık`, `**Toplam: ${sayi(s.toplam_kg, 2)} kg**${s.tahmini ? ' (yaklaşık)' : ''} · hacim ${sayi(s.hacim_cm3)} cm³`];
    if ((s.malzemeye_gore || []).length > 1) l.push(...s.malzemeye_gore.slice(0, 6).map((m) => `- ${m.malzeme}: ${sayi(m.kg, 2)} kg`));
    const p = (s.parcalar || []).slice(0, 5);
    if (p.length > 1) { l.push('En ağır parçalar:'); l.push(...p.map((q) => `- ${q.ad}: ${sayi(q.kg, 2)} kg`)); }
    if (s.denge && s.denge.aciklama) l.push('Denge: ' + tek(s.denge.aciklama));
    for (const n of (s.notlar || []).slice(0, 2)) l.push('- ' + tek(n));
    return l.join('\n');
  },
  montaj_kontrol(s) {
    const u = ust(s); if (u) return '### Montaj ve çakışma\n' + u;
    const sor = s.sorunlar || [];
    const l = ['### Montaj ve çakışma'];
    if (!sor.length) l.push('Montaj motoru sorun bulmadı.');
    else { l.push(`**${sor.length} bulgu:**`); l.push(...sor.slice(0, 8).map((x) => `- **${x.onem}** · ${tek(x.baslik, 90)}${x.aciklama ? ': ' + tek(x.aciklama, 160) : ''}`)); }
    if (s.takilamayan) l.push(`Takılamayan parça: ${s.takilamayan}.`);
    if (s.cevap_bekleyen_soru) l.push(`${s.cevap_bekleyen_soru} bağlantı sorusu cevap bekliyor (Montaj planı sekmesi).`);
    return l.join('\n');
  },
  uretilebilirlik(s) {
    const u = ust(s); if (u) return '### Üretilebilirlik ve Usta gözü\n' + u;
    const b = s.bulgular || [];
    const l = ['### Üretilebilirlik ve Usta gözü'];
    if (!b.length) l.push('Kontrolde sorun bulunmadı.');
    else {
      const say = (o) => b.filter((x) => x.onem === o).length;
      l.push(`**${s.toplam || b.length} bulgu** (${[['kritik', say('kritik')], ['uyarı', say('uyarı')], ['öneri', say('öneri')]].filter(([, n]) => n).map(([a, n]) => n + ' ' + a).join(', ')})`);
      const sira = { kritik: 0, 'uyarı': 1, 'öneri': 2 };
      for (const x of b.slice().sort((a, c) => (sira[a.onem] ?? 3) - (sira[c.onem] ?? 3)).slice(0, 8)) {
        l.push(`- **${x.onem}** · ${tek(x.baslik, 90)}${x.aciklama ? ': ' + tek(x.aciklama, 160) : ''}${x.cozum ? ' → ' + tek(x.cozum, 120) : ''}`);
      }
      if (b.length > 8) l.push(`… ve ${b.length - 8} bulgu daha: Üretim sekmesinde hepsi, bölgesiyle birlikte görünür.`);
    }
    return l.join('\n');
  },
  parca_dayanim(s) {
    const u = ust(s); if (u) return '### Dayanım\n' + u;
    const m = s.malzeme || {};
    const l = ['### Dayanım', `**${tek(s.parca, 60)}** · ${m.ad || 'malzeme yok'}${m.akma_MPa ? ` · akma ${sayi(m.akma_MPa, 0)} MPa` : ''}${m.E_GPa ? ` · E ${sayi(m.E_GPa, 0)} GPa` : ''}`];
    if (s.sac) l.push(`Sac: kalınlık ${sayi(s.sac.kalinlik)} mm, iç büküm yarıçapı ${sayi(s.sac.ic_bukum_yaricapi)} mm (en küçük güvenli ${sayi(s.sac.en_kucuk_guvenli_yaricap)} mm).`);
    for (const w of (s.uyarilar || []).slice(0, 4)) l.push('- ' + tek(typeof w === 'string' ? w : w && (w.text || w.mesaj || JSON.stringify(w))));
    l.push('"Taşır mı" sorusu için yük, mesnet ve açıklık gerekir: **Dayanım** sekmesine yükü girersen gerilme ve sehim telefonda hesaplanır.');
    return l.join('\n');
  },
};

export function rehberMetni(s) {
  const r = (s && s.sonuc) || [];
  if (!r.length) return '';
  const [ilk, ...diger] = r;
  const l = ['### Rehberden', `**${ilk.baslik}**${ilk.ozet ? ': ' + tek(ilk.ozet) : ''}`];
  (ilk.adimlar || []).slice(0, 8).forEach((a, i) => l.push(`${i + 1}. ${tek(a, 200)}`));
  if (ilk.ipucu) l.push('İpucu: ' + tek(ilk.ipucu));
  if (diger.length) { l.push('İlgili konular:'); l.push(...diger.slice(0, 3).map((k) => `- **${k.baslik}**${k.ozet ? ': ' + tek(k.ozet, 120) : ''}`)); }
  return l.join('\n');
}

// Soruyu telefondaki araçlarla cevaplar. Dönüş: markdown metin (bicimle ile gösterilir).
export async function yerelCevap(metin, araclar) {
  const adlar = (araclar && araclar.adlar) || [];
  const parcalar = [];
  for (const ad of niyetler(metin, adlar)) {
    let s;
    try { s = await araclar.calistir(ad, {}); } catch (e) { s = { hata: (e && e.message) || String(e) }; }
    parcalar.push(BICIM[ad](s));
  }
  if (!parcalar.length && adlar.includes('rehber_ara') && String(metin || '').trim()) {
    let s = null;
    try { s = await araclar.calistir('rehber_ara', { sorgu: metin }); } catch (e) { s = null; }
    const t = rehberMetni(s);
    if (t) parcalar.push(t);
  }
  if (!parcalar.length) return 'Bu soruya telefondaki rehberde ve hesaplarda hazır bir cevap bulamadım. Soruyu farklı kelimelerle (ör. "ağırlık", "çakışma var mı", "üretilebilir mi", "sac açınımı nasıl") deneyebilirsin.';
  return parcalar.join('\n\n');
}

// Hatanın türü: yerel cevap verilir mi, neden (başlıkta yazılır), soru bekletilsin mi (internet gelince gider)
export function yerelNeden(e) {
  if (!e) return null;
  if (e.ag) return 'internet';
  if (e.giris) return 'giris';
  if (e.status === 403 && e.kod === 'ucretli') return 'ucretli';
  if (e.status === 429) return 'sinir';
  if ((e.status === 502 || e.status === 503) && /kullanılamıyor|dinlenmede|bakımda/.test(String(e.message || ''))) return 'kapali';
  return null;
}

export const NEDEN_BASLIK = {
  internet: '📴 İnternet yok: telefondaki hesaplarla cevap. Soru, internet gelince yapay zekâya kendiliğinden gider.',
  kapali: '🔧 Yapay zekâ şu an kullanılamıyor: telefondaki hesaplarla cevap.',
  ucretli: '🔒 AI Mühendis ücretli paketlerde ve deneme süresinde: telefondaki hesaplarla cevap.',
  sinir: '⏳ Bugünkü AI hakkın doldu: telefondaki hesaplarla cevap.',
  giris: '🔑 AI için giriş gerekiyor (Menü → Hesap): telefondaki hesaplarla cevap.',
};
