import { chromium } from 'playwright';

async function checkStep0() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  console.log('Navigating to https://allaround.us.ci ...');
  const response = await page.goto('https://allaround.us.ci', { waitUntil: 'networkidle' });
  console.log('HTTP Status:', response.status());
  console.log('Initial URL:', page.url());

  const cardList = page.locator('main .glass-card:has(h3)');
  const count = await cardList.count();
  console.log('Total tool cards found:', count);

  const toolsToTest = ['PDF Compressor', 'Merge PDF', 'Word Counter', 'QR Code Generator', 'Background Changer'];

  for (const name of toolsToTest) {
    const card = page.locator(`main .glass-card:has(h3:has-text("${name}"))`).first();
    if (await card.isVisible()) {
      await card.click();
      await page.waitForTimeout(1000);
      console.log(`Tool [${name}] clicked -> URL is now: "${page.url()}"`);
      
      const dashboardBtn = page.locator('header button:has-text("Dashboard"), aside div:has-text("Dashboard")').first();
      if (await dashboardBtn.isVisible()) {
        await dashboardBtn.click();
        await page.waitForTimeout(500);
      }
    } else {
      console.log(`Tool card [${name}] not visible`);
    }
  }

  // Check script tags and bundle hash
  const scripts = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('script[src]')).map(s => s.src);
  });
  console.log('Live script bundles:', scripts);

  // Take screenshot of step 0 check
  await page.screenshot({ path: 'uat/uat-evidence/step0_live_url_check.png', fullPage: true });

  await browser.close();
}

checkStep0().catch(console.error);

