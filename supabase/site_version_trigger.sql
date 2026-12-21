-- Chạy 1 lần trong Supabase SQL Editor (project tlbumpjugtltznzuwqwt).
--
-- Mục đích: web static export chỉ đọc bảng movies khi có thay đổi thật.
-- Mọi ghi vào movies / comments / ep_notifs / taxonomies / app_settings
-- sẽ tăng cờ `site_version`. Web so sánh cờ này (~250 bytes) thay vì kéo
-- `movies?select=*` (~3,4 MB) mỗi 20 giây như trước.
--
-- Bản 2 (21/12/2026): các bảng dữ liệu dùng trigger STATEMENT-level
-- (`for each statement`). Bản cũ `for each row` làm mỗi row trong 1 câu lệnh
-- ghi (admin lưu nhiều phim, auto-sync ghi hàng loạt) bắn 1 event realtime
-- riêng -> mọi client đang mở tải lại danh sách phim nhiều lần. Statement-level
-- chỉ tăng `site_version` đúng 1 lần cho mỗi câu lệnh INSERT/UPDATE/DELETE.

-- Cờ khởi tạo (row đã có thể tồn tại; on_conflict giữ nguyên nếu có).
insert into public.app_settings (key, value)
values ('site_version', to_jsonb((extract(epoch from now()) * 1000)::bigint))
on conflict (key) do nothing;

-- Cho phép Realtime phát sự thay đổi của row cờ. Nếu chưa bật, web vẫn có
-- poll dự phòng 60s chỉ đọc cờ này (~250B/lần), nên không sao nếu bỏ qua lệnh này.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'app_settings'
  ) then
    alter publication supabase_realtime add table public.app_settings;
  end if;
end $$;

-- Tăng cờ site_version — dùng cho trigger statement-level ở các bảng dữ liệu.
create or replace function public.touch_site_version()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _ts bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  insert into public.app_settings (key, value)
  values ('site_version', to_jsonb(_ts))
  on conflict (key) do update set value = to_jsonb(_ts);

  return null;
end;
$$;

-- Riêng app_settings vẫn row-level để đọc được NEW.key / OLD.key và bỏ qua
-- chính row site_version (tránh đệ quy).
create or replace function public.touch_site_version_settings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _key text;
  _ts bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if TG_OP = 'DELETE' then
    _key := OLD.key;
  else
    _key := NEW.key;
  end if;
  if _key = 'site_version' then
    return null;
  end if;

  insert into public.app_settings (key, value)
  values ('site_version', to_jsonb(_ts))
  on conflict (key) do update set value = to_jsonb(_ts);

  return null;
end;
$$;

-- Statement-level: 1 câu lệnh ghi nhiều row chỉ tăng site_version 1 lần.
drop trigger if exists movies_version_changed on public.movies;
create trigger movies_version_changed
after insert or update or delete on public.movies
for each statement execute function public.touch_site_version();

drop trigger if exists comments_version_changed on public.comments;
create trigger comments_version_changed
after insert or update or delete on public.comments
for each statement execute function public.touch_site_version();

drop trigger if exists notifs_version_changed on public.ep_notifs;
create trigger notifs_version_changed
after insert or update or delete on public.ep_notifs
for each statement execute function public.touch_site_version();

drop trigger if exists taxonomies_version_changed on public.taxonomies;
create trigger taxonomies_version_changed
after insert or update or delete on public.taxonomies
for each statement execute function public.touch_site_version();

drop trigger if exists settings_version_changed on public.app_settings;
create trigger settings_version_changed
after insert or update or delete on public.app_settings
for each row execute function public.touch_site_version_settings();

-- Kiểm tra nhanh sau khi chạy:
--   select key, value from public.app_settings where key = 'site_version';
--   select tgname, tgrelid::regclass from pg_trigger where tgname like '%_version_changed';
--   -- statement-level có tgtype bit 1 (FOR EACH STATEMENT) = 0:
--   select tgname, (tgtype & 1) as for_each_row from pg_trigger where tgname like '%_version_changed';
