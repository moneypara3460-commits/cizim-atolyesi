// Kalıp tasarımı (plastik enjeksiyon) — "Kalıp" sekmesi arayüzü.
// api: { tris() → modelin dünya üçgenleri (Float32Array) | null, parcalar() → [{ op: 'add'|'sub', tris }] sırasıyla,
//        ciz(durum) 3B katmanı çizer, stl(tris, ad), render(), toast(m), name() }
import { analiz, izdusumAlani, kapamaKuvveti, hacim, sinirKutu, kalipBlogu, eksenCoz, PLASTIKLER, SINIF } from './kalip.js?v=20261204a';
import { kalipAyir } from './kalip-csg.js?v=20261204a';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sayi = (v, d = 1) => (Number.isFinite(v) ? v.toLocaleString('tr-TR', { maximumFractionDigits: d, minimumFractionDigits: 0 }) : '—');
const EKSENLER = [['+y', '↑ Yukarı (+Y)'], ['-y', '↓ Aşağı (−Y)'], ['+z', 'Öne (+Z)'], ['-z', 'Arkaya (−Z)'], ['+x', 'Sağa (+X)'], ['-x', 'Sola (−X)']];
export const RENK = { [SINIF.DISI]: 0x22c55e, [SINIF.ERKEK]: 0x3b82f6, [SINIF.YETERSIZ]: 0xeab308, [SINIF.TERS]: 0xef4444 };
const TERS_SINIR = 0.001;   // ters açı alanı toplamın binde birini aşarsa kalıp ayrılmaz

