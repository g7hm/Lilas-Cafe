/**
 * Post-build step: inlines the JS bundle and CSS into dist/index.html so the
 * production site opens directly from disk (file://) with no server required.
 * Font files and photography stay as relative files inside dist/.
 */
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const dist = resolve('dist');
const htmlPath = join(dist, 'index.html');
let html = await readFile(htmlPath, 'utf8');

const safeCode = (code, tag) =>
  tag === 'script' ? code.replace(/<\/script/gi, '<\\/script') : code.replace(/<\/style/gi, '<\\/style');

// Module preload hints are pointless once the bundle is inline.
html = html.replace(/\s*<link\s+rel="modulepreload"[^>]*>/g, '');

// Inline every stylesheet link and point its font URLs at the assets folder.
for (const match of [...html.matchAll(/<link\s+rel="stylesheet"[^>]*>/g)]) {
  const tag = match[0];
  const href = /href="([^"]+)"/.exec(tag)?.[1];
  if (!href) continue;
  const cssPath = join(dist, href.replace(/^\.?\//, ''));
  let css = await readFile(cssPath, 'utf8');
  css = css.replace(/url\((['"]?)\.\//g, 'url($1./assets/');
  html = html.replace(tag, () => `<style>${safeCode(css, 'style')}</style>`);
}

// Inline every entry module script (function replacer avoids "$" substitution bugs).
for (const match of [...html.matchAll(/<script\s+type="module"[^>]*><\/script>/g)]) {
  const tag = match[0];
  const src = /src="([^"]+)"/.exec(tag)?.[1];
  if (!src) continue;
  const jsPath = join(dist, src.replace(/^\.?\//, ''));
  const js = await readFile(jsPath, 'utf8');
  // At the end of <body>, so the loader is parsed and painted before a megabyte of script.
  // Module scripts are deferred either way, so run order is unchanged.
  html = html.replace(tag, '');
  html = html.replace('</body>', () => `<script type="module">${safeCode(js, 'script')}</script>\n</body>`);
}

await writeFile(htmlPath, html, 'utf8');

// file:// pages cannot fetch, but can run a classic script: each 3D model is also written as one
// that registers its bytes, which the hero's scene reads when it cannot fetch the .glb itself.
const models = join(dist, 'models');
for (const file of (await readdir(models).catch(() => [])).filter((f) => f.endsWith('.glb'))) {
  const b64 = (await readFile(join(models, file))).toString('base64');
  await writeFile(join(models, `${file}.js`), `(window.__lilasModels ||= {})[${JSON.stringify(file.slice(0, -4))}] = '${b64}';\n`);
}

const files = await readdir(dist);
const kb = Math.round(Buffer.byteLength(html) / 1024);
console.log(`dist/index.html is now self-contained (${kb} kB) · entries: ${files.join(', ')}`);
