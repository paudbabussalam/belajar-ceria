// Konfigurasi Supabase.
// Saat deploy lewat GitHub Actions, file ini ditulis ulang otomatis dari GitHub Secrets
// (SUPABASE_URL dan SUPABASE_KEY). Bisa juga diisi langsung di sini,
// atau diisi guru lewat menu Pengaturan di aplikasi.
// Gunakan PUBLISHABLE key (sb_publishable_...) — memang aman terlihat publik karena
// keamanan data dijaga oleh Row Level Security. JANGAN PERNAH memakai secret key di sini.
window.CERIA_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_KEY: ''
};
