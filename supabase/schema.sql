-- Antara Kita: skema Supabase.
-- Jalankan seluruh file ini di Supabase → SQL Editor → New query → Run.
-- Aman dijalankan ulang: tabel, kebijakan, dan fungsi yang sudah ada diperbarui, data tidak dihapus.
--
-- Aturan akses (Row Level Security):
--   * Publik (tanpa login): hanya boleh MEMBACA pengaturan, kenangan, dan jadwal date.
--   * Login: maksimal dua akun (kalian berdua). Keduanya boleh membaca dan mengubah semua data,
--     termasuk perhitungan rumah tangga dan keuangan. Tidak ada data yang tersembunyi di antara kalian.

create extension if not exists pgcrypto;

/* ------------------------------------------------------------------ */
/* Akun                                                                */
/* ------------------------------------------------------------------ */

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  email text not null,
  created_at timestamptz not null default now()
);

-- Email akun pasangan yang boleh mendaftar. Diisi dari menu Akun Kita oleh akun pertama.
create table if not exists public.partner_invite (
  id int primary key default 1 check (id = 1),
  email text not null check (char_length(email) <= 254)
);

-- Membatasi pendaftaran: akun pertama bebas dibuat, akun kedua hanya untuk email undangan,
-- dan tidak ada akun ketiga. Kunci tabel mencegah dua pendaftaran bersamaan lolos.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  existing int;
  invited text;
begin
  lock table public.profiles in share row exclusive mode;
  select count(*) into existing from public.profiles;
  if existing >= 2 then
    raise exception 'Ruang ini sudah punya dua akun.';
  end if;
  if existing = 1 then
    select email into invited from public.partner_invite where id = 1;
    if invited is null or lower(invited) <> lower(new.email) then
      raise exception 'Akun pasangan hanya bisa dibuat dari menu Akun Kita.';
    end if;
  end if;
  insert into public.profiles (id, name, email)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)), new.email);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Untuk halaman login: apakah akun pertama sudah ada? Tidak membocorkan data akun.
create or replace function public.app_state() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('has_owner', exists (select 1 from public.profiles));
$$;
grant execute on function public.app_state() to anon, authenticated;

