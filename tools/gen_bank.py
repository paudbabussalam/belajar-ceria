"""Generator bank soal PAUD (4–6 tahun) → assets/bank-soal-paud.json
Disusun mengacu elemen Capaian Pembelajaran PAUD Kurikulum Merdeka:
  1) Nilai Agama & Budi Pekerti, 2) Jati Diri, 3) Dasar Literasi, Matematika, Sains, Teknologi, Rekayasa & Seni.
Hanya memakai emoji Unicode ≤ 12.0 agar tampil di papan interaktif/tablet Android 11.
Tingkat: mudah ≈ 4 th, sedang ≈ 5 th, sulit ≈ 6 th.
"""
import json, uuid, random, sys

random.seed(2026)
CATS = []      # (id, nama, ikon, aspek)
SOAL = []

def cat(nama, ikon, aspek):
    cid = str(uuid.uuid4()); CATS.append({'id': cid, 'nama': nama, 'ikon': ikon, 'aspek': aspek}); return cid

def _opts(choices):
    out = []
    for c in choices:
        if isinstance(c, str): c = (c, '')
        out.append({'id': str(uuid.uuid4()), 'teks': c[0], 'emoji': c[1], 'gambar': None})
    return out

def pg(k, q, emoji, choices, benar, lvl='mudah', tts=None, tipe='pilihan_ganda'):
    """choices: list of 'teks' atau (teks, emoji); benar = indeks jawaban benar"""
    p = _opts(choices)
    SOAL.append({'kategori_id': k, 'tipe': tipe, 'pertanyaan': q, 'teks_tts': tts, 'emoji': emoji, 'jumlah': None,
                 'kesulitan': lvl, 'gambar': None, 'audio': None, 'pilihan': p, 'jawaban_benar': p[benar]['id']})

def tb(k, q, emoji, choices, benar, lvl='mudah', tts=None):
    """Tebak: anak harus MENYEBUT nama gambar, jadi pilihan hanya berupa tulisan (tanpa gambar
    yang sama dengan soal) dan pilihan ikut dibacakan supaya anak yang belum bisa membaca tetap bisa."""
    names = [c if isinstance(c, str) else c[0] for c in choices]
    if tts is None and len(names) > 1:
        tts = f"{q} {', '.join(names[:-1])}, atau {names[-1]}?"
    pg(k, q, emoji, [(n, '') for n in names], benar, lvl, tts, tipe='tebak')

def bs(k, q, emoji, benar, lvl='mudah', tts=None):
    SOAL.append({'kategori_id': k, 'tipe': 'benar_salah', 'pertanyaan': q, 'teks_tts': tts, 'emoji': emoji, 'jumlah': None,
                 'kesulitan': lvl, 'gambar': None, 'audio': None,
                 'pilihan': [{'id': 'benar', 'teks': 'Benar', 'emoji': '👍', 'gambar': None}, {'id': 'salah', 'teks': 'Salah', 'emoji': '👎', 'gambar': None}],
                 'jawaban_benar': 'benar' if benar else 'salah'})

def ht(k, emoji, n, lvl=None, q='Ada berapa banyak?', tts=None):
    cands = [x for x in (n - 2, n - 1, n + 1, n + 2) if x >= 1]
    random.shuffle(cands)
    nums = sorted([n] + cands[:2])
    p = _opts([str(x) for x in nums])
    SOAL.append({'kategori_id': k, 'tipe': 'hitung', 'pertanyaan': q, 'teks_tts': tts, 'emoji': emoji, 'jumlah': n,
                 'kesulitan': lvl or ('mudah' if n <= 5 else 'sedang' if n <= 8 else 'sulit'), 'gambar': None, 'audio': None,
                 'pilihan': p, 'jawaban_benar': p[nums.index(n)]['id']})

# =====================================================================
# 1. NILAI AGAMA & BUDI PEKERTI (universal, untuk semua agama)
# =====================================================================
K = cat('Budi Pekerti', '🤲', 'Nilai Agama & Budi Pekerti')
bs(K, 'Sebelum makan, kita berdoa dulu.', '🍽️', True)
bs(K, 'Sebelum tidur, kita berdoa.', '🛏️', True)
bs(K, 'Kalau berbuat salah, kita minta maaf.', '🙏', True)
bs(K, 'Merebut mainan teman itu perbuatan baik.', '🧸', False)
bs(K, 'Kita berkata jujur walaupun takut dimarahi.', '😊', True, 'sedang')
bs(K, 'Membuang sampah ke sungai itu baik.', '🗑️', False)
bs(K, 'Berbagi makanan dengan teman itu baik.', '🍪', True)
bs(K, 'Kita boleh memukul teman kalau sedang marah.', '😠', False, 'sedang')
pg(K, 'Kalau dibantu teman, kita bilang apa?', '🧒', [('Terima kasih', '😊'), ('Pergi sana', '😠'), ('Tidak mau', '🙅')], 0)
pg(K, 'Kalau ingin meminjam pensil teman, kita bilang apa?', '✏️', [('Tolong pinjam, ya', '🙏'), ('Ambil saja', '✊'), ('Diam saja', '😶')], 0)
pg(K, 'Bertemu guru di pagi hari, kita mengucapkan…', '👩‍🏫', [('Selamat pagi', '☀️'), ('Selamat tidur', '😴'), ('Dadah', '👋')], 0)
pg(K, 'Ada teman jatuh dan menangis. Apa yang kita lakukan?', '😢', [('Menolong', '🤗'), ('Menertawakan', '😆'), ('Meninggalkan', '🚶')], 0, 'sedang')
pg(K, 'Siapa yang menciptakan matahari, bulan, dan bintang?', '🌞', [('Tuhan', '✨'), ('Ayah', '👨'), ('Teman', '🧒')], 0, 'sedang')
pg(K, 'Mana sikap yang baik saat teman berbicara?', '🗣️', [('Mendengarkan', '👂'), ('Berteriak', '📢'), ('Pergi', '🏃')], 0, 'sedang')
pg(K, 'Selesai bermain, mainan sebaiknya…', '🧸', [('Dirapikan', '📦'), ('Dibuang', '🗑️'), ('Dibiarkan berantakan', '💥')], 0)
bs(K, 'Kita harus menyayangi hewan dan tumbuhan.', '🌱', True)
bs(K, 'Antre itu perbuatan yang baik.', '🧍', True, 'sedang', 'Mengantre itu perbuatan yang baik.')
pg(K, 'Teman punya agama yang berbeda. Kita harus…', '🤝', [('Tetap berteman baik', '😊'), ('Menjauhinya', '🙅'), ('Mengejeknya', '😝')], 0, 'sulit')

