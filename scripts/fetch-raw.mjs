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
  hero: pexels('33300999/pexels-photo-33300999/free-photo-of-charming-pink-cafe-with-floral-decor.jpeg')(1600),
  'story-main': pexels('38349083/pexels-photo-38349083/free-photo-of-charming-floral-decorated-cafe-interior.jpeg')(1600),
  'story-inset': pexels('4376210/pexels-photo-4376210.jpeg')(1100),
  'menu-coffee': pexels('4376212/pexels-photo-4376212.jpeg')(1400),
  'menu-matcha': pexels('5168515/pexels-photo-5168515.jpeg')(1400),
  'menu-signature': pexels('35240181/pexels-photo-35240181/free-photo-of-purple-latte-art-on-wooden-table.jpeg')(1400),
  'menu-desserts': burst('yellow-purple-and-cream-macarons', 1400),
  'menu-bakes': pexels('1775051/pexels-photo-1775051.jpeg')(1400),
  'specials-drink': pexels('4448078/pexels-photo-4448078.jpeg')(1400),
  'specials-sweet': pexels('5098756/pexels-photo-5098756.jpeg')(1200),
  'gallery-1': pexels('5490921/pexels-photo-5490921.jpeg')(1800),
  'gallery-2': pexels('36289435/pexels-photo-36289435.jpeg')(1400),
  'gallery-3': pexels('16534784/pexels-photo-16534784/free-photo-of-close-up-of-a-glass-of-cafe-latte-on-a-pink-chair.jpeg')(1400),
  'gallery-4': pexels('5145317/pexels-photo-5145317.jpeg')(1400),
  'gallery-5': pexels('34052557/pexels-photo-34052557/free-photo-of-charming-cafe-with-pink-floral-decor-and-cozy-ambiance.jpeg')(1400),
  'journal-1': pexels('4376208/pexels-photo-4376208.jpeg')(1400),
  'journal-2': burst('close-up-of-a-tray-of-croissants-in-a-shop-window', 1400),
  'journal-3': pexels('27001581/pexels-photo-27001581/free-photo-of-cafe-overgrown-by-purple-flowers.jpeg')(1400),
  'special-alt': pexels('9000101/pexels-photo-9000101.jpeg')(1400),
  'special-alt2': pexels('17161088/pexels-photo-17161088/free-photo-of-two-fashionable-glasses-for-dessert-and-champagne-with-a-lilac-drink-and-lilac-flowers-inside-the-fashionable-shade-of-2023-is-very-peri-the-concept-of-a-party-and-a-holiday.jpeg')(1400),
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
