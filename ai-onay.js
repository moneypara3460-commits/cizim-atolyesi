// Yapay zekâ veri aktarımı bilgilendirmesi (KVKK aydınlatma + Google Play "belirgin açıklama").
// Bir yapay zekâ özelliği ilk kez kullanılırken, veri cihazdan çıkmadan ÖNCE bir kez gösterilir:
// ne gönderilir, kime (Anthropic, ABD), ne kadar saklanır. Kullanıcı "Vazgeç" derse hiçbir şey gönderilmez.
// Kabul bu cihazda hatırlanır (SURUM değişirse metin yeniden gösterilir). Hesap silinince kayıt da silinir (hesap/hesap.js).
export const ONAY_ANAHTARI = 'cizim:ai-onay';
export const SURUM = '2026-12-08';
export const IPTAL = 'Yapay zekâ isteği gönderilmedi (bilgilendirme onaylanmadı).';

const oku = () => { try { return localStorage.getItem(ONAY_ANAHTARI); } catch (e) { return null; } };
const yaz = () => { try { localStorage.setItem(ONAY_ANAHTARI, SURUM); } catch (e) { /* depolama yok: her seferinde sorulur */ } };
export const onayliMi = () => oku() === SURUM;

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
    kap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#000a;display:flex;align-items:flex-end;justify-content:center;font:14px system-ui';
    kap.innerHTML = `<div style="background:#0b1220;color:#fff;max-width:560px;width:100%;max-height:85vh;overflow:auto;border-radius:14px 14px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));line-height:1.5">
<div style="font-weight:700;font-size:16px;margin-bottom:8px">Yapay zekâya veri gönderilecek</div>
<p style="margin:0 0 8px">Bu özellik, isteğini işlemek için şunları <b>Anthropic PBC</b>'nin (Claude, ABD) yapay zekâ hizmetine gönderir:
yazdığın mesaj ya da not, seçtiğin fotoğraf / PDF / video kareleri ve gerekiyorsa açık çiziminin parça, ölçü ve malzeme bilgileri.</p>
<ul style="margin:0 0 8px;padding-left:18px">
<li>Gönderim yalnız sen bir yapay zekâ özelliğini çalıştırdığında olur.</li>
<li>Sunucumuz bu içerikleri saklamaz. Hizmet sağlayıcı, kendi şartlarına göre sınırlı bir süre (kötüye kullanım denetimi için) tutabilir; model eğitiminde kullanılmaz.</li>
<li>Veri yurt dışına (ABD) aktarılır.</li>
<li>Fotoğraflarda kişi, yüz, plaka ya da gizli belge olmamasına dikkat et.</li>
</ul>
<p style="margin:0 0 12px;color:#94a3b8;font-size:12px">Ayrıntı: <a href="https://moneypara3460-commits.github.io/cizim-atolyesi/tanitim/gizlilik.html" target="_blank" rel="noopener" style="color:#a5b4fc">Gizlilik politikası</a></p>
<div style="display:flex;gap:8px"><button type="button" data-a="hayir" style="flex:1;padding:11px;border:0;border-radius:8px;background:#1e293b;color:#fff;font:inherit;font-weight:600">Vazgeç</button>
<button type="button" data-a="evet" style="flex:1;padding:11px;border:0;border-radius:8px;background:#7c3aed;color:#fff;font:inherit;font-weight:700">Anladım, gönder</button></div></div>`;
    const bitir = (sonuc) => { if (sonuc) yaz(); kap.remove(); bekleyen = null; coz(sonuc); };
    kap.addEventListener('click', (ev) => {
      const a = ev.target.closest && ev.target.closest('[data-a]');
      if (a) bitir(a.dataset.a === 'evet');
      else if (ev.target === kap) bitir(false);
    });
    document.body.appendChild(kap);
    kap.querySelector('[data-a="evet"]').focus();
  });
  return bekleyen;
}

// Çağıran yerler için kısa yol: onay yoksa hata fırlatır (mevcut hata gösterimi kullanılır, istek gönderilmez).
export async function aiOnayZorunlu() {
  if (!(await aiOnay())) throw new Error(IPTAL);
}
