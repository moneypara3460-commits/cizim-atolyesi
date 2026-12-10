// Yapay zekâ veri aktarımı: KVKK aydınlatma + yurt dışına aktarım için AÇIK RIZA (KVKK m.9/6-a) + Google Play "belirgin açıklama".
// Bir yapay zekâ özelliği ilk kez kullanılırken, veri cihazdan çıkmadan ÖNCE gösterilir: ne gönderilir, kime (Anthropic,
// ABD), ne kadar saklanır ve aktarımın riskleri. Anthropic KVKK standart sözleşmesini imzalamadığı için aktarım kullanıcının
// açık rızasına dayanır: kutu işaretlenmeden gönderilemez. Rıza sunucuya (ai_riza: kimlik + metin sürümü + zaman) kaydedilir
// ve bu cihazda hatırlanır (SURUM değişirse metin yeniden gösterilir). Hesap sayfasından geri alınabilir; hesap silinince
// kayıt da silinir. Kullanıcı "Vazgeç" derse hiçbir şey gönderilmez.
export const ONAY_ANAHTARI = 'cizim:ai-onay';
export const TARIH_ANAHTARI = 'cizim:ai-onay-tarih';
export const SURUM = '2026-12-10';
export const IPTAL = 'Yapay zekâ isteği gönderilmedi (açık rıza verilmedi).';
export const RPC = '/rest/v1/rpc/ai_riza_kaydet';

const oku = () => { try { return localStorage.getItem(ONAY_ANAHTARI); } catch (e) { return null; } };
const yaz = () => { try { localStorage.setItem(ONAY_ANAHTARI, SURUM); localStorage.setItem(TARIH_ANAHTARI, new Date().toISOString()); } catch (e) { /* depolama yok: her seferinde sorulur */ } };
const sil = () => { try { localStorage.removeItem(ONAY_ANAHTARI); localStorage.removeItem(TARIH_ANAHTARI); } catch (e) { /* yok */ } };
export const onayliMi = () => oku() === SURUM;
export const onayTarihi = () => { try { return onayliMi() ? localStorage.getItem(TARIH_ANAHTARI) : null; } catch (e) { return null; } };

// Rızayı sunucuya yazar. Dönüş: 'tamam' | 'oturum-yok' (giriş yapılmamış: yapay zekâ zaten giriş ister) ; hata fırlatır (bağlantı / sunucu).
export async function rizaKaydet(durum) {
  const [{ SUPABASE_URL: U, SUPABASE_KEY: K }, { validSession }] = await Promise.all([import('./hesap/config.js'), import('./hesap/session.js')]);
  let s = null;
  try { s = await validSession(); } catch (e) { if (e && e.code === 'auth') return 'oturum-yok'; throw e; }
  if (!s) return 'oturum-yok';
  const r = await fetch(U + RPC, {
    method: 'POST',
    headers: { apikey: K, authorization: 'Bearer ' + s.access_token, 'content-type': 'application/json' },
    body: JSON.stringify({ p_surum: SURUM, p_durum: durum }),
  });
  if (r.status === 401) return 'oturum-yok';
  if (!r.ok) throw new Error('Sunucu hatası (' + r.status + ')');
  return 'tamam';
}

// Hesap sayfası: rızayı geri al. Bu cihazdaki kayıt hemen silinir; sunucuya "geri aldı" yazılmaya çalışılır.
// Dönüş: true (sunucuya da yazıldı) / false (yazılamadı: bağlantı yok ya da giriş yok).
export async function aiRizaGeriAl() {
  sil();
  try { return (await rizaKaydet('geri_aldi')) === 'tamam'; } catch (e) { return false; }
}

let bekleyen = null;   // aynı anda iki istek gelirse tek pencere açılır

