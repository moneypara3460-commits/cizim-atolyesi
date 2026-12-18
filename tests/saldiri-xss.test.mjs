// Çalıştır: node tests/saldiri-xss.test.mjs
// Kontrollü saldırı senaryosu — XSS: yapay zekâ yanıtı (istem enjeksiyonuyla zararlı HTML üretebilir) sohbet balonunda
// biçimlendirilirken HTML'e dönüşmemeli. Tarayıcıda bütün sekmeler: tests/e2e/saldiri.mjs.
import assert from 'node:assert/strict';
import { bicimle } from '../muhendis/sohbet.js';

const YUKLER = [
  '<img src=x onerror=alert(1)>', '<svg onload=alert(1)>', '**<script>alert(1)</script>**', '`<iframe src=javascript:alert(1)>`',
  '- <a href="javascript:alert(1)">tıkla</a>', '1. "><img src=x onerror=alert(1)>', '<style>*{display:none}</style>',
];
let fail = 0;
for (const y of YUKLER) {
  try {
    const h = bicimle('Merhaba\n' + y + '\nson');
    assert.doesNotMatch(h, /<(img|svg|script|iframe|a|style)\b/i, 'etiket geçti');
    assert.doesNotMatch(h, /<[^>]*\son\w+\s*=/i, 'olay özniteliği bir etiketin içinde kaldı');
    assert.ok(/&lt;/.test(h), 'kaçış yapılmalı');
    console.log('ok    yapay zekâ yanıtı güvenli biçimlenir: ' + y.slice(0, 40));
  } catch (e) { fail++; console.log('FAIL  ' + y + '\n      ' + e.message); }
}
console.log(fail ? `${fail} başarısız` : `${YUKLER.length}/${YUKLER.length} geçti`);
if (fail) process.exitCode = 1;
