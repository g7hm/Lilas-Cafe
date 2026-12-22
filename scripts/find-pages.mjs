// Dev-only helper: searches Bing web results and extracts free-stock image URLs.
// Usage: node scripts/find-pages.mjs "query one" "query two" ...
const queries = process.argv.slice(2);
const headers = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
};
const allowedHosts = ['images.unsplash.com', 'images.pexels.com', 'cdn.pixabay.com', 'live.staticflickr.com'];

function decodeBing(u) {
  if (!u.startsWith('a1')) return null;
  try {
    return Buffer.from(u.slice(2).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  } catch {
    return null;
  }
}

for (const query of queries) {
  console.log(`\n=== ${query}`);
  const seen = new Set();
  for (let first = 1; first <= 36; first += 35) {
    const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&count=35&first=${first}&setlang=en&cc=us`;
    try {
      const res = await fetch(url, { headers });
      const html = await res.text();
      const links = [...html.matchAll(/<h2[^>]*><a[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)];
      for (const l of links) {
        const href = l[1].replaceAll('&amp;', '&');
        const title = l[2].replace(/<[^>]+>/g, '');
        const m = href.match(/[?&]u=([^&]+)/);
        let target = href;
        if (m) {
          const dec = decodeBing(m[1]);
          if (dec) target = dec;
        }
        if (!allowedHosts.some((h) => target.includes(h))) continue;
        const key = target.replace(/([?&](w|h|q|fit|auto|ixlib|ixid|fm)=[^&]*)/g, '');
        if (seen.has(key)) continue;
        seen.add(key);
        console.log(`${title} | ${target}`);
      }
      // also look for image links encoded in page data
      for (const m of html.matchAll(/https:\/\/images\.(?:unsplash|pexels)\.com\/[^"'&<>\\]+/g)) {
        const target = m[0].replaceAll('\\/', '/').replaceAll('&amp;', '&');
        const key = target.replace(/([?&](w|h|q|fit|auto|ixlib|ixid|fm)=[^&]*)/g, '');
        if (seen.has(key)) continue;
        seen.add(key);
        console.log(`(inline) | ${target}`);
      }
    } catch (e) {
      console.log('ERR', e.message);
    }
  }
}
