// Dev-only helper: searches Burst (Shopify) free stock photos.
// Usage: node scripts/find-burst.mjs "query one" "query two" ...
const queries = process.argv.slice(2);
const headers = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
};
const seen = new Set();
for (const q of queries) {
  console.log(`\n=== ${q}`);
  for (let page = 1; page <= 2; page++) {
    try {
      const res = await fetch(`https://burst.shopify.com/photos/search?q=${encodeURIComponent(q)}&page=${page}`, { headers });
      const html = await res.text();
      const cards = [...html.matchAll(/href="\/stock-photos\/photos\/([a-z0-9-]+)\?q=[^"]*"[\s\S]*?data-photo-title="([^"]+)"/g)];
      for (const c of cards) {
        if (seen.has(c[1])) continue;
        seen.add(c[1]);
        console.log(`${c[1]} | ${c[2].replaceAll('&amp;', '&')}`);
      }
      if (!cards.length) break;
    } catch (e) {
      console.log('ERR', e.message);
      break;
    }
  }
}
