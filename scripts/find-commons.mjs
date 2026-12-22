// Dev-only helper: searches Wikimedia Commons for freely licensed images.
// Usage: node scripts/find-commons.mjs "query one" "query two" ...
const queries = process.argv.slice(2);
const headers = { 'User-Agent': 'LilasCafeBuild/1.0 (design research; contact: build@example.com)' };
for (const q of queries) {
  console.log(`\n=== ${q}`);
  try {
    const api = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}&gsrnamespace=6&gsrlimit=18&prop=imageinfo&iiprop=url%7Csize%7Cextmetadata&iiurlwidth=900&format=json&origin=*`;
    const res = await fetch(api, { headers });
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {}).sort((a, b) => a.index - b.index);
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      if (!info) continue;
      const lic = info.extmetadata?.LicenseShortName?.value || '';
      if (info.width < 1200) continue;
      console.log(`${p.title} | ${info.width}x${info.height} | ${lic} | ${info.thumburl?.split('?')[0] || info.url}`);
    }
  } catch (e) {
    console.log('ERR', e.message);
  }
}
