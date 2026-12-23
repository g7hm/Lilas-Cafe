// Converts the hero wordmark's letters from Instrument Serif into three.js typeface JSON,
// so the scene can extrude the real glyph outlines. Run: node scripts/build-wordmark-glyphs.mjs
import opentype from 'opentype.js';
import { writeFileSync } from 'node:fs';

const CHARS = 'LIAS';
const font = opentype.loadSync('node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff');
const r = (n) => Math.round(n);
const glyphs = {};
for (const ch of CHARS) {
  const g = font.charToGlyph(ch);
  const o = [];
  for (const c of g.path.commands) {
    if (c.type === 'M') o.push('m', r(c.x), r(c.y));
    else if (c.type === 'L') o.push('l', r(c.x), r(c.y));
    // three's typeface format lists the end point first, then the control point(s)
    else if (c.type === 'Q') o.push('q', r(c.x), r(c.y), r(c.x1), r(c.y1));
    else if (c.type === 'C') o.push('b', r(c.x), r(c.y), r(c.x1), r(c.y1), r(c.x2), r(c.y2));
  }
  const bb = g.getBoundingBox();
  glyphs[ch] = { ha: r(g.advanceWidth), x_min: r(bb.x1), x_max: r(bb.x2), o: o.join(' ') };
}
const json = {
  familyName: 'Instrument Serif',
  resolution: font.unitsPerEm,
  ascender: font.ascender,
  descender: font.descender,
  boundingBox: { yMin: font.tables.head.yMin, xMin: font.tables.head.xMin, yMax: font.tables.head.yMax, xMax: font.tables.head.xMax },
  underlinePosition: font.tables.post.underlinePosition,
  underlineThickness: font.tables.post.underlineThickness,
  glyphs,
};
writeFileSync('src/lib/pastry/wordmark-glyphs.json', JSON.stringify(json));
console.log('wrote', Object.keys(glyphs).join(''), 'upm', font.unitsPerEm);