# =====================================================================
# 2. JATI DIRI: EMOSI, DIRI SENDIRI & KESELAMATAN
# =====================================================================
K = cat('Perasaan & Diri', '😊', 'Jati Diri')
tb(K, 'Wajah ini sedang merasa apa?', '😄', [('Senang', '😄'), ('Sedih', '😢'), ('Marah', '😠')], 0)
tb(K, 'Wajah ini sedang merasa apa?', '😢', [('Senang', '😄'), ('Sedih', '😢'), ('Kaget', '😲')], 1)
tb(K, 'Wajah ini sedang merasa apa?', '😠', [('Marah', '😠'), ('Mengantuk', '😴'), ('Senang', '😄')], 0)
tb(K, 'Wajah ini sedang merasa apa?', '😨', [('Takut', '😨'), ('Senang', '😄'), ('Lapar', '🍽️')], 0, 'sedang')
tb(K, 'Wajah ini sedang merasa apa?', '😴', [('Mengantuk', '😴'), ('Marah', '😠'), ('Senang', '😄')], 0)
tb(K, 'Wajah ini sedang merasa apa?', '😲', [('Kaget', '😲'), ('Sedih', '😢'), ('Mengantuk', '😴')], 0, 'sedang')
pg(K, 'Dapat hadiah ulang tahun, rasanya…', '🎁', [('Senang', '😄'), ('Sedih', '😢'), ('Marah', '😠')], 0)
pg(K, 'Kalau sedang marah, sebaiknya kita…', '😠', [('Tarik napas pelan-pelan', '🌬️'), ('Melempar barang', '💥'), ('Memukul teman', '👊')], 0, 'sedang')
pg(K, 'Kalau tersesat di pasar, kita minta tolong kepada…', '🏪', [('Satpam atau petugas', '👮'), ('Orang asing yang mengajak pergi', '🚗'), ('Tidak ada', '🙅')], 0, 'sulit')
bs(K, 'Kita boleh ikut orang asing yang memberi permen.', '🍬', False, 'sedang')
bs(K, 'Bagian tubuh yang tertutup baju dalam tidak boleh disentuh orang lain.', '🩲', True, 'sulit')
bs(K, 'Kalau ada yang membuat kita tidak nyaman, kita cerita ke ayah, ibu, atau guru.', '🗣️', True, 'sulit')
pg(K, 'Anak ini laki-laki atau perempuan?', '👦', [('Laki-laki', ''), ('Perempuan', '')], 0)
pg(K, 'Mana yang bisa kita lakukan sendiri?', '🧒', [('Memakai baju', '👕'), ('Menyetir mobil', '🚗'), ('Memasak di kompor', '🔥')], 0, 'sedang')
bs(K, 'Bermain korek api itu berbahaya.', '🔥', True)
bs(K, 'Kita boleh memasukkan jari ke stopkontak listrik.', '🔌', False)
pg(K, 'Saat menyeberang jalan, kita…', '🚦', [('Bergandengan dengan orang dewasa', '🤝'), ('Berlari sendiri', '🏃'), ('Sambil bermain bola', '⚽')], 0, 'sedang')

# =====================================================================
# 3. LITERASI: HURUF, BUNYI & KATA
# =====================================================================
K = cat('Huruf & Kata', '🔤', 'Dasar Literasi')
for L, w in [('A', 0), ('B', 1), ('I', 2), ('U', 0), ('M', 1), ('S', 2)]:
    others = [x for x in 'ABCDEIKMNOPRSTU' if x != L]
    random.shuffle(others)
    ch = others[:2]; ch.insert(w, L)
    pg(K, f'Mana huruf {L}?', '🔤', [(x, '') for x in ch], w, 'mudah')
for L in ['K', 'O', 'R', 'T', 'N', 'P']:
    others = [x for x in 'ABCDEGHKLMNOPRSTW' if x != L]
    random.shuffle(others)
    ch = others[:2] + [L]; random.shuffle(ch)
    tb(K, 'Huruf apa ini?', L, [(x, '') for x in ch], ch.index(L), 'sedang', 'Huruf apa ini?')
for word, emo, L, ch in [('Bola', '⚽', 'B', ['B', 'D', 'P']), ('Ikan', '🐟', 'I', ['A', 'I', 'U']), ('Kucing', '🐱', 'K', ['G', 'K', 'S']),
                         ('Mobil', '🚗', 'M', ['M', 'N', 'W']), ('Sapi', '🐮', 'S', ['C', 'S', 'Z']), ('Topi', '🎩', 'T', ['D', 'P', 'T']),
                         ('Rumah', '🏠', 'R', ['L', 'R', 'H']), ('Ular', '🐍', 'U', ['O', 'U', 'A'])]:
    pg(K, f'{word} diawali huruf apa?', emo, [(x, '') for x in ch], ch.index(L), 'sedang')
for word, emo, ch in [('BUKU', '📕', [('BUKU', ''), ('BOLA', ''), ('BAJU', '')]), ('IKAN', '🐟', [('IKAN', ''), ('ITIK', ''), ('INI', '')]),
                      ('SUSU', '🥛', [('SAPU', ''), ('SUSU', ''), ('SOTO', '')]), ('MATA', '👁️', [('MATA', ''), ('MAMA', ''), ('MEJA', '')])]:
    pg(K, 'Mana tulisan yang sesuai gambar?', emo, ch, [c[0] for c in ch].index(word), 'sulit')
