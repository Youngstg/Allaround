import { chromium } from 'playwright';

async function run() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  console.log('Navigating to https://allaround.us.ci/ ...');
  await page.goto('https://allaround.us.ci/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForSelector('.app-container', { timeout: 10000 });
  
  console.log('Initial URL:', page.url());
  console.log('Initial Title:', await page.title());
  
  // Specifically click the tool card (glass-card) containing "Kompres PDF"
  const toolCard = page.locator('.glass-card').filter({ hasText: 'Kompres PDF' }).first();
  await toolCard.click();
  
  await page.waitForTimeout(1000);
  
  const currentUrl = page.url();
  const currentTitle = await page.title();
  
  console.log('URL after clicking tool card:', currentUrl);
  console.log('Title after clicking tool card:', currentTitle);
  
  const isNewUrl = currentUrl.includes('/pdf-compressor');
  console.log('LANGKAH 0 RESULT:', isNewUrl ? 'LULUS (Versi baru live aktif)' : 'GAGAL (URL tidak berubah)');
  
  // Test Browser Back button (A5)
  console.log('\n--- Testing Browser Back Navigation ---');
  await page.goBack();
  await page.waitForTimeout(1000);
  console.log('URL after browser Back:', page.url());
  console.log('Title after browser Back:', await page.title());
  const isBackToHome = page.url() === 'https://allaround.us.ci/' || page.url().endsWith('.us.ci/');
  console.log('Back button navigation:', isBackToHome ? 'LULUS' : 'GAGAL');

  // Test Direct URL Navigation (A5)
  console.log('\n--- Testing Direct URL Navigation /word-counter ---');
  await page.goto('https://allaround.us.ci/word-counter', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  console.log('Direct URL:', page.url());
  console.log('Direct Title:', await page.title());
  
  // Test 404 Route (I3)
  console.log('\n--- Testing 404 Route /alat-ngawur-404 ---');
  await page.goto('https://allaround.us.ci/alat-ngawur-404', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  console.log('404 URL:', page.url());
  console.log('404 Title:', await page.title());
  const has404 = await page.locator('div:has-text("404")').first().isVisible();
  console.log('404 Page visible:', has404 ? 'LULUS' : 'GAGAL');
  
  await browser.close();
}

run().catch(err => {
  console.error('Error during test:', err);
  process.exit(1);
});
