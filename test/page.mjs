// What a page can do with the script: the script tag, Gists, its own storage,
// drafts, buttons and themes. GitHub is made up.
//   node test/page.mjs [webkit]
import { open } from './open.mjs';

let bad = 0;
const ok = (name, pass, more = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : more); };
const { b, c, p, which, URL } = await open(ok, { viewport: { width: 1000, height: 800 } });
const wait = ms => p.waitForTimeout(ms);
const CORS = { 'access-control-allow-origin': '*' };

let github = 'ok';
let version = 'v1';
const ID = 'aa5a315d61ae9438b18d';
const file = '# Primes\n\nSome text.\n\n```js\n[2, 3, 5].length\n```\n';
await c.route('https://api.github.com/**', route => (
  github === 'ok' ? route.fulfill({ headers: CORS, json: { id: ID, description: 'x', public: true, owner: { login: 'ann' }, history: [{ version }], files: { 'primes.md': { filename: 'primes.md', content: file } } } })
    : github === 'gone' ? route.fulfill({ status: 404, headers: CORS, json: {} })
      : github === 'busy' ? route.fulfill({ status: 403, headers: CORS, json: {} })
        : route.abort()
));
await c.route('https://gist.githubusercontent.com/**', route => (github === 'busy' ? route.fulfill({ headers: CORS, body: file }) : route.abort()));

/* ---------- A script tag with a notebook in it ---------- */

await p.goto(URL);
await p.waitForSelector('.nb-cell .ace_text-input', { state: 'attached' });
await wait(300);
const first = p.locator('myjs-notebook').first();
ok('its text and title', (await first.locator('.nb-markdown h1').innerText()) === 'The average' && (await first.locator('.nb-title').inputValue()) === 'Averages');
ok('it’s where the script tag is', await p.evaluate(() => document.querySelector('#tag').nextElementSibling === document.querySelector('#tag').notebook.element));
ok('no Save without storage', (await first.locator('.nb-save').count()) === 0);
await first.locator('.nb-actions button', { hasText: 'Run all' }).click();
await wait(400);
ok('runs', (await first.locator('.nb-outputs').innerText()).trim() === '5', await first.locator('.nb-outputs').innerText());
const styles = await p.evaluate(() => {
  const button = getComputedStyle(nbAll('.nb-actions button')[0]);
  const title = getComputedStyle(nbAll('.nb-title')[0]);
  return [button.backgroundColor, title.fontSize, title.letterSpacing, getComputedStyle(nbAll('.nb-icon')[0]).display, getComputedStyle(document.querySelector('h1')).fontFamily];
});
ok('the page’s styles stay out, and the notebook’s stay in', styles[0] !== 'rgb(255, 0, 0)' && parseFloat(styles[1]) >= 15 && styles[2] === 'normal' && styles[3] !== 'none' && /Georgia/.test(styles[4]), styles.join());
const heights = () => p.evaluate(() => [document.querySelector('myjs-notebook').offsetHeight, document.querySelector('#after').getBoundingClientRect().top]);
const before = await heights();
await p.evaluate(() => { nbAll('.ace_editor')[0].env.editor.setValue(`const box = document.createElement('div'); box.style.height = '500px'; box.textContent = 'tall'; box${'\n'.repeat(10)}`); });
await first.locator('.nb-run').click();
await wait(500);
const after = await heights();
ok('the page grows with it', after[0] > before[0] + 550 && Math.abs((after[1] - before[1]) - (after[0] - before[0])) < 1, `${before} ${after}`);
ok('it’s light, as the page said', (await p.evaluate(() => [document.querySelector('myjs-notebook').dataset.theme, getComputedStyle(nbAll('.nb-page')[0]).color].join())).startsWith('light'));
ok('nothing is kept unless the page asks', (await p.evaluate(() => localStorage.length)) === 0);

/* ---------- A second one, from a Gist ---------- */

