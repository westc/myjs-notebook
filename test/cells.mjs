// The script on another site's page: running cells, results, elements, stopping,
// keys, and drafts in the browser.
//   node test/cells.mjs [webkit]
import { open } from './open.mjs';
let bad = 0;
const ok = (name, pass, more = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : more); };
const { b, p, which, URL } = await open(ok);

await p.goto(URL + 'plain');
await p.evaluate(() => { window.notebook = MyJSNotebook.create('#second', { draft: 'test' }); });
await p.waitForSelector('.nb-cell .ace_text-input', { state: 'attached' });
const cells = () => p.locator('.nb-cell');
const set = (i, source) => p.evaluate(([i, source]) => { window.ace.edit(nbAll('.nb-cell')[i].querySelector('.nb-ace')).setValue(source, 1); }, [i, source]);
const out = async i => (await cells().nth(i).locator('.nb-results').innerText()).replace(/\s*\n\s*/g, '\n').trim();
const run = async (i, source) => {
  if (source !== undefined) await set(i, source);
  await cells().nth(i).locator('.nb-run').click();
  await p.waitForTimeout(60);
  await p.waitForFunction(i => !/\*/.test(nbAll('.nb-cell')[i].querySelector('.nb-exec').textContent), i, { timeout: 20000 });
  await p.waitForTimeout(60);
  return out(i);
};
ok('starts empty', (await cells().count()) === 1);
await p.evaluate(() => notebook.focus());
await p.keyboard.type('const a = 2');
await p.keyboard.press('Shift+Enter');
await p.waitForTimeout(500);
ok('Shift+Enter runs and adds a cell', (await cells().count()) === 2);
await p.keyboard.type('a * 21');
await p.keyboard.press('Shift+Enter');
await p.waitForTimeout(400);
ok('cells share variables', (await out(1)) === '42', await out(1));
await p.waitForTimeout(1200);
ok('kept in the browser', await p.evaluate(() => MyJSNotebook.drafts.get('test').cells.length === 3));
ok('a const can run again', (await run(0, 'const a = 3; a')) === '3');
ok('and the other sees it', (await run(1)) === '63', await out(1));
ok('objects', (await run(2, '({ name: "Ann", list: [1, 2, { deep: true }], when: new Date(0), f() {}, n: null })')).startsWith("{name: 'Ann', list: Array(3), when:"), await out(2));
await cells().nth(2).locator('.nb-value-head').first().click();
await p.waitForTimeout(150);
await cells().nth(2).locator('.nb-value-head', { hasText: 'list' }).last().click();
await p.waitForTimeout(150);
ok('objects open', /0: 1\n1: 2\n2: \{deep: true\}/.test(await out(2)), await out(2));
await cells().nth(2).locator('.nb-inside .nb-value-head', { hasText: '2: {deep' }).click({ button: 'right' });
ok('value menu', (await p.locator('.nb-menu').innerText()).includes('Copy the path'));
await p.locator('.nb-menu button', { hasText: 'Keep in a variable' }).click();
await p.waitForTimeout(200);
ok('kept in a variable', /temp1/.test(await p.locator('.nb-toast').innerText()));
ok('and usable', (await run(2, 'temp1.deep')) === 'true', await out(2));
await run(2, "console.log('%cHi', 'color: red', { a: 1 }); for (let i = 0; i < 3; i++) console.log('same'); console.warn('w'); 'str'");
ok('logs, formats and repeats', (await out(2)) === "Hi{a: 1}\n3\nsame\nw\n'str'", await out(2));
await run(2, 'console.table([{ a: 1, b: "x" }, { a: 2 }])');
ok('table', (await cells().nth(2).locator('table td').count()) === 4);
let error = await run(2, 'function deep() {\n  return missing.x;\n}\n\ndeep()');
ok('error with lines', /ReferenceError.*missing/s.test(error) && /line 2/.test(error) && /line 5/.test(error) && !/srcdoc|cell-\d/.test(error), error);
error = await run(2, 'const x = 1;\nconst y = ;');
ok('syntax error with its place', /SyntaxError: Unexpected token \(line 2\)/.test(error), error);
ok('names of the browser', (await run(2, "const name = 'Zed', location = 'Paris', top = 5; class Node { v = 1 } [name, location, top, new Node().v]")) === "(4) ['Zed', 'Paris', 5, 1]", await out(2));
ok('and in later cells', (await run(1, 'name + location + a')) === "'ZedParis3'", await out(1));
ok('await', (await run(1, 'const r = await new Promise(f => setTimeout(() => f("done"), 200)); r')) === "'done'");
ok('a returned promise is waited for', (await run(1, 'Promise.resolve(5)')) === '5');
error = await run(1, 'setTimeout(() => { throw new TypeError("later") }, 50); 1');
await p.waitForTimeout(300);
ok('errors in timers', /TypeError: later/.test(await out(1)), await out(1));
error = await run(1, 'Promise.reject(new Error("nobody")); 1');
await p.waitForTimeout(300);
ok('unhandled rejections', /In a promise: Error: nobody/.test(await out(1)), await out(1));
ok('own display', (await run(1, 'let display = 9; display')) === '9');
ok('in the next cell too', (await run(2, 'display')) === '9', await out(2));