pg(K, 'Kata mana yang berakhiran bunyi "-ku" seperti BUKU?', '📕', [('SAKU', '👖'), ('MEJA', ''), ('BOLA', '⚽')], 0, 'sulit', 'Kata mana yang bunyi akhirnya sama dengan buku?')
pg(K, 'Kata "MA-TA" terdiri dari berapa suku kata?', '👁️', [('1', ''), ('2', ''), ('3', '')], 1, 'sulit', 'Kata mata terdiri dari berapa suku kata? Ma, ta.')

# =====================================================================
# 4. MATEMATIKA: MEMBILANG & BILANGAN
# =====================================================================
K = cat('Angka & Membilang', '🔢', 'Dasar Matematika')
for emo, n in [('🍎', 2), ('🐥', 3), ('⭐', 4), ('🎈', 5), ('🐟', 6), ('🌸', 7), ('🚗', 8), ('🍌', 9), ('⚽', 10)]:
    ht(K, emo, n)
for emo, n, nama in [('🦋', 3, 'kupu-kupu'), ('🐝', 4, 'lebah'), ('🍪', 5, 'kue'), ('🐞', 6, 'kepik'), ('🍓', 7, 'stroberi'),
                     ('🐠', 8, 'ikan'), ('🌻', 9, 'bunga matahari'), ('🍊', 10, 'jeruk'), ('🐣', 2, 'anak ayam'), ('🧁', 1, 'kue mangkuk')]:
    ht(K, emo, n, q=f'Ada berapa {nama}?')
pg(K, 'Mana angka 3?', '🔢', [('3', ''), ('8', ''), ('5', '')], 0)
pg(K, 'Mana angka 7?', '🔢', [('1', ''), ('7', ''), ('4', '')], 1)
tb(K, 'Angka berapa ini?', '6', [('9', ''), ('6', ''), ('5', '')], 1, 'sedang', 'Angka berapa ini?')
tb(K, 'Angka berapa ini?', '9', [('6', ''), ('2', ''), ('9', '')], 2, 'sedang', 'Angka berapa ini?')
pg(K, 'Mana yang LEBIH BANYAK?', '⚖️', [('🍎 🍎', '') , ('🍎 🍎 🍎 🍎', ''), ('🍎', '')], 1, 'mudah', 'Mana yang lebih banyak?')
pg(K, 'Mana yang LEBIH SEDIKIT?', '⚖️', [('⭐ ⭐ ⭐', ''), ('⭐ ⭐ ⭐ ⭐ ⭐', ''), ('⭐', '')], 2, 'sedang', 'Mana yang lebih sedikit?')
pg(K, 'Setelah angka 4 adalah angka…', '🔢', [('3', ''), ('5', ''), ('6', '')], 1, 'sedang', 'Satu, dua, tiga, empat, lalu angka berapa?')
pg(K, 'Sebelum angka 8 adalah angka…', '🔢', [('7', ''), ('9', ''), ('6', '')], 0, 'sulit')
pg(K, '1, 2, 3, … angka berapa selanjutnya?', '🔢', [('5', ''), ('4', ''), ('2', '')], 1, 'mudah', 'Satu, dua, tiga, lalu angka berapa?')
pg(K, '2 apel ditambah 1 apel jadi berapa?', '🍎', [('2', ''), ('3', ''), ('4', '')], 1, 'sulit', 'Dua apel ditambah satu apel, jadi berapa apel?')
pg(K, 'Ada 3 burung, 1 terbang pergi. Sisa berapa?', '🐦', [('1', ''), ('2', ''), ('3', '')], 1, 'sulit', 'Ada tiga burung. Satu burung terbang pergi. Sisa berapa burung?')
pg(K, 'Kita punya berapa tangan?', '✋', [('1', ''), ('2', ''), ('5', '')], 1)
pg(K, 'Satu tangan punya berapa jari?', '🖐️', [('3', ''), ('4', ''), ('5', '')], 2, 'sedang')
pg(K, 'Kucing punya berapa kaki?', '🐱', [('2', ''), ('4', ''), ('6', '')], 1, 'sedang')

