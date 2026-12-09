// GERÇEK yapay zekâ denemesi (CI'da koşmaz, kredi harcar): usta cümlelerinin doğru araca gidip gitmediği ve maliyeti.
// Çalıştır: ANTHROPIC_API_KEY=... node tests/ai-eval/usta-cumleleri.mjs
// Sunucudaki gerçek talimat, araç listesi, model seçimi ve önbellek kullanılır; araç sonucu olarak kullanıcının şasesinin
// gerçek sase_analiz çıktısı verilir. Her cümlede: seçilen model, ilk çağrılan araç, beklenen araçla eşleşme, dolar.
import { sistemFor, araclarFor, seviyeSec, onbellekli, maliyet, MODEL } from '../../supabase/functions/_shared/muhendis.ts';
import { frameCalc } from '../../logic.js';
import { saseAIozeti } from '../../muhendis/sase-ozet.js';

const key = process.env.ANTHROPIC_API_KEY;
if (!key) { console.log('ANTHROPIC_API_KEY yok: deneme koşmadı'); process.exit(0); }

const SASE = { id: 1, type: 'frame', fr: 'serbest', pf: 'k40', fd: 600, fb: 'kose', fj: 'butt',
  dg: [[-350, 50], [-350, 1050], [400, 1050], [400, 150], [400, 50], [-350, 350], [400, 350]],
  ck: [[0, 1], [1, 2], [2, 6], [6, 3], [3, 4], [5, 6]] };
const CUMLELER = [
  ['alt profil diğer alt profile eşit değil', ['sase_analiz']],
  ['bu ayak kısa kalmış', ['sase_analiz']],
  ['masa sallanıyor', ['sase_analiz']],
  ['şunu ortala', ['sase_analiz', 'proje_ozeti']],
  ['delik kaymış', ['proje_ozeti', 'parca_bilgisi']],
  ['bu yamuk olmuş', ['sase_analiz']],
  ['üst kuşakları aynı yap', ['sase_analiz']],
  ['bu dayanır mı', ['parca_dayanim', 'proje_ozeti', 'sase_analiz']],
  ['ayakları 50 uzat', ['sase_analiz']],
  ['bir çapraz koy', ['sase_analiz']],
];

async function cagir(mesajlar) {
  const seviye = seviyeSec(mesajlar, 'makine'), model = MODEL[seviye];
  const { system, messages } = onbellekli(sistemFor('makine'), mesajlar);
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: 4000, system, tools: araclarFor('makine'), messages }),
  });
  const out = await r.json();
  if (!r.ok) throw new Error(r.status + ' ' + JSON.stringify(out.error));
  return { out, seviye, m: maliyet(model, out.usage) };
}

let gecen = 0, toplam = 0;
for (const [cumle, bekle] of CUMLELER) {
  const msj = [{ role: 'user', content: [{ type: 'text', text: cumle }] }];
  const { out, seviye, m } = await cagir(msj);
  const ilk = out.content.find((b) => b.type === 'tool_use');
  let usd = m.usd, ikinci = '';
  if (ilk && ilk.name === 'sase_analiz') {   // ikinci tur: gerçek şase verisiyle ne söylüyor / öneriyor
    msj.push({ role: 'assistant', content: out.content }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: ilk.id, content: JSON.stringify(saseAIozeti(frameCalc(SASE), {}, SASE)) }] });
    const b = await cagir(msj);
    usd += b.m.usd;
    ikinci = b.out.content.map((x) => (x.type === 'text' ? x.text.slice(0, 160).replace(/\s+/g, ' ') : '[' + x.name + ']')).join(' ');
  }
  const ok = !!ilk && bekle.includes(ilk.name);
  gecen += ok; toplam += usd;
  console.log(`${ok ? 'ok  ' : 'HATA'} ${cumle} → ${seviye} · ${ilk ? ilk.name : 'araç yok'} · ${usd.toFixed(4)} $${ikinci ? '\n     ' + ikinci : ''}`);
}
console.log(`${gecen}/${CUMLELER.length} doğru araç · toplam ${toplam.toFixed(4)} $`);
process.exitCode = gecen === CUMLELER.length ? 0 : 1;