// Elements
await run(2, `const el = document.createElement('button'); el.textContent = 'Press me'; el.id = 'press'; el.style.cssText = 'height: 60px; width: 200px'; el.onclick = () => console.log('pressed', el.isConnected); el`);
const frame = p.frames().find(f => f !== p.mainFrame() && f.parentFrame() === p.mainFrame());
await p.waitForTimeout(200);
const at = async (i, sel) => { const slot = await cells().nth(i).locator('.nb-element').boundingBox(); const el = await frame.locator(sel).boundingBox(); return { slot, el }; };
let where = await at(2, '#press');
ok('an element is under its cell', Math.abs(where.slot.x - where.el.x) < 1 && Math.abs(where.slot.y - where.el.y) < 1 && where.slot.height === 60, JSON.stringify(where));
await p.mouse.click(where.el.x + 20, where.el.y + 20);
await p.waitForTimeout(200);
ok('it can be clicked', /pressed\s*true/.test(await out(2)), await out(2));
await set(0, 'const a = 3;\n// more\n// lines\n// here\na');
await p.waitForTimeout(300);
where = await at(2, '#press');
ok('it moves with its cell', Math.abs(where.slot.y - where.el.y) < 1, JSON.stringify(where));
await cells().nth(0).locator('.ace_content').click();
await p.waitForTimeout(100);
ok('editors can be clicked under the frame', await cells().nth(0).evaluate(e => e.classList.contains('is-editing')));
await cells().nth(2).locator('.nb-box').hover();
await cells().nth(2).locator('[aria-label="Move up"]').click();
await p.waitForTimeout(300);
where = await at(1, '#press');
ok('moving the cell moves it', Math.abs(where.slot.y - where.el.y) < 1, JSON.stringify(where));
await cells().nth(1).locator('.nb-box').hover(); await cells().nth(1).locator('[aria-label="Move down"]').click();
await run(2, `const body = document.createElement('p'); body.className = 'viaBody'; body.textContent = 'to the body'; document.body.append(body); undefined`);
await p.waitForTimeout(200);
where = await at(2, '.viaBody');
ok('what is added to the body goes under the cell', Math.abs(where.slot.x - where.el.x) < 1, JSON.stringify(where));
await p.screenshot({ path: 'test/shots/run-' + which + '.png', fullPage: true });

// A frame that's out of view isn't put to sleep
await set(1, '1' + '\n'.repeat(80));
await p.waitForTimeout(200);
await p.evaluate(() => { window.scrollTo(0, 0); });
await cells().nth(2).evaluate(cell => cell.querySelector('.nb-run').click());
await set(2, 'let frames = 0; for (; frames < 10; frames++) await new Promise(requestAnimationFrame); frames');
await cells().nth(2).evaluate(cell => cell.querySelector('.nb-run').click());
await p.waitForTimeout(900);
await p.evaluate(() => { window.scrollTo(0, 0); });
ok('animation frames come while its cell is out of view', (await out(2)) === '10', await out(2));
await set(1, '1');

// Timers stop when it runs again
await run(2, 'let n = 0; setInterval(() => { n++; console.log(n) }, 40); 0');
await p.waitForTimeout(300);
ok('timers go on after the cell', (await out(2)).split('\n').length > 3);
await run(2, 'n');
const before = await out(2);
await p.waitForTimeout(300);
ok('and stop when it runs again', (await out(2)) === before && (await run(2)) === before, before);
ok('many logs are counted', /and 1,500 more/.test(await run(2, 'for (let i = 0; i < 2000; i++) console.log("line " + i)').then(async () => { await p.waitForTimeout(400); return out(2); })));
ok('console.clear', (await run(2, 'console.log(1); console.clear(); console.log(2)')) === '2');

// Stopping
await set(2, 'await new Promise(() => {}); 1');
await cells().nth(2).locator('.nb-run').click();
await p.waitForTimeout(300);
await p.locator('.nb-actions button', { hasText: 'Stop' }).click();
await p.waitForTimeout(300);
ok('stop a waiting cell', /stopped/.test(await out(2)) && (await run(1, 'a')) === '3', await out(2));
if (which === 'chrome') {
  await set(2, 'for (;;) {}');
  await cells().nth(2).locator('.nb-run').click();
  await p.waitForTimeout(400);
  await p.locator('.nb-actions button', { hasText: 'Stop' }).click();
  await p.waitForTimeout(1500);
  ok('stop an endless loop', /restarted/.test(await p.locator('.nb-toast').innerText()) && /stopped/.test(await out(2)), await out(2));
  ok('the variables are gone', /ReferenceError: a is not defined/.test(await run(1, 'a')), await out(1));
} else {
  await set(2, 'for (;;) {}');
  await cells().nth(2).locator('.nb-run').click();
  await p.waitForFunction(() => /Stopped a loop/.test(nbAll('.nb-cell')[2].textContent), null, { timeout: 30000 });
  ok('an endless loop ends by itself', true);
}

