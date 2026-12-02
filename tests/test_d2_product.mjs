import { chromium } from 'playwright';
import path from 'path';

const GAMBAR_DIR = path.resolve('uat/berkas-uji/gambar');

async function testD2() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  console.log('--- TEST D2: UBAH BACKGROUND PRODUK (ANTI OVER-CUT) ---');
  await page.goto('https://allaround.us.ci/image-bg-changer', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="file"]');

  await page.locator('input[type="file"]').first().setInputFiles(path.join(GAMBAR_DIR, 'foto_produk.png'));
  await page.waitForTimeout(2000);

  // Check if "Hapus Latar Tepi (Anti Over-Cut)" option is selected
  const isAntiOvercutVisible = await page.locator('text=Hapus Latar Tepi (Anti Over-Cut)').isVisible();
  console.log('Anti Over-Cut option visible:', isAntiOvercutVisible);

  // Check title
  const toolTitle = await page.locator('h1').textContent();
  console.log('Tool Title on screen:', toolTitle.trim());

  await browser.close();
}

testD2().catch(console.error);

