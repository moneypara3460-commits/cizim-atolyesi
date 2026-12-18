// Yeni arayüz kabuğu (yeni/shell.js): sözdizimi, sekme grupları ve bağlamsal şeridin hedefleri uygulamada var mı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

// yayın derlemesi testinde testler dist/ içinden koşar ve kod küçültülmüştür: kaynak metni depo kökünden okunur
const ust = new URL('../', import.meta.url), dist = /\/dist\/$/.test(ust.pathname);
const kok = dist && fs.existsSync(new URL('../yeni/shell.js', ust)) ? new URL('../', ust) : ust;
const oku = (f) => fs.readFileSync(new URL(f, kok), 'utf8');
const kabuk = oku('yeni/shell.js'), app = oku('app.js'), sayfa = oku('yeni/index.html');

test('yeni/shell.js ve yardim/ui.js sözdizimi geçerli (ES modül)', () => {
  for (const f of ['yeni/shell.js', 'yardim/ui.js', 'hand/ui.js']) {
    const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: oku(f), encoding: 'utf8' });
    assert.equal(r.status, 0, f + ': ' + r.stderr);
  }
});

test('her tasarım sekmesi tam bir gruba ait; gruplar yalnız tasarım sekmelerini içerir', () => {
  const tasarim = JSON.parse(kabuk.match(/tasarim: (\[[^\]]+\])/)[1].replace(/'/g, '"'));
  const gruplar = [...kabuk.matchAll(/\['(\w+)', '[^']+', \[([^\]]+)\]\]/g)].map((m) => m[2].match(/'(\w+)'/g).map((x) => x.slice(1, -1)));
  const hepsi = gruplar.flat();
  for (const k of tasarim) assert.equal(hepsi.filter((x) => x === k).length, 1, k + ' bir gruba ait olmalı');
  for (const k of hepsi) assert.ok(tasarim.includes(k), k + ' tasarım sekmesi değil');
});

test('bağlamsal şerit: düğme eylemleri uygulamada, sekmeler kabukta tanımlı', () => {
  const blok = kabuk.slice(kabuk.indexOf('const CTX = {'), kabuk.indexOf('const ctxEl'));
  const ogeler = [...blok.matchAll(/\['[^']+', '([at])', '([\w-]+)', '[\w-]+'\]/g)];
  assert.ok(ogeler.length > 20, 'şerit öğeleri okunamadı');
  const sekmeler = new Set([...kabuk.matchAll(/^\s+(\w+): '[^']+',?/gm)].map((m) => m[1]));
  for (const [, tur, v] of ogeler) {
    if (tur === 'a') assert.ok(app.includes(`act === '${v}'`), 'uygulamada eylem yok: ' + v);
    else assert.ok(kabuk.includes(`${v}: '`), 'sekme adı yok: ' + v);
  }
  assert.ok(sekmeler.size > 0);
});

test('yeni arayüz: Tümü ve ☰ menüdeki her eylem uygulamada var', () => {
  const acts = [...sayfa.matchAll(/data-act="([\w-]+)"/g)].map((m) => m[1]);
  const ekle = /act\.startsWith\('add-'\)/.test(app) || app.includes("'add-'");
  for (const a of new Set(acts)) assert.ok(app.includes(`act === '${a}'`) || (/^add-/.test(a) && ekle), 'uygulamada eylem yok: ' + a);
});
