// The landing page and the examples, as GitHub Pages serves them.
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright-core';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SITE = 'https://pages.example/myjs-notebook/';
const isWebKit = process.argv[2] === 'webkit';
let failures = 0;
const ok = (what, passed, detail = '') => {
  console.log(`${passed ? 'ok' : 'FAILED'}  ${what}${passed ? '' : `  ${detail}`}`);
  failures += passed ? 0 : 1;
};
mkdirSync(new URL('shots', import.meta.url), { recursive: true });

const browser = isWebKit ? await webkit.launch() : await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }), args: ['--mute-audio'] });

async function visit(path, options) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 }, colorScheme: 'light', ...options });
  await context.route(SITE + '**', route => {
    const { pathname } = new URL(route.request().url());
    const file = ROOT + (pathname.replace('/myjs-notebook/', '') || 'index.html');
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  // A stand-in for GitHub
  await context.route('https://api.github.com/gists/**', route => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { id: 'abcdef1234567890abcd', public: true, owner: { login: 'someone' }, html_url: 'https://gist.github.com/someone/abcdef1234567890abcd', history: [{ version: 'v1' }], files: { 'hello.md': { filename: 'hello.md', content: '# From a Gist\n\n```js\n1 + 1\n```\n', truncated: false } } },
  }));
  const page = await context.newPage();
  page.on('pageerror', error => /ResizeObserver loop/.test(error.message) || ok(`${path}: no page errors`, false, `${error.message} ${error.stack}`));
  await page.goto(SITE + path);
  return page;
}
const text = page => page.locator('myjs-notebook').first().innerText();
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const says = (page, words) => page.locator('myjs-notebook').getByText(words).first().waitFor({ timeout: 20000 }).then(() => true, () => false);
const frames = page => page.locator('myjs-notebook iframe');

for (const [name, options] of [['desktop', {}], ['phone', { viewport: { width: 390, height: 800 }, colorScheme: 'dark' }]]) {
  const page = await visit('', options);
  await page.evaluate(() => document.querySelector('#demo script').notebook.runAll());
  ok(`landing page, ${name}: the first cell runs`, await says(page, 'standing on a beach'), await text(page));
  await page.waitForTimeout(3000);
  const shown = await Promise.all((await frames(page).elementHandles()).map(async frame => (await frame.contentFrame())?.evaluate(() => document.body.innerText)));
  ok(`landing page, ${name}: the chart and the slider`, shown.join().includes('Mount Fuji: 219 km') && shown.join().includes('From 100 m you can see 36 km.'), JSON.stringify(shown));
  ok(`landing page, ${name}: nothing failed`, !/Error/.test(await text(page)), await text(page));
  ok(`landing page, ${name}: fits`, await fits(page));
  await page.screenshot({ path: `${ROOT}test/shots/landing-${name}.png`, fullPage: true });
  await page.context().close();
}

for (const path of ['example', 'gist', 'api']) {
  const page = await visit(`examples/${path}.html`, { viewport: { width: 390, height: 800 } });
  if (path === 'example') {
    ok('example.html: the lesson is there', await says(page, 'Why is 9 last?'));
  }
  if (path === 'gist') {
    await page.fill('#address', 'https://example.com/nothing');
    await page.click('#form button');
    ok('gist.html: says when it isn’t a Gist', /isn’t the address/.test(await page.innerText('#problem')));
    await page.fill('#address', 'https://gist.github.com/someone/abcdef1234567890abcd');
    await page.click('#form button');
    await page.waitForFunction(() => notebook?.title === 'From a Gist', null, { timeout: 20000 });
    ok('gist.html: the tag to copy', (await page.innerText('#code')).endsWith('data-gist="abcdef1234567890abcd"></script>'));
    ok('gist.html: its address opens it again', page.url().endsWith('?gist=abcdef1234567890abcd'));
  }
  if (path === 'api') {
    await page.evaluate(() => notebook.ready);
    await page.evaluate(() => { notebook.title = 'Mine'; return notebook.save(); });
    ok('api.html: a saved notebook is listed', (await page.innerText('#list')).includes('Mine'), await page.innerText('#list'));
    await page.click('#list button >> text=New');
    await page.waitForFunction(() => notebook.title === 'New notebook');
    await page.click('#list button >> text=Mine');
    ok('api.html: and opens again', await page.waitForFunction(() => notebook.title === 'Mine' && notebook.markdown.includes('Hello ${name}'), null, { timeout: 5000 }).then(() => true, () => false));
    await page.evaluate(() => remove());
    await page.waitForFunction(() => notebook.title === 'New notebook');
    ok('api.html: and can be deleted', !(await page.innerText('#list')).includes('Mine'));
  }
  ok(`${path}.html: fits on a phone`, await fits(page));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${ROOT}test/shots/example-${path}.png`, fullPage: true });
  await page.context().close();
}

await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
process.exit(failures ? 1 : 0);
