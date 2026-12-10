-- ==========================================================================
-- BK TRAVEL · 👥 모임방 — Supabase 준비 스크립트
-- Supabase 프로젝트를 만든 뒤, 왼쪽 메뉴의 [SQL Editor]에 이 파일 내용을
-- 그대로 붙여넣고 RUN 한 번만 누르면 됩니다. (다시 실행해도 안전해요)
-- ==========================================================================

-- 1) 방 하나를 한 줄로 저장하는 표 (code = 방 코드)
create table if not exists public.bk_rooms (
  code text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2) 누구나 읽고 쓸 수 있게 (가족·동료용 가벼운 방이라 열어 둡니다)
alter table public.bk_rooms enable row level security;

drop policy if exists bk_rooms_all on public.bk_rooms;
create policy bk_rooms_all on public.bk_rooms
  for all using (true) with check (true);

-- 3) 사진을 담을 공개 버킷
insert into storage.buckets (id, name, public)
values ('bk-photos', 'bk-photos', true)
on conflict (id) do update set public = true;

drop policy if exists bk_photos_read on storage.objects;
create policy bk_photos_read on storage.objects
  for select using (bucket_id = 'bk-photos');

drop policy if exists bk_photos_write on storage.objects;
create policy bk_photos_write on storage.objects
  for insert with check (bucket_id = 'bk-photos');

drop policy if exists bk_photos_update on storage.objects;
create policy bk_photos_update on storage.objects
  for update using (bucket_id = 'bk-photos');

-- 4) (선택) 오래된 방 자동 정리 — 30일 넘게 안 쓴 방 지우기
--    필요 없으면 이 부분은 지워도 됩니다.
-- delete from public.bk_rooms where updated_at < now() - interval '30 days';
