// Dev-only helper: downloads preview images and builds a labelled contact sheet.
// Usage: node scripts/contact-sheet.mjs <outfile> <url1> <url2> ...
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const [outfile, ...urls] = process.argv.slice(2);
const cacheDir = 'assets-src/preview-cache';
await fs.mkdir(cacheDir, { recursive: true });

const cellW = 300;
const cellH = 300;
const cols = 4;
const labelH = 44;
const rows = Math.ceil(urls.length / cols);
const pad = 12;

async function load(url, i) {
  const ext = (url.match(/\.(jpe?g|png|webp|avif)(\?|$)/i) || [, 'jpg'])[1];
  const hash = crypto.createHash('sha1').update(url).digest('hex').slice(0, 16);
  const file = path.join(cacheDir, `preview-${hash}.${ext}`);
  try {
    const buf = await fs.readFile(file);
    return buf;
  } catch {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(file, buf);
    return buf;
  }
}

const composites = [];
for (let i = 0; i < urls.length; i++) {
  const x = (i % cols) * (cellW + pad) + pad;
  const y = Math.floor(i / cols) * (cellH + labelH + pad) + pad;
  try {
    const buf = await load(urls[i], i);
    const img = await sharp(buf)
      .rotate()
      .resize(cellW, cellH, { fit: 'cover', position: 'attention' })
      .jpeg({ quality: 82 })
      .toBuffer();
    composites.push({ input: img, left: x, top: y });
    const label = Buffer.from(
      `<svg width="${cellW}" height="${labelH}"><rect width="100%" height="100%" fill="#35243D"/><text x="10" y="20" font-family="Arial" font-size="14" font-weight="bold" fill="#FBF5EE">#${i}</text><text x="10" y="36" font-family="Arial" font-size="10" fill="#C8B3E3">${urls[i].slice(0, 46).replace(/[<&>]/g, '')}</text></svg>`,
    );
    composites.push({ input: label, left: x, top: y + cellH });
  } catch (e) {
    console.log(`#${i} failed: ${e.message} ${urls[i]}`);
  }
}

const width = cols * (cellW + pad) + pad;
const height = rows * (cellH + labelH + pad) + pad;
await sharp({ create: { width, height, channels: 3, background: '#FBF5EE' } })
  .composite(composites)
  .jpeg({ quality: 84 })
  .toFile(outfile);
console.log('wrote', outfile, `${width}x${height}`);