// Leaving the page, and what the site is kept safe from
for (const leave of ['window.location.reload()', "window.location.href = 'about:blank'"]) {
  await run(1, 'a = 5');
  await p.evaluate(() => { nbAll('.nb-frame')[0].dataset.old = '1'; });
  await set(2, leave);
  await cells().nth(2).locator('.nb-run').click();
  const left = await p.waitForFunction(() => !nbAll('.nb-frame[data-old]')[0], null, { timeout: 6000 }).then(() => true, () => false);
  ok(`${leave} restarts`, left && /left its page/.test(await p.locator('.nb-toast').innerText()) && (await run(1, 'typeof a')) === "'undefined'", `${left} ${await out(1)}`);
}
ok('cells can’t see the site', (await run(2, "const seen = []; for (const look of [() => parent.document, () => localStorage, () => document.cookie]) { try { seen.push(look() ? 'yes' : 'no') } catch { seen.push('no') } } seen.join()")) === "'no,no,no'", await out(2));
ok('display.html shows once', (await run(2, "display.html('<i>x</i>')")) === '', await out(2));

// Text, keys and undo
await cells().nth(0).locator('.ace_content').click();
await p.waitForTimeout(60); await p.keyboard.press('Escape');
const count = await cells().count();
await p.waitForTimeout(60); await p.keyboard.press('b');
await p.waitForTimeout(150);
await p.waitForTimeout(60); await p.keyboard.press('Escape');
await p.waitForTimeout(60); await p.keyboard.press('m');
await p.waitForTimeout(60); await p.keyboard.press('Enter');
await p.waitForTimeout(150);
await p.keyboard.type('# Hello *you*');
await p.waitForTimeout(60); await p.keyboard.press('Control+Enter');
await p.waitForTimeout(200);
ok('B, M and Markdown', (await cells().count()) === count + 1 && (await cells().nth(1).locator('.nb-markdown h1 em').innerText()) === 'you');
await p.waitForTimeout(60); await p.keyboard.press('d');
await p.waitForTimeout(60); await p.keyboard.press('d');
await p.waitForTimeout(100);
ok('D, D deletes', (await cells().count()) === count);
await p.waitForTimeout(60); await p.keyboard.press('z');
await p.waitForTimeout(100);
ok('Z brings it back', (await cells().count()) === count + 1 && (await cells().nth(1).locator('h1').count()) === 1);
const nasty = '<img src=x onerror=alert(1)><script>alert(2)</script><a href="javascript:alert(3)">x</a><div style="position:fixed;inset:0">cover</div> <form><input name=a></form>';
await cells().nth(1).dblclick();
await p.waitForTimeout(100);
await set(1, nasty);
await p.waitForTimeout(60); await p.keyboard.press('Control+Enter');
await p.waitForTimeout(200);
const html = await cells().nth(1).locator('.nb-markdown').innerHTML();
ok('Markdown is cleaned', !/onerror|<script|javascript:|style=|<form|<input/.test(html), html);

// Kept
await run(3, "const box = document.createElement('div'); box.innerHTML = '<b>kept</b><canvas width=40 height=20></canvas>'; box.querySelector('canvas').getContext('2d').fillRect(0, 0, 40, 20); console.log({ z: 1 }); box");
await p.fill('.nb-title', 'My test');
await p.waitForTimeout(3200);
ok('says it is saved', (await p.locator('.nb-status').innerText()) === 'Kept in this browser', await p.locator('.nb-status').innerText());
await p.reload();
await p.evaluate(() => { window.notebook = MyJSNotebook.create('#second', { draft: 'test' }); });
await p.waitForSelector('.nb-cell');
await p.waitForTimeout(500);
ok('it is back after a reload', (await p.inputValue('.nb-title')) === 'My test' && (await cells().count()) === count + 1);
const saved = p.frameLocator('.nb-saved-element');
ok('with a picture of its element', (await saved.locator('b').innerText()) === 'kept' && (await saved.locator('img').count()) === 1);
await cells().nth(3).locator('.nb-value-head').first().click();
await p.waitForTimeout(100);
ok('what was logged says to run it again', /Run the cell again to look inside/.test(await out(3)), await out(3));
ok('nothing runs by itself', (await p.locator('.nb-frame').count()) === 0);
await b.close();
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
process.exitCode = bad ? 1 : 0;
