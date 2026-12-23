-- Aynı hesap, e-posta adresini değiştirerek bir promosyon kodunu ikinci kez kullanamasın (kod + e-posta özeti denetimine ek).
create unique index if not exists promosyon_kullanimlari_kod_kisi_tek on public.promosyon_kullanimlari (kod_id, user_id) where user_id is not null;