# =====================================================================
# 5. MATEMATIKA: BENTUK, UKURAN, POLA & POSISI
# =====================================================================
K = cat('Bentuk, Ukuran & Pola', '🔷', 'Dasar Matematika')
pg(K, 'Mana yang berbentuk LINGKARAN?', '🔍', [('Lingkaran', '🔵'), ('Segitiga', '🔺'), ('Persegi', '🟦')], 0, tts='Mana yang berbentuk lingkaran?')
pg(K, 'Mana yang berbentuk SEGITIGA?', '🔍', [('Persegi', '🟥'), ('Segitiga', '🔺'), ('Lingkaran', '🟢')], 1, tts='Mana yang berbentuk segitiga?')
pg(K, 'Mana yang berbentuk PERSEGI?', '🔍', [('Lingkaran', '🟡'), ('Bintang', '⭐'), ('Persegi', '🟩')], 2, tts='Mana yang berbentuk persegi?')
tb(K, 'Bentuk apa ini?', '❤️', [('Hati', '❤️'), ('Bintang', '⭐'), ('Bulan', '🌙')], 0)
tb(K, 'Bentuk apa ini?', '⭐', [('Lingkaran', '🔵'), ('Bintang', '⭐'), ('Hati', '❤️')], 1)
pg(K, 'Benda mana yang bentuknya bulat seperti lingkaran?', '⚪', [('Bola', '⚽'), ('Buku', '📕'), ('Pensil', '✏️')], 0, 'sedang')
pg(K, 'Mana hewan yang paling BESAR?', '📏', [('Semut', '🐜'), ('Gajah', '🐘'), ('Kucing', '🐱')], 1, tts='Mana hewan yang paling besar?')
pg(K, 'Mana hewan yang paling KECIL?', '📏', [('Semut', '🐜'), ('Sapi', '🐮'), ('Kuda', '🐴')], 0, tts='Mana hewan yang paling kecil?')
pg(K, 'Mana yang paling TINGGI?', '📏', [('Jerapah', '🦒'), ('Kelinci', '🐰'), ('Ayam', '🐔')], 0, 'sedang', 'Mana yang paling tinggi?')
pg(K, 'Lanjutkan polanya: 🔴 🔵 🔴 🔵 …', '🔁', [('Merah', '🔴'), ('Kuning', '🟡'), ('Hijau', '🟢')], 0, 'sedang', 'Merah, biru, merah, biru, lalu apa?')
pg(K, 'Lanjutkan polanya: 🍎 🍌 🍎 🍌 …', '🔁', [('Anggur', '🍇'), ('Apel', '🍎'), ('Jeruk', '🍊')], 1, 'sedang', 'Apel, pisang, apel, pisang, lalu apa?')
pg(K, 'Lanjutkan polanya: ⭐ ⭐ 🌙 ⭐ ⭐ …', '🔁', [('Bintang', '⭐'), ('Bulan', '🌙'), ('Matahari', '☀️')], 1, 'sulit', 'Bintang, bintang, bulan, bintang, bintang, lalu apa?')
pg(K, 'Lanjutkan polanya: 🐱 🐶 🐶 🐱 🐶 🐶 …', '🔁', [('Kucing', '🐱'), ('Anjing', '🐶'), ('Kelinci', '🐰')], 0, 'sulit', 'Kucing, anjing, anjing, kucing, anjing, anjing, lalu apa?')
pg(K, 'Kucing bersembunyi di BAWAH meja. Kucing ada di mana?', '🐱', [('Di atas', '⬆️'), ('Di bawah', '⬇️')], 1, 'sulit', 'Kucing bersembunyi di bawah meja. Kucing ada di atas, atau di bawah?')
pg(K, 'Mana yang lebih BERAT?', '⚖️', [('Semangka', '🍉'), ('Sebutir anggur', '🍇')], 0, 'sedang', 'Mana yang lebih berat, semangka atau sebutir anggur?')

# =====================================================================
# 6. SENI: WARNA
# =====================================================================
K = cat('Warna', '🎨', 'Dasar Seni')
for nama, emo, salah in [('MERAH', '🔴', [('Biru', '🔵'), ('Hijau', '🟢')]), ('KUNING', '🟡', [('Ungu', '🟣'), ('Merah', '🔴')]),
                         ('BIRU', '🔵', [('Kuning', '🟡'), ('Oranye', '🟠')]), ('HIJAU', '🟢', [('Merah', '🔴'), ('Cokelat', '🟤')])]:
    ch = salah + [(nama.capitalize(), emo)]; random.shuffle(ch)
    pg(K, f'Mana warna {nama}?', '🎨', ch, [c[0] for c in ch].index(nama.capitalize()), 'mudah', f'Mana warna {nama.lower()}?')
pg(K, 'Apa warna pisang yang matang?', '🍌', [('Kuning', '🟡'), ('Biru', '🔵'), ('Ungu', '🟣')], 0)
pg(K, 'Apa warna daun?', '🍃', [('Hijau', '🟢'), ('Merah', '🔴'), ('Hitam', '⚫')], 0)
pg(K, 'Apa warna langit saat cerah?', '☀️', [('Cokelat', '🟤'), ('Biru', '🔵'), ('Ungu', '🟣')], 1)
pg(K, 'Apa warna stroberi?', '🍓', [('Merah', '🔴'), ('Hijau', '🟢'), ('Biru', '🔵')], 0)
pg(K, 'Apa warna terong?', '🍆', [('Kuning', '🟡'), ('Ungu', '🟣'), ('Putih', '⚪')], 1, 'sedang')
pg(K, 'Apa warna wortel?', '🥕', [('Oranye', '🟠'), ('Biru', '🔵'), ('Hitam', '⚫')], 0, 'sedang')
pg(K, 'Bendera Indonesia berwarna…', '🇮🇩', [('Merah dan putih', '🔴⚪'), ('Biru dan kuning', '🔵🟡'), ('Hijau dan hitam', '🟢⚫')], 0, 'sedang')
pg(K, 'Merah dicampur kuning menjadi warna…', '🎨', [('Oranye', '🟠'), ('Hijau', '🟢'), ('Ungu', '🟣')], 0, 'sulit', 'Cat merah dicampur cat kuning menjadi warna apa?')
pg(K, 'Biru dicampur kuning menjadi warna…', '🎨', [('Merah', '🔴'), ('Hijau', '🟢'), ('Cokelat', '🟤')], 1, 'sulit', 'Cat biru dicampur cat kuning menjadi warna apa?')
pg(K, 'Lampu lalu lintas warna apa artinya BERHENTI?', '🚦', [('Merah', '🔴'), ('Hijau', '🟢'), ('Kuning', '🟡')], 0, 'sulit', 'Lampu lalu lintas warna apa artinya berhenti?')

# =====================================================================
# 7. SAINS: HEWAN
# =====================================================================
K = cat('Hewan', '🐾', 'Dasar Sains')
for emo, nama, alt in [('🐘', 'Gajah', [('Kuda', '🐴'), ('Sapi', '🐮')]), ('🦒', 'Jerapah', [('Zebra', '🦓'), ('Unta', '🐪')]),
                       ('🐢', 'Kura-kura', [('Katak', '🐸'), ('Ular', '🐍')]), ('🐔', 'Ayam', [('Bebek', '🦆'), ('Burung', '🐦')]),
                       ('🦁', 'Singa', [('Harimau', '🐯'), ('Kucing', '🐱')]), ('🐒', 'Monyet', [('Beruang', '🐻'), ('Panda', '🐼')])]:
    ch = alt + [(nama, emo)]; random.shuffle(ch)
    tb(K, 'Hewan apa ini?', emo, ch, [c[0] for c in ch].index(nama), 'mudah')
