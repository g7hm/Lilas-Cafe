// Converts selected raw photos in assets-src/raw into optimised, responsively sized
// WebP files in public/images. Run with `npm run optimize:images`.
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const rawDir = 'assets-src/raw';
const outDir = 'public/images';
await fs.mkdir(outDir, { recursive: true });

/**
 * Each entry maps a raw file to one or more output widths. `fit` controls
 * cropping; images keep their native aspect unless width + height are supplied.
 * `crop` frames the subject by hand first: left, top, width, height as shares of the photo.
 * `position` is passed to sharp for crops (attention = smart crop on the subject).
 */
const jobs = [
  // Story
  { name: 'story-room', src: 'story-room.jpg', widths: [640, 1100], aspect: [3, 4], quality: 80 },
  { name: 'story-table', src: 'story-table.jpg', widths: [400, 720], aspect: [4, 5], quality: 80 },
  { name: 'story-lilac', src: 'story-lilac.jpg', widths: [400, 720], aspect: [4, 5], quality: 80 },
  // Menu categories — 4:5 editorial portrait crops
  { name: 'menu-coffee', src: 'menu-coffee.jpg', widths: [560, 880], aspect: [4, 5], crop: [0.07, 0.28, 0.82, 0.683], quality: 80 },
  { name: 'menu-matcha', src: 'menu-matcha.jpg', widths: [560, 880], aspect: [4, 5], crop: [0, 0.0833, 1, 0.8333], quality: 80 },
  { name: 'menu-signature', src: 'menu-signature.jpg', widths: [560, 880], aspect: [4, 5], quality: 80 },
  { name: 'menu-desserts', src: 'menu-desserts.jpg', widths: [560, 880], aspect: [4, 5], crop: [0, 0.1, 0.85, 0.85], quality: 80 },
  { name: 'menu-bakes', src: 'menu-bakes.jpg', widths: [560, 880], aspect: [4, 5], crop: [0, 0.0625, 1, 0.9375], quality: 80 },
  // Specials
  { name: 'specials-drink', src: 'specials-drink.jpg', widths: [640, 1200], aspect: [6, 5], quality: 80 },
  { name: 'specials-stand', src: 'specials-stand.jpg', widths: [520, 960], aspect: [4, 5], crop: [0.2, 0.08, 0.55, 0.92], quality: 80 },
  // Philosophy
  { name: 'founders', src: 'founders.jpg', widths: [560, 1000], aspect: [5, 6], crop: [0.3, 0, 0.6, 1], quality: 80 },
  // Gallery
  { name: 'gallery-1', src: 'gallery-1.jpg', widths: [960, 1600], aspect: [16, 10], position: 'attention', quality: 80 },
  { name: 'gallery-3', src: 'gallery-3.jpg', widths: [640, 1000], aspect: [4, 5], position: 'attention', quality: 80 },
  { name: 'gallery-5', src: 'gallery-5.jpg', widths: [640, 1000], aspect: [4, 5], position: 'attention', quality: 80 },
  // Journal
  { name: 'journal-1', src: 'journal-1.jpg', widths: [640, 1000], aspect: [4, 3], position: 'attention', quality: 80 },
  { name: 'journal-2', src: 'journal-2.jpg', widths: [640, 1000], aspect: [4, 3], position: 'attention', quality: 80 },
  { name: 'journal-3', src: 'journal-3.jpg', widths: [640, 1000], aspect: [4, 3], position: 'attention', quality: 80 },
];

// optional names, e.g. `npm run optimize:images -- menu-coffee`
const only = process.argv.slice(2);

let total = 0;
for (const job of jobs) {
  if (only.length && !only.includes(job.name)) continue;
  const srcPath = path.join(rawDir, job.src);
  try {
    await fs.access(srcPath);
  } catch {
    console.log('skip (missing raw):', job.src);
    continue;
  }
  const meta = await sharp(srcPath).metadata();
  for (const w of job.widths) {
    const h = job.aspect ? Math.round((w * job.aspect[1]) / job.aspect[0]) : undefined;
    let pipeline = sharp(srcPath).rotate();
    if (job.crop) {
      const [left, top, width, height] = job.crop;
      pipeline = pipeline.extract({
        left: Math.round(left * meta.width),
        top: Math.round(top * meta.height),
        width: Math.round(width * meta.width),
        height: Math.round(height * meta.height),
      });
    }
    if (job.aspect) {
      pipeline = pipeline.resize(w, h, {
        fit: 'cover',
        position: job.position || 'centre',
      });
    } else if (w < (meta.width || w)) {
      pipeline = pipeline.resize(w);
    }
    const out = path.join(outDir, `${job.name}-${w}.webp`);
    const info = await pipeline.webp({ quality: job.quality ?? 80, effort: 5 }).toFile(out);
    total += info.size;
    console.log(
      `${job.name}-${w}.webp  ${info.width}x${info.height}  ${(info.size / 1024).toFixed(0)}KB` +
        `  (source ${meta.width}x${meta.height})`,
    );
  }
}
console.log('total', (total / 1024 / 1024).toFixed(2) + 'MB');
