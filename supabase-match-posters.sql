-- DERBY match posters: run once in Supabase SQL Editor
create table if not exists public.match_posters (
 id uuid primary key default gen_random_uuid(),
 home_team text not null,
 away_team text not null,
 competition text,
 match_date text,
 caption text,
 image_url text not null,
 display_order integer not null default 0,
 status text not null default 'draft' check (status in ('draft','published')),
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
alter table public.match_posters enable row level security;
drop policy if exists "Public can read published match posters" on public.match_posters;
create policy "Public can read published match posters" on public.match_posters for select using (status='published');
drop policy if exists "Admins manage match posters" on public.match_posters;
create policy "Admins manage match posters" on public.match_posters for all to authenticated
using (public.current_user_role() in ('admin','super_admin'))
with check (public.current_user_role() in ('admin','super_admin'));
