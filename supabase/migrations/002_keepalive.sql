-- =====================================================================
-- Ceria Belajar — fungsi ping untuk menjaga proyek Supabase tetap aktif
-- Dipanggil otomatis oleh .github/workflows/keepalive.yml setiap 3 hari
-- agar proyek paket gratis tidak di-pause karena tidak aktif.
-- Hanya mengembalikan jam server; tidak membaca atau mengubah data apa pun.
-- Aman dijalankan ulang.
-- =====================================================================
create or replace function public.ping()
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$ select now() $$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;

comment on function public.ping() is 'Keep-alive Ceria Belajar: dipanggil terjadwal agar proyek tidak di-pause.';