export function createKalipUI(api) {
  const S = { eksen: '+y', minAci: 1, plastik: 'abs', cekme: null, seviye: null, pay: null, renkli: true, yarilar: null, acik: true, calisiyor: false };
  let tris = null, A = null, anahtar = '', sure = 0, hata = '';

  const cekme = () => (Number.isFinite(S.cekme) ? S.cekme : PLASTIKLER[S.plastik].cekme[2]);
  function hesapla() {
    const T = api.tris();
    if (!T || !T.length) { tris = null; A = null; anahtar = ''; return null; }
    const k = [T.length, T[0], T[T.length - 1], S.eksen, S.minAci, S.seviye].join('|');
    if (T === tris && k === anahtar && A) return A;
    tris = T; anahtar = k; hata = '';
    const t0 = performance.now();
    try {
      A = analiz(T, { eksen: S.eksen, minAci: S.minAci, seviye: Number.isFinite(S.seviye) ? S.seviye : undefined });
      A.izdusum = izdusumAlani(T, S.eksen);
      A.hacim = Math.abs(hacim(T));
    } catch (e) { A = null; hata = e.message; }
    sure = performance.now() - t0;
    return A;
  }
  function blok() {
    if (!A) return null;
    const pay = Number.isFinite(S.pay) ? S.pay : varsayilanPay();
    return { ...kalipBlogu(A.kutu, S.eksen, A.seviye, pay), pay };
  }
  function varsayilanPay() {
    if (!A) return 20;
    const b = A.kutu, m = Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]);
    return Math.max(15, Math.round(m * 0.25 / 5) * 5);
  }
  const tersOrani = () => (A && A.alan.toplam > 0 ? A.alan.ters / A.alan.toplam : 0);
  function ciz() { api.ciz({ acik: S.acik, renkli: S.renkli, A, tris, eksen: S.eksen, blok: blok(), yarilar: S.yarilar }); }

  function html() {
    hesapla();
    let h = '<div class="lbl h">Kalıp tasarımı — plastik enjeksiyon</div>';
    if (hata) return h + note('⚠ Analiz yapılamadı: ' + esc(hata));
    if (!A) return h + note('Önce bir model olmalı (görünür katı parça yok). Kalıplanacak plastik parçayı çiz ya da aç.');
    const P = PLASTIKLER[S.plastik], top = A.alan.toplam || 1, yuz = (v) => '%' + sayi(v / top * 100, 1);
    const { k, sg } = eksenCoz(S.eksen);
    // durum
    const ters = A.alan.ters > 0 && tersOrani() > 1e-5, yet = A.alan.yetersiz > top * 1e-5;
    const durum = ters ? ['❌', 'Ters açı var: düz çekmeyle kalıptan çıkmaz', '#ef4444']
      : yet ? ['⚠', 'Çıkma açısı yetersiz yüzler var', '#eab308'] : ['✅', 'Düz çekmeyle kalıptan çıkar', '#22c55e'];
    h += card(`<div style="font-weight:800;font-size:16px;color:${durum[2]}">${durum[0]} ${durum[1]}</div>` +
      row('Dişi tarafa bakan yüzey (yeşil)', yuz(A.alan.disi)) + row('Erkek tarafa bakan yüzey (mavi)', yuz(A.alan.erkek)) +
      row('Çıkma açısı gereken (sarı, < ' + sayi(S.minAci, 2) + '°)', yuz(A.alan.yetersiz) + ' · ' + sayi(A.alan.yetersiz / 100, 1) + ' cm²') +
      row('Ters açı (kırmızı)', yuz(A.alan.ters) + ' · ' + sayi(A.alan.ters / 100, 2) + ' cm²') +
      row('En küçük çıkma açısı (eğik yüzlerde)', A.enKucukAci == null ? '—' : sayi(A.enKucukAci, 2) + '°'));
    if (ters) h += note('Kırmızı yüzler, kalıp hangi yöne açılırsa açılsın çelik tarafından tutulur (ör. yan delik, iç tırnak, çıkıntı altı). Çekme yönünü değiştir ya da modeli düzelt; düzeltilemiyorsa yan maça (kayar) / eğik itici gerekir.');
    if (yet) h += note('Sarı yüzler çekme yönüne paralel ya da çok dik: parça kalıba sürtünür, çizilir ya da çıkmaz. Yaygın kural: en az 1°; dokulu yüzeyde her 0,025 mm doku derinliği için +1°.');
    h += btn((S.renkli ? '◉' : '○') + ' Yüzleri renklendir', 'kl-renk', S.renkli);
    // girdiler
    h += '<div class="lbl h">Çekme (kalıp açılma) yönü — dişi kalıbın gittiği yön</div>';
    h += EKSENLER.map(([e, l]) => btn(l, 'kl-e' + e, S.eksen === e)).join('');
    h += `<label class="f"><span>En az çıkma açısı (°)</span><input type="number" step="0.25" min="0" max="15" data-kl="aci" value="${S.minAci}"></label>`;
    h += '<div class="lbl h">Ayırma düzlemi</div>';
    const ad = 'XYZ'[k];
    const taban = sg > 0 ? A.kutu.min[k] : A.kutu.max[k], tepe = sg > 0 ? A.kutu.max[k] : A.kutu.min[k];
    h += `<label class="f"><span>Konum (${ad}, mm)</span><input type="number" step="0.5" data-kl="seviye" value="${Math.round(A.seviye * 1000) / 1000}"></label>`;
    h += btn('Parça tabanı', 'kl-sv-taban', Math.abs(A.seviye - taban) < 1e-6) + btn('Ortası', 'kl-sv-orta', Math.abs(A.seviye - (taban + tepe) / 2) < 1e-6) + btn('Tepesi', 'kl-sv-tepe', Math.abs(A.seviye - tepe) < 1e-6);
    h += note('Ayırma düzlemi, iki kalıp yarısının buluştuğu yüzeydir; parçanın dışında düzdür. Parça içindeki girintiler (ör. bardağın içi) ait oldukları yarıya kendiliğinden geçer.');
    // malzeme
    h += '<div class="lbl h">Plastik ve çekme payı</div>';
    h += `<label class="f w2"><span>Plastik</span><select data-kl="plastik">${Object.entries(PLASTIKLER).map(([id, p]) => `<option value="${id}"${id === S.plastik ? ' selected' : ''}>${esc(p.ad)}</option>`).join('')}</select></label>`;
    h += `<label class="f"><span>Çekme payı (%)</span><input type="number" step="0.05" min="0" max="5" data-kl="cekme" value="${cekme()}"></label>`;
    h += note(esc(P.ad) + ' tipik doğrusal çekme: %' + sayi(P.cekme[0], 2) + ' – %' + sayi(P.cekme[1], 2) + '. Kalıp boşluğu bu oranda büyük açılır; parça soğuyunca ölçüsüne iner. Kesin değer malzeme üreticisinin veri sayfasından, et kalınlığına ve akış yönüne göre alınır.');
    // sayılar
    const K = kapamaKuvveti(A.izdusum, S.plastik), B = blok();
    const bs = B ? [0, 1, 2].map((j) => B.erkek.max[j] - B.erkek.min[j]) : null;
    const bh = B ? (B.disi.max[k] - B.disi.min[k]) + (B.erkek.max[k] - B.erkek.min[k]) : 0;
    const blokOlcu = B ? [0, 1, 2].map((j) => (j === k ? bh : bs[j])) : null;
    h += '<div class="lbl h">Baskı ve makine</div>';
    h += card(row('Parça hacmi', sayi(A.hacim / 1000, 2) + ' cm³') + row('Parça ağırlığı (' + esc(P.ad.split(' ')[0]) + ', ' + sayi(P.yog, 2) + ' g/cm³)', sayi(A.hacim / 1000 * P.yog, 1) + ' g') +
      row('İzdüşüm alanı (çekme yönünde)', sayi(A.izdusum / 100, 1) + ' cm²') +
      row('Kapama kuvveti (kaba tahmin)', sayi(K.min, 1) + ' – ' + sayi(K.max, 1) + ' ton') +
      (blokOlcu ? row('Kalıp bloğu (pay ' + sayi(B.pay, 0) + ' mm)', blokOlcu.map((v) => sayi(v, 0)).join(' × ') + ' mm') +
        row('Blok çeliği (7,85 g/cm³, boşluk düşülmeden)', sayi(blokOlcu[0] * blokOlcu[1] * blokOlcu[2] / 1000 * 7.85 / 1000, 1) + ' kg') : ''));
    h += note('Kapama kuvveti kaba kuraldır (izdüşüm alanı × malzemeye göre ton/inç²); yolluk ve dağıtıcı alanı eklenmedi, et kalınlığı ve akış yolu hesaba katılmadı. Makine seçiminde en az %10 pay bırak; ince cidarlı parçada gerçek ihtiyaç daha yüksek olabilir.');
    h += `<label class="f"><span>Blok payı (her yandan, mm)</span><input type="number" step="5" min="5" data-kl="pay" value="${B ? B.pay : ''}"></label>`;
    // kalıp yarıları
    h += '<div class="lbl h">Erkek ve dişi kalıp</div>';
    if (tersOrani() > TERS_SINIR) h += note('❌ Ters açı giderilmeden kalıp yarıları oluşturulmaz: sonuç gerçek kalıp gibi açılmaz.');
    else if (S.calisiyor) h += note('⏳ Kalıp yarıları hesaplanıyor…');
    else h += btn('🧱 Erkek ve dişi kalıbı oluştur', 'kl-ayir');
    if (S.yarilar) {
      const Y = S.yarilar;
      h += card(row('Erkek kalıp (maça) çeliği', sayi(Y.hacim.erkek / 1000, 1) + ' cm³ · ' + sayi(Y.hacim.erkek / 1e6 * 7.85, 2) + ' kg') +
        row('Dişi kalıp (boşluk) çeliği', sayi(Y.hacim.disi / 1000, 1) + ' cm³ · ' + sayi(Y.hacim.disi / 1e6 * 7.85, 2) + ' kg') +
        row('Boşluk (parça × ' + sayi(Y.olcek, 4) + ')', sayi(Y.hacim.parca / 1000, 2) + ' cm³') +
        row('Denetim: erkek + dişi + boşluk = blok', Y.tutarlilik < 1e-4 ? '✓ tutuyor' : '⚠ %' + sayi(Y.tutarlilik * 100, 2) + ' fark'));
      h += btn((S.acik ? '◉' : '○') + ' Kalıbı açık göster', 'kl-acik', S.acik) + btn('⬇ Erkek kalıp STL', 'kl-stl-erkek') + btn('⬇ Dişi kalıp STL', 'kl-stl-disi');
      h += note('Yolluk, dağıtıcı, giriş, soğutma kanalları, iticiler ve kalıp seti (plakalar, kılavuz pimleri) bu adımda eklenmez; yalnız şekillendiren yarılar çıkar. Boşluk, CSG sağlamlığı için parçadan ' + sayi(Y.sisirme, 3) + ' mm büyük oyulur (delik ve cep ölçülerinde en çok ' + sayi(3 * Y.sisirme, 3) + ' mm fark).');
    }
    h += note('Analiz ' + sayi(sure, 0) + ' ms · ' + A.n.toLocaleString('tr-TR') + ' üçgen. Ters açı her yüzde dört noktadan çekme yönüne gönderilen ışınla bulunur; çok küçük ayrıntılar kaçabilir.');
    setTimeout(ciz, 0);
    return h;
  }
  function ayir() {
    if (!A || !tris) return;
    const B = blok();
    const t0 = performance.now();
    try {
      S.yarilar = kalipAyir(tris, { eksen: S.eksen, seviye: A.seviye, pay: B.pay, cekme: cekme(), parcalar: api.parcalar ? api.parcalar() : null });
      api.toast('Kalıp yarıları hazır (' + sayi((performance.now() - t0) / 1000, 1) + ' sn)' + (S.yarilar.tutarlilik < 1e-4 ? '' : ' · denetim farkı var, sonucu kontrol et'));
    } catch (e) { S.yarilar = null; api.toast('⚠ Kalıp ayrılamadı: ' + e.message); }
    api.render();
  }
  function act(a) {
    if (a === 'kl-renk') { S.renkli = !S.renkli; api.render(); return true; }
    if (a === 'kl-acik') { S.acik = !S.acik; api.render(); return true; }
    if (a.startsWith('kl-e')) { S.eksen = a.slice(4); S.seviye = null; S.yarilar = null; api.render(); return true; }
    if (a.startsWith('kl-sv-') && A) {
      const { k, sg } = eksenCoz(S.eksen), lo = A.kutu.min[k], hi = A.kutu.max[k];
      const w = a.slice(6);
      S.seviye = w === 'orta' ? (lo + hi) / 2 : (w === 'taban') === (sg > 0) ? lo : hi;
      S.yarilar = null; api.render(); return true;
    }
    if (a === 'kl-ayir') {   // CSG birkaç saniye sürebilir: önce "hesaplanıyor" görünsün
      if (S.calisiyor) return true;
      S.calisiyor = true; api.render();
      setTimeout(() => { try { ayir(); } finally { S.calisiyor = false; api.render(); } }, 40);
      return true;
    }
    if (a === 'kl-stl-erkek' || a === 'kl-stl-disi') {
      if (!S.yarilar) return true;
      const erk = a === 'kl-stl-erkek';
      api.stl(erk ? S.yarilar.erkek : S.yarilar.disi, (api.name() || 'model') + (erk ? ' - erkek kalip' : ' - disi kalip'));
      return true;
    }
    return false;
  }
  function input(el) {
    const v = el.valueAsNumber, w = el.dataset.kl;
    if (w === 'plastik') { S.plastik = PLASTIKLER[el.value] ? el.value : 'abs'; S.cekme = null; }
    else if (w === 'aci') S.minAci = Number.isFinite(v) && v >= 0 ? Math.min(v, 45) : 1;
    else if (w === 'cekme') S.cekme = Number.isFinite(v) && v >= 0 && v <= 10 ? v : null;
    else if (w === 'seviye') S.seviye = Number.isFinite(v) ? v : null;
    else if (w === 'pay') S.pay = Number.isFinite(v) && v >= 1 ? v : null;
    else return;
    S.yarilar = null;
    api.render();
  }
  return {
    html, act, input,
    invalidate() { tris = null; A = null; anahtar = ''; S.yarilar = null; },
    gizle() { api.ciz(null); },
    get state() { return S; },
    get analiz() { return A; },
  };
}

const btn = (l, a, on) => `<button data-act="${a}"${on ? ' class="on"' : ''}>${l}</button>`;
const note = (s) => `<div class="lbl" style="flex:1 0 100%">${s}</div>`;
const card = (s) => `<div style="flex:1 0 100%;background:#0f172a;border:1px solid #334155;border-radius:10px;padding:10px 12px">${s}</div>`;
const row = (a, b) => `<div style="display:flex;justify-content:space-between;gap:10px;font-size:14px;padding:2px 0"><span style="color:#94a3b8">${a}</span><b>${b}</b></div>`;
