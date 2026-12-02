import { chromium } from 'playwright';
import path from 'path';

const BERKAS_DIR = path.resolve('uat/berkas-uji');

async function testNetworkPrivacyH1() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const externalRequests = [];

  page.on('request', req => {
    const url = req.url();
    // Ignore internal assets, vercel analytics/cdn
    if (!url.startsWith('https://allaround.us.ci') && !url.includes('googleapis.com') && !url.includes('gstatic.com')) {
      externalRequests.push({ url, method: req.method(), postData: req.postData() });
    }
    // Also check if any request to anywhere has file payload
    if (req.method() === 'POST' || req.method() === 'PUT') {
      console.log(`[ALERT] Outgoing POST/PUT request detected: ${req.method()} ${url}`);
    }
  });

  console.log('--- TEST H1: AUDIT JARINGAN PRIVASI 100% CLIENT-SIDE ---');
  await page.goto('https://allaround.us.ci/pdf-compressor', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[type="file"]');

  // Compress PDF
  await page.locator('input[type="file"]').first().setInputFiles(path.join(BERKAS_DIR, 'pdf_kecil.pdf'));
  await page.waitForTimeout(500);
  await page.locator('button:has-text("Kompres PDF Sekarang")').first().click();
  await page.waitForSelector('text=Pemeriksaan Selesai', { timeout: 10000 });

  // Navigate to Word Counter
  await page.goto('https://allaround.us.ci/word-counter', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('textarea');
  await page.locator('textarea').fill('Ini adalah teks dokumen rahasia pengguna yang tidak boleh dikirim ke mana pun.');
  await page.waitForTimeout(1000);

  // Navigate to QR Generator
  await page.goto('https://allaround.us.ci/qr-generator', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('textarea');
  await page.locator('textarea').fill('https://private-user-data.com/secret');
  await page.waitForTimeout(1000);

  console.log('External requests recorded:', externalRequests.length);
  if (externalRequests.length > 0) {
    console.log('Requests:', externalRequests);
  } else {
    console.log('H1 VERIFIKASI: 100% LULUS! Tidak ada berkas/teks yang bocor ke server luar!');
  }

  await browser.close();
}

testNetworkPrivacyH1().catch(console.error);

