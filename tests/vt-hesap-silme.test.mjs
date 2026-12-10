// Çalıştır: node tests/vt-hesap-silme.test.mjs
// Veritabanı testi: supabase/migrations dosyalarının hepsi geçici, yerel bir PostgreSQL'e sırayla uygulanır
// (Supabase'in auth / cron / net şemaları küçük taklitlerle). Sonra hesap silme sayaç aktarımı (güvenlik denetimi M1, L6)
// ve yapay zekâ sınırı senaryoları ile davetli e-posta girişi kuralı sınanır. Canlı veritabanına dokunmaz.
// PostgreSQL kurulu değilse test atlanır (GitHub'ın ubuntu-latest makinesinde kuruludur).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const binDir = (() => {
  const base = '/usr/lib/postgresql';
  if (!fs.existsSync(base)) return null;
  const v = fs.readdirSync(base).filter((x) => fs.existsSync(path.join(base, x, 'bin', 'initdb'))).sort((a, b) => b - a)[0];
  return v ? path.join(base, v, 'bin') : null;
})();
if (!binDir || !fs.existsSync('/usr/bin/psql')) { console.log('atlandı: PostgreSQL kurulu değil'); process.exit(0); }

const root = process.getuid && process.getuid() === 0;   // initdb kök kullanıcıyla çalışmaz
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cizim-vt-'));
fs.chmodSync(dir, 0o777);
const port = String(54000 + Math.floor(Math.random() * 900));
const as = (cmd, args) => (root ? spawnSync('runuser', ['-u', 'postgres', '--', cmd, ...args], { encoding: 'utf8' }) : spawnSync(cmd, args, { encoding: 'utf8' }));
const must = (r, ne) => { if (r.status !== 0) { console.log('FAIL  ' + ne + '\n' + (r.stderr || r.stdout)); process.exit(1); } return r.stdout; };
must(as(path.join(binDir, 'initdb'), ['-D', path.join(dir, 'data'), '-U', 'postgres', '-A', 'trust']), 'initdb');
must(as(path.join(binDir, 'pg_ctl'), ['-D', path.join(dir, 'data'), '-o', `-p ${port} -k ${dir} -c listen_addresses=''`, '-l', path.join(dir, 'log'), '-w', 'start']), 'pg_ctl start');
const stop = () => { as(path.join(binDir, 'pg_ctl'), ['-D', path.join(dir, 'data'), '-m', 'immediate', 'stop']); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* yok say */ } };
process.on('exit', stop);

const psql = (sql, db = 'postgres') => spawnSync('psql', ['-h', dir, '-p', port, '-U', 'postgres', '-d', db, '-v', 'ON_ERROR_STOP=1', '-q', '-tA', '-c', sql], { encoding: 'utf8' });
const q = (sql) => { const r = psql(sql, 't'); if (r.status !== 0) throw new Error(r.stderr.trim()); return r.stdout.trim(); };

// Supabase taklitleri + bütün migration'lar sırayla
must(psql('create database t'), 'create database');
must(psql(`
  create role anon; create role authenticated; create role service_role;
  create schema auth; create schema cron; create schema net;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_app_meta_data jsonb not null default '{}', created_at timestamptz not null default now());
  create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid', true), '')::uuid$$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, metadata jsonb);
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated, anon; grant select, insert, update, delete on storage.objects to authenticated, anon;
  create table cron.job (jobid bigint, jobname text);
  create function cron.schedule(a text, b text, c text) returns bigint language sql as 'select 1::bigint';
  create function cron.unschedule(a bigint) returns boolean language sql as 'select true';
  create function net.http_post(url text, body jsonb, headers jsonb) returns bigint language sql as 'select 1::bigint';`, 't'), 'taklitler');
for (const f of fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter((x) => x.endsWith('.sql')).sort()) {
  const sql = fs.readFileSync(path.join(ROOT, 'supabase/migrations', f), 'utf8').replace(/^\s*create extension[^;]*;/gim, '');
  const r = spawnSync('psql', ['-h', dir, '-p', port, '-U', 'postgres', '-d', 't', '-v', 'ON_ERROR_STOP=1', '-q'], { input: sql, encoding: 'utf8' });
  if (r.status !== 0) { console.log('FAIL  migration ' + f + '\n' + r.stderr); process.exit(1); }
}