pg(K, 'Hewan apa yang bersuara "mooo"?', '🔊', [('Sapi', '🐮'), ('Kambing', '🐐'), ('Ayam', '🐔')], 0, tts='Hewan apa yang bersuara mooo?')
pg(K, 'Hewan apa yang bersuara "kukuruyuk"?', '🔊', [('Bebek', '🦆'), ('Ayam jago', '🐓'), ('Kucing', '🐱')], 1, tts='Hewan apa yang bersuara kukuruyuk?')
pg(K, 'Hewan apa yang bersuara "guk guk"?', '🔊', [('Anjing', '🐶'), ('Sapi', '🐮'), ('Burung', '🐦')], 0, tts='Hewan apa yang bersuara guk guk?')
pg(K, 'Hewan mana yang hidup di AIR?', '🌊', [('Ikan', '🐟'), ('Kucing', '🐱'), ('Ayam', '🐔')], 0, tts='Hewan mana yang hidup di air?')
pg(K, 'Hewan mana yang bisa TERBANG?', '☁️', [('Kupu-kupu', '🦋'), ('Siput', '🐌'), ('Kambing', '🐐')], 0, tts='Hewan mana yang bisa terbang?')
pg(K, 'Apa makanan kesukaan kelinci?', '🐰', [('Wortel', '🥕'), ('Ikan', '🐟'), ('Tulang', '🦴')], 0, 'sedang')
pg(K, 'Hewan apa yang menghasilkan SUSU untuk kita minum?', '🥛', [('Sapi', '🐮'), ('Ayam', '🐔'), ('Ikan', '🐟')], 0, 'sedang', 'Hewan apa yang menghasilkan susu untuk kita minum?')
pg(K, 'Hewan apa yang membuat madu?', '🍯', [('Lebah', '🐝'), ('Semut', '🐜'), ('Kupu-kupu', '🦋')], 0, 'sedang')
pg(K, 'Telur ayam menetas menjadi…', '🥚', [('Anak ayam', '🐥'), ('Ikan', '🐟'), ('Ulat', '🐛')], 0, 'sedang', 'Telur ayam kalau menetas menjadi apa?')
pg(K, 'Kupu-kupu berasal dari…', '🦋', [('Ulat', '🐛'), ('Ikan', '🐟'), ('Telur ayam', '🥚')], 0, 'sulit', 'Kupu-kupu awalnya berasal dari apa?')
pg(K, 'Katak waktu kecil disebut…', '🐸', [('Kecebong', ''), ('Anak ayam', '🐥'), ('Ulat', '🐛')], 0, 'sulit')
pg(K, 'Hewan mana yang hidup di HUTAN?', '🌳', [('Harimau', '🐯'), ('Ikan paus', '🐳'), ('Ayam', '🐔')], 0, 'sedang', 'Hewan mana yang hidup di hutan?')
pg(K, 'Hewan mana yang punya BELALAI?', '🔍', [('Gajah', '🐘'), ('Kuda', '🐴'), ('Babi', '🐷')], 0, tts='Hewan mana yang punya belalai?')
bs(K, 'Ikan bernapas di dalam air.', '🐟', True, 'sedang')
bs(K, 'Ayam bisa berenang di laut seperti ikan.', '🐔', False, 'sedang')
bs(K, 'Ular punya empat kaki.', '🐍', False, 'sulit')

# =====================================================================
# 8. SAINS: BUAH, SAYUR & MAKANAN SEHAT
# =====================================================================
K = cat('Buah, Sayur & Makanan', '🍎', 'Dasar Sains')
for emo, nama, alt in [('🍉', 'Semangka', [('Melon', '🍈'), ('Jeruk', '🍊')]), ('🍌', 'Pisang', [('Mangga', '🥭'), ('Nanas', '🍍')]),
                       ('🍇', 'Anggur', [('Ceri', '🍒'), ('Stroberi', '🍓')]), ('🍍', 'Nanas', [('Pisang', '🍌'), ('Kelapa', '🥥')]),
                       ('🥕', 'Wortel', [('Jagung', '🌽'), ('Terong', '🍆')]), ('🌽', 'Jagung', [('Wortel', '🥕'), ('Tomat', '🍅')])]:
    ch = alt + [(nama, emo)]; random.shuffle(ch)
    tb(K, 'Sayur apa ini?' if nama in ('Wortel', 'Jagung') else 'Buah apa ini?', emo, ch, [c[0] for c in ch].index(nama))
pg(K, 'Mana yang termasuk BUAH?', '🧺', [('Apel', '🍎'), ('Wortel', '🥕'), ('Brokoli', '🥦')], 0, 'sedang', 'Mana yang termasuk buah?')
pg(K, 'Mana yang termasuk SAYUR?', '🧺', [('Jeruk', '🍊'), ('Brokoli', '🥦'), ('Pisang', '🍌')], 1, 'sedang', 'Mana yang termasuk sayur?')
pg(K, 'Buah mana yang rasanya ASAM?', '😝', [('Lemon', '🍋'), ('Semangka', '🍉'), ('Pisang', '🍌')], 0, 'sedang', 'Buah mana yang rasanya asam?')
pg(K, 'Mana makanan yang SEHAT?', '💪', [('Sayur dan buah', '🥦'), ('Permen terus-menerus', '🍬'), ('Minuman bersoda', '🥤')], 0, tts='Mana makanan yang sehat?')
pg(K, 'Minuman yang paling baik untuk tubuh adalah…', '🥵', [('Air putih', '💧'), ('Minuman bersoda', '🥤'), ('Kopi', '☕')], 0, 'sedang')
bs(K, 'Makan permen terlalu banyak bisa membuat gigi berlubang.', '🍭', True, 'sedang')
bs(K, 'Buah harus dicuci dulu sebelum dimakan.', '🍎', True)
pg(K, 'Kelapa tumbuh di pohon apa?', '🥥', [('Pohon kelapa', '🌴'), ('Pohon cabai', '🌶️'), ('Rumput', '🌿')], 0, 'sulit')
pg(K, 'Nasi berasal dari tanaman…', '🍚', [('Padi', '🌾'), ('Jagung', '🌽'), ('Kelapa', '🥥')], 0, 'sulit', 'Nasi berasal dari tanaman apa?')
pg(K, 'Telur berasal dari hewan…', '🥚', [('Ayam', '🐔'), ('Sapi', '🐮'), ('Kucing', '🐱')], 0, 'sedang')

