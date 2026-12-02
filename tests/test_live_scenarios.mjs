import { chromium } from 'playwright';
import path from 'path';

const BERKAS_DIR = path.resolve('uat/berkas-uji');
const GAMBAR_DIR = path.resolve('uat/berkas-uji/gambar');

const results = [];

function record(id, name, pass, detail) {
  results.push({ id, name, status: pass ? 'LULUS' : 'GAGAL', detail });
  console.log(`[${pass ? 'LULUS' : 'GAGAL'}] ${id}: ${name} -> ${detail}`);
}

async function testAll() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  console.log('=== MEMULAI TEST LIVE DI HTTPS://ALLAROUND.US.CI ===\n');

  // ==========================================
  // A4: Empty State Pencarian
  // ==========================================
  try {
    await page.goto('https://allaround.us.ci/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.app-container');
    
    // Type non-existent query in search input
    const searchInput = page.getByPlaceholder('Cari alat...');
    await searchInput.fill('alat-palsu-ngawur');
    await page.waitForTimeout(500);

    const emptyText = await page.locator('text=Alat tidak ditemukan').isVisible();
    const clearBtn = await page.locator('button:has-text("Hapus Pencarian")').isVisible();
    
    record('A4', 'Empty State Pencarian', emptyText && clearBtn, 
      `Pesan "Alat tidak ditemukan": ${emptyText}, Tombol "Hapus Pencarian": ${clearBtn}`);
      
    // Click clear button
    if (clearBtn) {
      await page.locator('button:has-text("Hapus Pencarian")').click();
      await page.waitForTimeout(300);
    }
  } catch (err) {
    record('A4', 'Empty State Pencarian', false, err.message);
  }

  // ==========================================
  // B5: PDF Besar (52 MB > Batas 25 MB)
  // ==========================================
  try {
    await page.goto('https://allaround.us.ci/pdf-compressor', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[type="file"]');
    
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles(path.join(BERKAS_DIR, 'pdf_besar_50mb.pdf'));
    await page.waitForTimeout(1000);

    const alertVisible = await page.locator('text=melebihi batas maksimal 25 MB').isVisible();
    const alertText = alertVisible ? await page.locator('div:has-text("melebihi batas maksimal 25 MB")').last().textContent() : 'Tidak ada';
    
    record('B5', 'Batas Ukuran PDF 25 MB', alertVisible, `Alert tampil: "${alertText.trim()}"`);
  } catch (err) {
    record('B5', 'Batas Ukuran PDF 25 MB', false, err.message);
  }

  // ==========================================
  // B7: PDF Terenkripsi / Password
  // ==========================================
  try {
    await page.goto('https://allaround.us.ci/pdf-compressor', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[type="file"]');
    
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles(path.join(BERKAS_DIR, 'pdf_password.pdf'));
    await page.waitForTimeout(1000);

    // Click "Mulai Kompresi" button
    const kompresBtn = page.locator('button:has-text("Mulai Kompresi")').first();
    await kompresBtn.click();
    await page.waitForTimeout(2000);

    const alertPassword = await page.locator('text=kata sandi').isVisible();
    const alertText = alertPassword ? await page.locator('div:has-text("kata sandi")').last().textContent() : 'Tidak ada';
    
    record('B7', 'PDF Berkata Sandi', alertPassword, `Alert tampil: "${alertText.trim()}"`);
  } catch (err) {
    record('B7', 'PDF Berkata Sandi', false, err.message);
  }

  // ==========================================
  // B8: File Rusak 63 Byte Ditolak
  // ==========================================
  try {
    await page.goto('https://allaround.us.ci/pdf-compressor', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[type="file"]');
    
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles(path.join(BERKAS_DIR, 'pdf_rusak.pdf'));
    await page.waitForTimeout(1000);

    const alertRusak = await page.locator('text=rusak').isVisible() || await page.locator('text=tidak valid').isVisible();
    const alertText = alertRusak ? await page.locator('div:has-text("rusak")').last().textContent() : 'Tidak ada';
    
    record('B8', 'File PDF Rusak 63 Byte Ditolak', alertRusak, `Alert tampil: "${alertText.trim()}"`);
  } catch (err) {
    record('B8', 'File PDF Rusak 63 Byte Ditolak', false, err.message);
  }

  // ==========================================
  // B9: File Sangat Kecil / Optimal (Anti-Bengkak)
  // ==========================================
  try {
    await page.goto('https://allaround.us.ci/pdf-compressor', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[type="file"]');
    
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles(path.join(BERKAS_DIR, 'pdf_sangat_kecil.pdf'));
    await page.waitForTimeout(1000);

    const kompresBtn = page.locator('button:has-text("Mulai Kompresi")').first();
    await kompresBtn.click();
    
    // Wait for results
    await page.waitForSelector('text=Pemeriksaan Selesai', { timeout: 10000 });

    const optimalText = await page.locator('text=File sudah optimal').isVisible();
    const infoText = optimalText ? await page.locator('div:has-text("File sudah optimal")').last().textContent() : 'Tidak ada';
    
    record('B9', 'Pesan File Sudah Optimal (Anti-Bengkak)', optimalText, `Pesan: "${infoText.trim()}"`);
  } catch (err) {
    record('B9', 'Pesan File Sudah Optimal (Anti-Bengkak)', false, err.message);
  }

  // ==========================================
  // C4 & C7: Gabung PDF Validasi 1 File & File Berkata Sandi
  // ==========================================
  try {
    await page.goto('https://allaround.us.ci/pdf-merge', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[type="file"]');
    
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles([path.join(BERKAS_DIR, 'pdf_kecil.pdf')]);
    await page.waitForTimeout(1000);

    const hint1File = await page.locator('text=Tambahkan minimal 1 dokumen lagi').isVisible();
    record('C4', 'Gabung PDF Petunjuk 1 File', hint1File, `Petunjuk 1 file tampil: ${hint1File}`);

    // Add password file
    await fileInput.setInputFiles([path.join(BERKAS_DIR, 'pdf_kecil.pdf'), path.join(BERKAS_DIR, 'pdf_password.pdf')]);
    await page.waitForTimeout(1000);

    const mergeBtn = page.locator('button:has-text("Gabungkan")').first();
    await mergeBtn.click();
    await page.waitForTimeout(2000);

    const alertPasswordMerge = await page.locator('div:has-text("pdf_password.pdf")').first().isVisible();
    const alertMsg = alertPasswordMerge ? await page.locator('div:has-text("pdf_password.pdf")').first().textContent() : 'Tidak ada';
    
    record('C7', 'Gabung PDF Sebut Nama File Bermasalah', alertPasswordMerge, `Pesan: "${alertMsg.trim()}"`);
  } catch (err) {
    record('C7', 'Gabung PDF Sebut Nama File Bermasalah', false, err.message);
  }

  // ==========================================
  // D6: Format HEIC dan Non-Gambar di Background Changer
  // ==========================================
  try {
    await page.goto('https://allaround.us.ci/image-bg-changer', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[type="file"]');
    
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles(path.join(GAMBAR_DIR, 'foto_heic.heic'));
    await page.waitForTimeout(1000);

    const heicAlert = await page.locator('text=Format HEIC').isVisible();
    const heicMsg = heicAlert ? await page.locator('div:has-text("Format HEIC")').last().textContent() : 'Tidak ada';
    record('D6_HEIC', 'Penolakan HEIC dengan Pesan Ramah', heicAlert, `Pesan: "${heicMsg.trim()}"`);

    // Non-image file
    await fileInput.setInputFiles(path.join(GAMBAR_DIR, 'file_bukan_gambar.txt'));
    await page.waitForTimeout(1000);

    const nonImageAlert = await page.locator('text=bukan gambar yang valid').isVisible();
    const nonImageMsg = nonImageAlert ? await page.locator('div:has-text("bukan gambar yang valid")').last().textContent() : 'Tidak ada';
    record('D6_NonImage', 'Penolakan File Bukan Gambar', nonImageAlert, `Pesan: "${nonImageMsg.trim()}"`);
  } catch (err) {
    record('D6', 'Validasi Format Background Changer', false, err.message);
  }

  await browser.close();

  console.log('\n=== REKAP HASIL TEST LIVE ===');
  console.table(results);
}

testAll().catch(console.error);