let n = 0;
const t = (ad, f) => {
  try { f(); n++; console.log('ok    ' + ad); }
  catch (e) { console.log('FAIL  ' + ad + '\n      ' + e.message); process.exitCode = 1; }
};
const esit = (a, b, ne) => { if (String(a) !== String(b)) throw new Error(ne + ': ' + a + ' ≠ ' + b); };
const kul = (email, yas = '0') => q(`insert into auth.users (email, created_at) values ('${email}', now() - interval '${yas}') returning id`);
const sayac = (who) => q(`select coalesce(sum(n), 0) from public.ai_usage where day = current_date and who = '${who}'`);
const take = (uid) => q(`select public.ai_take_user('${uid}', 'model', 50, 10, 3, 300)`);

const A = kul('a@ornek.com'), B = kul('b@ornek.com');
q(`insert into public.ai_usage (day, who, n) values
   (current_date, 'model:${A}', 3), (current_date, 'modelp:${A}', 1), (current_date, 'playdog:${A}', 5),
   (current_date - 1, 'foto:${A}', 2), (current_date, 'model:${B}', 2)`);
q(`insert into public.guvenlik_olaylari (tur, kim, detay) values ('ai_kisi_sinir', 'model:${A}', 'x'), ('ai_kisi_sinir', 'model:${B}', 'y')`);
q(`insert into public.ai_maliyet (uid, tur, model) values ('${A}', 'muhendis', 'm'), ('${B}', 'muhendis', 'm')`);
q(`insert into public.ai_yonetici (uid) values ('${A}')`);

t('hesap silme: sayaçlar silinmez, kimliksiz satıra aktarılır; ortak toplam değişmez', () => {
  const once = q(`select sum(n) from public.ai_usage where day = current_date and who like 'model:%'`);
  esit(q(`select public.hesap_sayac_devret('${A}')`), 4, 'aktarılan satır');
  esit(q(`select count(*) from public.ai_usage where who like '%${A}'`), 0, 'kimlikli satır kalmamalı');
  esit(sayac('model:_silinen'), 3, 'model');
  esit(sayac('modelp:_silinen'), 1, 'modelp (abone sayacı)');
  esit(sayac('playdog:_silinen'), 5, 'playdog (L6)');
  esit(q(`select n from public.ai_usage where day = current_date - 1 and who = 'foto:_silinen'`), 2, 'dünkü sayaç kendi gününde');
  esit(sayac(`model:${B}`), 2, 'başka kullanıcıya dokunulmaz');
  esit(q(`select sum(n) from public.ai_usage where day = current_date and who like 'model:%'`), once, 'ortak toplam');
});
t('hesap silme: güvenlik olaylarında kimlik kalmaz, silme olay olarak yazılır', () => {
  esit(q(`select count(*) from public.guvenlik_olaylari where kim like '%${A}'`), 0, 'kimlik');
  esit(q(`select count(*) from public.guvenlik_olaylari where kim = 'model:_silinen'`), 1, 'kimliksiz olay');
  esit(q(`select count(*) from public.guvenlik_olaylari where kim = 'model:${B}'`), 1, 'başkasının olayı aynen');
  esit(q(`select count(*) from public.guvenlik_olaylari where tur = 'hesap_silme' and kim is null`), 1, 'silme olayı');
});
t('hesap silme: yapay zekâ maliyet kayıtlarında ve yönetici listesinde kimlik kalmaz, satırlar kimliksiz kalır', () => {
  esit(q(`select count(*) from public.ai_maliyet where uid = '${A}'`), 0, 'maliyet kimliği');
  esit(q(`select count(*) from public.ai_maliyet where uid is null`), 1, 'kimliksiz maliyet satırı korunur');
  esit(q(`select count(*) from public.ai_maliyet where uid = '${B}'`), 1, 'başkasının kaydı aynen');
  esit(q(`select count(*) from public.ai_yonetici where uid = '${A}'`), 0, 'yönetici listesi');
});
t('ikinci silme aynı kimliksiz satıra eklenir; boş kimlik hiçbir şey yapmaz', () => {
  const C = kul('c@ornek.com');
  q(`insert into public.ai_usage (day, who, n) values (current_date, 'model:${C}', 2)`);
  esit(q(`select public.hesap_sayac_devret('${C}')`), 1, 'aktarılan');
  esit(sayac('model:_silinen'), 5, 'birikir');
  esit(q(`select public.hesap_sayac_devret(null)`), 0, 'null');
});
t('silinmiş e-postayla yeniden açılan hesap ilk 24 saatte yapay zekâ kullanamaz (büyük/küçük harf fark etmez)', () => {
  q(`insert into public.deneme_kullanildi (email_hash) values (encode(sha256(convert_to('a@ornek.com', 'UTF8')), 'hex'))`);
  q(`delete from auth.users where id = '${A}'`);
  const A2 = kul('A@Ornek.com');
  esit(take(A2), 'f', 'geri gelen hesap');
  esit(q(`select count(*) from public.guvenlik_olaylari where kim = 'model:${A2}' and detay = 'kişi sınırı 0'`), 1, 'olay');
  esit(sayac(`model:${A2}`), 0, 'reddedilen istek sayılmaz');
});
t('yeni (hiç silinmemiş) hesap ilk 24 saatte 3 hak alır; 24 saatten eski geri gelen hesap deneme hakkını alır', () => {
  const D = kul('d@ornek.com');
  esit([take(D), take(D), take(D), take(D)].join(','), 't,t,t,f', 'yeni hesap');
  q(`insert into public.deneme_kullanildi (email_hash) values (encode(sha256(convert_to('e@ornek.com', 'UTF8')), 'hex'))`);
  const E = kul('e@ornek.com', '2 days');
  esit(take(E), 't', 'eski geri gelen hesap');
});
t('ortak günlük sınır kimliksiz satırı da sayar: silme döngüsü sınırı aşamaz', () => {
  q(`update public.ai_usage set n = 300 where day = current_date and who = 'model:_silinen'`);
  esit(take(kul('f@ornek.com')), 'f', 'ortak sınır dolu');
  esit(q(`select count(*) from public.guvenlik_olaylari where tur = 'ai_toplam_sinir'`), 1, 'olay');
});
t('yetkiler: yalnız sunucu rolü çağırabilir; SECURITY DEFINER ve boş search_path', () => {
  for (const [rol, beklenen] of [['anon', 'f'], ['authenticated', 'f'], ['service_role', 't']]) {
    esit(q(`select has_function_privilege('${rol}', 'public.hesap_sayac_devret(uuid)', 'execute')`), beklenen, rol + ' hesap_sayac_devret');
    esit(q(`select has_function_privilege('${rol}', 'public.ai_take_user(uuid,text,integer,integer,integer,integer)', 'execute')`), beklenen, rol + ' ai_take_user');
  }
  esit(q(`select prosecdef::text || ' ' || array_to_string(proconfig, ',') from pg_proc where proname = 'hesap_sayac_devret'`), 'true search_path=""', 'tanım');
});

