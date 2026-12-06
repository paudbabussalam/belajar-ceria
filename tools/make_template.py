"""Membuat assets/template-import-murid.xlsx (template impor murid untuk guru)."""
import sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation

out = sys.argv[1]
wb = Workbook()
ws = wb.active; ws.title = 'Data Murid'
ungu, kuning, abu = PatternFill('solid', fgColor='7C5CFF'), PatternFill('solid', fgColor='FFF3BF'), PatternFill('solid', fgColor='F8F9FA')
tipis = Side(style='thin', color='D0C9E8'); kotak = Border(left=tipis, right=tipis, top=tipis, bottom=tipis)

ws['A1'] = 'DAFTAR MURID — Ceria Belajar'; ws['A1'].font = Font(bold=True, size=14, color='5B3DE0')
ws['A2'] = 'Isi mulai baris 5. Kolom "Nama Lengkap" wajib diisi, "Nama Panggilan" boleh dikosongkan (otomatis memakai kata pertama nama). Lihat lembar "Petunjuk".'
ws['A2'].font = Font(italic=True, size=10, color='666666'); ws.merge_cells('A2:D2'); ws['A2'].alignment = Alignment(wrap_text=True, vertical='top')
ws.row_dimensions[2].height = 32
headers = ['No', 'Nama Lengkap', 'Nama Panggilan', 'Keterangan (tidak diimpor)']
for i, t in enumerate(headers, 1):
    c = ws.cell(row=4, column=i, value=t)
    c.font = Font(bold=True, color='FFFFFF'); c.fill = ungu; c.alignment = Alignment(horizontal='center', vertical='center'); c.border = kotak
ws.row_dimensions[4].height = 24
for r in range(5, 65):
    ws.cell(row=r, column=1, value=r - 4).alignment = Alignment(horizontal='center')
    for col in range(1, 5):
        ws.cell(row=r, column=col).border = kotak
        if col == 2: ws.cell(row=r, column=col).fill = kuning
for col, w in zip('ABCD', [6, 38, 20, 28]): ws.column_dimensions[col].width = w
ws.freeze_panes = 'A5'
dv = DataValidation(type='textLength', operator='lessThanOrEqual', formula1='30', allow_blank=True,
                    error='Nama panggilan maksimal 30 huruf.', errorTitle='Terlalu panjang', showErrorMessage=True)
ws.add_data_validation(dv); dv.add('C5:C64')
dv2 = DataValidation(type='textLength', operator='lessThanOrEqual', formula1='80', allow_blank=True,
                     error='Nama lengkap maksimal 80 huruf.', errorTitle='Terlalu panjang', showErrorMessage=True)
ws.add_data_validation(dv2); dv2.add('B5:B64')

p = wb.create_sheet('Petunjuk')
p.column_dimensions['A'].width = 4; p.column_dimensions['B'].width = 95
rows = [
    ('', 'CARA MENGISI & MENGIMPOR DAFTAR MURID'),
    ('1.', 'Buka lembar "Data Murid". Tulis satu murid per baris, mulai baris 5.'),
    ('2.', 'Kolom "Nama Lengkap" WAJIB diisi. Kolom "Nama Panggilan" boleh kosong.'),
    ('3.', 'Nama panggilan adalah nama yang DIBACAKAN aplikasi saat murid terpilih, mis. "Ayo, Aisyah!".'),
    ('4.', 'Kolom "No" dan "Keterangan" tidak ikut diimpor. Boleh menambah baris lebih dari 60.'),
    ('5.', 'Simpan file (tetap format .xlsx).'),
    ('6.', 'Di aplikasi: Kelas & Murid → pilih kelas → "📋 Tambah Banyak" → "📁 Unggah Excel/CSV" → pilih file ini.'),
    ('7.', 'Periksa daftar nama yang muncul, lalu tekan "Tambahkan". Nama yang sudah ada di kelas otomatis dilewati.'),
    ('', ''),
    ('', 'CONTOH PENGISIAN (jangan ditulis di lembar ini):'),
    ('', 'No | Nama Lengkap            | Nama Panggilan'),
    ('', '1  | Aisyah Putri Ramadhani  | Aisyah'),
    ('', '2  | Muhammad Rizki Pratama  | Rizki'),
    ('', '3  | Citra Lestari           | (kosong → otomatis "Citra")'),
    ('', ''),
    ('', 'Satu file untuk satu kelas. File Excel lama (.xls) harus disimpan ulang sebagai .xlsx terlebih dahulu.'),
]
for i, (a, b) in enumerate(rows, 1):
    p.cell(row=i, column=1, value=a); c = p.cell(row=i, column=2, value=b)
    c.alignment = Alignment(wrap_text=True)
    if i in (1, 10): c.font = Font(bold=True, size=12, color='5B3DE0')
    if 11 <= i <= 14: c.font = Font(name='Consolas'); c.fill = abu
wb.active = 0
wb.save(out)
print('ok', out)
