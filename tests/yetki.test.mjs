// Çalıştır: node tests/yetki.test.mjs
// Ücretsiz sürüm kuralları (hesap/yetki.js): indirme kararı, proje sınırı, ücretli sekmeler ve PDF işareti.
// PDF işareti uygulamanın üç PDF yazıcısının gerçek çıktısında denenir; sonuç qpdf --check ile doğrulanır,
// özgün içerik korunur, işaret her sayfada bulunur. Beklenmeyen yapıda dosya için null (dışa aktarma kapanır).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { indirmeKarari, projeIzni, pdfDamgala, UCRETSIZ_PROJE, UCRETLI_SEKMELER, OZELLIK_ADI } from '../hesap/yetki.js';
import { pdfDoc } from '../tx/pdf.js';
import { pdfFromJpegs } from '../cutopt.js';
import { jpegToPdf } from '../logic.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Kaynak metni okuyan denetimler yalnız kaynak ağaçta (derlenmiş kopyada dist/ kod küçültülmüş, tools/ yok)
const KAYNAK = fs.existsSync(path.join(ROOT, 'tools', 'build.mjs'));
const tests = [];
const t = (name, fn) => tests.push([name, fn]);
const JPEG = Uint8Array.from(Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAIAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDHooorhPqD/9k=', 'base64'));

const has = (bin) => { try { execFileSync('which', [bin], { stdio: 'ignore' }); return true; } catch (e) { return false; } };
const QPDF = has('qpdf'), PDFTOTEXT = has('pdftotext');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yetki-'));
function dosya(ad, b) { const f = path.join(tmp, ad); fs.writeFileSync(f, b); return f; }
function kontrol(b, ad) {
  const f = dosya(ad, b);
  if (QPDF) {
    let out = '';
    try { out = execFileSync('qpdf', ['--check', f], { encoding: 'utf8' }); } catch (e) { out = String(e.stdout || '') + String(e.stderr || ''); assert.fail('qpdf hata (' + ad + '): ' + out); }
    assert.match(out, /No syntax or stream encoding errors/, ad + ': ' + out);
  }
  return f;
}
const metin = (f) => execFileSync('pdftotext', ['-raw', f, '-'], { encoding: 'utf8' });
const sik = (m) => m.replace(/\s+/g, '');

function vektorPdf(sayfa = 2) {
  const d = pdfDoc();
  for (let i = 0; i < sayfa; i++) {
    const p = d.page(297, 210);
    p.lineWidth(0.3); p.rect(10, 10, 100, 50); p.text(20, 30, 12, 'Ölçü ' + (i + 1) + ' şase');
    if (i === 0) p.image({ jpeg: JPEG, w: 8, h: 8 }, 150, 20, 30, 30);
  }
  return d.build();
}

t('İndirme kararı: proje yedeği ve kılavuz serbest, PDF/PNG/JPG işaretli, CAD/CAM dosyaları paket ister', () => {
  for (const a of ['vida.tekstil.json', 'ayakkabi.ayakkabi.json', 'cizim-atolyesi-kullanim-kilavuzu.pdf']) assert.equal(indirmeKarari(a), 'serbest', a);
  for (const a of ['model-teknik-resim.pdf', 'X.PDF', 'model-teknik-resim.png', 'foto.jpg', 'a.jpeg']) assert.equal(indirmeKarari(a), 'damga', a);
  for (const a of ['model.step', 'model.stl', 'model.dxf', 'model.3mf', 'parca.nc', 'liste.csv', 'kalip.svg', 'hareket.webm', 'tablo.xml', '', null, 'json', 'a.json.exe'])
    assert.equal(indirmeKarari(a), 'kapali', String(a));
});

t('Proje sınırı: ücretsizde 3 yeni proje; var olan proje her zaman kaydedilir', () => {
  assert.equal(UCRETSIZ_PROJE, 3);
  assert.ok(projeIzni(0, true) && projeIzni(2, true));
  assert.ok(!projeIzni(3, true) && !projeIzni(10, true));
  assert.ok(projeIzni(3, false) && projeIzni(50, false), 'mevcut proje (sınırın üstünde olsa bile) üzerine kaydedilir');
});

t('Ücretli sekmeler yalnız ileri analizler; temel sekmeler ücretsiz kalır; her ücretli özelliğin adı var', () => {
  assert.deepEqual([...UCRETLI_SEKMELER].sort(), ['cam', 'fem', 'meka', 'sim']);
  for (const k of ['dims', 'str', 'calc', 'wgt', 'cost', 'mfg', 'sheet', 'view', 'part']) assert.ok(!UCRETLI_SEKMELER.includes(k), k);
  for (const k of [...UCRETLI_SEKMELER, 'ai', 'indir', 'proje']) assert.ok(OZELLIK_ADI[k], k);
  // sekme anahtarları uygulamadaki TABS ile aynı (kaynak ağaçta)
  if (!KAYNAK) return;
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const tabs = /const TABS = (\[[\s\S]*?\]\]);/.exec(app)[1];
  for (const k of UCRETLI_SEKMELER) assert.ok(tabs.includes(`['${k}',`), 'TABS içinde: ' + k);
});

