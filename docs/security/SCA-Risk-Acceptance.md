# Dokumentasi Penerimaan Risiko Keamanan (Risk Acceptance)

## 1. Informasi Temuan

| Atribut | Keterangan |
|---|---|
| Kategori | Software Composition Analysis (SCA) |
| Komponen | tar |
| Versi terpasang | 7.5.24 |
| Tingkat keparahan | HIGH |
| Jenis dependensi | Transitif |
| Dependensi induk | sqlite3 dan node-gyp |
| Alat deteksi | npm audit |
| Status | Proposed - Menunggu Persetujuan |
| Tanggal identifikasi | 14 Desember 2026 |
| Tanggal evaluasi ulang | 13 Januari 2027 |

## 2. Deskripsi Kerentanan

Hasil pemindaian npm audit menemukan kerentanan keamanan pada paket tar.
Temuan mencakup sejumlah advisori yang berkaitan dengan proses ekstraksi
arsip, validasi symbolic link, manipulasi metadata arsip, dan potensi
denial of service.

Rentang versi rentan yang dilaporkan oleh npm audit adalah <= 8.0.1.

## 3. Analisis Dependensi

Paket tar bukan dependensi langsung aplikasi.

Berdasarkan pemeriksaan dependency tree:

- sqlite3@6.0.1 mensyaratkan tar ^7.5.10.
- sqlite3@6.0.1 menggunakan node-gyp 12.x.
- node-gyp 12.x menggunakan tar versi 7.x.
- Versi tar 7.x terbaru yang tersedia saat pemeriksaan adalah 7.5.24.
- tar 8.0.2 berada di luar rentang versi yang diminta sqlite3.

Pembaruan langsung ke tar 8.x berpotensi menimbulkan ketidakcocokan.
Karena itu, pembaruan paksa tidak dilakukan sebelum pengujian kompatibilitas.

## 4. Penilaian Risiko

| Aspek | Penilaian |
|---|---|
| Tingkat keparahan dari npm audit | HIGH |
| Potensi dampak | Manipulasi ekstraksi arsip, pelanggaran batas direktori, dan denial of service |
| Sumber dependensi | Dependensi transitif |
| Eksploitasi pada aplikasi | Belum dibuktikan |
| Status perbaikan | Belum terselesaikan |
| Keputusan sementara | Memerlukan penerimaan risiko dan mitigasi |

Keberadaan temuan pada dependency tree tidak dengan sendirinya membuktikan
bahwa aplikasi dapat dieksploitasi. Jalur pemanggilan, kondisi penggunaan,
dan paparan terhadap input tidak tepercaya masih perlu dievaluasi.

## 5. Mitigasi Sementara

Tindakan mitigasi yang direncanakan:

1. Tidak melakukan pembaruan paksa yang berpotensi merusak kompatibilitas SQLite.
2. Mempertahankan package-lock.json agar versi dependensi dapat direproduksi.
3. Membatasi proses instalasi dan build pada lingkungan CI/CD yang terkontrol.
4. Tidak memproses arsip dari sumber tidak tepercaya tanpa validasi keamanan.
5. Memeriksa apakah jalur ekstraksi tar dapat dijangkau dari fungsi aplikasi.
6. Memantau advisori keamanan dan pembaruan sqlite3, node-gyp, serta tar.
7. Melakukan pemindaian ulang setelah perubahan dependency tree.

Mitigasi tersebut merupakan rencana pengendalian dan tidak berarti kerentanan
telah diperbaiki.

## 6. Kebijakan Quality Gate

Temuan ini tidak boleh dihapus dari laporan SCA.

Kebijakan pipeline yang direncanakan:

- CRITICAL: menggagalkan pipeline.
- HIGH produksi tanpa pengecualian resmi: menggagalkan pipeline.
- HIGH tar: hanya dapat dikecualikan dari keputusan pipeline setelah
  penerimaan risiko disetujui dan didokumentasikan.
- MODERATE dan LOW: dicatat dan dipantau.

Pengecualian tidak mengubah tingkat keparahan atau status kerentanan.

## 7. Rencana Tindak Lanjut

| Tindakan | Target |
|---|---|
| Evaluasi jalur penggunaan tar | Sebelum evaluasi ulang |
| Memantau pembaruan sqlite3 dan node-gyp | Berkala |
| Menjalankan pemindaian SCA ulang | Setiap perubahan dependensi |
| Meninjau penerimaan risiko | 13 Januari 2027 |
| Menghapus pengecualian | Setelah perbaikan dan pengujian berhasil |

## 8. Persetujuan

Status persetujuan: MENUNGGU PERSETUJUAN.

Penerimaan risiko harus disetujui oleh pihak yang berwenang sebelum
pengecualian diterapkan pada Quality Gate.

| Peran | Nama / Tanda Tangan | Tanggal |
|---|---|---|
| Pengembang | __________________ | __________ |
| Penanggung jawab proyek | __________________ | __________ |
| Pemberi persetujuan | __________________ | __________ |

## 9. Kesimpulan

Kerentanan HIGH pada paket tar telah diidentifikasi melalui SCA.
Pembaruan langsung belum dilakukan karena terdapat batasan kompatibilitas
pada dependency tree sqlite3 dan node-gyp.

Temuan tetap dinyatakan belum terselesaikan. Dokumentasi ini menjadi dasar
evaluasi risiko sementara dan harus ditinjau kembali sesuai jadwal yang
ditetapkan.
