import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const GAMBAR_DIR = path.resolve('uat/berkas-uji/gambar');

async function testExifD9() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();

  console.log('--- TEST D9: PEMERIKSAAN VISUAL ROTASI EXIF ---');
  await page.goto('https://allaround.us.ci/exif-remover', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="file"]');

  const filePath = path.join(GAMBAR_DIR, 'foto_exif_rotated.jpg');
  await page.locator('input[type="file"]').first().setInputFiles(filePath);
  await page.waitForTimeout(1500);

  // Check preview or download
  const downloadPromise = page.waitForEvent('download');
  await page.locator('button:has-text("Bersihkan & Unduh"), a:has-text("Unduh")').first().click();
  const download = await downloadPromise;

  const downloadPath = path.resolve('tests/downloaded_exif.jpg');
  await download.saveAs(downloadPath);
  console.log('Downloaded cleaned image to:', downloadPath);

  // Inspect dimensions using page.evaluate
  const dims = await page.evaluate(async () => {
    const imgEl = document.querySelector('img');
    return imgEl ? { width: imgEl.naturalWidth, height: imgEl.naturalHeight } : null;
  });
  console.log('Image dimensions on screen:', dims);

  await browser.close();
}

testExifD9().catch(console.error);

