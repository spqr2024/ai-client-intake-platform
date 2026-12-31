-- Run once against a NEW project via SQL Editor before starting the API.
-- Keep this schema out of the list exposed through the Data API.
begin;
create schema if not exists intake;
revoke all on schema intake from public, anon, authenticated;
revoke all on all tables in schema intake from public, anon, authenticated;
alter default privileges in schema intake revoke all on tables from public, anon, authenticated;
insert into storage.buckets (id,name,public)
values ('intake-attachments','intake-attachments',false)
on conflict (id) do nothing;
do $$
begin
  if exists(select 1 from storage.buckets where id='intake-attachments' and public) then
    raise exception 'Expected a private intake-attachments bucket';
  end if;
end $$;
commit;
