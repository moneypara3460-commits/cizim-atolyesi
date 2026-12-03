// Fotoğraftan model sonucu: kırık / eksik parça kartı ve kumpas ölçüsü formu (scan/olcu-oturt.js ile birlikte).

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tr = (v) => String(v).replace('.', ',');
const SIMETRI = { gear: 'dişli (diş bölümü)', rotational: 'dairesel tekrar', mirror: 'ayna simetrisi' };
const KAYNAK = { olculdu: '✅ ölçüldü', standart: '📐 standart', tahmin: '⚠️ tahmin' };

// repair: sunucunun temizlediği { damaged, damage, completed, symmetry, count, measure[] }
export function onarimKarti(r) {
  if (!r || (!r.damaged && !(r.measure && r.measure.length))) return '';
  let h = '<div class="card" id="mv-onarim" style="border-color:#f59e0b">';
  if (r.damaged) {
    h += '<b>🔧 Kırık / eksik parça tamamlandı</b>';
    if (r.damage) h += '<div style="margin-top:4px"><span class="muted">Hasar:</span> ' + esc(r.damage) + '</div>';
    if (r.completed) h += '<div><span class="muted">Tamamlanan:</span> ' + esc(r.completed) + '</div>';
    if (SIMETRI[r.symmetry]) h += '<div class="muted">Simetri: ' + esc(SIMETRI[r.symmetry]) + (r.count ? ' · ' + r.count + ' tekrar' : '') + '</div>';
  }
  if (r.measure && r.measure.length) {
    h += '<div style="margin-top:8px"><b>📏 Kesin ölçü için kumpasla ölç</b></div><div class="muted">Girdiğin ölçüler birebir uygulanır, ölçmediklerin onlara göre orantılanır; dişli standart modüle oturtulur. Hepsini ölçersen model %2 içinde olur.</div>';
    r.measure.forEach((m, i) => {
      const dis = m.field === 'teeth';
      h += '<div class="r" style="padding:4px 0;gap:6px"><label for="mv-olc-' + i + '" style="flex:1">' + esc(m.label) + '</label>' +
        '<input id="mv-olc-' + i + '" data-olc="' + i + '" type="text" inputmode="decimal" autocomplete="off" placeholder="≈ ' + esc(tr(m.est)) + '" style="width:96px">' +
        '<span class="muted" style="width:34px">' + (dis ? 'diş' : 'mm') + '</span></div>';
    });
    h += '<button data-a="oturt" style="width:100%;margin-top:6px">📏 Ölçülere oturt</button><div id="mv-olc-sonuc"></div>';
  }
  return h + '</div>';
}

// oturtma sonucu: her ölçünün kaynağı, dişliler, notlar
export function oturtmaHtml(o, ozet) {
  let h = '<div style="margin-top:8px;line-height:1.55">';
  h += ozet.tam ? '<b style="color:#4ade80">✓ Bütün kritik ölçüler kesin (ölçülen / standart)</b>' : '<b>' + ozet.kesin + ' ölçü kesin, ' + ozet.tahmin + ' ölçü tahmin</b>';
  for (const d of o.durum) {
    h += '<div>' + KAYNAK[d.kaynak] + ' · ' + esc(d.label) + ': <b>' + (d.deger == null ? '—' : esc(tr(d.deger)) + (d.alan === 'teeth' ? ' diş' : ' mm')) + '</b>' +
      (d.olculen != null && d.olculen !== d.deger ? ' <span class="muted">(ölçülen ' + esc(tr(d.olculen)) + ')</span>' : '') + '</div>';
  }
  for (const g of o.disliler) {
    h += g.m ? '<div>📐 Dişli: z ' + g.z + ', ' + (g.tur === 'inç' ? 'DP ' + esc(g.dp) + ' (m ' + esc(tr(g.m)) + ')' : 'modül ' + esc(tr(g.m))) + ', dış çap ' + esc(tr(g.da)) + ' mm</div>' +
      g.notlar.map((n) => '<div class="muted">' + esc(n) + '</div>').join('') : '<div class="warn">' + esc(g.not) + '</div>';
  }
  if (o.olcek !== 1) h += '<div class="muted">Model ×' + esc(tr(o.olcek)) + ' ölçeklendi.</div>';
  for (const n of o.notlar) h += '<div class="warn">' + esc(n) + '</div>';
  return h + '</div>';
}