/* ------------------------------------------------------------------ */
/* Kenangan, jadwal, pengaturan (publik dibaca)                        */
/* ------------------------------------------------------------------ */

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  names text not null check (char_length(names) between 1 and 80),
  anniversary date not null default '2026-06-28',
  tagline text not null check (char_length(tagline) between 1 and 200),
  about text not null check (char_length(about) between 1 and 3000),
  updated_at timestamptz not null default now()
);
insert into public.settings (id, names, anniversary, tagline, about) values (
  1, 'Febi Herlina Wati & Wildan Beckham Surtanik', '2026-06-28',
  'Hal-hal sederhana, terasa istimewa kalau bersamamu.',
  'Ini ruang kecil untuk cerita dan kenangan kita berdua.'
) on conflict (id) do nothing;

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  location text not null check (char_length(location) between 1 and 180),
  date date not null,
  category text not null check (category in ('Petualangan', 'Pantai', 'Kuliner', 'Quality Time', 'Momen Spesial')),
  story text not null default '' check (char_length(story) <= 10000),
  media jsonb not null check (jsonb_typeof(media) = 'array' and jsonb_array_length(media) between 1 and 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists memories_date_idx on public.memories (date);

create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  location text not null check (char_length(location) between 1 and 180),
  date date not null,
  time text not null check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  category text not null check (category in ('Quality Time', 'Outdoor', 'Kuliner', 'Petualangan', 'Momen Spesial')),
  notes text not null default '' check (char_length(notes) <= 3000),
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists schedules_date_idx on public.schedules (date);

/* ------------------------------------------------------------------ */
/* Rumah tangga dan keuangan (hanya untuk kalian berdua)               */
/* ------------------------------------------------------------------ */

-- Satu perhitungan rumah tangga untuk berdua: pemasukan dan perkiraan pengeluaran per bulan.
create table if not exists public.household_plan (
  id int primary key default 1 check (id = 1),
  incomes jsonb not null default '[]' check (jsonb_typeof(incomes) = 'array' and jsonb_array_length(incomes) <= 20),
  expenses jsonb not null default '[]' check (jsonb_typeof(expenses) = 'array' and jsonb_array_length(expenses) <= 40),
  target jsonb not null default '{}' check (jsonb_typeof(target) = 'object'),
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('income', 'expense')),
  title text not null check (char_length(title) between 1 and 120),
  amount bigint not null check (amount between 1 and 999999999999),
  date date not null,
  category text not null check (char_length(category) between 1 and 60),
  notes text not null default '' check (char_length(notes) <= 3000),
  attachments jsonb not null default '[]' check (jsonb_typeof(attachments) = 'array' and jsonb_array_length(attachments) <= 5),
  user_id uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists transactions_date_idx on public.transactions (date);

/* ------------------------------------------------------------------ */
/* Pencatat otomatis: siapa membuat, mengubah, dan mengunggah          */
/* ------------------------------------------------------------------ */

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Tabel perhitungan per bulan yang lama, kosong dan diganti household_plan.
drop table if exists public.budget_plans;

create or replace function public.stamp_budget() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end $$;

-- Pembuat dan pengunggah diisi server dari akun yang login, bukan dari data kiriman browser.
create or replace function public.stamp_transaction() returns trigger language plpgsql as $$
declare
  previous jsonb := case when tg_op = 'UPDATE' then old.attachments else '[]'::jsonb end;
begin
  new.updated_at = now();
  new.updated_by = auth.uid();
  new.user_id = case when tg_op = 'INSERT' then auth.uid() else old.user_id end;
  select coalesce(jsonb_agg(
    coalesce(
      (select o from jsonb_array_elements(previous) o where o ->> 'id' = a ->> 'id' limit 1),
      a || jsonb_build_object('user_id', auth.uid(), 'uploaded_at', now())
    ) order by ord), '[]'::jsonb)
  into new.attachments
  from jsonb_array_elements(new.attachments) with ordinality as t(a, ord);
  return new;
end $$;

drop trigger if exists touch_settings on public.settings;
create trigger touch_settings before update on public.settings for each row execute function public.touch_updated_at();
drop trigger if exists touch_memories on public.memories;
create trigger touch_memories before update on public.memories for each row execute function public.touch_updated_at();
drop trigger if exists touch_schedules on public.schedules;
create trigger touch_schedules before update on public.schedules for each row execute function public.touch_updated_at();
drop trigger if exists stamp_household_plan on public.household_plan;
create trigger stamp_household_plan before insert or update on public.household_plan for each row execute function public.stamp_budget();
drop trigger if exists stamp_transaction on public.transactions;
create trigger stamp_transaction before insert or update on public.transactions for each row execute function public.stamp_transaction();

/* ------------------------------------------------------------------ */
/* Hak akses                                                           */
/* ------------------------------------------------------------------ */

alter table public.profiles enable row level security;
alter table public.partner_invite enable row level security;
alter table public.settings enable row level security;
alter table public.memories enable row level security;
alter table public.schedules enable row level security;
alter table public.household_plan enable row level security;
alter table public.transactions enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.settings, public.memories, public.schedules to anon;
grant select, insert, update, delete on public.settings, public.memories, public.schedules,
  public.household_plan, public.transactions, public.partner_invite to authenticated;
grant select, update on public.profiles to authenticated;

drop policy if exists "public reads settings" on public.settings;
create policy "public reads settings" on public.settings for select to anon, authenticated using (true);
drop policy if exists "couple edits settings" on public.settings;
create policy "couple edits settings" on public.settings for update to authenticated using (true) with check (true);

drop policy if exists "public reads memories" on public.memories;
create policy "public reads memories" on public.memories for select to anon, authenticated using (true);
drop policy if exists "couple manages memories" on public.memories;
create policy "couple manages memories" on public.memories for all to authenticated using (true) with check (true);

drop policy if exists "public reads schedules" on public.schedules;
create policy "public reads schedules" on public.schedules for select to anon, authenticated using (true);
drop policy if exists "couple manages schedules" on public.schedules;
create policy "couple manages schedules" on public.schedules for all to authenticated using (true) with check (true);

drop policy if exists "couple manages household plan" on public.household_plan;
create policy "couple manages household plan" on public.household_plan for all to authenticated using (true) with check (true);

drop policy if exists "couple manages transactions" on public.transactions;
create policy "couple manages transactions" on public.transactions for all to authenticated using (true) with check (true);

drop policy if exists "couple manages invite" on public.partner_invite;
create policy "couple manages invite" on public.partner_invite for all to authenticated using (true) with check (true);

drop policy if exists "couple sees both profiles" on public.profiles;
create policy "couple sees both profiles" on public.profiles for select to authenticated using (true);
drop policy if exists "each edits own profile" on public.profiles;
create policy "each edits own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

/* ------------------------------------------------------------------ */
/* Penyimpanan file: hanya foto, maksimal 500 KB per file               */
/* ------------------------------------------------------------------ */

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('memories', 'memories', true, 512000, array['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('finance', 'finance', false, 512000, array['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Foto kenangan: siapa pun bisa melihat lewat URL publik; hanya kalian berdua yang bisa mengunggah atau menghapus.
drop policy if exists "couple manages memory photos" on storage.objects;
create policy "couple manages memory photos" on storage.objects for all to authenticated
  using (bucket_id = 'memories') with check (bucket_id = 'memories');

-- Bukti keuangan: bucket privat, dibuka lewat tautan sementara khusus akun yang login.
drop policy if exists "couple manages finance files" on storage.objects;
create policy "couple manages finance files" on storage.objects for all to authenticated
  using (bucket_id = 'finance') with check (bucket_id = 'finance');
