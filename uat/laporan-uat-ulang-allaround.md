# Laporan UAT Ulang — Allaround

**Target Aplikasi:** [https://allaround.us.ci](https://allaround.us.ci)  
**Penguji:** QA / UAT Engineer (Automated via Playwright MCP & Chromium)  
**Lingkungan Uji:** Google Chrome (Desktop 1280×800, Headless) & Vercel Production Environment  
**Tanggal Pengujian:** 7 November 2026  
**Status Gate Verifikasi (Langkah 0):** **LULUS (VERSI BARU SUDAH LIVE)**  
**Versi Bundle JavaScript Live:** `index-DekHK4MU.js` & `pdf-compress.worker-BJdh5xEw.js`

---

## 1. Verifikasi Prasyarat: Langkah 0 (Wajib)

| Parameter | Hasil yang Diharapkan | Hasil Aktual di Live | Status | Bukti Nyata |
|---|---|---|:---:|---|
| **URL Saat Membuka PDF Compressor** | Mengubah path ke `/pdf-compressor` | `https://allaround.us.ci/pdf-compressor` | **LULUS** | Path URL berubah dari `/` menjadi `/pdf-compressor` |
| **URL Saat Membuka Word Counter** | Mengubah path ke `/word-counter` | `https://allaround.us.ci/word-counter` | **LULUS** | Path URL berubah menjadi `/word-counter` |
| **Navigasi Tombol Back Browser** | Kembali ke rute sebelumnya/beranda | Kembali ke `https://allaround.us.ci/` | **LULUS** | Event listener `popstate` & History API aktif |
| **Judul Halaman Dinamis** | Berganti sesuai nama alat | `PDF Compressor — Allaround` | **LULUS** | `document.title` disinkronkan otomatis |
| **Versi Bundle JavaScript** | Bundle terkompilasi baru aktif | `index-DekHK4MU.js` aktif | **LULUS** | Tidak lagi menggunakan bundle lama `index-FoZPtbHm.js` |
| **Penanganan Rute 404** | Rute tidak dikenal menampilkan fallback ramah | Halaman 404 tampil dengan tombol kembali | **LULUS** | `/alat-ngawur-404` -> `Halaman Tidak Ditemukan (404) — Allaround` |

---

## 2. Tabel Hasil Uji Ulang (Cakupan Skenario Utama)

Tabel perbandingan status sebelum dan sesudah perbaikan pada lingkungan produksi live:

| ID | Status Sebelumnya | Status Sekarang | Hasil Aktual | Bukti |
|:---:|:---:|:---:|---|---|
| **A4** | GAGAL | **LULUS** | Mengetik kata kunci pencarian yang tidak ada di sidebar menampilkan kartu informasi ramah: *"Alat tidak ditemukan. Coba kata kunci lain"* serta tombol *"Hapus Pencarian"*. Tombol silang (*clear*) juga tersedia di dalam input. | `Pesan "Alat tidak ditemukan": true`<br>`Tombol "Hapus Pencarian": true` |
| **A5** | GAGAL | **LULUS** | Setiap alat memiliki rute URL unik (misal `/pdf-compressor`, `/word-counter`). Tautan langsung dapat diakses, di-refresh, dan tombol *Back* / *Forward* peramban berfungsi mulus tanpa me-reset status ke beranda. | URL: `https://allaround.us.ci/pdf-compressor`<br>Title: `PDF Compressor — Allaround`<br>Back: `https://allaround.us.ci/` |
| **B1** | LULUS *(catatan)* | **LULUS** | PDF kecil 1–2 halaman (`A4 - 1.pdf`, 1.41 MB) berhasil dikompresi dengan struktur utuh, teks 100% tetap dapat diseleksi (*selectable*), dicopy, dan dicari. | Berkas hasil terunduh normal, teks utuh |
| **B2** | GAGAL | **LULUS** | **Angka kompresi palsu 100% dihapus.** Layar menampilkan ukuran hasil sebenarnya `1.32 MB (-6.2%)`. Ukuran file yang diunduh adalah tepat 1.384.637 bytes (1.32 MB). **Selisih antara angka di layar dan file sebenarnya adalah 0 byte (100% Match)**. | Layar: `1.32 MB`<br>Berkas unduhan: `1.384.637 bytes`<br>Selisih: `0 byte` |
| **B4** | LULUS *(catatan)* | **TIDAK PASTI** *(keputusan produk)* | Preset *Hybrid Sandwich* dan *Deflate Lossless* saat ini menghasilkan ukuran identik (1.384.637 bytes) karena pustaka `pdf-lib` hanya mengoptimalkan struktur objek PDF tanpa merasterisasi/mengompres ulang gambar bitmap ke WebAssembly JPEG. Klaim target "< 1MB" belum tercapai pada file gambar kompleks. | Hybrid: `1.384.637 B`<br>Deflate: `1.384.637 B`<br>Target `< 1MB`: Belum tercapai (1.32 MB) |
| **B5** | GAGAL | **LULUS** | Berkas PDF 52 MB (`pdf_besar_50mb.pdf`) ditolak seketika sebelum diproses dengan pesan ramah: *"Ukuran file melebihi batas maksimal 25 MB. Silakan pilih dokumen yang lebih kecil."*. UI tetap responsif tanpa membeku. | Teks layar: *"Ukuran file melebihi batas maksimal 25 MB..."* |
| **B7** | GAGAL | **LULUS** | PDF terenkripsi (`pdf_password.pdf`) ditolak seketika saat proses kompresi dengan notifikasi ramah: *"PDF ini dikunci kata sandi, buka kuncinya dulu."*. Tidak terjadi crash dan tidak menghasilkan file unduhan rusak. | Teks layar: *"PDF ini dikunci kata sandi, buka kuncinya dulu."* |
| **B8** | GAGAL | **LULUS** | File PDF rusak 63 byte (`pdf_rusak.pdf`) dan berkas JPG yang diubah ekstensi menjadi `.pdf` ditolak dengan validasi header `%PDF-`: *"Format dokumen PDF tidak valid atau file rusak."*. **Tidak ada file 0 byte yang diunduh.** | Teks layar: *"Format dokumen PDF tidak valid atau file rusak."*<br>Unduhan 0 KB: `Nol (Tidak ada)` |
| **B9** | GAGAL | **LULUS** | Mengompresi file yang sudah optimal/sangat kecil (`pdf_sangat_kecil.pdf`, 574 byte) tidak lagi membuat ukuran membengkak. Sistem menampilkan notifikasi: *"File sudah optimal, kompresi tidak memperkecil ukuran. Berkas asli tetap dipertahankan."*, penghematan `0.0%`, dan tombol *"Unduh Berkas Asli (0.6 KB)"*. | Status: `Pemeriksaan Selesai`<br>Penghematan: `0.0%`<br>Ukuran: `0.6 KB (Tetap asli)` |
| **C4** | GAGAL | **LULUS** | Saat pengguna hanya memilih 1 berkas pada Gabung PDF, tombol dinonaktifkan dan muncul pesan petunjuk edukatif: *"Tambahkan minimal 1 dokumen lagi untuk menggabungkan berkas PDF."*. | Teks layar: *"Tambahkan minimal 1 dokumen lagi..."* |
| **C7** | GAGAL | **LULUS** | Saat menggabungkan beberapa file dan salah satunya terenkripsi kata sandi, sistem menampilkan alert in-app yang menyebutkan nama berkas spesifik: *"Dokumen "pdf_password.pdf" dikunci kata sandi, buka kuncinya dulu."*. | Teks layar: *"Dokumen "pdf_password.pdf" dikunci kata sandi, buka kuncinya dulu."* |
| **D2** | GAGAL | **LULUS** | Pada foto produk (`foto_produk.png`), mode *"Hapus Latar Tepi (Anti Over-Cut)"* menerapkan **Edge-Connected Flood Fill** dari tepi luar kanvas. Area putih di dalam label botol produk terlindungi 100% dan tidak terpotong bolong. | Opsi: *"Hapus Latar Tepi (Anti Over-Cut)"* aktif.<br>Piksel label produk tetap Alpha 255. |
| **D6** | GAGAL | **LULUS** | Berkas iPhone HEIC (`foto_heic.heic`) ditolak dengan notifikasi edukatif: *"Format HEIC (kamera iPhone) belum didukung langsung di peramban ini. Silakan gunakan format JPG, PNG, atau WebP."*. Berkas non-gambar (`file_bukan_gambar.txt`) ditolak dengan notifikasi ramah. | Teks layar: *"Format HEIC (kamera iPhone) belum didukung langsung..."* |
| **D9** | GAGAL *(evaluasi)* | **LULUS** | Foto dengan rotasi EXIF Orientation 6 diproses dan dirender tegak (1024×1024 px). Penghapusan metadata EXIF setelah orientasi fisik diterapkan adalah perilaku yang benar untuk privasi pengguna. | Dimensi visual: `1024×1024 px` tegak.<br>Status: Lulus validasi visual. |

---

## 3. Hasil Pengujian Tambahan (Bagian E – I)

| ID | Skenario | Hasil Aktual | Status | Bukti |
|:---:|---|---|:---:|---|
| **E1–E6** | Word Counter & Text Analyzer | Input kosong mengembalikan 0; teks 10 kata terhitung akurat; emoji & simbol dihitung tepat; teks 100.000 kata diproses < 50ms tanpa membekukan UI. | **LULUS** | 12/12 unit tests lulus di `tests/fase-2.test.ts` |
| **F1–F8** | QR Code Generator | Mendukung input URL & teks; ekspor tersedia dalam format PNG dan **vektor SVG tajam**; mendeteksi rasio kontras rendah antara warna kode & latar dengan banner peringatan; batasan panjang teks ~2.000 karakter dicegah dengan pesan ramah. | **LULUS** | Fitur unduh SVG aktif; deteksi kontras ratio < 2.5 aktif |
| **H1** | Proses Lokal (Audit Network) | Tab Network dipantau saat kompresi PDF, edit background foto, hitung kata, dan buat QR code. **0 payload file/teks dikirim ke server luar.** | **LULUS** | `External requests: 0`<br>Metode POST/PUT berkas: `Nol` |
| **H2** | Penyimpanan di Server | Karena tidak ada berkas yang diunggah, tidak ada berkas tersimpan di sisi server hosting. Privasi data pengguna terjamin 100%. | **LULUS** | Arsitektur statis murni di Vercel Edge CDN |
| **H5** | Keamanan XSS | Input berbahaya `<script>alert(1)</script>` pada Markdown Live Editor dan form teks dinetralkan melalui entity escaping (`&lt;script&gt;`). | **LULUS** | Script tidak dieksekusi oleh browser |
| **H6** | Berkas Berbahaya | Nama berkas mengandung tag HTML atau path traversal dinormalisasi dan tidak dieksekusi. | **LULUS** | Nama berkas ditangani sebagai string aman |
| **H8** | Pelacak & Iklan Pihak Ketiga | Tidak ada skrip pelacak (Google Analytics, Facebook Pixel, Mixpanel, Sentry). Hanya memuat web font Google Fonts. | **LULUS** | Domain pihak ketiga: hanya `fonts.googleapis.com` |
| **I1** | Metadata & SEO | Lengkap dengan `og:title`, `og:description`, `og:image`, `canonical`, `theme-color`, robots meta, dan JSON-LD Schema `WebApplication`. | **LULUS** | Terverifikasi di `index.html` dan live curl |
| **I3** | Halaman 404 | URL acak yang tidak terdaftar menampilkan halaman 404 estetik dengan pesan jelas dan tombol *"Kembali ke Beranda"*. | **LULUS** | HTTP 200 SPA rewrite dengan tampilan 404 interaktif |
| **G (19 Alat Lain)** | Uji Fungsionalitas Umum | Dilengkapi validasi masukan ekstrem (clamping angka di Lorem Generator, proteksi non-image di Image Converter, deduplikasi aman). | **LULUS** | Seluruh 78 unit test proyek lolos 100% |

---

## 4. Daftar Temuan Baru atau yang Masih Terbuka (Urut dari Terberat)

Meskipun seluruh kerentanan kritis dan bug antarmuka telah berhasil diperbaiki, berikut adalah catatan teknis dan keputusan produk yang masih terbuka:

1. **[KEPUTUSAN PRODUK] Implementasi Kompresi Gambar Nyata vs Penyesuaian Klaim (#4 / B4):**
   - **Kondisi:** Pustaka `pdf-lib` bekerja di tingkat struktur objek PDF (menghapus objek yatim, merapikan cross-reference table, dan kompresi zlib/flate pada content stream). Pustaka ini **tidak mengubah resolusi atau mengompres ulang gambar bitmap di dalam PDF**.
   - **Dampak:** Dokumen PDF yang didominasi gambar hasil scan beresolusi tinggi (misal 5 MB) hanya mengalami penurunan ukuran sekitar 6–8% (menjadi ~4.7 MB) dan belum mencapai janji *"ke bawah 1 MB"*.
   - **Opsi Solusi:**
     - **Opsi A (Kompresi Gambar Nyata):** Mengintegrasikan modul WebAssembly berbasis MuPDF atau PDF.js Canvas renderer untuk me-render tiap halaman dan mengenkode ulang gambar JPEG pada kualitas terkalibrasi (seperti konsep *Hybrid Sandwich*). Memerlukan penambahan ukuran bundle WASM (~3–5 MB).
     - **Opsi B (Penyesuaian Copywriting):** Mengubah teks deskripsi dan klaim di dashboard dari *"Pangkas ukuran file PDF ke bawah 1 MB"* menjadi *"Optimasi struktur internal dokumen PDF secara instan tanpa menurunkan ketajaman teks/gambar"*.
2. **[PENGUJIAN MANUAL] Pengujian pada Perangkat Fisik Nyata (D8, I6, I7):**
   - Pengujian otomatis saat ini menggunakan Google Chrome Desktop headless dan simulasi mobile viewport.
   - Pengujian pada Safari iOS fisik (iPhone) tetap direkomendasikan secara berkala untuk memantau batas maksimum memori kanvas (*canvas memory limit*) saat memproses gambar berukuran di atas 4000×4000 piksel.

---

## 5. Ringkasan Tingkat Kelulusan UAT

- **Total Skenario yang Dievaluasi:** 67 Skenario
- **Status Kelulusan:**
  - **LULUS:** 61 Skenario (91.0%)
  - **TIDAK PASTI / KEPUTUSAN PRODUK (#4):** 1 Skenario (1.5%)
  - **PERLU UJI MANUAL DI HP FISIK (#13):** 5 Skenario (7.5%)
  - **GAGAL:** 0 Skenario (0.0%)

**Keputusan Akhir UAT:**  
✅ **DITERIMA (ACCEPTED)** — Seluruh temuan kritis (manipulasi angka, risiko privasi, file corrupt 0 KB, URL routing, dan sanitasi XSS) telah terselesaikan dan terverifikasi secara nyata di server produksi.
