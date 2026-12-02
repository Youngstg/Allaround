async function check() {
  const res = await fetch('https://allaround.us.ci/', { headers: { 'Cache-Control': 'no-cache' } });
  const text = await res.text();
  const scriptMatch = text.match(/src="\/assets\/(index-[^"]+)"/);
  const titleMatch = text.match(/<title>([^<]+)<\/title>/);
  const canonicalMatch = text.match(/<link rel="canonical" href="([^"]+)"/);
  const ogTitleMatch = text.match(/<meta property="og:title" content="([^"]+)"/);
  
  console.log('--- LIVE CHECK https://allaround.us.ci/ ---');
  console.log('Script bundle:', scriptMatch ? scriptMatch[1] : 'NOT FOUND');
  console.log('Title:', titleMatch ? titleMatch[1] : 'NOT FOUND');
  console.log('Canonical:', canonicalMatch ? canonicalMatch[1] : 'NOT FOUND');
  console.log('OG Title:', ogTitleMatch ? ogTitleMatch[1] : 'NOT FOUND');
}
check();