const make = options => p.evaluate(async options => {
  window.other?.destroy();
  window.other = MyJSNotebook.create('#second', options);
  return other.ready.then(() => ({ title: other.title, version: other.version, gist: other.gist, cells: other.cells, isChanged: other.isChanged }), error => ({ error: error.message }));
}, options);
let made = await make({ gist: `https://gist.github.com/ann/${ID}`, draft: 'primes' });
ok('a Gist', made.title === 'Primes' && made.version === 'v1' && made.gist.owner === 'ann' && made.gist.isPublic && made.cells.length === 2 && !made.isChanged, JSON.stringify(made));
ok('next to the first', (await p.locator('myjs-notebook').count()) === 2);
const second = p.locator('#second myjs-notebook');
await p.evaluate(() => other.runAll());
await wait(500);
ok('each has its own variables', (await second.locator('.nb-outputs').innerText()).trim() === '3', await second.locator('.nb-outputs').innerText());
ok('running it isn’t a change', !(await p.evaluate(() => other.isChanged)));
await second.locator('.nb-title').fill('My primes');
await wait(1200);
ok('changes are kept in the browser', (await p.evaluate(() => MyJSNotebook.drafts.get('primes')?.title)) === 'My primes');
version = 'v2';
made = await make({ gist: ID, draft: 'primes' });
ok('and are there again', made.title === 'My primes' && made.isChanged && /also been changed/.test(await second.locator('.nb-note').innerText()), JSON.stringify(made));
await second.locator('.nb-note button').click();
await wait(100);
ok('until they’re discarded', (await p.evaluate(() => [other.title, other.isChanged, other.version].join())) === 'Primes,false,v2' && (await p.evaluate(() => MyJSNotebook.drafts.all().length)) === 0);
github = 'busy';
made = await make({ gist: { id: ID, file: 'primes.md' } });
ok('GitHub’s limit reached: the file itself', made.title === 'Primes' && made.version === null && made.gist.file === 'primes.md', JSON.stringify(made));
github = 'gone';
made = await make({ gist: ID });
ok('a deleted Gist says so', /doesn’t have that Gist/.test(made.error) && /doesn’t have that Gist/.test(await second.locator('.nb-failure').innerText()), JSON.stringify(made));
github = 'off';
made = await make({ gist: ID });
ok('and so does no connection', /Couldn’t reach GitHub/.test(made.error), JSON.stringify(made));
github = 'ok';

await p.evaluate(id => {
  window.other.destroy();
  const script = document.createElement('script');
  Object.assign(script, { id: 'late', src: '/dist/myjs-notebook.min.js' });
  Object.assign(script.dataset, { gist: id, file: 'primes.md' });
  document.querySelector('#second').append(script);
}, ID);
await second.locator('.nb-markdown h1').waitFor();
ok('a script tag with a Gist, added later', (await second.locator('.nb-title').inputValue()) === 'Primes');
await p.evaluate(() => { window.other = document.querySelector('#late').notebook; });

/* ---------- The page's own storage ---------- */

await p.evaluate(() => {
  window.other.destroy();
  window.saved = [];
  window.answer = { version: 1, message: 'Kept!', draft: 'kept-1' };
  window.clicks = [];
  const storage = {
    label: 'Keep it',
    async open(id) { return id === 7 ? { markdown: '# Seven\n\n```js\n7\n```\n', version: 'a' } : null; },
    async save(notebook) {
      saved.push({ id: notebook.id, title: notebook.title, version: notebook.version, markdown: notebook.markdown, isSame: notebook === other });
      if (answer instanceof Error) throw answer;
      return answer;
    },
  };
  window.other = MyJSNotebook.create('#second', {
    id: 7, storage, draft: 'opened-7',
    actions: [{ label: 'Hello', onClick: notebook => clicks.push(notebook === other) }],
    menu: [{ label: 'Remove it', isDanger: true, onClick: () => clicks.push('remove') }],
  });
  return other.ready;
});
ok('opened from the page’s storage', (await p.evaluate(() => [other.title, other.version, other.id].join())) === 'Seven,a,7');
await second.locator('.nb-title').fill('Seven!');
await second.locator('.nb-title').press(which === 'webkit' ? 'Meta+s' : 'Control+s');
await wait(300);
const saved = await p.evaluate(() => saved);
ok('Ctrl+S saves with it', saved.length === 1 && saved[0].isSame && saved[0].id === 7 && saved[0].title === 'Seven!' && saved[0].version === 'a' && saved[0].markdown.startsWith('<!-- MyJS Notebook: Seven! -->'), JSON.stringify(saved));
ok('and says what the page said', /Kept!/.test(await second.locator('.nb-toast').innerText()) && (await second.locator('.nb-status').innerText()) === 'Saved');
ok('the draft has its new name', await p.evaluate(() => MyJSNotebook.drafts.all().map(draft => [draft.key, draft.isSaved]).join() === 'kept-1,true' && other.version === 1));
await second.locator('.nb-title').fill('Seven?');
await p.evaluate(() => { answer = new Error('The server is full.'); });
await second.locator('.nb-save').click();
await wait(200);
ok('what went wrong is shown', /The server is full/.test(await second.locator('.nb-note.is-failed').innerText()) && (await p.evaluate(() => other.isChanged)));
await p.evaluate(() => { answer = null; });
await second.locator('.nb-save').click();
await wait(200);
ok('called off', (await second.locator('.nb-note.is-failed').count()) === 0 && (await p.evaluate(() => other.isChanged)) && (await second.locator('.nb-status').innerText()) === 'Not saved yet');
await second.locator('button', { hasText: 'Hello' }).click();
await second.locator('[aria-label=More]').click();
await second.locator('[role=menuitem]', { hasText: 'Remove it' }).click();
ok('the page’s buttons', (await p.evaluate(() => clicks.join())) === 'true,remove');
await second.locator('[aria-label=More]').click();
await wait(100);
await p.screenshot({ path: `test/shots/embed-${which}.png` });
await p.locator('#end').click();
await wait(100);
ok('a click on the page closes the menu', (await second.locator('.nb-menu').count()) === 0);

