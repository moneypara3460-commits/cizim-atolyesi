// Ücretsiz sürüm kuralları (saf fonksiyonlar; testlerde Node'da çalışır). Uygulayan: hesap/guard.js.
// Yalnız PAYWALL açıkken ve bölümde ücretli paket ya da deneme süresi yokken geçerlidir.
// Ödeme yapmış ya da deneme süresindeki kimseden hiçbir özellik alınmaz; kayıtlı projeler hiçbir durumda silinmez.

export const UCRETSIZ_PROJE = 3;                            // ücretsizde en çok proje (var olanlar açılır, düzenlenir)
export const UCRETLI_SEKMELER = ['fem', 'cam', 'meka', 'sim'];   // FEA analizi, CNC, mekatronik, "Geleceğimi göster" simülasyonu

export const OZELLIK_ADI = {
  ai: 'AI Mühendis',
  indir: 'Dosya dışa aktarma (STEP, DXF, STL, G-kodu, CSV…)',
  proje: `${UCRETSIZ_PROJE}'ten fazla proje`,
  fem: 'Sonlu elemanlar analizi',
  cam: 'CNC takım yolu, simülasyon ve G-kodu',
  meka: 'Mekatronik hesapları',
  sim: 'Geleceğimi göster (dayanım simülasyonu)',
};

// Ücretsizde indirilecek dosyaya ne olur: 'serbest' (olduğu gibi), 'damga' (işaretli verilir), 'kapali' (paket gerekir).
// Proje yedekleri serbesttir: kullanıcının kendi verisi hiçbir zaman içeride kilitli kalmaz.
export function indirmeKarari(ad) {
  const a = String(ad || '').toLowerCase().trim();
  if (a === 'cizim-atolyesi-kullanim-kilavuzu.pdf') return 'serbest';
  if (/\.json$/.test(a)) return 'serbest';
  if (/\.pdf$/.test(a)) return 'damga';
  if (/\.(png|jpe?g)$/.test(a)) return 'damga';
  return 'kapali';
}

export const projeIzni = (adet, yeniMi) => !yeniMi || adet < UCRETSIZ_PROJE;

// ---------------------------------------------------------------------------------------------------------------------
// PDF işareti: uygulamanın kendi yazdığı (sıkıştırılmamış, klasik xref tablolu) PDF'lere artımlı güncelleme olarak her
// sayfaya yazı ekler; özgün nesnelere dokunulmaz. Dosya beklenen yapıda değilse null döner (çağıran dışa aktarmayı kapatır).
const lat = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return s; };
const bayt = (s) => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xff; return b; };

// "<<" ile başlayan dengeli sözlüğün bittiği yer (">>" sonrası); dizgi ve ad içindeki < > sayılmaz
function sozlukSonu(s, i) {
  let d = 0;
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    if (c === '(') { let p = 1; k++; for (; k < s.length && p; k++) { if (s[k] === '\\') k++; else if (s[k] === '(') p++; else if (s[k] === ')') p--; } k--; continue; }
    if (c === '<' && s[k + 1] === '<') { d++; k++; continue; }
    if (c === '>' && s[k + 1] === '>') { d--; k++; if (!d) return k + 1; continue; }
  }
  return -1;
}

