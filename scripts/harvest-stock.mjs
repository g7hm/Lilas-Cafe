// Dev-only helper: scans Unsplash / Pexels public sitemaps for free-license photos
// matching the café's art direction, saving a candidate pool to assets-src/stock-pool-<source>.json.
// Usage: node scripts/harvest-stock.mjs [unsplash|pexels] [startIndex] [endIndex]
import zlib from 'node:zlib';
import fs from 'node:fs/promises';
import path from 'node:path';

const source = process.argv[2] || 'unsplash';
const onlyStart = Number(process.argv[3] || 0);
const onlyEnd = Number(process.argv[4] || 9999);
const headers = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
};
const keywords = [
  'lavender', 'lilac', 'purple', 'violet', 'macaron', 'macaroon', 'croissant', 'pain au chocolat',
  'pastry', 'patisserie', 'cappuccino', 'latte', 'matcha', 'iced coffee', 'coffee shop', 'cafe interior',
  'inside a cafe', 'inside a coffee', 'restaurant interior', 'pink interior', 'pink cafe', 'pink wall',
  'pink chair', 'pink booth', 'barista', 'espresso', 'cup of coffee', 'coffee cup', 'coffee and',
  'cake slice', 'cupcake', 'cheesecake', 'creme brulee', 'dessert', 'breakfast', 'brunch', 'pancakes',
  'waffle', 'milkshake', 'smoothie', 'neon sign', 'arch', 'flower shop', 'flower vase', 'vase of flowers',
  'pastel', 'notting hill', 'portobello', 'london townhouse', 'pink house', 'pink door', 'shopping bag',
  'table with flowers', 'lemonade', 'cocktail', 'floral', 'pink flowers', 'cake on', 'slice of cake',
  'glass of', 'woman in cafe', 'friends in cafe', 'cafe table', 'coffee table', 'birthday cake',
  'cinnamon roll', 'doughnut', 'donut', 'tea cup', 'teacup', 'afternoon tea', 'bouquet',
];
const kw = new RegExp(keywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i');
const decode = (s) =>
  s
    .replaceAll('&amp;', '&')
    .replaceAll('&#039;', "'")
    .replaceAll('&#39;', "'")
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'");

async function fetchText(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  const ab = Buffer.from(await res.arrayBuffer());
  if (url.endsWith('.gz')) return zlib.gunzipSync(ab).toString('utf8');
  return ab.toString('utf8');
}

const results = [];
const seen = new Set();
let sitemapUrls = [];
let indexUrl;
if (source === 'unsplash') {
  indexUrl = 'https://sitemaps.unsplash.com/sitemaps/searchable/en/sitemap.xml';
  const xml = await fetchText(indexUrl);
  sitemapUrls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
} else {
  indexUrl = 'https://www.pexels.com/sitemaps/en-US/photo-sitemap.xml.gz';
  const xml = await fetchText(indexUrl);
  sitemapUrls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}
console.log(source, 'sitemaps:', sitemapUrls.length);
const outFile = `assets-src/stock-pool-${source}.json`;

async function processOne(url) {
  try {
    const xml = await fetchText(url);
    if (source === 'unsplash') {
      for (const m of xml.matchAll(/<url><loc>([^<]+)<\/loc>.*?<image:loc>([^<]+)<\/image:loc><image:caption>([^<]*)<\/image:caption>/g)) {
        const page = decode(m[1]);
        const img = decode(m[2]).split('?')[0];
        const caption = decode(m[3]);
        const slug = page.split('/photos/')[1] || page;
        const text = `${slug} ${caption}`;
        if (!kw.test(text)) continue;
        if (seen.has(img)) continue;
        seen.add(img);
        results.push({ page, img, text: caption || slug.replace(/-/g, ' ') });
      }
    } else {
      for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>[\s\S]*?<image:loc>([^<]+)<\/image:loc>/g)) {
        const page = decode(m[1]);
        if (!page.includes('/photo/')) continue;
        const img = decode(m[2]);
        const slug = page.split('/photo/')[1]?.replace(/\/$/, '') || '';
        if (!kw.test(slug)) continue;
        if (seen.has(img)) continue;
        seen.add(img);
        results.push({ page, img, text: slug });
      }
    }
  } catch (e) {
    console.log('ERR', url, e.message);
  }
}

const queue = sitemapUrls.slice(onlyStart, onlyEnd + 1);
let cursor = 0;
let done = 0;
async function worker() {
  while (cursor < queue.length) {
    const i = cursor++;
    await processOne(queue[i]);
    done++;
    if (done % 10 === 0) {
      console.log(`${source}: ${done}/${queue.length} sitemaps, ${results.length} matches`);
      await fs.writeFile(outFile, JSON.stringify(results));
    }
  }
}
await Promise.all(Array.from({ length: 5 }, worker));
await fs.writeFile(outFile, JSON.stringify(results));
console.log(source, 'DONE', results.length, 'matches ->', outFile);
