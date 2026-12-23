// Behaviour check for desktop section stepping. Needs the dev server: `npm run dev`, then
// `node scripts/snap-check.mjs [url]`. Exits non-zero on the first failed expectation.
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:5173';
const only = process.argv[3]; // optional "1440x900" to check one size
const allViewports = [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 1536, height: 864 },
  { width: 1366, height: 768 },
  // Real laptop windows, after browser chrome takes its share.
  { width: 1536, height: 730 },
  { width: 1366, height: 633 },
  { width: 1280, height: 665 },
];
const viewports = allViewports.filter((v) => !only || `${v.width}x${v.height}` === only);

let failures = 0;
const expect = (ok, msg) => {
  console.log(`${ok ? '  ok ' : '  FAIL'} ${msg}`);
  if (!ok) failures++;
};

const browser = await chromium.launch({ channel: 'chrome' });

async function settle(page) {
  let last = -1;
  let still = 0;
  for (let i = 0; i < 80 && still < 4; i++) {
    await page.waitForTimeout(100);
    const y = await page.evaluate(() => Math.round(scrollY));
    still = y === last ? still + 1 : 0;
    last = y;
  }
  return last;
}

// One trackpad-like gesture: a burst of wheel events with a decaying inertia tail.
async function flick(page, dir = 1, events = 1) {
  for (let i = 0; i < events; i++) {
    await page.mouse.wheel(0, dir * Math.max(8, 120 - i * 6));
    if (events > 1) await page.waitForTimeout(16);
  }
  return settle(page);
}

for (const vp of viewports) {
  console.log(`\n${vp.width}x${vp.height}`);
  const page = await browser.newPage({ viewport: vp });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !document.getElementById('site-loader'), null, { timeout: 20000 });
  await page.mouse.move(vp.width / 2, vp.height / 2);
  const maxY = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);

  // Walk the page one gesture at a time.
  const stops = [await settle(page)];
  for (let i = 0; i < 40 && stops.at(-1) < maxY - 2; i++) {
    const y = await flick(page);
    if (y <= stops.at(-1)) break;
    stops.push(y);
  }
  console.log('  stops', stops.join(' '));
  expect(stops.at(-1) >= maxY - 2, 'single flicks reach the page end');

  // A title's words are split only while they rise, and joined again once shown.
  await page.waitForTimeout(2200);
  const unshown = await page.evaluate(() => [...document.querySelectorAll('[data-title]')].filter((t) => t.querySelector('.title-word')).map((t) => t.textContent));
  expect(unshown.length === 0, `every section title has risen into view (${unshown.join(' / ') || 'none left'})`);

  const steps = stops.slice(1).map((y, i) => y - stops[i]);
  expect(
    // 115%: the hero's step also passes the marquee strip, which is not a stop.
    // Measured against at least 700px, near the hero's own minimum height.
    steps.every((s) => s >= vp.height * 0.3 && s <= Math.max(vp.height, 700) * 1.15),
    `every step is between 30% and 115% of a screen (${steps.join(', ')})`,
  );

  const sectionTops = await page.evaluate(() =>
    [...document.querySelectorAll('main > section, footer')].map((el) => ({
      id: el.id,
      top: Math.round(el.getBoundingClientRect().top + scrollY),
    })),
  );
  for (const [i, { id, top }] of sectionTops.entries()) {
    if (id === 'footer') continue;
    const at = stops.findIndex((y) => Math.abs(y - top) <= 2);
    expect(at >= 0, `#${id} top is a stop`);
    // One screen per section: the next stop is the next section (or the page end), never a second page.
    const next = sectionTops[i + 1];
    const nextStop = stops[at + 1];
    const ok = next.id === 'footer' ? nextStop >= maxY - 2 : Math.abs(nextStop - next.top) <= 2;
    expect(at >= 0 && ok, `#${id} takes one stop`);
  }

  // Every block of content is fully on screen at some stop, so nothing is only glimpsed in motion.
  const blocks = await page.evaluate(() =>
    // Layout boxes, not getBoundingClientRect: scroll-scrubbed transforms would skew them.
    [...document.querySelectorAll('main > section > .container, footer > .container')].map((el) => {
      let top = 0;
      for (let n = el; n; n = n.offsetParent) top += n.offsetTop;
      return { id: el.parentElement.id, top, bottom: top + el.offsetHeight };
    }),
  );
  const navH = await page.evaluate(() => document.querySelector('.nav').getBoundingClientRect().height);
  for (const b of blocks) {
    // The hero and footer keep a minimum height, so short windows cannot show them whole.
    if (vp.height < 700 && (b.id === 'top' || b.id === 'footer')) continue;
    const tall = b.bottom - b.top > vp.height - navH;
    const seen = tall
      ? stops.some((y) => y <= b.top) && stops.some((y) => y + vp.height >= b.bottom)
      : stops.some((y) => y + navH <= b.top + 1 && y + vp.height >= b.bottom - 1);
    expect(seen, `#${b.id} content is fully shown at a stop`);
  }

  // A hard swipe with a long inertia tail moves one stop, not several.
  await page.evaluate(() => scrollTo(0, 0));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !document.getElementById('site-loader'), null, { timeout: 20000 });
  await page.mouse.move(vp.width / 2, vp.height / 2);
  await settle(page);
  expect((await flick(page, 1, 18)) === stops[1], 'a hard swipe moves exactly one stop');
  expect((await flick(page, 1)) === stops[2], 'the next flick moves to the following stop');
  expect((await flick(page, -1)) === stops[1], 'flicking up goes back one stop');

  // A mouse wheel turned steadily (equal notches ~60ms apart) keeps stepping instead of stalling.
  for (let i = 0; i < 45; i++) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(60);
  }
  const afterNotches = await settle(page);
  expect(stops.indexOf(afterNotches) >= 3, `a steady mouse wheel keeps stepping (at ${afterNotches})`);
  await page.keyboard.press('Home');
  await settle(page);
  await flick(page);
  await flick(page);
  await flick(page, -1);

  await page.keyboard.press('ArrowDown');
  expect((await settle(page)) === stops[2], 'ArrowDown moves to the next stop');
  await page.keyboard.press('PageUp');
  expect((await settle(page)) === stops[1], 'PageUp moves to the previous stop');
  await page.keyboard.press('End');
  expect((await settle(page)) === stops.at(-1), 'End goes to the last stop');
  await page.keyboard.press('Home');
  expect((await settle(page)) === 0, 'Home goes to the top');

  await page.click('.nav a[href="#menu"]');
  const afterNav = await settle(page);
  expect(stops.includes(afterNav), `nav link lands on a stop (${afterNav})`);

  await page.close();
}

await browser.close();
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
