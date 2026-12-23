// Çeviri metinlerini kaynak koddan toplar (kod çalıştırılmaz, yalnız ayrıştırılır).
//   node tools/dil-topla.mjs                 → her bölüm için kaç metin var, kaçı İngilizce sözlükte yok
//   node tools/dil-topla.mjs --hepsi ana     → bölümdeki bütün metinler (JSON)
//   node tools/dil-topla.mjs --eksik ana     → "ana" bölümünde sözlükte olmayan metinler (JSON)
// Metin = kullanıcının gördüğü parça: HTML etiketleri arasındaki yazı ya da title / placeholder / aria-label.
// Değişken yerleri {0}, {1}… olur ("Kaydedildi: {0}"). Sözlük: dil/en*.js (anahtar: Türkçe metin).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = (ad) => { for (const b of [process.env.BUILD_TOOLS, path.join(KOK, '.build-tools/node_modules')].filter(Boolean)) { try { return createRequire(path.join(b, 'x.js'))(ad); } catch { /* sıradaki */ } } return createRequire(import.meta.url)(ad); };
import { motor } from '../dil/motor.js';
const acorn = req('acorn');

// 1. aşama: ana akış. Diğer bölümler sonraki aşamalarda eklenir.
export const BOLUMLER = {
  ana: ['index.html', 'acilis/acilis.js', 'mobil/sayfalar/giris.html', 'mobil/sayfalar/giris.js', 'yeni/index.html', 'yeni/shell.js', 'app.js', 'logic.js', 'examples.js', 'sketch.js', 'eleman-ui.js', 'delik.js', 'dis.js', 'stdparca.js', 'kanal.js', 'kayit-depo.js',
    'hesap/index.html', 'hesap/hesap.js', 'hesap/guard.js', 'hesap/billing.js', 'hesap/plans.js', 'hesap/session.js', 'hesap/access.js', 'hesap/yetki.js', 'yedek/ui.js', 'yedek/yedek.js', 'yedek/cekirdek.js', 'yedek/oto.js',
    'muhendis/ui.js', 'muhendis/ekler.js', 'muhendis/sohbet.js', 'muhendis/cevrimdisi.js', 'ai-hata.js', 'ai-onay.js', 'mobil/kopru.js', 'command-system/core.mjs', 'kb/ui.js', 'degisken.js', 'kisit.js',
    'cad2d.js', 'cad2d-geom.js', 'cad2d-keys.js', 'weight-ui.js', 'weight.js', 'elemanlar.js', 'photoimport.js', 'katalog/ui.js', 'katalog/tum.js', 'katalog/ara.js', 'katalog/hirdavat.js', 'katalog/eleman.js', 'katalog/profil.js', 'katalog/rulman.js', 'katalog/tesisat.js', 'katalog/pnomatik.js'],
  // 2. aşama, 1. paket: makinenin Analiz ve Üretim sekmeleri
  uretim: ['cam-ui.js', 'cam.js', 'cam5-ui.js', 'cam5.js', 'cam5-run.js', 'coll5.js', 'kin.js', 'post5.js', 'gcheck.js', 'guvenli5.js', 'lathe-ui.js', 'lathe.js', 'fem-ui.js', 'fem-run.js', 'fea.js', 'fea2.js', 'sim-ui.js',
    'kalip-ui.js', 'kalip.js', 'kalip-csg.js', 'mfg-ui.js', 'mfgcheck.js', 'ustagozu.js', 'weld-ui.js', 'welds.js', 'cost-ui.js', 'cost.js', 'assembly-ui.js', 'assembly.js', 'kitapcik.js', 'pokayoke.js', 'isemri.js', 'cutopt-ui.js', 'cutopt.js',
    'occt-ui.js', 'occt.js', 'occt-ops.js', 'dwg.js', 'sase-ui.js', 'sase.js', 'sac.js', 'sac-delik.js', 'abkant.js', 'boru.js', 'disli-hesap.js', 'disliler.js', 'mech.js', 'part2d.js', 'gozkontrol.js', 'ornek-paketleme.js', 'export3d.js', 'teknik.js'],
  // 2. aşama, 2. paket: mekatronik
  meka: ['meka/aktarim.js', 'meka/bakim-ui.js', 'meka/bakim.js', 'meka/calc.js', 'meka/ce.js', 'meka/cekmeyay.js', 'meka/cevrim-ui.js', 'meka/cevrim.js', 'meka/civata.js', 'meka/dfa-ui.js', 'meka/dfa.js', 'meka/disli.js', 'meka/dortcubuk.js', 'meka/elec-ui.js', 'meka/elec.js', 'meka/gecme.js', 'meka/guv-ui.js', 'meka/guv.js', 'meka/hareket-ui.js', 'meka/hareket.js', 'meka/iz-ui.js', 'meka/iz.js', 'meka/kam-ui.js', 'meka/kam.js', 'meka/kama.js', 'meka/kasnak.js', 'meka/kaynak.js', 'meka/konveyor.js', 'meka/krank.js', 'meka/malta.js', 'meka/mek-ui.js', 'meka/plc-ui.js', 'meka/plc.js', 'meka/pnodevre.js', 'meka/proje-rapor.js', 'meka/satinalma.js', 'meka/sim-ui.js', 'meka/sim.js', 'meka/teklif-ui.js', 'meka/teklif.js', 'meka/tolerans.js', 'meka/tree.js', 'meka/ui.js', 'meka/yay.js'],
  // 2. aşama, 3. paket: yardım merkezi ve kullanım kılavuzu
  yardim: ['yardim/konular.js', 'yardim/konular-makine.js', 'yardim/konular-meka.js', 'yardim/konular-tekstil.js', 'yardim/ui.js', 'yardim/sayfa.js', 'yardim/kilavuz-pdf.js', 'yardim/ara.js', 'kb/help.js', 'kb/keys.js', 'kilavuz/index.html', 'kilavuz/kilavuz.js'],
  // 2. aşama, 4. paket: Tekstil ve Moda
  tekstil: ['tekstil.html', 'tx/app.js', 'tx/curve.js', 'tx/download.js', 'tx/drawing.js', 'tx/export2d.js', 'tx/knit/chart-export.js', 'tx/knit/chart-ui.js', 'tx/knit/chart.js', 'tx/knit/machine.js', 'tx/knit/shape.js', 'tx/materials.js', 'tx/model.js', 'tx/pdf.js', 'tx/production-pdf.js', 'tx/production.js', 'tx/sim3d/drape.js', 'tx/sim3d/fit.js', 'tx/sim3d/view3d.js', 'tx/sketch-ui.js', 'tx/store.js', 'tx/woven/blocks.js', 'tx/woven/dxf-aama.js', 'tx/woven/grade.js', 'tx/woven/marker-ui.js', 'tx/woven/marker.js', 'tx/woven/pattern-export.js', 'tx/woven/pattern-ui.js', 'tx/woven/pattern.js'],
  // 2. aşama, 5. paket: ayakkabı
  ayakkabi: ['ayakkabi.html', 'ayk/ai.js', 'ayk/aiparts.js', 'ayk/app.js', 'ayk/auto.js', 'ayk/build.js', 'ayk/editor.js', 'ayk/export.js', 'ayk/geom.js', 'ayk/grade.js', 'ayk/last.js', 'ayk/last3d-worker.js', 'ayk/last3d.js', 'ayk/match.js', 'ayk/model.js', 'ayk/nest.js', 'ayk/sample.js', 'ayk/store.js'],
};
const ATTR = /\s(?:title|placeholder|aria-label|alt)="([^"]*)"/g;
const HARF = /\p{L}{2,}/u;
const duz = (s) => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const sirala = (s) => { let n = 0; const m = new Map(); return s.replace(/\{(\d+)\}/g, (_, k) => { if (!m.has(k)) m.set(k, n++); return '{' + m.get(k) + '}'; }); };
// baştaki / sondaki simge, sayı ve değişken çevrilmez: motor da aynı kabuğu soyar
export const KABUK = /^((?:[^\p{L}\p{N}{]|\p{N}+(?![\p{N}\p{L}])|\{\d+\}(?=[^\p{L}{]*$))*)([\s\S]*?)([^\p{L}}\p{N})%.!?…:]*)$/u;
function parcala(metin, ekle) {
  if (/<[a-z!/]/i.test(metin)) {
    let m; ATTR.lastIndex = 0; while ((m = ATTR.exec(metin))) ekle(duz(m[1]));
    for (const p of metin.replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').split(/<[^<>]*>/)) ekle(duz(p.replace(/^[^<]*"\s*>|<[a-z][^>]*$/i, '')));
  } else ekle(duz(metin));
}
function sablon(n, d) {   // ifade → "metin {0} metin"
  if (n.type === 'Literal') return typeof n.value === 'string' ? n.value : typeof n.value === 'number' ? String(n.value) : null;
  if (n.type === 'TemplateLiteral') { let s = ''; n.quasis.forEach((q, i) => { s += q.value.cooked; if (i < n.expressions.length) s += '{' + d.n++ + '}'; }); return s; }
  const sayi = (q) => q.type === 'Literal' && typeof q.value === 'number';
  const basit = (q) => !['TemplateLiteral', 'BinaryExpression'].includes(q.type) && !(q.type === 'Literal' && typeof q.value === 'string');
  if (n.type === 'BinaryExpression' && n.operator === '+' && ((sayi(n.right) && basit(n.left)) || (sayi(n.left) && basit(n.right)))) return null;   // i + 1: toplama, metin değil
  if (n.type === 'BinaryExpression' && n.operator === '+') { const a = sablon(n.left, d), b = sablon(n.right, d); if (a == null && b == null) return null; return (a ?? '{' + d.n++ + '}') + (b ?? '{' + d.n++ + '}'); }
  return null;
}
export function topla(dosya) {
  const kaynak = fs.readFileSync(path.join(KOK, dosya), 'utf8'), out = new Set();
  const ekle = (s) => { s = sirala(s); if (HARF.test(s.replace(/\{\d+\}/g, '')) && s.length < 1500) out.add(s); };
  if (dosya.endsWith('.html')) { parcala(kaynak, ekle); return [...out]; }
  const ast = acorn.parse(kaynak, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true });
  const gez = (n, ust) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach((x) => gez(x, ust)); return; }
    if (/^(Import|Export(All|Named)).*/.test(n.type || '') && n.source) return;
    if (['Literal', 'TemplateLiteral', 'BinaryExpression'].includes(n.type) && !(ust && ust.type === 'BinaryExpression' && ust.operator === '+' && n.type !== 'BinaryExpression') && !(ust && ust.type === 'BinaryExpression' && n.type === 'BinaryExpression' && n.operator === '+' && ust.operator === '+')) {
      const s = sablon(n, { n: 0 }); if (s != null) parcala(s, (x) => { if (metinMi(x, n)) ekle(x); });
    }
    for (const k of Object.keys(n)) if (k !== 'type' && k !== 'start' && k !== 'end' && !(k === 'key' && !n.computed)) gez(n[k], n.type ? n : ust);
  };
  gez(ast, null);
  return [...out];
}
// kod sabiti (sınıf adı, renk, seçici…) değil, okunacak metin mi
function metinMi(s) {
  if (/[çğıöşüÇĞİÖŞÜ]/.test(s) && !/^[#.\[]|^[\w-]+:[^ ]/.test(s)) return true;
  if (/[{};=]|:\/\/|^[#.\[/]|^--|url\(|px\b|rgba?\(|^\w+[-_/]\w+|^[a-z]+[A-Z]/.test(s.replace(/\{\d+\}/g, ''))) return false;
  return /^\P{L}*\p{Lu}[\p{L}\p{N}.,'’()/ +:·%°Ø×{}-]*$/u.test(s) && !/^[A-Z_\d ]{1,4}$/.test(s) || /^[\p{L}{} ,.'0-9]+ [\p{L}{} ,.'0-9]+$/u.test(s);
}
export const anahtar = (s) => { const m = KABUK.exec(s); return m ? m[2] : s; };
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const h = process.argv.indexOf('--hepsi'), i = Math.max(process.argv.indexOf('--eksik'), h), sec = i > 0 ? process.argv[i + 1] : null;
  const { default: EN } = await import(pathToFileURL(path.join(KOK, 'dil/en.js')).href).catch(() => ({ default: {} }));
  for (const [b, ds] of Object.entries(BOLUMLER)) {
    if (sec && b !== sec) continue;
    // Her metin çeviri motorundan geçirilir (değişken yerine örnek sayı): motor çeviremiyorsa ekranda Türkçe kalır
    const cevir = motor(EN), hepsi = new Map(); for (const f of ds) if (fs.existsSync(path.join(KOK, f))) for (const x of topla(f)) if (!hepsi.has(x)) hepsi.set(x, f);
    const eksik = [...hepsi].filter(([x]) => { const o = x.replace(/\{\d+\}/g, '7'); if (anahtar(x) in EN || x in EN) return false; const y = cevir(o); return y === o || /[ğışĞİŞçöüÇÖÜ]/.test(y.replace(/Çizim Atölyesi/g, '')); }).map(([x, f]) => [anahtar(x), f, x]);
    if (h > 0) console.log(JSON.stringify([...hepsi].map(([x, f]) => [anahtar(x), f, x])));   // başka bölümden çevrilmiş eş sesli sözcükleri gözden geçirmek için
    else if (sec) console.log(JSON.stringify(eksik)); else console.log(`${b}: ${hepsi.size} metin, ${eksik.length} eksik`);
  }
}
