// Çalıştır: node tests/vt-saldiri.test.mjs
// Kontrollü saldırı senaryoları — veritabanı (Supabase): yetkisiz kullanıcı verisi erişimi, abonelik manipülasyonu,
// SQL injection, yapay zekâ / istek bütçesi aşımı (aynı anda çok istek: yarış), bulut yedeği klasörleri.
// Geçici yerel PostgreSQL'de, Supabase'in varsayılan yetkileriyle (yeni tablo / fonksiyon istemciye AÇIK doğar) bütün
// migration'lar uygulanır; sonra saldırgan kullanıcı (B) ve oturumsuz ziyaretçi (anon) olarak denenir.
// Canlı veritabanına ve gerçek kullanıcı verisine dokunmaz. PostgreSQL kurulu değilse atlanır.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { vtKur } from './saldiri/vt-kur.mjs';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const ROOT = [path.resolve(BURASI, '..'), path.resolve(BURASI, '../..')].find((k) => fs.existsSync(path.join(k, 'supabase', 'migrations')));
const V = ROOT && vtKur(ROOT);
if (!V) { console.log('atlandı: PostgreSQL kurulu değil'); process.exit(0); }
const { q, kim, paralel } = V;

let n = 0;
const t = async (ad, f) => {
  try { await f(); n++; console.log('ok    ' + ad); }
  catch (e) { console.log('FAIL  ' + ad + '\n      ' + e.message); process.exitCode = 1; }
};
const bekle = (k, ne) => { if (!k) throw new Error(ne); };
const kul = (email, yas = '0') => q(`insert into auth.users (email, created_at) values ('${email}', now() - interval '${yas}') returning id`);

// kurban (A, abone, verisi dolu) ve saldırgan (B, deneme süresinde)
const A = kul('kurban@ornek.com', '30 days'), B = kul('saldirgan@ornek.com', '3 days');
q(`insert into public.subscriptions (user_id, purchase_token, product_id, plan, sections, state, expires_at) values
   ('${A}', 'gizli-jeton-A', 'cizim_atolye', 'atolye', array['makine','tekstil','ayakkabi'], 'SUBSCRIPTION_STATE_ACTIVE', now() + interval '20 days')`);
q(`insert into public.ai_usage (day, who, n) values (current_date, 'model:${A}', 3)`);
q(`insert into public.ai_maliyet (uid, tur, model, usd) values ('${A}', 'muhendis', 'm', 0.2)`);
q(`insert into public.ai_riza (uid, surum, durum) values ('${A}', '2026-12-10', 'verdi')`);
q(`insert into public.guvenlik_olaylari (tur, kim, detay) values ('ai_kisi_sinir', 'model:${A}', 'x')`);
q(`insert into storage.objects (bucket_id, name) values ('yedek', '${A}/son.gz'), ('yedek', '${A}/gun-1.gz')`);
const TABLOLAR = q(`select tablename from pg_tables where schemaname = 'public' order by 1`).split('\n').filter(Boolean);

