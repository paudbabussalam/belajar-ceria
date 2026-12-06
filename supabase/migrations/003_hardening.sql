-- =====================================================================
-- Ceria Belajar — pengamanan tambahan (saran Supabase Security Advisor)
-- Aman dijalankan ulang.
-- =====================================================================
-- Kunci search_path fungsi trigger sinkronisasi
alter function public.sync_row() set search_path = '';

-- Fungsi trigger pembuat profil tidak perlu bisa dipanggil lewat API (/rest/v1/rpc)
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.sync_row() from public, anon, authenticated;