t('PDF işareti (vektör yazıcı, 2 sayfa, resimli): geçerli PDF, özgün yazı korunur, her sayfada işaret', () => {
  const b = vektorPdf(2);
  const s = pdfDamgala(b);
  assert.ok(s instanceof Uint8Array && s.length > b.length);
  assert.deepEqual(s.subarray(0, b.length), b, 'özgün baytlar değişmedi (artımlı güncelleme)');
  const f = kontrol(s, 'vektor.pdf');
  if (PDFTOTEXT) {
    const m = metin(f);
    assert.equal((sik(m).match(/CizimAtolyesi-Ucretsizsurum/g) || []).length, 2, 'her sayfada çapraz yazı: ' + m);
    assert.equal((m.match(/ucretsiz surumuyle olusturuldu/g) || []).length, 2, 'her sayfada alt yazı');
    const ozgun = metin(kontrol(b, 'vektor-ozgun.pdf')).split('\n').map((l) => l.trim()).filter(Boolean);
    assert.ok(ozgun.some((l) => /Ölçü 1 şase/.test(l)) && ozgun.some((l) => /Ölçü 2 şase/.test(l)), 'özgün Türkçe yazı: ' + ozgun);
    for (const l of ozgun) assert.ok(m.includes(l), 'özgün satır korunur: ' + l);
  }
});

t('PDF işareti: kesim planı (çok sayfalı JPEG) ve teknik resim (JPEG) PDF\'lerinde de çalışır', () => {
  const a = pdfFromJpegs([{ jpeg: JPEG, w: 8, h: 8 }, { jpeg: JPEG, w: 8, h: 8 }, { jpeg: JPEG, w: 8, h: 8 }]);
  const sa = pdfDamgala(a);
  assert.ok(sa);
  const fa = kontrol(sa, 'kesim.pdf');
  const b = jpegToPdf(JPEG, 8, 8);
  const sb = pdfDamgala(b);
  assert.ok(sb);
  const fb = kontrol(sb, 'teknik.pdf');
  if (PDFTOTEXT) {
    assert.equal((metin(fa).match(/ucretsiz surumuyle olusturuldu/g) || []).length, 3);
    assert.equal((metin(fb).match(/ucretsiz surumuyle olusturuldu/g) || []).length, 1);
  }
});

t('PDF işareti: beklenmeyen yapı (bozuk, şifreli, daha önce güncellenmiş, xref akışlı) → null', () => {
  assert.equal(pdfDamgala(new Uint8Array([1, 2, 3])), null);
  assert.equal(pdfDamgala(new TextEncoder().encode('%PDF-1.4\nbozuk\n%%EOF\n')), null);
  const b = vektorPdf(1);
  const s = pdfDamgala(b);
  assert.equal(pdfDamgala(s), null, 'ikinci kez işaretlenmez (/Prev var)');
  const str = Buffer.from(b).toString('latin1');
  const sifreli = Buffer.from(str.replace('/Root ', '/Encrypt 99 0 R /Root '), 'latin1');
  assert.equal(pdfDamgala(sifreli), null);
  const xs = Buffer.from(str.replace(/startxref\n(\d+)/, (m, n) => 'startxref\n' + (+n + 1)), 'latin1');
  assert.equal(pdfDamgala(xs), null, 'xref yeri tutmuyor');
});