# =====================================================================
# 9. SAINS: ALAM, CUACA & TUMBUHAN
# =====================================================================
K = cat('Alam & Cuaca', '🌦️', 'Dasar Sains')
tb(K, 'Cuaca apa ini?', '🌧️', [('Hujan', '🌧️'), ('Cerah', '☀️'), ('Salju', '❄️')], 0)
tb(K, 'Cuaca apa ini?', '☀️', [('Hujan', '🌧️'), ('Cerah', '☀️'), ('Berangin', '🌬️')], 1)
pg(K, 'Kalau hujan, kita memakai…', '🌧️', [('Payung', '☂️'), ('Kacamata hitam', '🕶️'), ('Baju renang', '👙')], 0)
pg(K, 'Matahari terbit di waktu…', '☀️', [('Pagi', '🐓'), ('Malam', '🦉')], 0)
pg(K, 'Kapan kita bisa melihat bulan dan bintang?', '✨', [('Malam hari', '🌙'), ('Siang hari', '☀️')], 0)
pg(K, 'Apa yang dibutuhkan tanaman supaya tumbuh?', '🌱', [('Air dan cahaya matahari', '💧'), ('Permen', '🍬'), ('Mainan', '🧸')], 0, 'sedang')
pg(K, 'Setelah hujan, kadang muncul…', '🌧️', [('Pelangi', '🌈'), ('Salju', '❄️'), ('Bulan', '🌙')], 0, 'sedang')
pg(K, 'Es batu kalau kena panas akan…', '🧊', [('Mencair', '💧'), ('Membesar', '⬆️'), ('Terbang', '🎈')], 0, 'sulit', 'Es batu kalau kena panas akan jadi apa?')
pg(K, 'Benda mana yang TERAPUNG di air?', '🌊', [('Bebek karet', '🦆'), ('Batu bata', '🧱'), ('Paku', '🔩')], 0, 'sulit', 'Benda mana yang terapung di air?')
pg(K, 'Bagian tanaman yang ada di dalam tanah adalah…', '🌱', [('Akar', '🥕'), ('Bunga', '🌸'), ('Daun', '🍃')], 0, 'sulit')
pg(K, 'Kita tinggal di planet…', '🔭', [('Bumi', '🌍'), ('Bulan', '🌙'), ('Matahari', '☀️')], 0, 'sulit')
bs(K, 'Air hujan turun dari awan.', '☁️', True, 'sedang')
bs(K, 'Matahari bersinar di malam hari.', '☀️', False)
bs(K, 'Pohon membuat udara menjadi segar.', '🌳', True, 'sedang')

# =====================================================================
# 10. JATI DIRI: ANGGOTA TUBUH & PANCA INDRA
# =====================================================================
K = cat('Tubuh & Panca Indra', '👀', 'Jati Diri')
tb(K, 'Bagian tubuh apa ini?', '👁️', [('Mata', '👁️'), ('Telinga', '👂'), ('Hidung', '👃')], 0)
tb(K, 'Bagian tubuh apa ini?', '👂', [('Mulut', '👄'), ('Telinga', '👂'), ('Mata', '👁️')], 1)
tb(K, 'Bagian tubuh apa ini?', '👃', [('Kaki', '🦶'), ('Tangan', '✋'), ('Hidung', '👃')], 2)
pg(K, 'Untuk MELIHAT, kita memakai…', '🌈', [('Mata', '👁️'), ('Telinga', '👂'), ('Kaki', '🦶')], 0, tts='Untuk melihat, kita memakai apa?')
pg(K, 'Untuk MENDENGAR, kita memakai…', '🎵', [('Hidung', '👃'), ('Telinga', '👂'), ('Tangan', '✋')], 1, tts='Untuk mendengar, kita memakai apa?')
pg(K, 'Untuk MENCIUM bau bunga, kita memakai…', '🌸', [('Hidung', '👃'), ('Mata', '👁️'), ('Kaki', '🦶')], 0, tts='Untuk mencium bau bunga, kita memakai apa?')
pg(K, 'Untuk BERJALAN, kita memakai…', '🚶', [('Kaki', '🦶'), ('Telinga', '👂'), ('Hidung', '👃')], 0, tts='Untuk berjalan, kita memakai apa?')
pg(K, 'Rasa manis, asin, asam kita rasakan dengan…', '🍭', [('Lidah', '👅'), ('Rambut', '💇'), ('Kuku', '💅')], 0, 'sedang')
pg(K, 'Kita punya berapa mata?', '👀', [('1', ''), ('2', ''), ('3', '')], 1)
pg(K, 'Gigi kita gunakan untuk…', '🦷', [('Mengunyah makanan', '🍎'), ('Melihat', '👁️'), ('Berjalan', '🚶')], 0, 'sedang')
pg(K, 'Rasa gula itu…', '🍬', [('Manis', ''), ('Pahit', ''), ('Asin', '')], 0, 'sedang', 'Rasa gula itu manis, pahit, atau asin?')
pg(K, 'Rasa garam itu…', '🧂', [('Manis', ''), ('Asin', ''), ('Asam', '')], 1, 'sulit', 'Rasa garam itu manis, asin, atau asam?')
bs(K, 'Kita mendengar suara dengan mata.', '👁️', False)
bs(K, 'Kulit bisa merasakan dingin dan panas.', '✋', True, 'sedang')