/* ---------- Themes, and small screens ---------- */

ok('dark, as the browser is', (await second.getAttribute('data-theme')) === 'dark');
await p.emulateMedia({ colorScheme: 'light' });
await wait(200);
ok('and light when it changes', (await second.getAttribute('data-theme')) === 'light');
await p.evaluate(() => { other.theme = 'dark'; other.runAll(); });
await wait(400);
ok('or as the page says', (await second.getAttribute('data-theme')) === 'dark');
await p.setViewportSize({ width: 360, height: 700 });
await wait(300);
ok('it fits a phone', await p.evaluate(() => nbAll('.nb-page').every(page => page.scrollWidth <= page.clientWidth) && document.documentElement.scrollWidth <= 361), await p.evaluate(() => [document.documentElement.scrollWidth, ...nbAll('.nb-page').map(page => `${page.scrollWidth}/${page.clientWidth}`)].join()));
await p.evaluate(() => document.querySelector('#second').scrollIntoView());
await p.screenshot({ path: `test/shots/phone-${which}.png` });
await p.evaluate(() => other.destroy());
ok('gone', (await p.locator('myjs-notebook').count()) === 1);
made = await p.evaluate(() => { try { MyJSNotebook.create('#nowhere'); return ''; } catch (error) { return error.message; } });
ok('a wrong selector says so', /no element for "#nowhere"/.test(made), made);

/* ---------- When something can't be loaded from the CDN ---------- */

let blocked = /ace-builds/;
await c.route('https://cdn.jsdelivr.net/**', route => (blocked.test(route.request().url()) ? route.abort() : route.fallback()));
const plain = p.locator('.nb-editor textarea');
const typeAndRun = async code => {
  await plain.first().fill(code);
  await plain.first().press('Shift+Enter');
  await p.locator('.nb-outputs').first().waitFor();
  return (await p.locator('.nb-outputs').first().innerText()).trim();
};
await p.goto(URL);
ok('without the editor, a text box does', (await typeAndRun('6 * 7')) === '42');
blocked = /ace-builds|marked/;
await p.goto(URL);
await plain.first().waitFor();
ok('without its libraries, Markdown is only text', /^# The average\n[^]*\*\*Run\*\*/.test(await p.locator('.nb-plain').innerText()) && (await p.locator('.nb-markdown').count()) === 0);
ok('and code still runs', (await typeAndRun('6 * 7')) === '42');
blocked = /ace-builds|acorn/;
await p.goto(URL);
ok('without Acorn, a cell says why it can’t run', /couldn’t be loaded/.test(await typeAndRun('6 * 7')));
if (which === 'chrome') { // (Safari's engine doesn't ask for a module again on the same page)
  blocked = /ace-builds/;
  await p.locator('.nb-run').first().click();
  await p.waitForFunction(() => nbAll('.nb-outputs')[0]?.innerText.trim() === '42', null, { timeout: 5000 }).catch(() => {});
  ok('and can when it’s back', (await p.locator('.nb-outputs').first().innerText()).trim() === '42', await p.locator('.nb-outputs').first().innerText());
}
blocked = /./;
await p.goto(URL);
await p.locator('.nb-failure').waitFor();
ok('without Vue, it says it couldn’t be loaded', /couldn’t be loaded/.test(await p.locator('.nb-failure').innerText()));
blocked = /^$/;
await p.goto(URL + 'plain');
const early = await p.evaluate(async () => {
  const notebook = MyJSNotebook.create('#second', { markdown: '# One' });
  const before = [notebook.title, notebook.cells.length, notebook.isChanged, notebook.markdown].join();
  notebook.title = 'Two';
  notebook.note = { text: 'A note' };
  const gone = MyJSNotebook.create('#second', { markdown: '# Gone' });
  gone.destroy();
  await notebook.ready;
  await gone.ready;
  await new Promise(resolve => setTimeout(resolve, 100));
  return { before, title: notebook.title, note: nbAll('.nb-note')[0]?.textContent.trim(), count: nbAll('.nb-page').length, names: ['Vue', 'marked', 'DOMPurify', 'acorn'].filter(name => name in window) };
});
ok('it can be used before it’s ready', early.before === ',0,false,' && early.title === 'Two' && early.note === 'A note' && early.count === 1, JSON.stringify(early));
ok('the libraries don’t add names to the page', early.names.length === 0, early.names.join());

await b.close();
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
process.exitCode = bad ? 1 : 0;