// Dönüş: true (gönder) / false (gönderme). Tarayıcı dışında (Node testleri) pencere açılamaz: true döner.
export function aiOnay() {
  if (onayliMi()) return Promise.resolve(true);
  if (typeof document === 'undefined' || !document.body) return Promise.resolve(true);
  if (bekleyen) return bekleyen;
  bekleyen = new Promise((coz) => {
    const kap = document.createElement('div');
    kap.id = 'ai-onay';
    kap.setAttribute('role', 'dialog');
    kap.setAttribute('aria-modal', 'true');
    kap.setAttribute('aria-labelledby', 'ai-onay-b');
    kap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#000a;display:flex;align-items:flex-end;justify-content:center;font:14px system-ui';
    kap.innerHTML = `<div style="background:#0b1220;color:#fff;max-width:560px;width:100%;max-height:88vh;overflow:auto;border-radius:14px 14px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));line-height:1.5">
<div id="ai-onay-b" style="font-weight:700;font-size:16px;margin-bottom:8px">Yapay zekâ: yurt dışına veri aktarımı için açık rıza</div>
<p style="margin:0 0 8px">Bu özellik, isteğini işlemek için şunları <b>Anthropic PBC</b>'nin (Claude, ABD) yapay zekâ hizmetine gönderir:
yazdığın mesaj ya da not, seçtiğin fotoğraf / PDF / video kareleri ve gerekiyorsa açık çiziminin parça, ölçü ve malzeme bilgileri.
Adın, e-postan ve hesap kimliğin gönderilmez. Fotoğraf ve video karelerindeki konum ve cihaz bilgileri gönderilmeden önce silinir; PDF dosyaları ve eklediğin dosyaların adları olduğu gibi gönderilir.</p>
<ul style="margin:0 0 8px;padding-left:18px">
<li>Gönderim yalnız sen bir yapay zekâ özelliğini çalıştırdığında olur.</li>
<li>Sunucumuz bu içerikleri saklamaz. Hizmet sağlayıcı, kendi şartlarına göre sınırlı bir süre (kötüye kullanım denetimi için) tutabilir; model eğitiminde kullanılmaz.</li>
<li>Fotoğraflarda kişi, yüz, plaka ya da gizli belge; yazdıklarında ad, adres, telefon gibi kişisel bilgi olmamasına dikkat et.</li>
</ul>
<div style="background:#1e1b2e;border:1px solid #7c3aed66;border-radius:10px;padding:10px 12px;margin:0 0 10px">
<div style="font-weight:700;margin-bottom:4px">Yurt dışına aktarımın riskleri</div>
<ul style="margin:0;padding-left:18px">
<li>ABD için Türkiye'nin (Kişisel Verileri Koruma Kurulu) yeterlilik kararı yok.</li>
<li>Anthropic, KVKK standart sözleşmesini imzalamıyor; kendi veri işleme sözleşmesi Avrupa Birliği kurallarına göre hazırlanmış.</li>
<li>Bu yüzden aktarım yalnız senin açık rızana dayanır (KVKK m. 9/6-a). Verin ABD'de Türk hukukundaki korumalarla aynı düzeyde korunmayabilir; ABD makamlarının kendi yasalarına göre erişimi söz konusu olabilir.</li>
</ul></div>
<p style="margin:0 0 10px;font-size:13px;color:#cbd5e1">Rıza vermezsen yapay zekâ özellikleri çalışmaz; uygulamanın geri kalanı aynen çalışır. Rızanı istediğin zaman <b>Hesabım</b> sayfasından geri alabilirsin. Ayrıntı: <a href="https://moneypara3460-commits.github.io/cizim-atolyesi/tanitim/gizlilik.html" target="_blank" rel="noopener" style="color:#a5b4fc">Gizlilik politikası</a></p>
<label style="display:flex;gap:10px;align-items:flex-start;margin:0 0 12px;cursor:pointer"><input type="checkbox" data-a="riza" style="width:20px;height:20px;flex:none;margin:2px 0 0;accent-color:#7c3aed"><span>Yukarıdaki bilgileri ve riskleri okudum. Yapay zekâ isteklerim için verilerimin ABD'ye aktarılmasına <b>açık rıza veriyorum</b>.</span></label>
<div data-a="mesaj" role="alert" style="display:none;margin:0 0 10px;color:#fca5a5;font-size:13px"></div>
<div style="display:flex;gap:8px"><button type="button" data-a="hayir" style="flex:1;padding:11px;border:0;border-radius:8px;background:#1e293b;color:#fff;font:inherit;font-weight:600">Vazgeç</button>
<button type="button" data-a="evet" disabled style="flex:1;padding:11px;border:0;border-radius:8px;background:#7c3aed;color:#fff;font:inherit;font-weight:700;opacity:.45">Rıza veriyorum, gönder</button></div></div>`;
    const kutu = kap.querySelector('[data-a="riza"]'), evet = kap.querySelector('[data-a="evet"]'), mesaj = kap.querySelector('[data-a="mesaj"]');
    let mesgul = false;
    const dugme = () => { evet.disabled = !kutu.checked || mesgul; evet.style.opacity = evet.disabled ? '.45' : '1'; };
    const bitir = (sonuc) => { kap.remove(); bekleyen = null; coz(sonuc); };
    const kabul = async () => {
      if (!kutu.checked || mesgul) return;
      mesgul = true; dugme(); evet.textContent = 'Kaydediliyor…'; mesaj.style.display = 'none';
      try {
        const r = await rizaKaydet('verdi');
        if (r === 'tamam') yaz();   // giriş yoksa bu cihazda hatırlanmaz: girişten sonra yeniden sorulur ve sunucuya kaydedilir
        bitir(true);
      } catch (e) {
        mesgul = false; evet.textContent = 'Rıza veriyorum, gönder'; dugme();
        mesaj.textContent = 'Rızan kaydedilemedi (internet bağlantısını kontrol et). Kaydedilmeden yapay zekâya bir şey gönderilmez; tekrar dene.';
        mesaj.style.display = 'block';
      }
    };
    kutu.addEventListener('change', dugme);
    kap.addEventListener('click', (ev) => {
      const a = ev.target.closest && ev.target.closest('button[data-a]');
      if (a) { if (a.dataset.a === 'evet') kabul(); else if (!mesgul) bitir(false); }
      else if (ev.target === kap && !mesgul) bitir(false);
    });
    document.body.appendChild(kap);
    kutu.focus();
  });
  return bekleyen;
}

// Çağıran yerler için kısa yol: onay yoksa hata fırlatır (mevcut hata gösterimi kullanılır, istek gönderilmez).
export async function aiOnayZorunlu() {
  if (!(await aiOnay())) throw new Error(IPTAL);
}