# =====================================================================
# 11. KEBERSIHAN & HIDUP SEHAT
# =====================================================================
K = cat('Kebersihan & Kesehatan', '🧼', 'Jati Diri')
pg(K, 'Sebelum makan, kita harus…', '🍽️', [('Cuci tangan', '🧼'), ('Bermain tanah', '🟤'), ('Tidur', '😴')], 0)
pg(K, 'Untuk menyikat gigi, kita memakai…', '🦷', [('Sikat gigi', ''), ('Sisir', '💇'), ('Sendok', '🥄')], 0, tts='Untuk menyikat gigi, kita memakai apa?')
pg(K, 'Membuang sampah yang benar di…', '🥤', [('Tempat sampah', '🗑️'), ('Sungai', '🌊'), ('Jalan', '🛣️')], 0)
pg(K, 'Saat batuk atau bersin, kita menutup mulut dengan…', '🤧', [('Siku atau tisu', '💪'), ('Tidak perlu ditutup', '😮'), ('Tangan teman', '🤝')], 0, 'sedang')
pg(K, 'Berapa kali sehari kita menyikat gigi?', '🦷', [('Tidak pernah', '🙅'), ('2 kali, pagi dan malam', '🌅'), ('Sekali seminggu', '📅')], 1, 'sedang')
pg(K, 'Supaya badan kuat dan sehat, kita…', '💪', [('Olahraga', '🤸'), ('Bermain HP terus', '📱'), ('Tidak mau makan', '🙅')], 0, 'sedang')
pg(K, 'Kuku yang panjang sebaiknya…', '💅', [('Dipotong', '✂️'), ('Digigit', '😬'), ('Dibiarkan', '🤷')], 0, 'sedang')
bs(K, 'Mandi dua kali sehari membuat badan bersih.', '🛁', True)
bs(K, 'Tidur malam terlalu larut itu baik untuk anak.', '🌙', False, 'sedang')
bs(K, 'Setelah buang air, kita mencuci tangan dengan sabun.', '🧼', True)
bs(K, 'Kalau sakit, kita minum obat sendiri tanpa orang dewasa.', '💊', False, 'sulit')

# =====================================================================
# 12. LINGKUNGAN: KENDARAAN, PROFESI & TEMPAT
# =====================================================================
K = cat('Kendaraan & Profesi', '🚗', 'Dasar Teknologi & Lingkungan Sosial')
for emo, nama, alt in [('🚲', 'Sepeda', [('Mobil', '🚗'), ('Kereta', '🚆')]), ('✈️', 'Pesawat', [('Kapal', '🚢'), ('Bus', '🚌')]),
                       ('🚢', 'Kapal laut', [('Pesawat', '✈️'), ('Motor', '🏍️')]), ('🚒', 'Mobil pemadam kebakaran', [('Ambulans', '🚑'), ('Bus', '🚌')])]:
    ch = alt + [(nama, emo)]; random.shuffle(ch)
    tb(K, 'Kendaraan apa ini?', emo, ch, [c[0] for c in ch].index(nama))
pg(K, 'Kendaraan mana yang berjalan di LAUT?', '🌊', [('Kapal', '🚢'), ('Mobil', '🚗'), ('Kereta', '🚆')], 0, tts='Kendaraan mana yang berjalan di laut?')
pg(K, 'Kendaraan mana yang terbang di UDARA?', '☁️', [('Sepeda', '🚲'), ('Helikopter', '🚁'), ('Bus', '🚌')], 1, tts='Kendaraan mana yang terbang di udara?')
pg(K, 'Kendaraan yang mengangkut orang sakit adalah…', '🏥', [('Ambulans', '🚑'), ('Truk sampah', '🚛'), ('Becak', '🚲')], 0, 'sedang')
pg(K, 'Siapa yang mengobati orang sakit?', '🤒', [('Dokter', '👨‍⚕️'), ('Petani', '👨‍🌾'), ('Pilot', '👨‍✈️')], 0, 'sedang')
pg(K, 'Siapa yang memadamkan api kebakaran?', '🔥', [('Pemadam kebakaran', '👨‍🚒'), ('Guru', '👩‍🏫'), ('Koki', '👨‍🍳')], 0, 'sedang')
pg(K, 'Siapa yang menanam padi di sawah?', '🌾', [('Petani', '👨‍🌾'), ('Polisi', '👮'), ('Dokter', '👩‍⚕️')], 0, 'sedang')
pg(K, 'Siapa yang mengajar di sekolah?', '🏫', [('Guru', '👩‍🏫'), ('Pilot', '👨‍✈️'), ('Nelayan', '🎣')], 0)
pg(K, 'Siapa yang menerbangkan pesawat?', '✈️', [('Pilot', '👨‍✈️'), ('Petani', '👨‍🌾'), ('Koki', '👨‍🍳')], 0, 'sulit')
pg(K, 'Kalau sakit gigi, kita pergi ke…', '🦷', [('Dokter gigi', '🏥'), ('Pasar', '🏪'), ('Kebun binatang', '🦁')], 0, 'sulit')
pg(K, 'Tempat membeli sayur dan ikan adalah…', '🐟', [('Pasar', '🏪'), ('Rumah sakit', '🏥'), ('Sekolah', '🏫')], 0, 'sedang')
pg(K, 'Alat untuk menelepon adalah…', '📞', [('Telepon', '📱'), ('Sendok', '🥄'), ('Bola', '⚽')], 0, 'sedang')

