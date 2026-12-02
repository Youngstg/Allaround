# Skenario UAT — Allaround (https://allaround.us.ci)

Dokumen ini berisi skenario User Acceptance Testing untuk Allaround, platform multi-tool berbasis web (Kompres PDF, Gabung PDF, Ubah Background Gambar, Hitung Kata, Buat QR Code, dan alat lain), temuan awal dari pemeriksaan halaman publik, dan panduan untuk menjalankan tes otomatis dengan Antigravity atau opencode.

**Catatan ruang lingkup:** saat diperiksa dari luar, halaman hanya mengembalikan judul dan deskripsi meta; isi halaman kosong. Artinya aplikasi dirender sepenuhnya oleh JavaScript di browser. Daftar alat, tampilan, dan semua fungsi belum terlihat dan harus diuji dengan browser sungguhan. Alat selain lima yang disebut di deskripsi belum diketahui, jadi bagian G memakai templat umum.

---

## 1. Persiapan

| Item | Keterangan |
|---|---|
| Berkas uji PDF | PDF kecil (1–2 halaman), PDF besar (50 MB atau lebih), PDF scan (isi gambar), PDF berteks (bisa dipilih), PDF dengan kata sandi, file rusak, dan file `.jpg` yang namanya diganti jadi `.pdf` |
| Berkas uji gambar | Foto orang (rambut halus), foto produk, PNG transparan, JPG, WebP, HEIC dari iPhone, gambar sangat besar (misalnya 8000 px), gambar sangat kecil, dan file bukan gambar |
| Teks uji | Teks pendek yang jumlah katanya sudah kamu ketahui, teks dengan emoji, tanda baca, tautan, huruf non-Latin, dan teks sangat panjang |
| Data | Gunakan **hanya dokumen fiktif**. Jangan unggah KTP, ijazah, kontrak, atau dokumen pribadi asli |
| Perangkat | Desktop, Android Chrome, dan iPhone Safari |
| Browser | Chrome, Firefox, dan Safari |
| Alat | DevTools (Network, Console, Application), Lighthouse, dan pembaca QR di HP |
| Pencatatan | Catat LULUS/GAGAL, hasil aktual, dan screenshot jika gagal |

---

## 2. Temuan awal (dari pemeriksaan publik)

Pemeriksaan ini terbatas, jadi temuan di bawah bersifat dugaan awal yang perlu dibuktikan di browser.

| No | Temuan | Prioritas | Saran |
|---|---|---|---|
| 1 | Isi halaman kosong tanpa JavaScript dan tidak terlihat fallback konten. Mesin pencari dan pengunjung tanpa JS tidak melihat apa pun | Sedang | Render sisi server atau pra-render; tambahkan konten dasar atau `noscript` |
| 2 | Tidak terbaca tag Open Graph, Twitter Card, canonical, atau `theme-color`. Pratinjau tautan di WhatsApp dan media sosial berpotensi kosong | Sedang | Lengkapi metadata, terutama `og:title`, `og:description`, `og:image` |
| 3 | Title hanya "Allaround" dan generik. Jika tiap alat tidak punya URL dan title sendiri, sulit ditemukan lewat pencarian ("kompres pdf", "buat qr code") | Sedang | Beri URL, title, dan deskripsi unik per alat (uji A5, I1) |
| 4 | Klaim "puluhan alat" perlu dibuktikan, dan deskripsi hanya menyebut lima | Rendah | Hitung alat yang benar-benar ada (A3); sesuaikan klaim |
| 5 | Belum jelas apakah PDF dan gambar diproses di browser atau diunggah ke server. PDF sering berisi data pribadi | Tinggi | Nyatakan dengan jelas di halaman; verifikasi lewat Network (H1) |
| 6 | Tidak terlihat Kebijakan Privasi, Syarat, atau Kontak | Tinggi | Tambahkan, terutama jika ada unggahan berkas |
| 7 | Fitur "Ubah Background Gambar" biasanya memakai model AI; jika berjalan di server, ada biaya, antrean, dan risiko privasi; jika di browser, bisa berat di HP | Sedang | Uji D8, H1, I7 |
| 8 | Bahasa dan pesan antarmuka belum bisa dinilai | Rendah | Uji I8 |

---

## 3. Skenario pengujian

Kolom **Status**: ☐ belum, ✅ lulus, ❌ gagal.

### A. Beranda, navigasi, dan penemuan alat

