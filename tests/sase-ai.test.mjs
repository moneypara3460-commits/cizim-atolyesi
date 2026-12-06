import assert from 'node:assert/strict';
import { saseAIozeti } from '../muhendis/sase-ozet.js';
import { aracKatmani } from '../muhendis/araclar.js';
import { araclarFor, sistemFor } from '../supabase/functions/_shared/muhendis.ts';

const calc = {
  W: 1000, D: 600, H: 700,
  pr: { name: 'Kutu profil 40×40×2', kind: 'rect', w: 40, h: 40, t: 2 },
  members: [
    { a: [-480, 150, 280], b: [480, 150, 280], role: 'Yatay', L: 960, Lc: 960 },
    { a: [-480, 350, -280], b: [480, 350, -280], role: 'Yatay', L: 960, Lc: 960 },
    { a: [-480, 0, 280], b: [-480, 700, 280], role: 'Dikme', L: 700, Lc: 700 },
    { a: [480, 0, 280], b: [480, 0, -280], role: 'Derinlik bağlantısı', L: 560, Lc: 560 },
  ],
  uyarilar: [],
};
const r = saseAIozeti(calc);
assert.equal(r.gosterilen_uye_sayisi, 4);
assert.equal(r.dugum_sayisi, 8);
assert.equal(r.uyeler[0].ad, 'ön alt kuşak');
assert.equal(r.uyeler[1].ad, 'arka alt kuşak');
assert.equal(r.uyeler[0].merkez.y, 150);
assert.equal(r.uyeler[1].merkez.y, 350);
assert.equal(r.uyeler[0].yon, 'yatay-genişlik');
assert.equal(r.uyeler[3].yon, 'yatay-derinlik');
assert.deepEqual(r.uyeler[0].profil, { ad: 'Kutu profil 40×40×2', tur: 'rect', genislik_mm: 40, yukseklik_mm: 40, et_mm: 2 });
assert.deepEqual(r.dugumler.find((n) => n.nokta.x === -480 && n.nokta.y === 150).uye_ids, [1]);
assert.match(r.not, /modeli değiştirmez/);
assert.ok(saseAIozeti(null).hata);
const large = { ...calc, members: Array.from({ length: 100 }, (_, i) => ({ ...calc.members[0], a: [0, i, 0], b: [100, i, 0] })) };
assert.equal(saseAIozeti(large).toplam_uye_sayisi, 100);
assert.equal(saseAIozeti(large).gosterilen_uye_sayisi, 80);
assert.equal(saseAIozeti(large).kalan_uye_sayisi, 20);
assert.equal(saseAIozeti(large, { baslangic: 80, adet: 20 }).kalan_uye_sayisi, 0);

const api = { baglamIzni: () => true, saseBilgisi: () => r };
const tools = aracKatmani(api);
assert.ok(tools.adlar.includes('sase_analiz'));
assert.deepEqual(await tools.calistir('sase_analiz', {}), r);
const noPermission = aracKatmani({ baglamIzni: () => false, saseBilgisi: () => r });
assert.equal((await noPermission.calistir('sase_analiz', {})).izin, false);
const schema = araclarFor('makine').find((x) => x.name === 'sase_analiz');
assert.ok(schema && schema.input_schema.type === 'object');
assert.ok(!araclarFor('tekstil').some((x) => x.name === 'sase_analiz'));
assert.ok(!araclarFor('ayakkabi').some((x) => x.name === 'sase_analiz'));
const prompt = sistemFor('makine');
const intentTools = [
  ['alt profil diğer alt profile eşit değil', 'sase_analiz'],
  ['bu ayak kısa kalmış', 'sase_analiz'],
  ['masa sallanıyor', 'sase_analiz'],
  ['şunu ortala', 'sase_analiz'],
  ['delik kaymış', 'parca_bilgisi'],
  ['bu yamuk olmuş', 'sase_analiz'],
  ['üst kuşakları aynı yap', 'sase_analiz'],
  ['bu dayanır mı', 'parca_dayanim'],
  ['ayakları 50 uzat', 'sase_analiz'],
  ['bir çapraz koy', 'sase_analiz'],
];
for (const [phrase, tool] of intentTools) {
  assert.ok(prompt.toLocaleLowerCase('tr-TR').includes(phrase), 'sistem isteminde eksik test ifadesi: ' + phrase);
  const line = prompt.split('\\n').find((x) => x.includes(phrase));
  assert.ok(line && line.includes(tool), 'ifade için beklenen araç yönergesi eksik: ' + phrase + ' → ' + tool);
}
assert.match(prompt, /sase_analiz/);
console.log('Tüm AI şase özeti testleri geçti');
