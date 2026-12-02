// Fotoğraftan parça tanıma kartı: sunucunun "identity" yanıtını katalog bilgisiyle birleştirip gösterir (saf HTML üretimi).
// Standart parça (vida, somun, pul, rulman) için uygulamanın kütüphanesindeki ölçü bulunursa "kütüphaneden ekle" önerisi verir.
import { aileBul, KATEGORILER } from '../parca-katalog.js?v=20261202j';
import { VIDA_4762, SOMUN_4032, PUL_7089, RULMAN, BOYLAR } from '../stdparca.js?v=20261120b';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GUVEN = { high: 'yüksek', medium: 'orta', low: 'düşük' };
const n1 = (v) => String(Math.round(v * 10) / 10).replace('.', ',');

// kütüphane karşılığı: { tur, olcu, boy, yazi } | null
export function kutuphaneKarsiligi(k) {
  if (!k) return null;
  const a = aileBul(k.family);
  if (!a || !a.uret || a.uret === 'disli') return null;
  const p = k.params || {}, ad = (k.designation || '') + ' ' + (k.name || '');
  const metrik = () => {
    const m = /\bM\s?(\d{1,2})(?!\d)/i.exec(ad);
    const d = m ? +m[1] : p.d || p.M || p.dis || null;
    return d ? 'M' + Math.round(d) : null;
  };
  if (a.uret === 'rulman') {
    const m = /\b(6[023]\d{2})\b/.exec(ad);
    let olcu = m && RULMAN[m[1]] ? m[1] : null;
    if (!olcu && p.d && p.D) olcu = Object.keys(RULMAN).find((r) => { const [d, D, B] = RULMAN[r]; return Math.abs(d - p.d) < 0.6 && Math.abs(D - p.D) < 0.6 && (!p.B || Math.abs(B - p.B) < 0.6); }) || null;
    return olcu ? { tur: 'rulman', olcu, boy: 25, yazi: 'Rulman ' + olcu + ' (' + RULMAN[olcu].join(' × ') + ')' } : null;
  }
  const olcu = metrik();
  const tablo = { vida: VIDA_4762, somun: SOMUN_4032, pul: PUL_7089 }[a.uret];
  if (!olcu || !tablo || !tablo[olcu]) return null;
  if (a.uret === 'vida') {
    const lm = /[x×]\s?(\d{1,3})\b/i.exec(ad), l = lm ? +lm[1] : p.l || p.L || 25;
    const boy = BOYLAR.reduce((b, x) => (Math.abs(x - l) < Math.abs(b - l) ? x : b), BOYLAR[0]);
    return { tur: 'vida', olcu, boy, yazi: 'ISO 4762 ' + olcu + '×' + boy };
  }
  return { tur: a.uret, olcu, boy: 25, yazi: (a.uret === 'somun' ? 'ISO 4032 ' : 'ISO 7089 ') + olcu };
}

export function kimlikKarti(k) {
  if (!k) return '';
  const a = aileBul(k.family) || aileBul('diger');
  const params = Object.entries(k.params || {}).map(([key, v]) => esc(key) + ' ' + n1(v)).join(' · ');
  const alt = (k.alternatives || []).map((id) => aileBul(id)).filter(Boolean).map((x) => esc(x.ad)).join(', ');
  const kut = kutuphaneKarsiligi(k);
  return '<div class="card" id="mv-kimlik" style="border-color:#0369a1">' +
    `<b style="font-size:15px">🔎 ${esc(k.name || a.ad)}</b>` + (k.designation ? ` <span style="color:#7dd3fc">${esc(k.designation)}</span>` : '') +
    `<br><span class="muted">${esc(KATEGORILER[a.kat] || '')} · güven: ${GUVEN[k.confidence] || 'düşük'}</span>` +
    `<br>Standart: <b>${esc(k.standard || a.std)}</b>` +
    `<br>${esc(a.ne)}` +
    (params ? `<br>Tahmini ölçüler (mm): ${params}` : '') +
    (k.why ? `<br><span class="muted">Neden: ${esc(k.why)}</span>` : '') +
    `<br><span class="warn">Kesin tanımak için ölç: ${esc(a.olc)}</span>` +
    (k.buy ? '<br>🛒 Bu genelde <b>hazır satın alınan standart parça</b>dır; üretmek yerine standart adıyla sipariş et.' : '') +
    (alt ? `<br><span class="muted">Başka olasılıklar: ${alt}</span>` : '') +
    (kut ? `<br><button class="ok" data-a="std" style="margin-top:8px">📚 Kütüphaneden ekle: ${esc(kut.yazi)}</button>` : '') +
    '</div>';
}