# =====================================================================
# 13. BAHASA INGGRIS DASAR
# =====================================================================
K = cat('Bahasa Inggris', '🔠', 'Dasar Literasi')
for emo, idn, en, alt in [('🐱', 'kucing', 'Cat', ['Dog', 'Bird']), ('🐶', 'anjing', 'Dog', ['Cat', 'Fish']), ('🐟', 'ikan', 'Fish', ['Cow', 'Bird']),
                          ('🍎', 'apel', 'Apple', ['Banana', 'Orange']), ('📕', 'buku', 'Book', ['Ball', 'Bag']), ('☀️', 'matahari', 'Sun', ['Moon', 'Star'])]:
    ch = alt + [en]; random.shuffle(ch)
    pg(K, f'Apa bahasa Inggrisnya {idn}?', emo, [(c, '') for c in ch], ch.index(en), 'sedang')
for emo, en, idn, alt in [('🔴', 'Red', 'Merah', ['Biru', 'Hijau']), ('🔵', 'Blue', 'Biru', ['Merah', 'Kuning'])]:
    ch = alt + [idn]; random.shuffle(ch)
    pg(K, f'"{en}" artinya warna…', emo, [(c, '') for c in ch], ch.index(idn), 'sulit', f'{en}, artinya warna apa?')
for n, en in [(1, 'One'), (2, 'Two'), (3, 'Three')]:
    alt = [x for x in ['One', 'Two', 'Three', 'Four'] if x != en][:2]
    ch = alt + [en]; random.shuffle(ch)
    pg(K, f'Angka {n} dalam bahasa Inggris adalah…', str(n), [(c, '') for c in ch], ch.index(en), 'sulit', f'Angka {n} dalam bahasa Inggris adalah?')
pg(K, '"Good morning" artinya…', '🗣️', [('Selamat pagi', ''), ('Selamat malam', ''), ('Terima kasih', '')], 0, 'sulit', 'Good morning artinya apa?')

# =====================================================================
# 14. LOGIKA & BERPIKIR (Rekayasa)
# =====================================================================
K = cat('Logika & Berpikir', '🧩', 'Dasar Rekayasa & Berpikir')
pg(K, 'Mana yang BERBEDA?', '🔍', [('Apel', '🍎'), ('Pisang', '🍌'), ('Mobil', '🚗')], 2, 'mudah', 'Mana yang berbeda dari yang lain?')
pg(K, 'Mana yang BERBEDA?', '🔍', [('Kucing', '🐱'), ('Anjing', '🐶'), ('Bola', '⚽')], 2, 'mudah', 'Mana yang berbeda dari yang lain?')
pg(K, 'Mana yang BERBEDA?', '🔍', [('Ikan', '🐟'), ('Gurita', '🐙'), ('Burung', '🐦'), ('Udang', '🦐')], 2, 'sulit', 'Tiga hidup di air, satu tidak. Mana yang berbeda?')
pg(K, 'Mana yang BERBEDA?', '🔍', [('Bus', '🚌'), ('Mobil', '🚗'), ('Taksi', '🚕'), ('Pesawat', '✈️')], 3, 'sulit', 'Mana yang berbeda dari yang lain?')
pg(K, 'Kaus kaki pasangannya dengan…', '🧦', [('Sepatu', '👟'), ('Topi', '🧢'), ('Sendok', '🥄')], 0, 'sedang')
pg(K, 'Sikat gigi pasangannya dengan…', '🦷', [('Pasta gigi', '🧴'), ('Bola', '⚽'), ('Payung', '☂️')], 0, 'sedang')
pg(K, 'Kunci pasangannya dengan…', '🔑', [('Gembok / pintu', '🔒'), ('Bantal', '🛏️'), ('Apel', '🍎')], 0, 'sedang')
pg(K, 'Kalau gelas jatuh ke lantai, gelas bisa…', '🥛', [('Pecah', '💥'), ('Terbang', '🕊️'), ('Bernyanyi', '🎵')], 0, 'sedang')
pg(K, 'Tanaman tidak disiram berhari-hari akan…', '🌱', [('Layu', '🥀'), ('Berbunga banyak', '🌸'), ('Berlari', '🏃')], 0, 'sulit')
pg(K, 'Urutan yang benar: biji ditanam, lalu tumbuh…', '🌰', [('Tunas', '🌱'), ('Kue', '🎂'), ('Batu', '🧱')], 0, 'sulit', 'Biji ditanam, lalu tumbuh menjadi apa?')
pg(K, 'Pagi hari kita sarapan, malam hari kita…', '🌙', [('Tidur', '😴'), ('Berangkat sekolah', '🏫'), ('Sarapan lagi', '🍳')], 0, 'sedang')
pg(K, 'Mana benda untuk MENULIS?', '📝', [('Pensil', '✏️'), ('Gunting', '✂️'), ('Sendok', '🥄')], 0, 'mudah', 'Mana benda untuk menulis?')
pg(K, 'Mana benda untuk MEMOTONG kertas?', '📄', [('Gunting', '✂️'), ('Penghapus', ''), ('Pensil', '✏️')], 0, 'mudah', 'Mana benda untuk memotong kertas?')
pg(K, 'Kalau udara dingin, kita memakai…', '🥶', [('Jaket', '🧥'), ('Baju renang', '👙'), ('Kacamata renang', '🥽')], 0, 'sedang')
bs(K, 'Kalau lampu dimatikan, ruangan menjadi gelap.', '💡', True, 'sedang')

# ---------------------------------------------------------------------
data = {'app': 'ceria-belajar', 'jenis': 'bank-soal', 'versi': 1, 'judul': 'Bank Soal PAUD 4–6 Tahun (Ceria Belajar)',
        'dibuat': '2026-12-04T00:00:00Z', 'kategori': CATS, 'soal': SOAL}
out = sys.argv[1] if len(sys.argv) > 1 else 'bank-soal-paud.json'
json.dump(data, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
from collections import Counter
print(len(SOAL), 'soal,', len(CATS), 'kategori')
print('tipe:', Counter(s['tipe'] for s in SOAL))
print('tingkat:', Counter(s['kesulitan'] for s in SOAL))
for c in CATS: print(f"  {c['ikon']} {c['nama']}: {sum(1 for s in SOAL if s['kategori_id']==c['id'])}")
