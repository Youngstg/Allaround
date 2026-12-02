import { chromium } from 'playwright';
import path from 'path';

const GAMBAR_DIR = path.resolve('uat/berkas-uji/gambar');

async function test() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  await page.goto('https://allaround.us.ci/image-bg-changer', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="file"]');
  
  await page.locator('input[type="file"]').first().setInputFiles(path.join(GAMBAR_DIR, 'file_bukan_gambar.txt'));
  await page.waitForTimeout(1000);
  
  const text = await page.textContent('.app-container');
  console.log('Contains bukan gambar:', text.includes('bukan gambar'));
  console.log('Page excerpt:', text.substring(0, 500));
  
  await browser.close();
}

test().catch(console.error);