function xrefOku(s) {
  const m = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(s);
  if (!m) return null;
  const at = +m[1];
  if (s.slice(at, at + 4) !== 'xref') return null;   // xref akışı (sıkıştırılmış) desteklenmez
  const tr = s.indexOf('trailer', at);
  if (tr < 0) return null;
  const off = {};
  const satir = s.slice(at + 4, tr).trim().split(/\r?\n|\r/);
  for (let i = 0; i < satir.length;) {
    const h = /^(\d+)\s+(\d+)$/.exec(satir[i].trim());
    if (!h) return null;
    const bas = +h[1], n = +h[2];
    for (let j = 0; j < n; j++) {
      const e = /^(\d{10}) (\d{5}) ([nf])/.exec(satir[i + 1 + j] || '');
      if (!e) return null;
      if (e[3] === 'n') off[bas + j] = +e[1];
    }
    i += n + 1;
  }
  const ts = s.indexOf('<<', tr), te = sozlukSonu(s, ts);
  if (ts < 0 || te < 0) return null;
  const trailer = s.slice(ts, te);
  if (/\/Prev\b|\/Encrypt\b/.test(trailer)) return null;   // daha önce güncellenmiş ya da şifreli dosya
  const size = +(/\/Size\s+(\d+)/.exec(trailer) || [])[1];
  const root = (/\/Root\s+(\d+\s+\d+\s+R)/.exec(trailer) || [])[1];
  const info = (/\/Info\s+(\d+\s+\d+\s+R)/.exec(trailer) || [])[1];
  if (!size || !root) return null;
  return { at, off, size, root, info };
}

function nesne(s, off, n) {
  const o = off[n];
  if (o == null) return null;
  const h = new RegExp('^' + n + '\\s+0\\s+obj\\s*').exec(s.slice(o, o + 40));
  if (!h) return null;
  const ds = o + h[0].length;
  if (s.slice(ds, ds + 2) !== '<<') return null;
  const de = sozlukSonu(s, ds);
  if (de < 0) return null;
  const sonra = s.slice(de, de + 30).trimStart();
  if (!sonra.startsWith('endobj')) return null;   // akışlı nesne (sayfa sözlüğü akış olamaz)
  return s.slice(ds, de);
}

// Sözlükteki /Ad değerinin (iç sözlük ya da dolaylı başvuru) yerini bulur
function deger(d, ad) {
  const m = new RegExp('/' + ad + '(?![A-Za-z0-9])\\s*').exec(d);
  if (!m) return null;
  const i = m.index + m[0].length;
  if (d.startsWith('<<', i)) { const e = sozlukSonu(d, i); return e < 0 ? null : { bas: m.index, i, e, sozluk: true }; }
  if (d[i] === '[') { const e = d.indexOf(']', i); return e < 0 ? null : { bas: m.index, i, e: e + 1, dizi: true }; }
  const r = /^(\d+)\s+(\d+)\s+R/.exec(d.slice(i));
  if (r) return { bas: m.index, i, e: i + r[0].length, ref: +r[1] };
  const v = /^[^/>\]]*/.exec(d.slice(i));
  return { bas: m.index, i, e: i + v[0].length, ham: v[0].trim() };
}

// Kaynak sözlüğüne yazı tipi ekler (iç /Font sözlüğüne girdi ya da yeni /Font). Olmazsa null.
function fontEkle(res, ad, ref) {
  const f = deger(res, 'Font');
  if (!f) return res.slice(0, 2) + ` /Font << /${ad} ${ref} 0 R >>` + res.slice(2);
  if (!f.sozluk) return null;   // dolaylı /Font: güvenli değil, kapat
  return res.slice(0, f.i + 2) + ` /${ad} ${ref} 0 R` + res.slice(f.i + 2);
}

const esc = (t) => String(t).replace(/[\\()]/g, (c) => '\\' + c).replace(/[^\x20-\x7e]/g, '');