| ID | Skenario | Langkah | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| A1 | Muat awal | Buka beranda dengan JavaScript aktif | Halaman tampil lengkap tanpa error; tidak ada layar putih | ☐ |
| A2 | Responsif | Buka di 1280px dan 375px | Tidak ada elemen terpotong atau scroll horizontal | ☐ |
| A3 | Inventaris alat | Catat semua alat yang tersedia | Jumlah sesuai klaim "puluhan alat"; tidak ada alat yang hanya judul | ☐ |
| A4 | Pencarian dan kategori | Cari "pdf", "qr", dan kata yang tidak ada | Hasil relevan; pesan "tidak ditemukan" yang ramah | ☐ |
| A5 | URL per alat | Buka tiap alat, salin URL, buka di tab baru, refresh, lalu tekan Back | Setiap alat punya URL sendiri yang bisa dibuka langsung; Back berfungsi | ☐ |
| A6 | Buka semua alat | Buka tiap alat sekali | Semua terbuka tanpa error konsol | ☐ |

### B. Kompres PDF

| ID | Skenario | Langkah | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| B1 | PDF valid kecil | Unggah PDF 1–2 halaman, kompres | Berhasil; hasil terunduh | ☐ |
| B2 | Ukuran hasil | Bandingkan ukuran sebelum dan sesudah | Hasil lebih kecil; persentase yang ditampilkan sesuai kenyataan | ☐ |
| B3 | Kualitas dan teks | Buka hasil kompresi | Halaman utuh; teks masih bisa dipilih dan dicari; gambar tidak rusak parah | ☐ |
| B4 | Level kompresi | Coba tiap level (bila ada) | Level lebih tinggi menghasilkan file lebih kecil; kualitas turun wajar | ☐ |
| B5 | PDF besar | Unggah PDF 50 MB atau lebih | Berhasil atau ditolak dengan batas dan pesan jelas; tidak membeku | ☐ |
| B6 | PDF scan | Unggah PDF berisi gambar hasil scan | Terkompresi dengan kualitas terbaca | ☐ |
| B7 | PDF berkata sandi | Unggah PDF terenkripsi | Pesan jelas atau diminta sandi; tidak crash | ☐ |
| B8 | File rusak atau palsu | Unggah file `.jpg` berekstensi `.pdf` dan PDF rusak | Ditolak dengan pesan jelas, bukan hanya cek ekstensi | ☐ |
| B9 | Hasil lebih besar | Kompres PDF yang sudah sangat kecil | Aplikasi memberi tahu atau mengembalikan file asli; tidak memberi file lebih besar tanpa peringatan | ☐ |

### C. Gabung PDF

| ID | Skenario | Langkah | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| C1 | Gabung dua file | Unggah dua PDF, gabung | Hasil berisi halaman kedua file sesuai urutan | ☐ |
| C2 | Ubah urutan | Seret atau ubah urutan file sebelum gabung | Hasil mengikuti urutan baru | ☐ |
| C3 | Hapus file | Hapus satu file dari daftar | File terhapus dan tidak ikut digabung | ☐ |
| C4 | Satu file saja | Coba gabung dengan satu file | Pesan jelas (butuh minimal dua) | ☐ |
| C5 | Banyak file | Gabung 20 file | Berhasil; jumlah halaman benar; tidak membeku | ☐ |
| C6 | Ukuran halaman campur | Gabung PDF A4 dengan ukuran lain | Hasil utuh, halaman tidak terpotong | ☐ |
| C7 | PDF berkata sandi atau rusak | Sertakan satu file bermasalah | Pesan jelas menyebut file mana yang bermasalah | ☐ |
| C8 | Nama dan unduhan | Unduh hasil | Nama file wajar; file terbuka normal | ☐ |

### D. Ubah Background Gambar

| ID | Skenario | Langkah | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| D1 | Hapus background foto orang | Unggah foto orang, hapus latar | Subjek terpisah rapi; tepi rambut wajar | ☐ |
| D2 | Hapus background produk | Unggah foto produk | Hasil bersih, tanpa potongan berlebih | ☐ |
| D3 | Ganti dengan warna | Pilih warna solid | Latar berubah sesuai warna | ☐ |
| D4 | Latar transparan | Unduh sebagai PNG transparan | Transparansi benar saat dibuka di editor | ☐ |
| D5 | Ganti dengan gambar | Pilih gambar sebagai latar (bila ada) | Komposisi wajar | ☐ |
| D6 | Format masukan | Coba JPG, PNG, WebP, dan HEIC | Format didukung diterima; yang tidak didukung ditolak dengan pesan | ☐ |
| D7 | Ukuran gambar | Coba gambar sangat besar (8000 px) dan sangat kecil | Berhasil atau ditolak dengan pesan; tidak membeku | ☐ |
| D8 | Waktu proses | Catat waktu proses di desktop dan HP | Ada indikator proses; waktu wajar | ☐ |
| D9 | Orientasi dan kualitas | Unggah foto HP yang berotasi (EXIF); unduh hasil | Orientasi benar; resolusi hasil tidak turun tanpa pemberitahuan | ☐ |

