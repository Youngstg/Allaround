import { chromium } from 'playwright';
import path from 'path';

const BERKAS_DIR = path.resolve('uat/berkas-uji');

async function test() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  console.log('Testing B7: PDF Berkata Sandi...');
  await page.goto('https://allaround.us.ci/pdf-compressor', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="file"]');
  
  await page.locator('input[type="file"]').first().setInputFiles(path.join(BERKAS_DIR, 'pdf_password.pdf'));
  await page.waitForTimeout(1000);
  
  const kompresBtn = page.locator('button:has-text("Kompres PDF Sekarang")').first();
  await kompresBtn.click();
  await page.waitForTimeout(2000);
  
  const alertPw = await page.locator('div:has-text("kata sandi")').first().textContent();
  console.log('B7 Result Alert:', alertPw.trim());
  
  console.log('\nTesting B9: PDF Sangat Kecil (Anti-Bengkak)...');
  await page.goto('https://allaround.us.ci/pdf-compressor', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="file"]');
  
  await page.locator('input[type="file"]').first().setInputFiles(path.join(BERKAS_DIR, 'pdf_sangat_kecil.pdf'));
  await page.waitForTimeout(1000);
  
  const kompresBtn2 = page.locator('button:has-text("Kompres PDF Sekarang")').first();
  await kompresBtn2.click();
  
  await page.waitForSelector('text=Pemeriksaan Selesai', { timeout: 10000 });
  const optimalMsg = await page.locator('div:has-text("File sudah optimal")').first().textContent();
  console.log('B9 Result Message:', optimalMsg.trim());

  await browser.close();
}

test().catch(console.error);

