// "About MyJS Notebook" and "Add it to a page". What it gives is opened as a
// page of its own, to see that the notebook is the same there.
//   node test/about.mjs [webkit]
import { readFileSync } from 'node:fs';
import { open } from './open.mjs';

let bad = 0;
const ok = (name, pass, more = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : more); };
const { b, c, p, which, URL } = await open(ok, { viewport: { width: 1000, height: 800 }, colorScheme: 'light' });
const { version } = JSON.parse(readFileSync(new globalThis.URL('../package.json', import.meta.url), 'utf8'));
const ID = 'aa5a315d61ae9438b18d';
await c.route('https://api.github.com/**', route => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { id: ID, public: true, owner: { login: 'ann' }, history: [{ version: 'v1' }], files: { 'a.md': { filename: 'a.md', content: '# Primes\n\n```js\n2\n```\n' } } } }));
// The tag asks jsDelivr for the script, which may not have this version yet
await c.route('https://cdn.jsdelivr.net/npm/myjs-notebook@*/**', route => route.fulfill({ path: new globalThis.URL('../dist/myjs-notebook.min.js', import.meta.url).pathname }));

await p.goto(URL + 'plain');
const T = '```';
const cells = [
  { type: 'text', source: `# It's "quoted" & <b>bold</b>\n\n${T}javascript\nshown()\n${T}` },
  { type: 'text', source: 'Another <!-- hidden --> one' },
  { type: 'code', source: 'const html = `\n  <p>one</p>\n\n    <p>two</p>\n`;\nhtml.length' },
  { type: 'code', source: '1 < 2 && 3 > 2 // &amp;' },
];
const make = options => p.evaluate(async options => {
  window.nb?.destroy();
  window.nb = MyJSNotebook.create('#second', options);
  await nb.ready;
}, options);
const at = selector => p.locator('#second myjs-notebook').locator(selector);
const menu = async item => { await at('.nb-actions [aria-label=More]').click(); await at('.nb-menu').getByText(item).click(); };
const html = () => at('.nb-html').innerText();

/** Opens the HTML as a page, and gives the notebook in it. */
async function visit(html) {
  const page = await c.newPage();
  await page.route('https://copy.example/', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  await page.goto('https://copy.example/');
  const made = await page.evaluate(async () => {
    const { notebook } = document.querySelector('script[src*=myjs-notebook]');
    await notebook.ready;
    return { title: notebook.title, cells: notebook.cells, rest: document.body.innerText.trim() };
  });
  await page.close();
  return made;
}

await make({ title: 'Say "hi" & <bye>', cells });
await at('.nb-brand').click();
ok('the logo opens About', (await at('.nb-dialog').innerText()).includes(`Version ${version}`), await at('.nb-dialog').innerText());
await p.screenshot({ path: `test/shots/about-${which}.png` });
await at('.nb-tabs button').getByText('Add it to a page').click();
ok('no Gist to choose without one', !(await at('.nb-dialog').innerText()).includes('From its Gist'));
let made = await visit(await html());
ok('the tag gives the same notebook', made.title === 'Say "hi" & <bye>' && JSON.stringify(made.cells) === JSON.stringify(cells) && !made.rest, JSON.stringify(made));
await at('.nb-tabs button').getByText('Whole page').click();
await p.screenshot({ path: `test/shots/embed-page-${which}.png` });
made = await visit(await html());
ok('and so does the whole page', (await html()).startsWith('<!DOCTYPE html>') && JSON.stringify(made.cells) === JSON.stringify(cells), JSON.stringify(made));
const [download] = await Promise.all([p.waitForEvent('download'), at('.nb-dialog .btn').getByText('Download').click()]);
ok('it downloads', download.suggestedFilename() === 'say-hi-bye.html', download.suggestedFilename());
await at('.nb-tabs button').getByText('An empty one').click();
await at('.nb-tabs button').getByText('Script tag').click();
ok('an empty one', /min\.js" data-notebook><\/script>$/.test((await html()).trim()) && (await visit(await html())).title === '', await html());
if (which !== 'webkit') {
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await at('.nb-dialog .btn').getByText('Copy').click();
  await p.waitForTimeout(200);
  ok('it’s copied', (await p.evaluate(() => navigator.clipboard.readText())).includes('data-notebook'));
}
await p.keyboard.press('Escape');
ok('Esc closes it', (await at('.nb-dialog').count()) === 0);

// Notebooks about script tags
const tricky = [
  { type: 'code', source: 'const a = "<!-- <script>x</script>";\na.length' },
  { type: 'text', source: 'Use <script src="x"></script> here' },
  { type: 'text', source: 'Two <!-- of --> them' },
];
await make({ title: 'Tricky </script><h1>out</h1>', cells: tricky });
await menu('Add it to a page');
made = await visit(await html());
ok('nothing gets out of the tag', !made.rest && made.title === 'Tricky </script><h1>out</h1>' && made.cells.length === 3, JSON.stringify(made));
ok('and its code means the same', (0, eval)(made.cells[0].source) === (0, eval)(tricky[0].source), made.cells[0].source);
await p.keyboard.press('Escape');

// From a Gist
await make({ gist: ID });
await menu('Add it to a page');
ok('a Gist’s tag', (await html()).trim().endsWith(`data-gist="${ID}"></script>`) && (await visit(await html())).title === 'Primes', await html());
await p.keyboard.press('Escape');
await p.evaluate(() => { nb.title = 'Mine'; });
await menu('Add it to a page');
ok('with changes, it’s the notebook as it is', (await html()).includes('data-title="Mine"'), await html());
await at('.nb-tabs button').getByText('From its Gist').click();
ok('or the Gist, without them', (await at('.nb-dialog').innerText()).includes('Your unsaved changes aren’t in it'));

await p.setViewportSize({ width: 360, height: 700 });
await p.emulateMedia({ colorScheme: 'dark' });
const box = await at('.nb-dialog').boundingBox();
ok('fits a phone', box.x >= 0 && box.x + box.width <= 360 && box.height <= 700, JSON.stringify(box));
await p.screenshot({ path: `test/shots/embed-phone-${which}.png` });
await p.keyboard.press('Escape');
await p.screenshot({ path: `test/shots/foot-${which}.png` });

await b.close();
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
process.exitCode = bad ? 1 : 0;