// Davetli e-posta girişi (20261126180000): e-posta ile yeni hesap yalnız inceleme adresine açılır; Google kaydı etkilenmez
const yeni = (email, provider) => psql(`insert into auth.users (email, raw_app_meta_data) values ('${email}', '{"provider":"${provider}","providers":["${provider}"]}')`, 't');
t('e-posta ile kayıt: yabancı adres reddedilir (büyük harfle de)', () => {
  for (const e of ['saldirgan@ornek.com', 'CIZIMATOLYESI.INCELEME@GMAIL.COM', 'cizimatolyesi.inceleme+baska@gmail.com']) {
    const r = yeni(e, 'email');
    if (r.status === 0 || !/kayıt kapalı/.test(r.stderr)) throw new Error(e + ' kabul edildi');
  }
  esit(q(`select count(*) from auth.users where raw_app_meta_data->>'provider' = 'email'`), 0, 'eklenen e-posta hesabı');
});
t('e-posta ile kayıt: yalnız davetli inceleme adresi; Google kaydı serbest', () => {
  if (yeni('CizimAtolyesi.Inceleme+Play@gmail.com', 'email').status !== 0) throw new Error('davetli adres reddedildi');
  if (yeni('herhangi@gmail.com', 'google').status !== 0) throw new Error('Google kaydı reddedildi');
  esit(q(`select count(*) from public.profiles p join auth.users u on u.id = p.id where u.email in ('CizimAtolyesi.Inceleme+Play@gmail.com', 'herhangi@gmail.com')`), 2, 'profil (deneme) açıldı');
});

