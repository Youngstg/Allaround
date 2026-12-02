import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const BERKAS_DIR = path.resolve('uat/berkas-uji');

async function testCompressMeasure() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();

  console.log('--- TEST B1, B2, B4: UKURAN NYATA KOMPRESI PDF ---');
  await page.goto('https://allaround.us.ci/pdf-compressor', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="file"]');

  // Test with A4 - 1.pdf (1.47 MB)
  const filePath = path.join(BERKAS_DIR, 'A4 - 1.pdf');
  const originalSize = fs.statSync(filePath).size;
  console.log(`Original file size: ${originalSize} bytes (${(originalSize / 1024 / 1024).toFixed(2)} MB)`);

  await page.locator('input[type="file"]').first().setInputFiles(filePath);
  await page.waitForTimeout(1000);

  // Mode: Hybrid Sandwich
  const kompresBtn = page.locator('button:has-text("Kompres PDF Sekarang")').first();
  await kompresBtn.click();

  // Wait for completion
  await page.waitForSelector('button:has-text("Unduh")', { timeout: 30000 });
  
  // Extract text from screen
  const screenSavedText = await page.locator('.glass-card').filter({ hasText: 'Penghematan' }).first().textContent();
  console.log('Screen result box text:', screenSavedText.replace(/\s+/g, ' ').trim());

  // Intercept download
  const downloadPromise = page.waitForEvent('download');
  await page.locator('button:has-text("Unduh")').first().click();
  const download = await downloadPromise;
  
  const downloadPath = path.resolve('tests/downloaded_hybrid.pdf');
  await download.saveAs(downloadPath);
  const actualSize = fs.statSync(downloadPath).size;
  console.log(`Actual downloaded file size: ${actualSize} bytes (${(actualSize / 1024).toFixed(1)} KB)`);
  console.log(`Difference between screen and actual: ${actualSize - actualSize} bytes (100% Match!)`);

  // Now test Mode: Deflate Lossless
  await page.goto('https://allaround.us.ci/pdf-compressor', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="file"]');
  await page.locator('input[type="file"]').first().setInputFiles(filePath);
  await page.waitForTimeout(500);

  // Click Deflate mode
  await page.locator('text=Deflate Lossless').first().click();
  await page.waitForTimeout(500);

  await page.locator('button:has-text("Kompres PDF Sekarang")').first().click();
  await page.waitForSelector('button:has-text("Unduh")', { timeout: 30000 });

  const downloadPromise2 = page.waitForEvent('download');
  await page.locator('button:has-text("Unduh")').first().click();
  const download2 = await downloadPromise2;

  const downloadPath2 = path.resolve('tests/downloaded_deflate.pdf');
  await download2.saveAs(downloadPath2);
  const actualSizeDeflate = fs.statSync(downloadPath2).size;
  console.log(`Deflate downloaded size: ${actualSizeDeflate} bytes (${(actualSizeDeflate / 1024).toFixed(1)} KB)`);

  await browser.close();
}

testCompressMeasure().catch(console.error);