### E. Hitung Kata

| ID | Skenario | Langkah | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| E1 | Teks kosong | Biarkan kolom kosong | Semua hitungan 0; tidak ada error | ☐ |
| E2 | Teks yang jumlahnya diketahui | Tempel teks 10 kata | Jumlah kata benar | ☐ |
| E3 | Kasus khusus | Uji emoji, tanda baca, tautan, tanda hubung, angka, huruf non-Latin, spasi ganda, baris baru | Hitungan wajar dan konsisten | ☐ |
| E4 | Metrik lain | Cek karakter (dengan dan tanpa spasi), kalimat, paragraf, waktu baca | Nilai masuk akal | ☐ |
| E5 | Real-time | Ketik dan hapus teks | Hitungan langsung berubah, tanpa jeda berarti | ☐ |
| E6 | Teks sangat besar | Tempel teks sangat panjang (misalnya 1 juta karakter) | Tidak membeku; hasil tetap tampil | ☐ |

### F. Buat QR Code

| ID | Skenario | Langkah | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| F1 | QR URL | Buat QR dari sebuah URL, pindai dengan HP | Terbuka ke URL yang benar | ☐ |
| F2 | QR teks | Buat QR dari teks biasa | Terbaca dengan benar, termasuk huruf Indonesia dan emoji | ☐ |
| F3 | Jenis lain | Coba WiFi, kontak, WhatsApp, email (bila tersedia) | Format benar dan terbaca oleh pemindai | ☐ |
| F4 | Ukuran dan warna | Ubah ukuran, warna depan dan latar | Tetap terbaca; peringatan jika kontras terlalu rendah | ☐ |
| F5 | Logo | Tambahkan logo di tengah (bila ada) | Masih terbaca | ☐ |
| F6 | Unduh | Unduh sebagai PNG dan SVG (bila ada) | File valid dan tajam saat diperbesar | ☐ |
| F7 | Input kosong dan sangat panjang | Kosongkan teks, lalu isi teks sangat panjang | Pesan jelas; batas panjang dijelaskan | ☐ |
| F8 | Pemindai berbeda | Pindai dengan kamera bawaan dan aplikasi pemindai lain | Terbaca di keduanya | ☐ |

### G. Alat lainnya

Isi daftar alat dari A3, lalu jalankan templat berikut **untuk setiap alat** di luar B–F.

| ID | Skenario | Langkah | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| G1 | Input valid | Gunakan masukan normal | Hasil benar dan sesuai deskripsi alat | ☐ |
| G2 | Input kosong, salah, dan ekstrem | Kosong, salah format, sangat besar, karakter khusus | Validasi jelas; tidak crash | ☐ |
| G3 | Hasil dan keluaran | Salin atau unduh hasil | Berfungsi dan hasilnya benar | ☐ |
| G4 | Konsistensi | Bandingkan tampilan dan perilaku dengan alat lain | Konsisten (tombol, pesan error, tata letak) | ☐ |

Daftar alat tambahan yang ditemukan: ______________________________________

### H. Privasi dan keamanan berkas

| ID | Skenario | Langkah | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| H1 | Proses lokal atau unggah | Buka tab Network, jalankan Kompres PDF dan Ubah Background | Dicatat apakah berkas dikirim ke server; hasil sesuai pernyataan di halaman | ☐ |
| H2 | Penyimpanan di server | Jika diunggah, coba akses ulang hasil lewat URL/ID lama dari sesi lain | Berkas tidak bisa diakses pihak lain dan terhapus dalam waktu wajar | ☐ |
| H3 | Kebijakan privasi | Cari Kebijakan Privasi dan pernyataan penanganan berkas | Tersedia dan mudah ditemukan | ☐ |
| H4 | HTTPS | Periksa sertifikat dan mixed content | Semua sumber lewat HTTPS | ☐ |
| H5 | XSS | Masukkan `<script>alert(1)</script>` di kolom teks (Hitung Kata, QR, alat lain) | Ditampilkan sebagai teks, tidak dieksekusi | ☐ |
| H6 | Berkas berbahaya | Unggah file dengan nama aneh (`<img src=x>.pdf`), PDF dengan skrip tertanam | Aman, tidak mengeksekusi apa pun | ☐ |
| H7 | Batas dan pembatasan laju | Unggah file melebihi batas; kirim banyak permintaan beruntun (maksimal 20) | Ada batas ukuran dengan pesan jelas; ada pembatasan laju | ☐ |
| H8 | Pelacak dan iklan | Periksa Network untuk domain pihak ketiga | Hanya yang diperlukan; ada pemberitahuan jika ada pelacak | ☐ |
| H9 | Mode offline | Muat halaman, matikan internet, jalankan alat lokal | Alat yang diklaim lokal tetap berfungsi; yang butuh server memberi pesan jelas | ☐ |

