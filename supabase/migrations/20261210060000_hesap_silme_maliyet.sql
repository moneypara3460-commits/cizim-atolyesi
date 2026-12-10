-- Hesap silinince yapay zekâ maliyet kayıtlarındaki (ai_maliyet) kullanıcı kimliği de silinir; satırlar kimliksiz kalır
-- (toplam maliyet hesabı bozulmasın). Yönetici listesindeki kimlik de silinir. Geri kalanı 20261121000000 ile aynı.
create or replace function public.hesap_sayac_devret(p_uid uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; v_on text; adet integer := 0;
begin
  if p_uid is null then return 0; end if;
  for r in select day, who, n from public.ai_usage where who like '%:' || p_uid::text order by day, who for update loop
    v_on := split_part(r.who, ':', 1);
    if v_on !~ '^[a-z]{1,13}$' then continue; end if;
    insert into public.ai_usage (day, who, n) values (r.day, v_on || ':_silinen', r.n)
      on conflict (day, who) do update set n = public.ai_usage.n + excluded.n;
    delete from public.ai_usage where day = r.day and who = r.who;
    adet := adet + 1;
  end loop;
  update public.guvenlik_olaylari set kim = split_part(kim, ':', 1) || ':_silinen' where kim like '%:' || p_uid::text;
  update public.ai_maliyet set uid = null where uid = p_uid;
  delete from public.ai_yonetici where uid = p_uid;
  insert into public.guvenlik_olaylari (tur, kim, detay) values ('hesap_silme', null, 'hesap silindi');
  return adet;
end $$;
revoke execute on function public.hesap_sayac_devret(uuid) from public, anon, authenticated;
grant execute on function public.hesap_sayac_devret(uuid) to service_role;