await t('her public tablosunda satır düzeyi güvenlik (RLS) açık', () => {
  const kapali = q(`select string_agg(relname, ', ') from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
  bekle(!kapali, 'RLS kapalı tablolar: ' + kapali);
  bekle(TABLOLAR.length >= 12, 'tablo listesi: ' + TABLOLAR.join(','));
});

await t('yetkisiz okuma: oturumsuz ziyaretçi ve başka kullanıcı hiçbir tabloda kurbanın satırını göremez', () => {
  const sizan = [];
  for (const tb of TABLOLAR) {
    const kolon = q(`select column_name from information_schema.columns where table_schema = 'public' and table_name = '${tb}' and column_name in ('user_id', 'uid', 'id') and (column_name <> 'id' or '${tb}' = 'profiles') limit 1`);
    for (const [rol, uid] of [['anon', ''], ['authenticated', B]]) {
      const r = kim(rol, uid, `select count(*) from public.${tb}` + (kolon ? ` where ${kolon}::text <> '${uid || '-'}'` : ''));
      if (r.ok && r.out !== '0') sizan.push(`${rol}→${tb}: ${r.out} satır`);
    }
  }
  // izin verilen tek okuma: kişinin KENDİ profili ve aboneliği
  bekle(kim('authenticated', A, `select count(*) from public.subscriptions`).out === '1', 'kurban kendi aboneliğini görmeli');
  bekle(!sizan.length, sizan.join('; '));
});

await t('yetkisiz yazma: istemci rolleri hiçbir tabloya ekleme / değiştirme / silme / boşaltma yetkisi taşımaz', () => {
  const acik = q(`select string_agg(r.rol || ':' || t.tablename || ':' || p.yetki, ', ') from pg_tables t
    cross join (values ('anon'), ('authenticated')) r(rol) cross join (values ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE')) p(yetki)
    where t.schemaname = 'public' and has_table_privilege(r.rol, 'public.' || t.tablename, p.yetki)`);
  bekle(!acik, 'açık yazma yetkileri: ' + acik);
});

await t('abonelik manipülasyonu: saldırgan abonelik ekleyemez, başkasınınkini üstüne alamaz, deneme süresini uzatamaz', () => {
  const denemeler = [
    `insert into public.subscriptions (user_id, purchase_token, product_id, plan, sections, state, expires_at) values ('${B}', 'sahte', 'cizim_atolye', 'atolye', array['makine'], 'SUBSCRIPTION_STATE_ACTIVE', now() + interval '1 year')`,
    `update public.subscriptions set user_id = '${B}' where purchase_token = 'gizli-jeton-A'`,
    `update public.subscriptions set expires_at = now() + interval '10 years'`,
    `update public.profiles set trial_ends_at = now() + interval '10 years' where id = '${B}'`,
    `insert into public.deneme_uzatma (email_hash, bitis) values (encode(sha256(convert_to('saldirgan@ornek.com', 'UTF8')), 'hex'), now() + interval '1 year')`,
    `insert into public.ai_yonetici (uid) values ('${B}')`,
    `delete from public.ai_usage`, `delete from public.ai_maliyet`,
  ];
  for (const s of denemeler) { const r = kim('authenticated', B, s); bekle(!r.ok && /permission denied|row-level security/.test(r.hata), 'geçti: ' + s.slice(0, 70) + ' → ' + (r.hata || r.out)); }
  const erisim = JSON.parse(kim('authenticated', B, `select public.my_access()`).out);
  bekle(erisim.subscriptions.length === 0, 'saldırganın aboneliği olmamalı');
  bekle(q(`select public.ai_erisim('${B}')`) === 'deneme', 'saldırgan denemede kalmalı');
  bekle(q(`select user_id from public.subscriptions where purchase_token = 'gizli-jeton-A'`) === A, 'kurbanın aboneliği yerinde');
});

await t('fonksiyonlar: istemciye açık olanlar yalnız izin listesindekiler; ayrıcalıklı olanların hepsinde search_path sabit', () => {
  const IZIN = { authenticated: ['ai_riza_kaydet', 'my_access', 'promosyon_kullan', 'promosyon_normal'], anon: [] };
  for (const rol of Object.keys(IZIN)) {
    const acik = q(`select string_agg(distinct p.proname, ',' order by p.proname) from pg_proc p join pg_namespace s on s.oid = p.pronamespace
      where s.nspname = 'public' and has_function_privilege('${rol}', p.oid, 'EXECUTE')`).split(',').filter(Boolean);
    const fazla = acik.filter((f) => !IZIN[rol].includes(f));
    bekle(!fazla.length, rol + ' çağırabiliyor: ' + fazla.join(', '));
  }
  const yolsuz = q(`select string_agg(p.proname, ', ') from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`);
  bekle(!yolsuz, 'search_path sabitlenmemiş SECURITY DEFINER: ' + yolsuz);
});

await t('SQL injection: istemcinin çağırabildiği fonksiyonlara zararlı girdiler veri sızdırmaz / değiştirmez', () => {
  const once = q(`select (select count(*) from public.subscriptions) || '/' || (select count(*) from public.ai_riza) || '/' || (select count(*) from public.promosyon_kullanimlari)`);
  const YUK = ["' OR '1'='1", "x'); delete from public.subscriptions; --", "CZ-AAAA'||(select purchase_token from public.subscriptions limit 1)||'", '$$; drop table public.subscriptions; $$', '\\x00\\x27', "2026-12-10' or 1=1 --"];
  for (const y of YUK) {
    const s = y.replace(/'/g, "''");
    const p = kim('authenticated', B, `select public.promosyon_kullan('${s}')`);
    bekle(p.ok && /"ok": false/.test(p.out), 'promosyon_kullan: ' + (p.out || p.hata));
    const r = kim('authenticated', B, `select public.ai_riza_kaydet('${s}', 'verdi')`);
    bekle(!r.ok && /geçersiz sürüm/.test(r.hata), 'ai_riza_kaydet: ' + (r.out || r.hata));
    const d = kim('authenticated', B, `select public.ai_riza_kaydet('2026-12-10', '${s}')`);
    bekle(!d.ok && /geçersiz durum/.test(d.hata), 'ai_riza_kaydet durum: ' + (d.out || d.hata));
  }
  bekle(q(`select (select count(*) from public.subscriptions) || '/' || (select count(*) from public.ai_riza) || '/' || (select count(*) from public.promosyon_kullanimlari)`) === once, 'tablolar değişti');
  // migration'larda dinamik SQL (EXECUTE ile metin birleştirme) yok
  for (const f of fs.readdirSync(path.join(ROOT, 'supabase/migrations'))) {
    const s = fs.readFileSync(path.join(ROOT, 'supabase/migrations', f), 'utf8').replace(/--[^\n]*/g, '');
    bekle(!/\bexecute\s+(?!function|procedure|on\b)/i.test(s.replace(/(grant|revoke)\s+execute/gi, '')), 'dinamik SQL: ' + f);
  }
});

await t('promosyon kodu: tek kullanımlık kod iki kez / iki kişiyle / süresi bitince kullanılamaz; deneme sayısı sınırlı', () => {
  const B = kul('promo-saldirgan@ornek.com', '3 days');   // önceki senaryo B'nin günlük 5 deneme hakkını harcadı
  const [kod] = q(`select kod from public.promosyon_uret(1, 30, array['makine'], 1, now() + interval '5 days', 'saldiri-testi')`).split('\n');
  const [bitmis] = q(`select kod from public.promosyon_uret(1, 30, array['makine'], 5, now() - interval '1 day', 'bitmis')`).split('\n');
  const C = kul('ucuncu@ornek.com', '3 days');
  bekle(/"ok": true/.test(kim('authenticated', B, `select public.promosyon_kullan('${kod}')`).out), 'ilk kullanım');
  bekle(/"ok": false/.test(kim('authenticated', B, `select public.promosyon_kullan('${kod}')`).out), 'aynı kişi ikinci kez');
  bekle(/"ok": false/.test(kim('authenticated', C, `select public.promosyon_kullan('${kod}')`).out), 'tek kullanımlık kodu başkası');
  bekle(/"ok": false/.test(kim('authenticated', C, `select public.promosyon_kullan('${bitmis}')`).out), 'süresi bitmiş kod');
  const D = kul('kaba@ornek.com', '3 days');
  const sonuc = [1, 2, 3, 4, 5, 6, 7].map((i) => kim('authenticated', D, `select public.promosyon_kullan('CZ-YANL-ISKO-DXXX-${i}AAA')`).out);
  bekle(/Bugün çok fazla deneme/.test(sonuc[6]) && /Bugün çok fazla deneme/.test(sonuc[5]), 'kaba kuvvet sınırı: ' + sonuc.slice(4).join(' | '));
  bekle(kim('anon', '', `select public.promosyon_kullan('${kod}')`).ok === false, 'oturumsuz çağrı');
});

await t('bütçe aşımı (yarış): aynı anda 30 yapay zekâ isteği kişi sınırını (10) aşamaz', async () => {
  const r = await paralel(Array.from({ length: 30 }, () => `select public.ai_take_user('${B}', 'model', 50, 10, 3, 300)`));
  bekle(r.filter((x) => x === 't').length === 10 && !r.some((x) => x.startsWith('HATA')), 'izin sayısı: ' + r.filter((x) => x === 't').length + ' ' + r.find((x) => x.startsWith('HATA')));
});
await t('bütçe aşımı (yarış): aynı anda 40 satın alma doğrulaması kişi sınırını (20) aşamaz', async () => {
  const r = await paralel(Array.from({ length: 40 }, () => `select public.istek_al('playdog', '${B}', 20, 5000)`));
  bekle(r.filter((x) => x === 't').length === 20, 'izin sayısı: ' + r.filter((x) => x === 't').length);
});
await t('bütçe aşımı (yarış): AI Mühendis günlük soru hakkı (10) aynı anda 25 soruyla aşılamaz', async () => {
  const E = kul('soru@ornek.com', '2 days');
  const r = await paralel(Array.from({ length: 25 }, () => `select (public.ai_muhendis_hak('${E}', true, 10, 40, false))->>'izin'`));
  bekle(r.filter((x) => x === 'true').length === 10, 'izin sayısı: ' + r.filter((x) => x === 'true').length + ' ' + r.find((x) => x.startsWith('HATA')));
});
await t('bütçe aşımı (yarış): dolar bütçesi — eski "kontrol et, sonra yaz" akışı aşılıyordu; yer ayırma aşılmaz', async () => {
  const F = kul('butce@ornek.com', '2 days'), G = kul('butce2@ornek.com', '2 days');
  // eski akış (ai_butce_kontrol): kişi bütçesi 0,50 USD, her çağrı 0,10 USD; 20 istek aynı anda → hepsi geçer
  const eski = await paralel(Array.from({ length: 20 }, () => `with k as (select public.ai_butce_kontrol('${F}', 0.5, 1000) d),
    s as (select pg_sleep(0.3) from k where d = 'tamam'),
    i as (insert into public.ai_maliyet (uid, tur, model, usd) select '${F}', 'muhendis', 'm', 0.1 from k, s where d = 'tamam' returning 1)
    select case when exists (select 1 from i) then 'gecti' else 'red' end`));
  const eskiGecen = eski.filter((x) => x === 'gecti').length;
  bekle(eskiGecen > 5, 'eski akış yarışı gösterilemedi (' + eskiGecen + ')');
  console.log('      eski akışta 0,50 USD bütçeyle geçen istek: ' + eskiGecen + ' / 20 (bütçe ' + (eskiGecen * 0.1).toFixed(2) + ' USD harcandı)');
  // yeni akış (ai_butce_ayir): aynı koşulda en çok 5 istek
  const yeni = await paralel(Array.from({ length: 20 }, () => `select (public.ai_butce_ayir('${G}', 0.5, 1000, 0.1, 'muhendis'))->>'durum'`));
  bekle(yeni.filter((x) => x === 'tamam').length === 5, 'yeni akışta izin: ' + yeni.filter((x) => x === 'tamam').length + ' ' + yeni.find((x) => x.startsWith('HATA')));
  bekle(q(`select round(sum(usd), 2) from public.ai_maliyet where uid = '${G}'`) === '0.50', 'ayrılan toplam');
  // çağrı bitince: gerçek maliyet yazılır, başarısız çağrının yeri bırakılır
  const [id1, id2] = q(`select id from public.ai_maliyet where uid = '${G}' and ayrilmis order by id limit 2`).split('\n');
  q(`select public.ai_butce_kapat(${id1}, true, 'claude-sonnet-5-5', 'normal', 100, 0, 0, 50, 0.03)`);
  q(`select public.ai_butce_kapat(${id2}, false, null, null, 0, 0, 0, 0, 0)`);
  bekle(q(`select round(sum(usd), 2) || '/' || count(*) || '/' || count(*) filter (where ayrilmis) from public.ai_maliyet where uid = '${G}'`) === '0.33/4/3', 'kapatma: ' + q(`select round(sum(usd), 2) || '/' || count(*) from public.ai_maliyet where uid = '${G}'`));
  bekle(!kim('authenticated', G, `select public.ai_butce_ayir('${G}', 100, 1000, 0.001, 'muhendis')`).ok, 'istemci bütçe ayıramaz');
  bekle(!kim('authenticated', G, `select public.ai_butce_kapat(${id1}, true, 'm', null, 0, 0, 0, 0, 0)`).ok, 'istemci maliyeti silemez / sıfırlayamaz');
});

await t('bulut yedeği klasörleri: başkasının yedeğini okuyamaz, yazamaz, silemez; yol oyunlarıyla da (../, başka ad)', () => {
  bekle(kim('authenticated', B, `select count(*) from storage.objects`).out === '0', 'başkasının yedeği görünüyor');
  bekle(kim('anon', '', `select count(*) from storage.objects`).out === '0', 'oturumsuz yedek görünüyor');
  for (const ad of [`${A}/son.gz`, `${B}/../${A}/son.gz`, `${B}/son.gz/../../${A}/son.gz`, `${B}/kotu.sh`, `${B}/son.gz.exe`, `${B}/alt/son.gz`]) {
    const r = kim('authenticated', B, `insert into storage.objects (bucket_id, name) values ('yedek', '${ad}')`);
    bekle(!r.ok && /row-level security/.test(r.hata), 'yazılabildi: ' + ad);
  }
  bekle(kim('authenticated', B, `insert into storage.objects (bucket_id, name) values ('yedek', '${B}/son.gz')`).ok, 'kendi yedeğini yazabilmeli');
  bekle(kim('authenticated', B, `update storage.objects set name = '${B}/once.gz' where name like '${A}/%' returning 1`).out === '', 'başkasınınkini değiştirdi');
  bekle(kim('authenticated', B, `delete from storage.objects where name like '${A}/%' returning 1`).out === '', 'başkasınınkini sildi');
  bekle(q(`select count(*) from storage.objects where name like '${A}/%'`) === '2', 'kurbanın yedekleri yerinde');
});

console.log(process.exitCode ? 'Başarısız var' : `${n}/${n} geçti`);