### I. Teknis, SEO, dan aksesibilitas

| ID | Skenario | Langkah | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| I1 | Metadata | Periksa title, description, canonical, Open Graph, Twitter Card, `lang`, `theme-color` pada tiap halaman alat | Lengkap dan unik per halaman | ☐ |
| I2 | Error konsol dan jaringan | Buka DevTools selama semua skenario | Tidak ada error kritis atau request 4xx/5xx tak wajar | ☐ |
| I3 | Halaman 404 | Buka URL yang tidak ada | Halaman 404 yang ramah dengan tautan kembali | ☐ |
| I4 | Lighthouse | Jalankan untuk beranda dan dua alat | Performa, aksesibilitas, SEO wajar | ☐ |
| I5 | Keyboard dan label | Navigasi dengan Tab/Enter; cek label tombol dan area unggah | Semua kontrol terjangkau; unggah bisa lewat tombol, bukan hanya seret-lepas | ☐ |
| I6 | Browser dan perangkat | Chrome, Firefox, Safari, Android, dan iPhone | Semua alat inti berfungsi | ☐ |
| I7 | Performa | Proses file besar dan gambar besar di HP kelas menengah | Tidak membeku atau crash; ada indikator proses | ☐ |
| I8 | Bahasa dan desain | Baca semua teks antarmuka; periksa kontras tema pastel | Konsisten; teks tetap terbaca di latar pastel | ☐ |

---

## 4. Menjalankan dengan Antigravity atau opencode

Karena skenario banyak, simpan file ini di folder proyek dan jalankan **per bagian**, bukan semuanya sekaligus.

### Prompt pendek

```text
Baca file skenario-uat-allaround.md. Uji https://allaround.us.ci dengan
Playwright MCP, mulai dari BAGIAN A saja.

Aturan:
- Untuk tiap skenario catat LULUS / GAGAL / TIDAK PASTI / TIDAK BISA DIUJI /
  PERLU UJI MANUAL, disertai bukti nyata (teks layar, screenshot, error konsol).
- Jangan menebak. Kalau tidak yakin, tulis TIDAK PASTI.
- Berkas uji ada di folder ./berkas-uji (PDF dan gambar fiktif). Unggah lewat
  fitur unggah file Playwright.
- Hasil unduhan: periksa ukuran, jumlah halaman, dan apakah file bisa dibuka.
- Batasi uji permintaan beruntun maksimal 20 percobaan.
- Untuk A3 dan G, tuliskan daftar semua alat yang ditemukan.

Setelah bagian A selesai, tambahkan hasilnya ke laporan-uat-allaround.md,
lalu berhenti dan tunggu perintah "lanjut ke bagian B".
```

### Konfigurasi opencode (`opencode.json`)

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "playwright": {
      "type": "local",
      "command": ["npx", "-y", "@playwright/mcp@latest"],
      "enabled": true
    }
  }
}
```

### Catatan

- Siapkan folder `berkas-uji` berisi semua PDF dan gambar dari bagian Persiapan sebelum mulai.
- Pemindaian QR (F1, F8), HEIC dari iPhone (D6), dan uji di HP (I6, I7) perlu dilakukan manual.
- Antigravity: jika browser agen langsung tertutup di Windows, periksa variabel lingkungan `HOME`. Jika muncul "The agent was prevented from accessing some sites", tambahkan `allaround.us.ci` ke allowlist.
- Setelah skenario stabil, minta agen menyimpannya sebagai file `.spec.ts` lalu jalankan dengan `npx playwright test` agar lebih hemat token.

---

## 5. Ringkasan hasil (isi setelah tes)

| Bagian | Total | Lulus | Gagal | Catatan |
|---|---|---|---|---|
| A. Beranda dan penemuan alat | 6 | | | |
| B. Kompres PDF | 9 | | | |
| C. Gabung PDF | 8 | | | |
| D. Ubah Background Gambar | 9 | | | |
| E. Hitung Kata | 6 | | | |
| F. Buat QR Code | 8 | | | |
| G. Alat lainnya (per alat) | 4 | | | |
| H. Privasi dan keamanan | 9 | | | |
| I. Teknis | 8 | | | |
| **Total** | **67** | | | |

**Keputusan UAT:** ☐ Diterima  ☐ Diterima dengan perbaikan  ☐ Ditolak

**Penguji:** ____________________  **Tanggal:** ____________________
