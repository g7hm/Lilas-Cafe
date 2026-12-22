// Dev-only helper: filters the harvested stock pool and builds a contact sheet.
// Usage: node scripts/pool-sheet.mjs <unsplash|pexels> <outfile> "<include regex>" ["<exclude regex>"] [offset] [count]
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const [source, outfile, includeRe, excludeRe = '', offsetArg = '0', countArg = '20'] = process.argv.slice(2);
const offset = Number(offsetArg);
const count = Number(countArg);

const pool = JSON.parse(await fs.readFile(`assets-src/stock-pool-${source}.json`, 'utf8'));
const inc = new RegExp(includeRe, 'i');
const exc = excludeRe ? new RegExp(excludeRe, 'i') : null;

function hash(str) {
  return crypto.createHash('md5').update(str).digest('hex');
}

const idList = includeRe.startsWith('ids:')
  ? includeRe.slice(4).split(',').map((s) => s.trim()).filter(Boolean)
  : null;

const filtered = idList
  ? idList
      .map((id) => pool.find((p) => new RegExp(`(^|[-/])${id}([-./]|$)`).test(p.img)))
      .filter(Boolean)
  : pool
      .filter((p) => inc.test(p.text) && (!exc || !exc.test(p.text)))
      .sort((a, b) => hash(a.img).localeCompare(hash(b.img)));

const chosen = filtered.slice(offset, offset + count);
console.log(`matches ${filtered.length}, showing ${offset}..${offset + chosen.length - 1}`);

function thumbUrl(item) {
  if (source === 'unsplash') return `${item.img}?w=600&q=70&fm=jpg&fit=crop`;
  return `${item.img}?auto=compress&cs=tinysrgb&w=700`;
}

const cacheDir = 'assets-src/preview-cache';
await fs.mkdir(cacheDir, { recursive: true });
const cellW = 300;
const cellH = 300;
const labelH = 46;
const cols = 4;
const pad = 12;
const rows = Math.ceil(chosen.length / cols);

const composites = [];
const mapping = [];
for (let i = 0; i < chosen.length; i++) {
  const item = chosen[i];
  const x = (i % cols) * (cellW + pad) + pad;
  const y = Math.floor(i / cols) * (cellH + labelH + pad) + pad;
  const url = thumbUrl(item);
  const file = path.join(cacheDir, `${hash(url).slice(0, 16)}.jpg`);
  try {
    let buf;
    try {
      buf = await fs.readFile(file);
    } catch {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      buf = Buffer.from(await res.arrayBuffer());
      await fs.writeFile(file, buf);
    }
    const img = await sharp(buf)
      .rotate()
      .resize(cellW, cellH, { fit: 'cover', position: 'attention' })
      .jpeg({ quality: 82 })
      .toBuffer();
    composites.push({ input: img, left: x, top: y });
    const label = Buffer.from(
      `<svg width="${cellW}" height="${labelH}"><rect width="100%" height="100%" fill="#35243D"/><text x="10" y="18" font-family="Arial" font-size="13" font-weight="bold" fill="#FBF5EE">#${offset + i}</text><text x="46" y="18" font-family="Arial" font-size="10" fill="#C8B3E3">${item.text
        .slice(0, 48)
        .replace(/[<&>]/g, '')}</text><text x="10" y="35" font-family="Arial" font-size="9" fill="#B9A7CB">${item.page
        .replace(/^https?:\/\/(www\.)?/, '')
        .slice(0, 62)
        .replace(/[<&>]/g, '')}</text></svg>`,
    );
    composites.push({ input: label, left: x, top: y + cellH });
    mapping.push({ index: offset + i, img: item.img, page: item.page, text: item.text });
  } catch (e) {
    console.log(`#${offset + i} failed: ${e.message}`);
  }
}

const width = cols * (cellW + pad) + pad;
const height = Math.max(1, rows) * (cellH + labelH + pad) + pad;
await sharp({ create: { width, height, channels: 3, background: '#FBF5EE' } })
  .composite(composites)
  .jpeg({ quality: 84 })
  .toFile(outfile);
await fs.writeFile(outfile.replace(/\.jpg$/, '.json'), JSON.stringify(mapping, null, 2));
console.log('wrote', outfile);