export function pdfDamgala(girdi, yazi = 'Cizim Atolyesi - Ucretsiz surum') {
  try {
    const b = girdi instanceof Uint8Array ? girdi : new Uint8Array(girdi);
    const s = lat(b);
    if (!s.startsWith('%PDF-1.')) return null;
    const x = xrefOku(s);
    if (!x) return null;
    const sayfalar = [];
    for (const k of Object.keys(x.off)) {
      const d = nesne(s, x.off, +k);
      if (d && /\/Type\s*\/Page(?![s])/.test(d)) sayfalar.push([+k, d]);
    }
    if (!sayfalar.length) return null;
    let n = x.size;
    const yeni = [];   // [numara, metin]
    const font = n++, ac = n++;
    yeni.push([font, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>']);
    yeni.push([ac, '<< /Length 2 >>\nstream\nq\n\nendstream']);
    const FN = 'CAis';
    for (const [no, d0] of sayfalar) {
      let d = d0;
      const mb = /\/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/.exec(d);
      const [x0, y0, x1, y1] = mb ? mb.slice(1).map(Number) : [0, 0, 595.28, 841.89];
      const W = x1 - x0, H = y1 - y0;
      if (!(W > 10 && H > 10)) return null;
      // kaynaklar
      const r = deger(d, 'Resources');
      if (!r) d = d.slice(0, 2) + ` /Resources << /Font << /${FN} ${font} 0 R >> >>` + d.slice(2);
      else if (r.sozluk) { const yr = fontEkle(d.slice(r.i, r.e), FN, font); if (!yr) return null; d = d.slice(0, r.i) + yr + d.slice(r.e); }
      else if (r.ref != null) {
        const rd = nesne(s, x.off, r.ref);
        if (rd == null) return null;
        const yr = fontEkle(rd, FN, font);
        if (!yr) return null;
        const kop = n++;
        yeni.push([kop, yr]);
        d = d.slice(0, r.i) + `${kop} 0 R` + d.slice(r.e);
      } else return null;
      // içerik: q [özgün] Q + işaret
      const fs = Math.max(10, Math.min(60, Math.hypot(W, H) * 0.7 / (yazi.length * 0.6)));
      const w = yazi.length * fs * 0.6;
      const aci = Math.atan2(H, W), co = Math.cos(aci), si = Math.sin(aci), cx = x0 + W / 2, cy = y0 + H / 2;   // sayfa köşegeni boyunca
      const alt = 'Bu belge Cizim Atolyesi ucretsiz surumuyle olusturuldu.';
      const akis = `Q\nq 0.6 G 0.8 w 1 Tr BT /${FN} ${fs.toFixed(1)} Tf ${co.toFixed(4)} ${si.toFixed(4)} ${(-si).toFixed(4)} ${co.toFixed(4)} ${cx.toFixed(2)} ${cy.toFixed(2)} Tm ${(-w / 2).toFixed(2)} ${(-fs / 3).toFixed(2)} Td (${esc(yazi)}) Tj ET Q\n` +
        `q 0.35 g BT /${FN} 8 Tf ${(x0 + 18).toFixed(2)} ${(y0 + 8).toFixed(2)} Td (${esc(alt)}) Tj ET Q\n`;
      const ik = n++;
      yeni.push([ik, `<< /Length ${akis.length} >>\nstream\n${akis}\nendstream`]);
      const ct = deger(d, 'Contents');
      if (!ct) return null;
      let liste;
      if (ct.dizi) liste = d.slice(ct.i + 1, ct.e - 1).trim();
      else if (ct.ref != null) liste = `${ct.ref} 0 R`;
      else return null;
      d = d.slice(0, ct.i) + `[${ac} 0 R ${liste} ${ik} 0 R]` + d.slice(ct.e);
      yeni.push([no, d]);
    }
    // artımlı güncelleme
    let ek = '\n';
    const yer = [];
    let p = b.length + 1;
    for (const [no, t] of yeni) {
      const parca = `${no} 0 obj\n${t}\nendobj\n`;
      yer.push([no, p]); ek += parca; p += parca.length;
    }
    const xr = p;
    yer.sort((a, c) => a[0] - c[0]);
    ek += 'xref\n' + yer.map(([no, o]) => `${no} 1\n${String(o).padStart(10, '0')} 00000 n \n`).join('');
    ek += `trailer\n<< /Size ${n} /Root ${x.root}${x.info ? ' /Info ' + x.info : ''} /Prev ${x.at} >>\nstartxref\n${xr}\n%%EOF\n`;
    const e = bayt(ek), out = new Uint8Array(b.length + e.length);
    out.set(b, 0); out.set(e, b.length);
    return out;
  } catch (e) {
    return null;
  }
}
