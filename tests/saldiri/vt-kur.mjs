// Geçici, yerel PostgreSQL: Supabase'in rolleri ve VARSAYILAN YETKİLERİYLE (her yeni tabloya / fonksiyona anon ve
// authenticated'a izin verilir; korumayı migration'lar yapar) bütün supabase/migrations dosyaları uygulanır.
// Canlı veritabanına dokunmaz. PostgreSQL yoksa null döner (test atlanır).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';

export function vtKur(ROOT) {
  const base = '/usr/lib/postgresql';
  if (!fs.existsSync(base) || !fs.existsSync('/usr/bin/psql')) return null;
  const v = fs.readdirSync(base).filter((x) => fs.existsSync(path.join(base, x, 'bin', 'initdb'))).sort((a, b) => b - a)[0];
  if (!v) return null;
  const bin = path.join(base, v, 'bin');
  const root = process.getuid && process.getuid() === 0;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cizim-saldiri-vt-'));
  fs.chmodSync(dir, 0o777);
  const port = String(55000 + Math.floor(Math.random() * 900));
  const as = (cmd, args) => (root ? spawnSync('runuser', ['-u', 'postgres', '--', cmd, ...args], { encoding: 'utf8' }) : spawnSync(cmd, args, { encoding: 'utf8' }));
  const must = (r, ne) => { if (r.status !== 0) throw new Error(ne + ': ' + (r.stderr || r.stdout)); return r.stdout; };
  must(as(path.join(bin, 'initdb'), ['-D', path.join(dir, 'data'), '-U', 'postgres', '-A', 'trust']), 'initdb');
  must(as(path.join(bin, 'pg_ctl'), ['-D', path.join(dir, 'data'), '-o', `-p ${port} -k ${dir} -c listen_addresses='' -c max_connections=200`, '-l', path.join(dir, 'log'), '-w', 'start']), 'pg_ctl start');
  const dur = () => { as(path.join(bin, 'pg_ctl'), ['-D', path.join(dir, 'data'), '-m', 'immediate', 'stop']); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* */ } };
  process.on('exit', dur);
  const arg = (db) => ['-h', dir, '-p', port, '-U', 'postgres', '-d', db, '-v', 'ON_ERROR_STOP=1', '-q', '-tA'];
  const psql = (sql, db = 't') => spawnSync('psql', [...arg(db), '-c', sql], { encoding: 'utf8' });
  const q = (sql) => { const r = psql(sql); if (r.status !== 0) throw new Error(r.stderr.trim()); return r.stdout.trim(); };
  // bir kullanıcı gibi (rol + oturum kimliği) çalıştırır; hata metnini döndürür ya da sonucu
  const kim = (rol, uid, sql) => {
    const r = psql(`set role ${rol}; select set_config('test.uid', '${uid || ''}', false); ${sql}`);
    return r.status === 0 ? { ok: true, out: r.stdout.replace(/\n$/, '').split('\n').slice(1).join('\n').trim() } : { ok: false, hata: r.stderr.trim() };   // ilk satır set_config çıktısı
  };
  // aynı anda N oturum (yarış denemesi)
  const paralel = (sqls) => Promise.all(sqls.map((sql) => new Promise((res) => {
    const c = spawn('psql', [...arg('t'), '-c', sql]); let out = '', err = '';
    c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; });
    c.on('close', (code) => res(code === 0 ? out.trim() : 'HATA ' + err.trim()));
  })));

  must(psql('create database t', 'postgres'), 'create database');
  must(psql(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    grant anon, authenticated, service_role to postgres;
    create schema auth; create schema cron; create schema net; create schema extensions;
    create extension pgcrypto with schema extensions;
    grant usage on schema extensions to anon, authenticated, service_role;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_app_meta_data jsonb not null default '{}', created_at timestamptz not null default now());
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid', true), '')::uuid$$;
    grant usage on schema auth to anon, authenticated, service_role;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, metadata jsonb);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated, anon; grant select, insert, update, delete on storage.objects to authenticated, anon;
    create table cron.job (jobid bigint, jobname text);
    create function cron.schedule(a text, b text, c text) returns bigint language sql as 'select 1::bigint';
    create function cron.unschedule(a bigint) returns boolean language sql as 'select true';
    create function net.http_post(url text, body jsonb, headers jsonb) returns bigint language sql as 'select 1::bigint';
    -- Supabase'in varsayılan yetkileri: public şemasındaki her yeni nesne istemci rollerine açık doğar
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`), 'Supabase taklidi');
  for (const f of fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter((x) => x.endsWith('.sql')).sort()) {
    const sql = fs.readFileSync(path.join(ROOT, 'supabase/migrations', f), 'utf8').replace(/^\s*create extension[^;]*;/gim, '');
    const r = spawnSync('psql', [...arg('t')], { input: sql, encoding: 'utf8' });
    if (r.status !== 0) throw new Error('migration ' + f + ': ' + r.stderr);
  }
  return { q, kim, paralel, psql };
}
