# 🦉 Ceria Belajar — Game Edukasi Interaktif untuk PAUD/TK

Aplikasi web game tanya-jawab untuk anak usia 4–6 tahun. Guru mengisi bank soal, mengelola kelas & murid, lalu memainkan permainan di proyektor/TV/tablet. Nama murid diacak dengan efek suara, soal dibacakan, dan jawaban benar/salah disambut suara dan animasi.

**Bisa dipakai online maupun offline.** Kalau internet mati di tengah pelajaran, permainan tetap jalan. Data otomatis terkirim ke Supabase begitu internet kembali.

---

## ✨ Fitur

| Bagian | Isi |
|---|---|
| 🏫 Kelas & Murid | Kelas dengan ikon & warna; murid dengan avatar hewan; nama panggilan (dibacakan); aktif/nonaktif; pindah kelas; **tempel banyak nama sekaligus** atau unggah CSV |
| 📚 Bank Soal | 4 tipe: pilihan ganda, benar/salah 👍👎, tebak gambar/suara, hitung benda. Emoji, gambar (dikompres otomatis), suara (unggah atau **rekam suara guru**). Kategori, tingkat kesulitan, pratinjau, duplikat, ekspor/impor JSON untuk berbagi soal |
| 🎁 Paket Soal | Susun soal menjadi satu permainan, atur urutan, ambil acak, tetapkan ke kelas |
| 🎮 Mode Main | 3 cara main: acak murid + soal, acak murid saja (tanya lisan), atau soal untuk satu kelas. Absensi harian, pengacak nama dengan drumroll, soal dibacakan (TTS), musik latar, confetti, bintang, layar juara, panel guru, pintasan keyboard |
| 📊 Laporan | Riwayat sesi, rekap per murid & per kategori, **catatan perkembangan otomatis**, ekspor CSV, cetak/PDF |
| 📴 Offline | PWA bisa dipasang di layar utama; semua fitur jalan tanpa internet; sinkron otomatis ke Supabase |
| 🔒 Keamanan | Login guru (Supabase Auth), PIN guru 4 angka, Row Level Security (tiap guru hanya melihat datanya sendiri) |

> Semua efek suara & musik latar **dibuat langsung oleh kode** (Web Audio API), jadi tidak ada file MP3, bebas hak cipta, dan selalu bisa offline. Guru juga bisa memakai musik latar sendiri dari menu Pengaturan.

---

## 🚀 Cara Memasang (±20 menit, tanpa coding)

### Langkah 1 — Buat database di Supabase
1. Daftar gratis di **https://supabase.com** → **New project**. Isi nama (mis. `ceria-belajar`), buat kata sandi database, pilih region **Southeast Asia (Singapore)**.
2. Tunggu proyek siap, lalu buka **SQL Editor → New query**.
3. Buka file `supabase/migrations/001_init.sql` dari folder ini, salin **seluruh isinya**, tempel, lalu klik **Run**. Harus muncul "Success".
4. Buka **Project Settings → API Keys**, lalu catat:
   - **Project URL** (mis. `https://abcd1234.supabase.co`)
   - **Publishable key** (diawali `sb_publishable_…`). Proyek lama bisa memakai *anon key* (`eyJ…`).
   > ⛔ **Jangan pernah** memakai *Secret key* / *service_role* di aplikasi ini.

### Langkah 2 — Atur login guru
Di Supabase buka **Authentication → URL Configuration**:
- **Site URL**: isi alamat GitHub Pages Anda (dari Langkah 3), mis. `https://namaanda.github.io/ceria-belajar/`

Di **Authentication → Sign In / Providers → Email**:
- *Confirm email* **aktif** (bawaan): guru harus klik tautan di email setelah mendaftar.
- Ingin langsung bisa masuk tanpa konfirmasi email? Matikan *Confirm email*.

### Langkah 3 — Publikasikan ke GitHub Pages
1. Buat akun di **https://github.com** → **New repository** → nama `ceria-belajar` → **Public** → Create.
2. Klik **uploading an existing file**, lalu seret **semua isi folder ini** (termasuk folder `.github`) → **Commit changes**.
   > Folder `.github` tersembunyi di Windows/Mac. Jika tidak ikut terunggah, buat manual: **Add file → Create new file** dengan nama `.github/workflows/deploy.yml`, lalu tempel isi file tersebut.
3. Buka **Settings → Pages → Source**: pilih **GitHub Actions**.
4. Buka **Settings → Secrets and variables → Actions → New repository secret**, lalu tambahkan dua secret:
   - `SUPABASE_URL` = Project URL
   - `SUPABASE_KEY` = Publishable key
5. Buka tab **Actions** → jalankan **Deploy ke GitHub Pages** (atau tunggu otomatis). Setelah centang hijau, aplikasi ada di `https://namaanda.github.io/ceria-belajar/`.

> Tanpa langkah 4 pun aplikasi tetap jalan. Guru bisa mengisi URL & key lewat **Pengaturan → Ubah koneksi**, atau memakai **mode tanpa akun** (data hanya di perangkat itu).

