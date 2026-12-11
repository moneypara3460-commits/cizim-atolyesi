// AI Mühendis — saf yardımcılar (DOM yok, Node testleriyle sınanır):
// güvenli metin biçimlendirme, konuşmanın saklanması / isteğe çevrilmesi, araç döngüsü.

export const ENDPOINT = 'https://anqfdlahimxdjovecsyk.supabase.co/functions/v1/ai-muhendis';
export const EN_COK_TUR = 12;          // bir soruda en çok yapay zekâ çağrısı (araç turları)
export const SAKLA_MESAJ = 80;         // cihazda saklanan en çok mesaj
export const ISTEK_MESAJ = 60;         // sunucuya gönderilen en çok mesaj

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

// Yapay zekâ metni → güvenli HTML. Önce her şey kaçırılır; yalnız **kalın**, "### başlık", "- madde", "1. adım" biçimlenir.
export function bicimle(metin) {
  const satirlar = String(metin ?? '').replace(/\r/g, '').split('\n');
  const out = [];
  let liste = null;   // 'ul' | 'ol'
  const kapat = () => { if (liste) { out.push('</' + liste + '>'); liste = null; } };
  const satirIci = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
  for (const ham of satirlar) {
    const s = ham.trimEnd();
    let m;
    if ((m = /^\s*#{1,4}\s+(.*)$/.exec(s))) { kapat(); out.push('<div class="mh">' + satirIci(m[1]) + '</div>'); continue; }
    if ((m = /^\s*[-•*]\s+(.*)$/.exec(s))) { if (liste !== 'ul') { kapat(); out.push('<ul>'); liste = 'ul'; } out.push('<li>' + satirIci(m[1]) + '</li>'); continue; }
    if ((m = /^\s*(\d{1,2})[.)]\s+(.*)$/.exec(s))) { if (liste !== 'ol') { kapat(); out.push('<ol>'); liste = 'ol'; } out.push('<li>' + satirIci(m[2]) + '</li>'); continue; }
    kapat();
    out.push(s.trim() ? '<p>' + satirIci(s) + '</p>' : '');
  }
  kapat();
  return out.filter(Boolean).join('');
}

// Saklanacak konuşma: fotoğraf / PDF verisi atılır (yer tutucu kalır), en son SAKLA_MESAJ mesaj tutulur
const yerTutucu = (b) => (b.type === 'image' ? { type: 'text', text: '[Kullanıcı bir fotoğraf ekledi]' } : b.type === 'document' ? { type: 'text', text: '[Kullanıcı bir PDF ekledi' + (b.title ? ': ' + b.title : '') + ']' } : b);
export function saklanacak(konusma) {
  const k = konusma.slice(-SAKLA_MESAJ).map((m) => {
    // video kareleri tek yer tutucuya iner
    const c = []; let kare = 0;
    for (const b of m.content) { if (b.type === 'image' && m.meta && m.meta.video) { kare++; continue; } c.push(yerTutucu(b)); }
    if (kare && !c.some((b) => b.type === 'text' && /^\[Ek video/.test(b.text))) c.unshift({ type: 'text', text: '[Kullanıcı bir video ekledi]' });
    return { role: m.role, content: c, ...(m.meta ? { meta: m.meta } : {}) };
  });
  return baslangicDuzelt(k);
}
// konuşmanın başı kırpılınca araç sonucu / yapay zekâ mesajıyla başlamasın
function baslangicDuzelt(k) {
  let i = 0;
  while (i < k.length && (k[i].role !== 'user' || k[i].content.some((b) => b.type === 'tool_result') || !k[i].content.some((b) => b.type === 'text'))) i++;
  return k.slice(i);
}

// Sunucuya gidecek mesajlar: yalnız rol ve içerik, en son ISTEK_MESAJ mesaj. Fotoğraf / PDF / video kareleri en yeniden
// eskiye bütçe içinde kalır (sonraki sorularda da "bu resimdeki…" diye sorulabilsin); bütçeyi aşan eskiler yer tutucuya iner.
// Bütçe sunucu sınırlarının altındadır (sunucu fazlasını eskiden başlayarak değil sırayla atar; burada en yeni korunur).
export const EK_BUTCE = { resim: 20, belge: 3, bayt: 11_000_000 };
export function istekMesajlari(konusma, butce = EK_BUTCE) {
  const k = baslangicDuzelt(konusma.slice(-ISTEK_MESAJ).map((m) => ({ role: m.role, content: m.content.slice() })));
  let resim = 0, belge = 0, bayt = 0;
  for (let i = k.length - 1; i >= 0; i--) {
    const c = k[i].content;
    // bir mesajın ekleri birlikte kalır ya da birlikte düşer (video kareleri yarım gitmesin)
    const ekler = c.filter((b) => b.type === 'image' || b.type === 'document');
    if (!ekler.length) continue;
    const r = ekler.filter((b) => b.type === 'image').length, d = ekler.length - r, y = ekler.reduce((s, b) => s + ((b.source && b.source.data) || '').length, 0);
    if (resim + r <= butce.resim && belge + d <= butce.belge && bayt + y <= butce.bayt) { resim += r; belge += d; bayt += y; continue; }
    k[i].content = c.map((b) => (b.type === 'image' ? { type: 'text', text: '[Daha önce eklenen resim]' } : b.type === 'document' ? { type: 'text', text: '[Daha önce eklenen PDF' + (b.title ? ': ' + b.title : '') + ']' } : b));
  }
  return k;
}

// Araç sonucunu yapay zekâya gidecek kısa metne çevirir (çok büyükse kısaltır)
export function sonucMetni(sonuc, sinir = 30000) {
  let s;
  try { s = JSON.stringify(sonuc, (k, v) => (typeof v === 'number' ? (v !== 0 && Math.abs(v) < 0.01 ? Number(v.toPrecision(3)) : Math.round(v * 1000) / 1000) : v)); } catch (e) { s = JSON.stringify({ hata: 'sonuç okunamadı' }); }
  if (s.length > sinir) s = s.slice(0, sinir) + '…(kısaltıldı)';
  return s;
}

// Bir soru: sunucuya sor → araç istenirse cihazda çalıştır → sonucu ekleyip yeniden sor (en çok EN_COK_TUR).
// gonder(mesajlar) → { icerik, bitis }; aracCalistir(ad, girdi, kimlik) → sonuç nesnesi; olay(tur, veri) arayüzü günceller.
// Konuşma her adımda geçerli kalır: iptal ya da hata olursa yanıtsız araç çağrılarına "iptal" sonucu yazılır.
export async function soruCalistir(konusma, { gonder, aracCalistir, olay = () => {}, iptal = { var: false } }) {
  for (let tur = 0; tur < EN_COK_TUR; tur++) {
    if (iptal.var) return { durum: 'iptal' };
    const yanit = await gonder(istekMesajlari(konusma));
    if (iptal.var) return { durum: 'iptal' };
    const icerik = Array.isArray(yanit.icerik) ? yanit.icerik : [];
    // araç sonucundan sonra söyleyecek sözü kalmadıysa (ör. son araç "parçayı göster" düğmesiydi) yanıt boş gelir: soru bitti.
    // Konuşma geçerli kalsın diye görünmeyen kısa bir yanıt eklenir (yapay zekâya giden geçmişte roller sırayla kalır).
    if (!icerik.length) { konusma.push({ role: 'assistant', content: [{ type: 'text', text: '(Tamam.)' }], meta: { gizli: true } }); return { durum: 'bitti', bitis: yanit.bitis }; }
    konusma.push({ role: 'assistant', content: icerik });
    olay('yanit', icerik);
    const cagrilar = icerik.filter((b) => b.type === 'tool_use');
    if (!cagrilar.length) return { durum: 'bitti', bitis: yanit.bitis };
    const sonuclar = [];
    for (const c of cagrilar) {
      if (iptal.var) { sonuclar.push({ type: 'tool_result', tool_use_id: c.id, content: '{"hata":"kullanıcı durdurdu"}', is_error: true }); continue; }
      olay('arac', c);
      let s, hata = false;
      try { s = await aracCalistir(c.name, c.input || {}, c.id); } catch (e) { s = { hata: String((e && e.message) || e).slice(0, 300) }; hata = true; }
      if (s && s.hata) hata = true;
      sonuclar.push({ type: 'tool_result', tool_use_id: c.id, content: sonucMetni(s), ...(hata ? { is_error: true } : {}) });
      olay('arac-bitti', { cagri: c, sonuc: s });
    }
    konusma.push({ role: 'user', content: sonuclar });
    if (iptal.var) return { durum: 'iptal' };
  }
  return { durum: 'sinir' };
}

// İptal / hata sonrası: son mesaj yanıtsız araç çağrısı içeriyorsa kapat (konuşma bir sonraki soruda geçerli olsun)
export function konusmaKapat(konusma) {
  const son = konusma[konusma.length - 1];
  if (son && son.role === 'assistant') {
    const c = son.content.filter((b) => b.type === 'tool_use');
    if (c.length) konusma.push({ role: 'user', content: c.map((b) => ({ type: 'tool_result', tool_use_id: b.id, content: '{"hata":"yarıda kaldı"}', is_error: true })) });
  }
  // kullanıcının cevapsız kalan son sorusu: yapay zekâya "yanıt verilemedi" notu düş (roller sırayla kalsın)
  const s2 = konusma[konusma.length - 1];
  if (s2 && s2.role === 'user') konusma.push({ role: 'assistant', content: [{ type: 'text', text: '(Bu soru yanıtlanamadı.)' }], meta: { gizli: true } });
  return konusma;
}

// Öneri kartı için insan okunur değişiklik listesi; eski değerler güncel parçalardan
const ALAN = { w: 'genişlik', h: 'yükseklik', l: 'derinlik', d: 'çap', d2: 'üst çap', di: 'iç çap', x: 'X', y: 'Y', z: 'Z', r: 'yuvarlama', c: 'pah', rx: 'X açısı', ry: 'Y açısı', rz: 'Z açısı' };
const TUR = { box: 'kutu', cylinder: 'silindir', cone: 'koni', tube: 'boru', sphere: 'küre', sketch: 'kroki', revolve: 'döndürme', sweep: 'süpürme', gear: 'dişli' };
const sy = (v) => (Math.round(Number(v) * 100) / 100).toLocaleString('tr-TR');
export function oneriSatirlari(oneri, parcalar, adi) {
  const bul = (id) => parcalar.find((q) => q.id === id);
  return (oneri.ops || []).map((o) => {
    if (o.action === 'add') {
      const p = o.part || {}, olc = ['w', 'h', 'l', 'd', 'di'].filter((k) => p[k]).map((k) => ALAN[k] + ' ' + sy(p[k])).join(', ');
      return (p.op === 'sub' ? '➖ Oyuk / delik ekle: ' : '➕ Parça ekle: ') + (o.name || TUR[p.type] || p.type) + (olc ? ' (' + olc + ' mm)' : '');
    }
    const q = bul(o.id), ad = q ? adi(q) : '#' + o.id;
    if (!q) return '⚠ ' + ad + ' artık yok (bu işlem atlanır)';
    if (o.action === 'delete') return '🗑 Sil: ' + ad;
    if (o.action === 'move') return '↔ Taşı: ' + ad + ' (' + ['dx', 'dy', 'dz'].filter((k) => o[k]).map((k) => k.slice(1).toUpperCase() + ' ' + (o[k] > 0 ? '+' : '') + sy(o[k])).join(', ') + ' mm)';
    if (o.action === 'set') return '✎ ' + ad + ': ' + Object.entries(o.set || {}).map(([k, v]) => (ALAN[k] || k) + ' ' + (q[k] != null ? sy(q[k]) : '—') + ' → ' + sy(v)).join(', ');
    if (o.action === 'frame_move_node') return '↔ Şase düğümü #' + (o.node_id + 1) + ' konumu: ' + (o.x != null ? 'X ' + sy(o.x) + ' mm ' : '') + (o.y != null ? 'Y ' + sy(o.y) + ' mm' : '');
    if (o.action === 'frame_add_member') return '➕ Şase profili ekle: düğüm #' + (o.start_node + 1) + ' → #' + (o.end_node + 1);
    if (o.action === 'frame_delete_member') return '🗑 Şase kaynak çubuğu #' + (o.member_index + 1) + ' sil';
    return '? ' + o.action;
  });
}

// Parça listesinin parmak izi: öneri yapıldıktan sonra model değiştiyse uygulama durdurulur
export function modelIzi(parcalar) {
  let h = 2166136261;
  const s = JSON.stringify(parcalar.map((q) => [q.id, q.type, q.op, q.w, q.h, q.l, q.d, q.d2, q.di, q.x, q.y, q.z, q.rx, q.ry, q.rz, q.r, q.c, q.hidden ? 1 : 0, q.fr, q.pf, q.fd, q.fb, q.fj, q.dg, q.ck]));
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36) + ':' + parcalar.length;
}