// Bulut proje yedeği (20261209200000): özel kova, kullanıcı yalnız kendi klasöründeki izinli dosya adlarına erişir
const yedekDene = (uid, sql) => psql(`begin; set local role authenticated; set local test.uid = '${uid}'; ${sql}; commit;`, 't');
t('yedek kovası: özel, 15 MB, yalnız gzip / json', () => {
  esit(q(`select public::text || ' ' || file_size_limit || ' ' || array_to_string(allowed_mime_types, ',') from storage.buckets where id = 'yedek'`), 'false 15728640 application/gzip,application/json', 'kova');
});
t('yedek kuralları: kendi klasörüne son / once / gun-0..6 yazar; başkasının klasörü, başka ad ve girişsiz erişim reddedilir', () => {
  const U1 = '11111111-1111-1111-1111-111111111111', U2 = '22222222-2222-2222-2222-222222222222';
  for (const ad of ['son', 'once', 'gun-0', 'gun-6']) if (yedekDene(U1, `insert into storage.objects (bucket_id, name) values ('yedek', '${U1}/${ad}.gz')`).status !== 0) throw new Error(ad + ' yazılamadı');
  for (const ad of [`${U2}/son.gz`, `${U1}/gun-7.gz`, `${U1}/baska.gz`, `${U1}/alt/son.gz`, `${U1}/son.json`]) {
    if (yedekDene(U1, `insert into storage.objects (bucket_id, name) values ('yedek', '${ad}')`).status === 0) throw new Error(ad + ' kabul edildi');
  }
  esit(yedekDene(U1, `select count(*) from storage.objects where bucket_id = 'yedek'`).stdout.trim(), 4, 'kendi dosyalarını görür');
  esit(yedekDene(U2, `select count(*) from storage.objects where bucket_id = 'yedek'`).stdout.trim(), 0, 'başkası görmez');
  esit(yedekDene(U2, `update storage.objects set metadata = '{}' where bucket_id = 'yedek' returning 1`).stdout.trim(), '', 'başkası değiştiremez');
  esit(yedekDene(U2, `delete from storage.objects where bucket_id = 'yedek' returning 1`).stdout.trim(), '', 'başkası silemez');
  esit(psql(`begin; set local role anon; select count(*) from storage.objects; commit;`, 't').stdout.trim(), 0, 'girişsiz görmez');
});
// KVKK saklama-imha (20261209000000): süresi dolan satırlar silinir, süresi dolmayanlara dokunulmaz; yalnız sunucu rolü
t('KVKK saklama: 90 günden eski sayaç, 2 yıldan eski e-posta özeti, süresi geçmiş testçi uzatması silinir; günceller kalır', () => {
  q(`insert into public.ai_usage (day, who, n) values (current_date - 91, 'model:eski', 1), (current_date - 89, 'model:yeni', 1)`);
  q(`insert into public.deneme_kullanildi (email_hash, at) values ('eskiozet', now() - interval '2 years 1 day'), ('yeniozet', now() - interval '1 year')`);
  q(`insert into public.deneme_uzatma (email_hash, bitis) values ('bitmis', now() - interval '31 days'), ('suren', now() + interval '10 days')`);
  q(`insert into public.guvenlik_olaylari (tur, at) values ('eski_olay', now() - interval '31 days')`);
  const on = JSON.parse(q(`select public.kvkk_saklama_onizle()`));
  esit(on.ai_usage + ',' + on.deneme_kullanildi + ',' + on.deneme_uzatma, '1,1,1', 'önizleme');
  q(`select public.kvkk_saklama()`);
  esit(q(`select count(*) from public.ai_usage where who in ('model:eski')`), 0, 'eski sayaç');
  esit(q(`select count(*) from public.ai_usage where who in ('model:yeni')`), 1, 'yeni sayaç kalır');
  esit(q(`select string_agg(email_hash, ',' order by email_hash) from public.deneme_kullanildi where email_hash like '%ozet'`), 'yeniozet', 'özet');
  esit(q(`select string_agg(email_hash, ',') from public.deneme_uzatma where email_hash in ('bitmis', 'suren')`), 'suren', 'uzatma');
  esit(q(`select count(*) from public.guvenlik_olaylari where tur = 'eski_olay'`), 0, 'eski olay');
  for (const [rol, beklenen] of [['anon', 'f'], ['authenticated', 'f'], ['service_role', 't']]) {
    esit(q(`select has_function_privilege('${rol}', 'public.kvkk_saklama()', 'execute')`), beklenen, rol + ' kvkk_saklama');
    esit(q(`select has_function_privilege('${rol}', 'public.kvkk_saklama_onizle()', 'execute')`), beklenen, rol + ' önizleme');
  }
});
t('testçi uzatma: deneme_uzatma tablosu istemciye kapalı; yeni hesap uzatılmış bitişi alır', () => {
  esit(q(`select has_table_privilege('authenticated', 'public.deneme_uzatma', 'select')`), 'f', 'authenticated select');
  q(`insert into public.deneme_uzatma (email_hash, bitis) values (encode(sha256(convert_to('testci@ornek.com', 'UTF8')), 'hex'), now() + interval '100 days')`);
  const T = kul('Testci@ornek.com');
  esit(q(`select trial_ends_at > now() + interval '90 days' from public.profiles where id = '${T}'`), 't', 'uzatılmış deneme');
});

