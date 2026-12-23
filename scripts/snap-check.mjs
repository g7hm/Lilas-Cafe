// Behaviour check for desktop section stepping. Needs the dev server: `npm run dev`, then
// `node scripts/snap-check.mjs [url]`. Exits non-zero on the first failed expectation.
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:5173';
const viewports = [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
];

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
  await page.waitForFunction(() => !document.getElementById('site-loader'), null, { timeout: 8000 });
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

  const steps = stops.slice(1).map((y, i) => y - stops[i]);
  expect(
    steps.every((s) => s >= vp.height * 0.3 && s <= vp.height * 1.1),
    `every step is between 30% and 110% of a screen (${steps.join(', ')})`,
  );

  const sectionTops = await page.evaluate(() =>
    [...document.querySelectorAll('main > section, footer')].map((el) => ({
      id: el.id,
      top: Math.round(el.getBoundingClientRect().top + scrollY),
    })),
  );
  for (const { id, top } of sectionTops) {
    if (id === 'footer') continue;
    expect(stops.some((y) => Math.abs(y - top) <= 2), `#${id} top is a stop`);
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
    const tall = b.bottom - b.top > vp.height - navH;
    const seen = tall
      ? stops.some((y) => y <= b.top) && stops.some((y) => y + vp.height >= b.bottom)
      : stops.some((y) => y + navH <= b.top + 1 && y + vp.height >= b.bottom - 1);
    expect(seen, `#${b.id} content is fully shown at a stop`);
  }

  // A hard swipe with a long inertia tail moves one stop, not several.
  await page.evaluate(() => scrollTo(0, 0));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !document.getElementById('site-loader'), null, { timeout: 8000 });
  await page.mouse.move(vp.width / 2, vp.height / 2);
  await settle(page);
  expect((await flick(page, 1, 18)) === stops[1], 'a hard swipe moves exactly one stop');
  expect((await flick(page, 1)) === stops[2], 'the next flick moves to the following stop');
  expect((await flick(page, -1)) === stops[1], 'flicking up goes back one stop');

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
