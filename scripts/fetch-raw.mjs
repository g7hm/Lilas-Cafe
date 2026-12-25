// Dev-only helper: downloads the chosen free-licence photos into assets-src/raw.
import fs from 'node:fs/promises';
import path from 'node:path';

const rawDir = 'assets-src/raw';
await fs.mkdir(rawDir, { recursive: true });

const pexels = (file) => (w = 1800) =>
  `https://images.pexels.com/photos/${file}?auto=compress&cs=tinysrgb&w=${w}`;
const burst = (slug, w = 1800) =>
  `https://burst.shopifycdn.com/photos/${slug}.jpg?width=${w}&format=pjpg&exif=0&iptc=0`;

const manifest = {
  'story-room': pexels('7688356/pexels-photo-7688356.jpeg')(1600),
  'story-table': pexels('34052558/pexels-photo-34052558.jpeg')(1200),
  'story-lilac': pexels('4376213/pexels-photo-4376213.jpeg')(1200),
  'menu-coffee': pexels('4376214/pexels-photo-4376214.jpeg')(1600),
  'menu-matcha': pexels('32972520/pexels-photo-32972520/free-photo-of-refreshing-iced-matcha-latte-being-prepared.jpeg')(1600),
  'menu-signature': pexels('8213604/pexels-photo-8213604.jpeg')(1600),
  'menu-desserts': pexels('8213607/pexels-photo-8213607.jpeg')(1600),
  'menu-bakes': pexels('8105123/pexels-photo-8105123.jpeg')(1600),
  'specials-drink': pexels('37394652/pexels-photo-37394652/free-photo-of-elegant-tea-setting-with-lilacs-and-macarons.jpeg')(1600),
  'specials-stand': pexels('8208726/pexels-photo-8208726.jpeg')(1800),
  founders: pexels('6205478/pexels-photo-6205478.jpeg')(2000),
  'gallery-1': pexels('5490921/pexels-photo-5490921.jpeg')(1800),
  'gallery-3': pexels('16534784/pexels-photo-16534784/free-photo-of-close-up-of-a-glass-of-cafe-latte-on-a-pink-chair.jpeg')(1400),
  'gallery-5': pexels('34052557/pexels-photo-34052557/free-photo-of-charming-cafe-with-pink-floral-decor-and-cozy-ambiance.jpeg')(1400),
  'journal-1': pexels('4376208/pexels-photo-4376208.jpeg')(1400),
  'journal-2': burst('close-up-of-a-tray-of-croissants-in-a-shop-window', 1400),
  'journal-3': pexels('27001581/pexels-photo-27001581/free-photo-of-cafe-overgrown-by-purple-flowers.jpeg')(1400),
};

const only = process.argv.slice(2);

for (const [name, url] of Object.entries(manifest)) {
  if (only.length && !only.includes(name)) continue;
  const out = path.join(rawDir, `${name}.jpg`);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(out, buf);
    console.log('ok', name, (buf.length / 1024).toFixed(0) + 'KB');
  } catch (e) {
    console.log('FAIL', name, e.message, url);
  }
}
