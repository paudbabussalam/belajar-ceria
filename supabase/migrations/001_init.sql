-- =====================================================================
-- Ceria Belajar — skema database Supabase
-- Jalankan sekali di Supabase: Dashboard > SQL Editor > New query >
-- tempel seluruh isi file ini > Run.
-- Aman dijalankan ulang (idempotent).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- PROFIL GURU (dibuat otomatis saat guru mendaftar)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  nama_guru     text,
  nama_sekolah  text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nama_guru, nama_sekolah)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nama_guru', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'nama_sekolah'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- TABEL DATA (semua punya kolom sinkronisasi yang sama)
--   id                : UUID dibuat di perangkat (aman untuk offline)
--   teacher_id        : pemilik data (guru)
--   updated_at        : waktu ubah menurut perangkat (untuk last-write-wins)
--   deleted_at        : soft delete (agar penghapusan ikut tersinkron)
--   server_updated_at : waktu diterima server (untuk menarik perubahan)
-- ---------------------------------------------------------------------
create table if not exists public.classes (
  id                uuid primary key default gen_random_uuid(),
  teacher_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nama              text not null,
  tahun_ajaran      text,
  warna             text,
  ikon              text,
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  server_updated_at timestamptz not null default now()
);

create table if not exists public.students (
  id                uuid primary key default gen_random_uuid(),
  teacher_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  class_id          uuid not null references public.classes(id) on delete cascade,
  nama_lengkap      text not null,
  nama_panggilan    text,
  avatar            text,
  aktif             boolean not null default true,
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  server_updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id                uuid primary key default gen_random_uuid(),
  teacher_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nama              text not null,
  ikon              text,
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  server_updated_at timestamptz not null default now()
);

create table if not exists public.questions (
  id                uuid primary key default gen_random_uuid(),
  teacher_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category_id       uuid references public.categories(id) on delete set null,
  tipe              text not null check (tipe in ('pilihan_ganda','benar_salah','tebak','hitung')),
  pertanyaan        text not null,
  teks_tts          text,
  emoji             text,
  jumlah            int,
  gambar_url        text,
  audio_url         text,
  pilihan           jsonb not null default '[]'::jsonb,
  jawaban_benar     text not null,
  kesulitan         text not null default 'mudah' check (kesulitan in ('mudah','sedang','sulit')),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  server_updated_at timestamptz not null default now()
);

create table if not exists public.question_sets (
  id                uuid primary key default gen_random_uuid(),
  teacher_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nama              text not null,
  deskripsi         text,
  class_ids         jsonb not null default '[]'::jsonb,
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  server_updated_at timestamptz not null default now()
);

create table if not exists public.question_set_items (
  id                uuid primary key default gen_random_uuid(),
  teacher_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  set_id            uuid not null references public.question_sets(id) on delete cascade,
  question_id       uuid not null references public.questions(id) on delete cascade,
  urutan            int not null default 0,
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  server_updated_at timestamptz not null default now()
);

create table if not exists public.game_sessions (
  id                uuid primary key default gen_random_uuid(),
  teacher_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  class_id          uuid references public.classes(id) on delete set null,
  set_id            uuid references public.question_sets(id) on delete set null,
  judul             text,
  mode              text,
  mulai             timestamptz not null default now(),
  selesai           timestamptz,
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  server_updated_at timestamptz not null default now()
);

create table if not exists public.answers (
  id                uuid primary key default gen_random_uuid(),
  teacher_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id        uuid not null references public.game_sessions(id) on delete cascade,
  student_id        uuid references public.students(id) on delete set null,
  question_id       uuid references public.questions(id) on delete set null,
  benar             boolean not null,
  percobaan         int not null default 1,
  dijawab_pada      timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  server_updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- TRIGGER SINKRONISASI
--  * server_updated_at selalu diisi jam server
--  * last-write-wins: perubahan yang LEBIH LAMA dari data di server diabaikan
--  * pemilik data (teacher_id) tidak boleh diganti
-- ---------------------------------------------------------------------
create or replace function public.sync_row()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    if new.updated_at < old.updated_at then
      return old;               -- data kiriman lebih lama: abaikan
    end if;
    new.teacher_id := old.teacher_id;
  end if;
  new.server_updated_at := clock_timestamp();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['classes','students','categories','questions',
                           'question_sets','question_set_items','game_sessions','answers']
  loop
    execute format('drop trigger if exists trg_sync_row on public.%I', t);
    execute format('create trigger trg_sync_row before insert or update on public.%I
                    for each row execute function public.sync_row()', t);
    execute format('create index if not exists %I on public.%I (teacher_id, server_updated_at)',
                   'idx_' || t || '_sync', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "pemilik data" on public.%I', t);
    execute format('create policy "pemilik data" on public.%I for all to authenticated
                    using (teacher_id = auth.uid()) with check (teacher_id = auth.uid())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

create index if not exists idx_students_class on public.students (class_id);
create index if not exists idx_answers_session on public.answers (session_id);
create index if not exists idx_set_items_set on public.question_set_items (set_id);

-- RLS profil
alter table public.profiles enable row level security;
drop policy if exists "profil sendiri" on public.profiles;
create policy "profil sendiri" on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
grant select, insert, update on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- STORAGE: gambar & audio soal
-- Bucket publik untuk dibaca (gambar soal bukan data pribadi),
-- tetapi tiap guru hanya bisa menulis di foldernya sendiri: <uid>/...
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('question-media', 'question-media', true)
on conflict (id) do update set public = true;

drop policy if exists "media: baca milik sendiri"  on storage.objects;
drop policy if exists "media: unggah milik sendiri" on storage.objects;
drop policy if exists "media: ubah milik sendiri"  on storage.objects;
drop policy if exists "media: hapus milik sendiri" on storage.objects;

create policy "media: baca milik sendiri" on storage.objects for select to authenticated
  using (bucket_id = 'question-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media: unggah milik sendiri" on storage.objects for insert to authenticated
  with check (bucket_id = 'question-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media: ubah milik sendiri" on storage.objects for update to authenticated
  using (bucket_id = 'question-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media: hapus milik sendiri" on storage.objects for delete to authenticated
  using (bucket_id = 'question-media' and (storage.foldername(name))[1] = auth.uid()::text);
