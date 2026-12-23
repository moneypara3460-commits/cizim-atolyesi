// Mekatronik çıktılarının İngilizcesi: PDF rapor satırları, eksantrik G-kodu, PLC ST kodu, CSV, DXF, hareket anlatımı (node tests/meka-dil.test.mjs)
import assert from 'node:assert/strict';
import { motor } from '../dil/motor.js';
import en from '../dil/en.js';
import { gkodDil, stDil, csvDil, dxfDil, metinDil } from '../dil/cikti.js';
import { karsilastir } from './gkod-dil-yardim.mjs';
import { cozumle, plan, oner, hareketRapor, ORNEKLER, ORNEKLER_EN, ingilizceden } from '../meka/hareket.js';
import { kamSanitize, kamHesap, kamGcode, kamRapor, kamDXF, kamCSV, KAM_ORNEK, KAM_ORNEK2, KAM_ORNEK3, KAM_ORNEK4 } from '../meka/kam.js';
import { maltaSanitize, maltaHesap, maltaRapor, maltaDXF, MALTA_ORNEK } from '../meka/malta.js';
import { krankSanitize, krankHesap, krankRapor, KRANK_ORNEK } from '../meka/krank.js';
import { dortSanitize, dortHesap, dortRapor, DORT_ORNEK } from '../meka/dortcubuk.js';
import { plcOrnek, plcSanitize, stKod, plcopenXml, plcRapor } from '../meka/plc.js';
import { simRapor, simOrnek, simSanitize } from '../meka/sim.js';
import { guvRapor, guvOrnek, guvSanitize, riskCSV } from '../meka/guv.js';
import { disliHesap, disliRapor, DISLI_ORNEK } from '../meka/disli.js';
import { yayHesap, yayRapor, YAY_ORNEK } from '../meka/yay.js';
import { cyayHesap, cyayRapor, CYAY_ORNEK } from '../meka/cekmeyay.js';
import { kasnakHesap, kasnakRapor, KASNAK_ORNEK } from '../meka/kasnak.js';
import { kamaHesap, kamaRapor, KAMA_ORNEK } from '../meka/kama.js';
import { civataHesap, civataRapor, CIVATA_ORNEK } from '../meka/civata.js';
import { tolHesap, tolRapor, TOL_ORNEK } from '../meka/tolerans.js';
import { gecmeHesap, gecmeRapor, GECME_ORNEK } from '../meka/gecme.js';
import { kaynakHesap, kaynakRapor, KAYNAK_ORNEK } from '../meka/kaynak.js';
import { pnoHesap, pnoRapor, PNO_ORNEK } from '../meka/pnodevre.js';
import { konvHesap, konvRapor, KONV_ORNEK } from '../meka/konveyor.js';
import { cevrimHesap, cevrimRapor, CEVRIM_ORNEK } from '../meka/cevrim.js';
import { dfaHesap, dfaRapor, DFA_ORNEK } from '../meka/dfa.js';
import { teklifHesap, teklifRapor, TEKLIF_ORNEK } from '../meka/teklif.js';
import { elekSanitize, elekSystem, elekRapor, yukEkle, kabloCSV, kabloListesi, klemensCSV, klemensPlani } from '../meka/elec.js';
import { izEmpty, izRapor, matris, matrisCSV, revizyonDurum, gereksinimEkle, OLCUT } from '../meka/iz.js';
import { ceGiris, ceKontrol, ceSanitize, beyanTaslak, standartlar } from '../meka/ce.js';
import { bakimPlan, bakimRapor } from '../meka/bakim.js';
import * as CALC from '../meka/calc.js';
import { emptyProject } from '../meka/tree.js';
import { sayfala } from '../meka/proje-rapor.js';
import { pdfText } from '../meka/ui.js';
let n = 0; const t = (ad, f) => { f(); n++; console.log('ok   ' + ad); };
const cevir = motor(en, { nokta: true, tekil: true });
const ingilizce = (f) => { globalThis.__dil = { dil: 'en', cevir }; try { return f(); } finally { delete globalThis.__dil; } };
const TR = /[ğışĞİŞçöüÇÖÜ]|(?<![\p{L}_])(?:ve|ile|bir|yok|var|mil|mili|dk|sn|adet|tork|torku|kuvvet|kuvveti|kesit|boyu|oran|devir|devri|toplam|yatak|kol|yay|kama|makara|silindir|kablo|gerekli|evet|yol|strok|hareket|kaynak|motorun|ay|en|az|teker|biyel|Rapor|proje|tarih|kontrol edilmedi|enerji|makine|vida|tabla|devre|besleme|koruma|ana)(?![\p{L}_])/u, temiz = (s) => s.replace(/Ç[iİ][zZ][iİ][mM] Atölyesi|\(PLC\)/g, '').replace(/"[^"]*"/g, '');
const kams = [KAM_ORNEK, KAM_ORNEK2, KAM_ORNEK3, KAM_ORNEK4].map((o) => kamHesap(kamSanitize(o())));
const E0 = elekSanitize({}); yukEkle(E0, 'ac3', { ad: 'M', I: 3.5 }); yukEkle(E0, 'dc', { ad: 'Y', P: 20 }); yukEkle(E0, 'ac1', { ad: 'K', P: 400 }); const EL = elekSystem(E0);
const Z0 = izEmpty(); gereksinimEkle(Z0, { metin: 'X' });
const kart = { vida: CALC.screwAxis({}), kayis: CALC.beltAxis({}), kremayer: CALC.rackAxis({}), tabla: CALC.rotaryTable({}), reduktor: CALC.gearbox({}), rulman: CALC.bearingLife({}), pnomatik: CALC.pneumatic({}), mil: CALC.shaft({}), konsol: CALC.shaft({ durum: 'konsol' }), adim: CALC.screwAxis({ motorTip: 'step', Tv: 0.8, Ca: 12000, Ck: 9000 }) };
const iste = (f) => { try { return f(); } catch (e) { throw new Error(f + ': ' + e.message); } };
const raporlar = {
  disli: disliRapor(disliHesap(DISLI_ORNEK()), 'X'), yay: yayRapor(yayHesap(YAY_ORNEK()), 'X'), cyay: cyayRapor(cyayHesap(CYAY_ORNEK()), 'X'), kasnak: [...kasnakRapor(kasnakHesap(KASNAK_ORNEK()), 'X'), ...kasnakRapor(kasnakHesap({ ...KASNAK_ORNEK(), tip: 'triger', L: 0 }), 'X')],
  kama: kamaRapor(kamaHesap(KAMA_ORNEK()), 'X'), civata: civataRapor(civataHesap(CIVATA_ORNEK()), 'X'), tol: tolRapor(tolHesap(TOL_ORNEK()), 'X'), gecme: gecmeRapor(gecmeHesap(GECME_ORNEK()), 'X'), kaynak: kaynakRapor(kaynakHesap(KAYNAK_ORNEK()), 'X'),
  pno: pnoRapor(pnoHesap(PNO_ORNEK()), 'X'), konv: konvRapor(konvHesap(KONV_ORNEK()), 'X'), cevrim: cevrimRapor(cevrimHesap(CEVRIM_ORNEK()), 'X'), dfa: dfaRapor(dfaHesap(DFA_ORNEK()), 'X'), teklif: teklifRapor(teklifHesap(TEKLIF_ORNEK()), 'X'),
  elek: elekRapor(EL, 'X'), iz: iste(() => izRapor(Z0, matris(Z0, {}), revizyonDurum(Z0, {}), 'X')), kartlar: Object.values(kart).flatMap((r) => CALC.reportLines(r, 'X')),
  kam: kams.flatMap((r) => kamRapor(r, 'X')), malta: maltaRapor(maltaHesap(maltaSanitize(MALTA_ORNEK())), 'X'), krank: krankRapor(krankHesap(krankSanitize(KRANK_ORNEK())), 'X'),
  dort: dortRapor(dortHesap(dortSanitize(DORT_ORNEK())), 'X'), hareket: ORNEKLER_EN.flatMap((m) => hareketRapor(oner(cozumle(m)), m)),
  plc: plcRapor(plcSanitize(plcOrnek()), 'X'), sim: simRapor(simSanitize(simOrnek()), 'X'), guv: guvRapor(guvSanitize(guvOrnek()), 'X'),
};
t('PDF rapor satırları İngilizcede Türkçe kalmadan çıkar, Türkçede değişmez', () => {
  const kalan = [];
  for (const [k, L] of Object.entries(raporlar)) { assert.ok(L.length > 4, k); for (const s of L) { const c = ingilizce(() => pdfText(s)); if (TR.test(temiz(c))) kalan.push(k + ': ' + s + '  =>  ' + c); } }
  assert.deepEqual(kalan, []);
  assert.ok(pdfText('Krank torku · Σ').startsWith('Krank torku * toplam')); assert.equal(metinDil('Krank torku'), 'Krank torku');
});
t('eksantrik G-kodu: dört tipte yalnız açıklama değişir', () => {
  for (const r of kams) for (const o of r.konj ? [{}, { disk: 2 }] : [{}]) {
    const G = kamGcode(r, o); assert.ok(!G.hata, G.hata);
    karsilastir(G.kod, gkodDil(G.kod, 'en'), 'eksantrik'); assert.equal(gkodDil(G.kod, 'tr'), G.kod);
  }
});
t('PLC ST ve PLCopen: yalnız açıklamalar çevrilir, program aynı kalır', () => {
  const P = plcSanitize(plcOrnek());
  for (const kod of [stKod(P, 'X'), plcopenXml(P, 'X')]) {
    const c = ingilizce(() => stDil(kod)), sil = (s) => s.replace(/\(\*[\s\S]*?\*\)/g, '(**)');
    assert.equal(sil(c), sil(kod)); assert.notEqual(c, kod); assert.equal(stDil(kod), kod);
    for (const m of c.match(/\(\*[\s\S]*?\*\)/g)) assert.ok(!TR.test(temiz(m)), m);
  }
});
t('CSV ve DXF: satır, sütun, sayı ve katmanlar aynı', () => {
  for (const k of kams) assert.ok(!/derece|yanak|strok_|hiz|ivme|basinc|disk|acinim|kanal/.test(ingilizce(() => csvDil(kamCSV(k))).split('\n')[0]));
  for (const csv of [kamCSV(kams[0]), riskCSV(guvSanitize(guvOrnek()))]) {
    const c = ingilizce(() => csvDil(csv)); assert.equal(csvDil(csv), csv);
    const say = (s) => s.split('\n').map((l) => l.replace(/"(?:[^"]|"")*"/g, 'q').split(';').length).join(); assert.equal(say(c), say(csv)); assert.notEqual(c, csv);
    assert.ok(!TR.test(temiz(c.split('\n')[0])), c.split('\n')[0]);
  }
  for (const d of [kamDXF(kams[0], 'X'), kamDXF(kams.find((r) => r.konj), 'X'), maltaDXF(maltaHesap(maltaSanitize(MALTA_ORNEK())), 'X')]) {
    const a = d.split('\n'), b = dxfDil(d, 'en').split('\n'); assert.equal(a.length, b.length); const f = a.filter((x, i) => x !== b[i]); assert.ok(f.length >= 1 && f.length <= 2, f.join()); assert.equal(dxfDil(d, 'tr'), d);
  }
});
t('hareket anlatımı: İngilizce cümle Türkçesiyle aynı hesaba gider', () => {
  const oz = (s) => { const c = cozumle(s); return [c.tip, c.H, c.aci, c.n, c.tUst, c.tAlt, c.F, c.m, c.dikey, c.esnek]; };
  ORNEKLER.forEach((s, i) => { assert.deepEqual(oz(ORNEKLER_EN[i]), oz(s), ORNEKLER_EN[i]); assert.equal(ingilizceden(s), s, 'Türkçe cümle değişmez'); });
  assert.deepEqual(oz('push 2 inches, hold for 300 ms, return, wait 1 second, 12 strokes/min').slice(1, 6), [50.8, null, 12, 0.3, 1]);
  assert.deepEqual(oz('Rotate 60 deg, once every 3 seconds').slice(0, 4), ['doner', null, 60, 20]);
  assert.ok(!plan(cozumle(ORNEKLER_EN[0])).hata);
});
t('birleşik proje raporu: uzun satır bölünmeden önce çevrilir', () => {
  const B = Object.entries(raporlar).map(([ad, satirlar]) => ({ ad, grup: '', satirlar })), S = ingilizce(() => sayfala(B)), k = [];
  for (const s of S.sayfalar) for (const x of s.satirlar) { const c = ingilizce(() => pdfText(x)); if (TR.test(temiz(c)) && !/Tür|TL/.test(c)) k.push(c); }
  assert.deepEqual(k, []); assert.ok(sayfala(B).sayfalar.length > 5);
});
console.log(`meka-dil: ${n} test geçti`);
