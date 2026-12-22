// Dev-only helper: DuckDuckGo HTML search for Pexels photo pages.
// Usage: node scripts/find-pexels.mjs "query one" "query two" ...
const queries = process.argv.slice(2);
const headers = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const seen = new Set();
for (const query of queries) {
  console.log(`\n=== ${query}`);
  try {
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, { headers });
    const html = await res.text();
    const links = [...html.matchAll(/class="result__a" href="([^"]+)"[^>]*>(.*?)<\/a>/g)];
    let count = 0;
    for (const l of links) {
      let href = l[1].replaceAll('&amp;', '&');
      const m = href.match(/uddg=([^&]+)/);
      if (m) href = decodeURIComponent(m[1]);
      const pm = href.match(/pexels\.com\/photo\/([a-z0-9-]+?)-(\d+)\/?$/i);
      const title = l[2].replace(/<[^>]+>/g, '').replaceAll('&#x27;', "'");
      if (pm) {
        if (seen.has(pm[2])) continue;
        seen.add(pm[2]);
        count++;
        console.log(`${pm[2]} | ${pm[1]} | ${title}`);
      }
    }
    if (!count) console.log('(no pexels photo results)');
  } catch (e) {
    console.log('ERR', e.message);
  }
  await sleep(1800);
}
