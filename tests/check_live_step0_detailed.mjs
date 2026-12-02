import { chromium } from 'playwright';

async function checkDetails() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('https://allaround.us.ci', { waitUntil: 'networkidle' });

  // 1. Check if badges are present on live
  const badgeTexts = await page.evaluate(() => {
    const els = document.querySelectorAll('*');
    const matched = [];
    els.forEach(el => {
      const t = el.textContent?.trim();
      if (['Populer', 'Magic', 'Baru', 'Privasi'].includes(t) && el.children.length === 0) {
        matched.push(t);
      }
    });
    return matched;
  });
  console.log('Badges detected on live site:', badgeTexts);

  // 2. Test clicking 3 tools and verify URL
  const tools = ['PDF Compressor', 'Merge PDF', 'Word Counter'];
  for (const tool of tools) {
    await page.goto('https://allaround.us.ci', { waitUntil: 'networkidle' });
    const card = page.locator(`main .glass-card:has(h3:has-text("${tool}"))`).first();
    await card.click();
    await page.waitForTimeout(1000);
    console.log(`Tool [${tool}] -> URL: ${page.url()}`);
  }

  // 3. Check git log of local repo vs remote
  await page.screenshot({ path: 'uat/uat-evidence/step0_live_check_detailed.png', fullPage: true });

  await browser.close();
}

checkDetails().catch(console.error);