### Langkah 4 — Mulai pakai
1. Buka alamat aplikasi → **Daftar Guru Baru** → konfirmasi email → **Masuk**.
2. Di Beranda klik **Isi Data Contoh** untuk mencoba (2 kelas, 10 murid, 20 soal, 2 paket).
3. Buka **Pengaturan → Buat PIN** supaya anak tidak bisa keluar dari Mode Main.
4. Klik **🎮 Mulai Main**.

---

## 📲 Memasang di Tablet/HP/Laptop (agar bisa offline)

- **Android (Chrome):** buka aplikasi → menu ⋮ → **Tambahkan ke layar utama / Instal aplikasi**.
- **iPad/iPhone (Safari):** tombol Bagikan → **Tambah ke Layar Utama**.
- **Laptop (Chrome/Edge):** ikon ⊕ di ujung kanan kolom alamat → **Instal**.

Buka aplikasi **sekali saat online** (setelah login) supaya semua file & data tersimpan. Di **Pengaturan**, tekan **📥 Unduh semua gambar & suara soal untuk offline**.

**Suara pembaca soal (TTS)** memakai suara bawaan perangkat. Di Android: *Pengaturan → Sistem → Bahasa → Output text-to-speech → Google → Instal data suara → Bahasa Indonesia*.

### Menguji mode offline
1. Buka aplikasi, login, tunggu status di kanan atas **🟢 Online**.
2. Matikan Wi-Fi/data. Status berubah jadi **🟠 Offline**.
3. Tambah murid atau mainkan game: semua tetap jalan. Status menunjukkan jumlah perubahan yang tertunda.
4. Nyalakan internet lagi: status jadi **Menyinkronkan…** lalu **Online**. Cek di Supabase (**Table Editor**), datanya sudah masuk.

---

## 🎮 Tips di Kelas

| Tombol / Pintasan | Fungsi |
|---|---|
| **Spasi / Enter** | Acak nama / lanjut ke soal berikutnya |
| **B** / **S** | Guru menandai jawaban **B**enar / **S**alah |
| **M** | Bisukan / nyalakan suara |
| ⚙️ (kanan atas) | Panel guru: volume, musik, suara baca, lewati soal, acak ulang, selesai |
| ⛶ | Layar penuh |
| ✕ | Keluar (meminta PIN jika sudah dibuat) |

- Sentuh nama murid di layar persiapan untuk menandai **tidak hadir**. Murid itu tidak akan ikut diacak hari ini.
- "Semua murid dapat giliran dulu" memastikan tidak ada anak yang terlewat.
- Laporan → **Rekap Murid → 📝** memberi kalimat siap pakai untuk laporan perkembangan anak.

---

## 🗂️ Struktur Proyek

```
ceria-belajar/
├── index.html              Halaman utama
├── config.js               URL & publishable key Supabase (ditulis otomatis saat deploy)
├── sw.js                   Service worker (mode offline)
├── manifest.webmanifest    Data PWA (nama, ikon)
├── css/app.css             Seluruh tampilan
├── js/
│   ├── app.js              Router & kerangka
│   ├── db.js               Penyimpanan lokal (IndexedDB)
│   ├── store.js            Simpan/hapus data + antrean sinkron
│   ├── sync.js             Sinkronisasi ⇄ Supabase (push, pull, upload media)
│   ├── supabase.js         Klien Supabase via REST (Auth, Database, Storage)
│   ├── auth.js             Login, mode lokal, PIN
│   ├── audio.js            Efek suara, musik latar, TTS
│   ├── qview.js            Tampilan soal untuk anak
│   ├── confetti.js, mascot.js, seed.js, util.js
│   └── pages/              Beranda, Kelas, Murid, Bank Soal, Paket, Main, Laporan, Pengaturan, Login
├── assets/                 Ikon & font (Comic Relief, lisensi OFL)
├── supabase/migrations/001_init.sql   Skema database + keamanan (RLS) + Storage
└── .github/workflows/deploy.yml       Deploy otomatis ke GitHub Pages
```

Tidak ada proses build dan tidak perlu `npm install`: semuanya HTML, CSS, dan JavaScript murni.

### Menjalankan di komputer sendiri
Service worker butuh alamat `http://localhost`, jadi file tidak bisa dibuka langsung dengan klik ganda. Jalankan:
```bash
cd ceria-belajar
python3 -m http.server 8080      # atau: npx serve .
```
lalu buka `http://localhost:8080`.

### Merilis perubahan
Cukup commit ke `main`. Workflow otomatis memberi versi cache baru, dan pengguna mendapat versi terbaru setelah aplikasi ditutup lalu dibuka lagi.

---

## 🔁 Pindah ke Proyek Supabase Baru