// KVKK m.9/6-a: yapay zekâ yurt dışı aktarım rızası kaydı
const rizaDene = (uid, sql) => psql(`begin; set local role authenticated; set local test.uid = '${uid}'; ${sql}; commit;`, 't');
t('yapay zekâ rızası: kendi adına sürüm + durum yazılır; geçersiz durum / sürüm ve girişsiz çağrı reddedilir', () => {
  const R = kul('riza@ornek.com');
  const r1 = rizaDene(R, "select public.ai_riza_kaydet('2026-12-10', 'verdi')");
  esit(r1.status, 0, 'rıza yazılır: ' + r1.stderr);
  esit(q(`select surum || ':' || durum from public.ai_riza where uid = '${R}'`), '2026-12-10:verdi', 'kayıt');
  esit(rizaDene(R, "select public.ai_riza_kaydet('2026-12-10', 'geri_aldi')").status, 0, 'geri alma yazılır');
  esit(q(`select count(*) from public.ai_riza where uid = '${R}'`), 2, 'iki kayıt (ispat geçmişi)');
  if (rizaDene(R, "select public.ai_riza_kaydet('2026-12-10', 'herkes')").status === 0) throw new Error('geçersiz durum kabul edildi');
  if (rizaDene(R, "select public.ai_riza_kaydet('<script>', 'verdi')").status === 0) throw new Error('geçersiz sürüm kabul edildi');
  if (psql("begin; set local role authenticated; select public.ai_riza_kaydet('2026-12-10', 'verdi'); commit;", 't').status === 0) throw new Error('girişsiz yazıldı');
  if (psql("begin; set local role anon; select public.ai_riza_kaydet('2026-12-10', 'verdi'); commit;", 't').status === 0) throw new Error('anon çağırabildi');
});
t('yapay zekâ rızası: tablo istemciye kapalı; günde en çok 20 kayıt; hesap silinince kayıtlar silinir', () => {
  const R = kul('riza2@ornek.com'), X = kul('riza3@ornek.com');
  rizaDene(X, "select public.ai_riza_kaydet('2026-12-10', 'verdi')");
  if (rizaDene(R, 'select count(*) from public.ai_riza').status === 0) throw new Error('istemci tabloyu okuyabildi');
  if (rizaDene(R, `insert into public.ai_riza (uid, surum, durum) values ('${X}', '2026-12-10', 'geri_aldi')`).status === 0) throw new Error('istemci başkası adına yazabildi');
  for (let i = 0; i < 22; i++) rizaDene(R, "select public.ai_riza_kaydet('2026-12-10', 'verdi')");
  esit(q(`select count(*) from public.ai_riza where uid = '${R}'`), 20, 'günlük sınır');
  q(`delete from auth.users where id = '${R}'`);
  esit(q(`select count(*) from public.ai_riza where uid = '${R}'`), 0, 'hesapla birlikte silindi');
  esit(q(`select count(*) from public.ai_riza where uid = '${X}'`), 1, 'başkasının kaydı durur');
  esit(q(`select prosecdef::text || ' ' || array_to_string(proconfig, ',') from pg_proc where proname = 'ai_riza_kaydet'`), 'true search_path=""', 'SECURITY DEFINER + boş search_path');
  esit(q(`select has_function_privilege('anon', 'public.ai_riza_kaydet(text,text)', 'execute')`), 'f', 'anon çağıramaz');
});

if (!process.exitCode) console.log('Hepsi geçti (' + n + ')');