t('Kilit kapalıyken (PAYWALL=false) uygulama hiçbir özelliği kısıtlamaz: guard yetki nesnesini kurmaz', () => {
  if (!KAYNAK) return;   // derlenmiş kopyada metin küçültülmüş; kaynak ağaçta denetlenir
  const g = fs.readFileSync(path.join(ROOT, 'hesap/guard.js'), 'utf8');
  assert.match(g, /if \(PAYWALL && bolum\) kur\(\);/);
  assert.ok(!/window\.__cizimYetki\s*=/.test(g.split('if (PAYWALL && bolum) kur();')[0]), 'yetki nesnesi yalnız kilit açıkken kurulur');
});

t('Sunucu: bütün yapay zekâ fonksiyonları ücretli / deneme kapısından ve dolar bütçesinden geçer, maliyeti kaydeder', () => {
  const dir = path.join(ROOT, 'supabase/functions');
  const ai = fs.readdirSync(dir).filter((f) => fs.existsSync(path.join(dir, f, 'index.ts')) && /ANTHROPIC_API_KEY/.test(fs.readFileSync(path.join(dir, f, 'index.ts'), 'utf8')));
  assert.deepEqual(ai.sort(), ['ai-muhendis', 'ayk-model-oku', 'ayk-parca-cikar', 'foto-model', 'foto-model-multiview', 'model-duzenle']);
  for (const f of ai) {
    const s = fs.readFileSync(path.join(dir, f, 'index.ts'), 'utf8');
    const al = s.search(/rpc\(\s*'ai_take_user'/), api = s.indexOf('api.anthropic.com');
    if (f === 'ai-muhendis') {
      const hak = s.indexOf("rpc('ai_muhendis_hak'"), butce = s.indexOf("butceAyir(admin, uid, 'muhendis'");
      assert.ok(hak > 0 && hak < al && butce > al && butce < api, f + ': hak → sınır → bütçe (yer ayırma) → çağrı');
      assert.ok(s.lastIndexOf('aiSonrasi(admin, uid,') > api, f + ': maliyet kaydı çağrıdan sonra');
      continue;
    }
    const kapi = s.search(/aiKapisi\(admin, uid, '[a-z_]+'\)/), sonra = s.indexOf('aiSonrasi(admin, uid,');
    assert.ok(kapi > 0 && kapi < al, f + ': kapı ai_take_user\'dan önce (hak harcanmasın)');
    assert.ok(sonra > api, f + ': maliyet kaydı çağrıdan sonra');
    assert.match(s, /if \(kapi\.red\) return json\(kapi\.red\.status, kapi\.red\.body\);/, f);
    assert.match(s, /aiSonrasi\(admin, uid, '[a-z_]+', [^;]*, kapi\.id\);/, f + ': ayrılan bütçe satırı kapanır');
    assert.ok((s.match(/butceBirak\(admin, kapi\.id\)/g) || []).length >= 3, f + ': çağrı yapılmazsa ayrılan yer bırakılır');
  }
  const o = fs.readFileSync(path.join(dir, '_shared/ai-ortak.ts'), 'utf8');
  assert.match(o, /rpc\('ai_erisim'/); assert.match(o, /rpc\('ai_butce_ayir'/); assert.match(o, /rpc\('ai_butce_kontrol'/); assert.match(o, /kod: 'ucretli'/);
  const sql = fs.readFileSync(path.join(ROOT, 'supabase/migrations/20261209120000_ai_erisim.sql'), 'utf8');
  assert.match(sql, /revoke all on function public\.ai_erisim\(uuid\) from public, anon, authenticated/);
  assert.match(sql, /e := public\.ai_erisim\(p_uid\)/, 'AI Mühendis hakkı aynı kuralı kullanır');
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${tests.length - fail}/${tests.length} geçti${QPDF ? '' : ' (qpdf yok: PDF yapı kontrolü atlandı)'}`);
process.exit(fail ? 1 : 0);
