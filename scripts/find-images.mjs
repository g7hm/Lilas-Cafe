// Dev-only helper: searches Bing Images and lists results hosted on free stock CDNs.
// Usage: node scripts/find-images.mjs "query one" "query two" ...
const queries = process.argv.slice(2);
const allowed = [
  'images.pexels.com',
  'images.unsplash.com',
  'cdn.pixabay.com',
  'upload.wikimedia.org',
  'commons.wikimedia.org',
];
const headers = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
};

function decode(s) {
  return s
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&')
    .replaceAll('&#39;', "'")
    .replaceAll('\\/', '/');
}

for (const query of queries) {
  console.log(`\n=== ${query}`);
  const seen = new Set();
  for (let first = 0; first <= 70; first += 35) {
    const url = `https://www.bing.com/images/async?q=${encodeURIComponent(query)}&first=${first}&count=35&mmasync=1&mkt=en-US&setlang=en`;
    try {
      const res = await fetch(url, { headers });
      const html = decode(await res.text());
      const items = [...html.matchAll(/class="iusc"[^>]*? m="(\{.*?\})"/g)].map((m) => m[1]);
      for (const raw of items) {
        try {
          const data = JSON.parse(raw);
          const murl = data.murl || '';
          if (!allowed.some((d) => murl.includes(d))) continue;
          if (seen.has(murl)) continue;
          seen.add(murl);
          console.log(`${data.t || ''} | ${murl} | ${data.purl || ''}`);
        } catch {
          /* ignore malformed */
        }
      }
    } catch (e) {
      console.log('ERR', e.message);
    }
  }
}
