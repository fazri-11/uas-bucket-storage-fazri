-- ============================================================================
-- Cloud Bucket Storage (Institusi Pendidikan) - Supabase Schema & Storage
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Extension untuk UUID generator
create extension if not exists "pgcrypto";

-- 2. Tabel buckets (menyimpan daftar bucket logis institusi)
create table if not exists public.buckets (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now(),
  constraint buckets_name_not_empty check (char_length(trim(name)) > 0)
);

-- 3. Tabel folders (mendukung folder & subfolder bertingkat di dalam bucket)
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  bucket_id uuid not null references public.buckets(id) on delete cascade,
  parent_id uuid references public.folders(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  constraint folders_name_not_empty check (char_length(trim(name)) > 0)
);

-- Mencegah duplikasi nama folder pada parent & bucket yang sama
create unique index if not exists idx_folders_unique_name_per_parent
  on public.folders (
    bucket_id,
    coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(name)
  );

create index if not exists idx_folders_bucket_parent
  on public.folders (bucket_id, parent_id);

-- 4. Tabel files (metadata file yang terunggah ke Supabase Storage)
create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  bucket_id uuid not null references public.buckets(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete cascade,
  name text not null,
  size bigint not null default 0,
  mime_type text not null,
  extension text not null,
  storage_path text not null unique,
  created_at timestamptz not null default now(),
  constraint files_name_not_empty check (char_length(trim(name)) > 0),
  constraint files_size_non_negative check (size >= 0)
);

create index if not exists idx_files_bucket_folder
  on public.files (bucket_id, folder_id);

create index if not exists idx_files_name_search
  on public.files (lower(name));

-- 5. Row Level Security (RLS) untuk akses simulasi publik via anon key
alter table public.buckets enable row level security;
alter table public.folders enable row level security;
alter table public.files enable row level security;

drop policy if exists "Allow all buckets operations" on public.buckets;
create policy "Allow all buckets operations"
  on public.buckets
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow all folders operations" on public.folders;
create policy "Allow all folders operations"
  on public.folders
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow all files operations" on public.files;
create policy "Allow all files operations"
  on public.files
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- 6. Supabase Storage bucket fisik untuk menampung objek file
insert into storage.buckets (id, name, public, file_size_limit)
values ('cloud-storage', 'cloud-storage', true, 52428800) -- batas 50 MB per file
on conflict (id) do update
set public = excluded.public;

-- Kebijakan akses Supabase Storage (bucket 'cloud-storage')
drop policy if exists "Public read cloud-storage" on storage.objects;
create policy "Public read cloud-storage"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'cloud-storage');

drop policy if exists "Public insert cloud-storage" on storage.objects;
create policy "Public insert cloud-storage"
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'cloud-storage');

drop policy if exists "Public update cloud-storage" on storage.objects;
create policy "Public update cloud-storage"
  on storage.objects
  for update
  to anon, authenticated
  using (bucket_id = 'cloud-storage')
  with check (bucket_id = 'cloud-storage');

drop policy if exists "Public delete cloud-storage" on storage.objects;
create policy "Public delete cloud-storage"
  on storage.objects
  for delete
  to anon, authenticated
  using (bucket_id = 'cloud-storage');

-- 7. Data awal simulasi (opsional)
insert into public.buckets (name)
values
  ('bucket-akademik'),
  ('bucket-administrasi')
on conflict (name) do nothing;
