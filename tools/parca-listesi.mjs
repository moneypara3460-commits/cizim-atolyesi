// Parça kataloğundan (parca-katalog.js) sunucu fonksiyonlarının kullandığı kısa listeyi üretir:
//   node tools/parca-listesi.mjs  →  supabase/functions/_shared/parca-listesi.ts
// Katalog değişince bu komut çalıştırılır; tests/parca-katalog.test.mjs iki dosyanın uyumunu denetler.
import fs from 'node:fs';
import { AILELER, istekListesi } from '../parca-katalog.js';

export function uret() {
  return '// OTOMATİK ÜRETİLİR: node tools/parca-listesi.mjs (kaynak: parca-katalog.js). Elle düzenleme.\n' +
    'export const PARCA_IDLER: string[] = ' + JSON.stringify(AILELER.map((a) => a.id)) + ';\n' +
    'export const PARCA_LISTESI = ' + JSON.stringify(istekListesi()) + ';\n';
}
if (import.meta.url === 'file://' + process.argv[1]) {
  fs.writeFileSync(new URL('../supabase/functions/_shared/parca-listesi.ts', import.meta.url), uret());
  console.log('yazıldı: supabase/functions/_shared/parca-listesi.ts');
}
