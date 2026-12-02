// Çalıştır: node tests/parca-katalog.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AILELER, KATEGORILER, aileBul } from '../parca-katalog.js';
// tools/ ve supabase/ derlenmiş pakete (dist/) girmez; orada eşitlik testi atlanır
const URETICI = new URL('../tools/parca-listesi.mjs', import.meta.url);
const kaynakAgac = fs.existsSync(URETICI);
const { uret } = kaynakAgac ? await import(URETICI.href) : {};
import { kutuphaneKarsiligi, kimlikKarti } from '../scan/parca-kimlik.js';

const tests = [];
const t = (name, fn) => tests.push([name, fn]);

t('Katalog: 100+ aile, kimlikler tekil ve ASCII, her ailenin kategorisi, adı, ölçülecekleri ve açıklaması var', () => {
  assert.ok(AILELER.length >= 100, AILELER.length + ' aile');
  const ids = AILELER.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const a of AILELER) {
    assert.match(a.id, /^[a-z0-9_]+$/, a.id);
    assert.ok(KATEGORILER[a.kat], a.id + ' kategori');
    assert.ok(a.ad && a.std && a.olc && a.ne, a.id + ' alanlar');
  }
  for (const k of Object.keys(KATEGORILER)) assert.ok(AILELER.some((a) => a.kat === k), k + ' boş');
  assert.ok(aileBul('diger'));
});
t('Sunucu listesi kataloğla aynı (node tools/parca-listesi.mjs çalıştırılmış)', () => {
  if (!kaynakAgac) return;
  const dosya = fs.readFileSync(new URL('../supabase/functions/_shared/parca-listesi.ts', import.meta.url), 'utf8');
  assert.equal(dosya, uret());
});
t('Kütüphane karşılığı: rulman numarası / ölçüleri, alyan vida M8×30, somun, pul; dişli ve bilinmeyen ölçü yok', () => {
  assert.deepEqual(kutuphaneKarsiligi({ family: 'rulman_sabit', designation: '6204-2RS', params: {} }).olcu, '6204');
  assert.equal(kutuphaneKarsiligi({ family: 'rulman_sabit', designation: '', params: { d: 25, D: 52, B: 15 } }).olcu, '6205');
  const v = kutuphaneKarsiligi({ family: 'civata_alyan', designation: 'ISO 4762 M8x30', params: {} });
  assert.deepEqual([v.tur, v.olcu, v.boy], ['vida', 'M8', 30]);
  assert.equal(kutuphaneKarsiligi({ family: 'civata_alyan', designation: '', params: { d: 10, l: 33 } }).boy, 35);
  assert.equal(kutuphaneKarsiligi({ family: 'somun_altigen', designation: 'M12', params: {} }).olcu, 'M12');
  assert.equal(kutuphaneKarsiligi({ family: 'pul_duz', designation: '', params: { d: 6 } }).olcu, 'M6');
  assert.equal(kutuphaneKarsiligi({ family: 'disli_duz', designation: 'm2 z30', params: {} }), null);
  assert.equal(kutuphaneKarsiligi({ family: 'rulman_sabit', designation: '6408', params: {} }), null);
  assert.equal(kutuphaneKarsiligi({ family: 'segman_dis', designation: 'DIN 471 25', params: {} }), null);
});
t('Kimlik kartı: HTML kaçışlı, katalog bilgisi ve ölçülecekler', () => {
  const h = kimlikKarti({ family: 'segman_dis', name: '<b>Dış segman</b>', designation: 'DIN 471 25x1,2', standard: '', confidence: 'medium', params: { d: 25 }, alternatives: ['segman_e'], why: 'açık halka, iki delik', buy: true });
  assert.ok(!h.includes('<b>Dış segman</b>') && h.includes('&lt;b&gt;'));
  assert.ok(/DIN 471/.test(h) && /mil çapı, kalınlık/.test(h) && /E-segman/.test(h) && /satın alınan/.test(h));
  assert.equal(kimlikKarti(null), '');
});

let fail = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', e.message); }
}
process.exit(fail ? 1 : 0);