1. Di proyek baru, jalankan `supabase/migrations/001_init.sql` di **SQL Editor**, lalu atur **Site URL** (Langkah 2).
2. Di aplikasi yang **masih tersambung ke proyek lama**, setiap guru membuka **Pengaturan → ⬇️ Unduh cadangan**. File cadangan sudah memuat gambar & suara soal, jadi tetap aman walau proyek lama nanti dihapus.
3. Ganti kunci ke proyek baru (Secrets `SUPABASE_URL` & `SUPABASE_KEY` lalu deploy ulang, atau **Pengaturan → Ubah koneksi**).
4. Setiap guru **Daftar Guru Baru** di proyek baru (akun login tidak ikut pindah), **Masuk**, lalu **Pengaturan → ⬆️ Pulihkan dari cadangan**. Data, gambar, dan suara otomatis diunggah ke proyek baru.
5. Cek di **Table Editor** proyek baru. Setelah semua guru selesai, proyek lama boleh dihapus.

## 💤 Mencegah Supabase "Tertidur" (paket gratis)

Supabase mem-pause proyek gratis yang tidak ada aktivitas database selama 7 hari. Selama hari sekolah hal ini tidak terjadi (setiap sinkronisasi dihitung aktivitas), tetapi bisa terjadi saat libur panjang. Pencegahannya:

1. Jalankan `supabase/migrations/002_keepalive.sql` di **SQL Editor** (membuat fungsi `ping()` yang hanya mengembalikan jam server).
2. Workflow `.github/workflows/keepalive.yml` otomatis memanggil `ping()` **setiap 3 hari** memakai Secrets `SUPABASE_URL` & `SUPABASE_KEY`. Cek hasilnya di tab **Actions → Jaga Supabase tetap aktif** (centang hijau = aman). Bisa juga dijalankan manual lewat **Run workflow**.
3. GitHub mematikan jadwal di repo publik jika 60 hari tanpa aktivitas. Workflow ini menjaga dirinya sendiri dan, bila perlu, membuat catatan kecil di `.github/keepalive.txt`.
4. Tetap **Unduh cadangan** (Pengaturan) sebelum libur panjang, karena paket gratis tidak punya backup harian.

Jika proyek terlanjur di-pause: buka dashboard Supabase → pilih proyek → **Resume project**. Data tetap utuh, dan aplikasi tetap bisa dipakai offline selama menunggu.

Disarankan: jalankan juga `supabase/migrations/003_hardening.sql` setelah `001` dan `002` (pengamanan tambahan sesuai saran Security Advisor Supabase; sudah diterapkan di proyek ceria-belajar).

## 🔐 Data & Privasi

- Setiap guru hanya bisa membaca/mengubah datanya sendiri (Row Level Security di semua tabel).
- Yang disimpan: nama kelas, nama & nama panggilan murid, avatar **emoji** (bukan foto anak), soal, dan hasil jawaban.
- Gambar/suara soal disimpan di bucket `question-media`. Bucket ini bisa **dibaca publik** lewat tautannya (agar cepat & bisa di-cache offline), jadi **jangan unggah foto anak** sebagai gambar soal. Hanya guru pemilik yang bisa mengunggah/menghapus.
- Mode tanpa akun: data hanya ada di browser perangkat itu. Gunakan **Pengaturan → Unduh cadangan** secara berkala.

## ⚠️ Hal yang Perlu Diketahui

- **Ganti guru di perangkat yang sama:** saat guru lain login, data lokal guru sebelumnya dibersihkan. Pastikan status **Online** (semua tersinkron) sebelum keluar.
- **Konflik:** jika dua perangkat mengubah data yang sama saat offline, perubahan **yang terakhir** yang dipakai.
- **File Excel (.xlsx)** tidak dibaca langsung. Tempel nama dari Excel ke kotak "Tambah Banyak", atau simpan sebagai CSV.
- **Musik latar sendiri** hanya tersimpan di perangkat tempat diunggah.
- **Supabase gratis** akan "tidur" jika 7 hari tidak dipakai. Buka dashboard Supabase untuk membangunkannya. Aplikasi tetap jalan offline selama itu.

## 🛠️ Masalah Umum

| Gejala | Solusi |
|---|---|
| "Server tidak bisa dihubungi" saat simpan koneksi | Periksa Project URL (harus `https://…supabase.co`) dan publishable key; pastikan proyek Supabase tidak sedang tidur |
| Daftar berhasil tapi tidak bisa masuk | Klik tautan konfirmasi di email (cek folder spam), atau matikan *Confirm email* |
| Tautan konfirmasi membuka localhost | Atur **Site URL** di Supabase (Langkah 2) |
| Status "Gagal sinkron" / "Akses ditolak" | Pengaturan → Keluar → Masuk lagi. Pastikan SQL sudah dijalankan |
| Soal tidak dibacakan | Pasang suara Bahasa Indonesia di perangkat (lihat bagian TTS) dan cek Pengaturan → "Bacakan soal" |
| Tidak ada suara sama sekali | Sentuh layar sekali (browser mewajibkan sentuhan pertama), cek tombol 🔊 dan volume perangkat |
| Versi baru tidak muncul | Tutup semua tab/aplikasi lalu buka lagi |

---

Dibuat dengan ❤️ untuk guru PAUD Indonesia. Maskot "Oli si Burung Hantu" dan semua suara adalah karya orisinal. Font *Comic Relief* berlisensi SIL Open Font License (lihat `assets/fonts/OFL.txt`).
