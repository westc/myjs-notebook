// How cells are turned into code that shares variables (compile.js), and
// notebooks as Markdown (format.js).
import assert from 'node:assert';
import vm from 'node:vm';
import { parse } from 'acorn';

const { compileCell, useParser } = await import('../src/compile.js');
useParser(parse); // the browser gets it from a CDN
const { toHtml } = await import('../src/embed.js');
const { toMarkdown, fromMarkdown, fromJavaScript, gistIdFrom } = await import('../src/format.js');

/* ---------- compile.js ---------- */

const mk = () => { const ctx = vm.createContext({ setTimeout, console }); const browserNames = new Set(['name', 'top', 'location', 'status']); const setAside = new Set(); const names = Object.create(null);
  const run = async (src, guard) => { const c = compileCell(src, { browserNames, setAside, replaced: new Set(), guardLoops: guard }); for (const n of setAside) if (!(n in names)) names[n] = undefined; let f = vm.runInContext(c.code + '\n//# sourceURL=cell-1.js', ctx); if (setAside.size) f = f(names); let n = 0; try { return (await f.call(ctx, (m, k) => m[k], () => { if (++n > 1e5) throw new Error('loop'); }, console, () => {}))?.value; } catch (e) { const m = /cell-1\.js:(\d+):(\d+)/.exec(e.stack ?? ''); e.at = m && c.toSource(+m[1], +m[2]); throw e; } }; return { run, ctx, names }; };
let { run, ctx, names } = mk(); const eq = async (s, v, g) => assert.deepEqual(JSON.parse(JSON.stringify(await run(s, g) ?? null)), v, s);
await eq('const total = add(1, 2);\nfunction add(a, b) { return a + b }\ntotal * 2', 6);
await eq('total', 3);
await eq('const total = 10; total', 10);
await eq('const total = 11; total', 11);
await eq('let {a, b: [c, d = 9], ...rest} = {a: 1, b: [2], e: 5, f: 6}; [a, c, d, rest]', [1, 2, 9, { e: 5, f: 6 }]);
await eq('let x, y = 2, z\n;[typeof x, y]', ['undefined', 2]);
await eq('var y; y', 2);
await eq("const location = 'Paris', name = 42; [location, name]", ['Paris', 42]);
await eq('[location, name, total]', ['Paris', 42, 11]);
await eq('name++; name', 43);
await eq('typeof status', 'undefined');
await eq('class A { constructor() { this.v = 1 } } new A().v', 1);
await eq('new A().constructor.name', 'A');
await eq('const f = () => 1; f.name', 'f');
await eq('await new Promise(r => setTimeout(() => r(7), 5))', 7);
await eq('{ a: 1, b: 2 }', { a: 1, b: 2 });
await eq('{ a: 1 };', { a: 1 });
await eq('{ let q = 1; }', null);
await eq("'hello'", 'hello');
await eq("'use strict'; const st = 1; st", 1);
await eq('// only a comment', null);
await eq('', null);
await eq('function g() { return h() } function h() { return 1 }\ng()', 1);
await eq('function h() { return 2 } ', null);
await eq('g()', 2);
await eq('export const ex = 5; export default ex + 1', 6);
await eq('let s = 0; for (let i = 0; i < 5; i++) s += i; s', 10, true);
await eq('let s2 = 0; for (const i of [1,2]) for (const j of [1,2]) s2 += i * j; s2', 9, true);
await eq('let k = 0; while (k < 3) { k++ } do k++; while (k < 6); k', 6, true);
await eq('let t = 0; if (1) for (let i = 0; i < 3; i++) t++; else t = 9; t', 3, true);
await assert.rejects(run('for (;;);', true), /loop/);
await eq('const r = `a\n${1 + 1}`; r', 'a\n2');
await eq('total // the end', 11);
await eq('1;\n2;', 2);
await eq('const aa = 1\nconst bb = 2\n;[aa, bb]', [1, 2]);
({ run, ctx, names } = mk());
const at = async (s, l, c) => { try { await run(s); assert.fail('no error: ' + s); } catch (e) { assert.deepEqual(e.at?.line ?? { line: e.line, column: e.column }, e.at ? l : { line: l, column: c }, s + ' ' + e.stack); } };
await at('const q1 = 1;\n\n  nope()', 3, 3);
await at('const w = 1, v = nope2()', 1, 16);
await at('let ok = 1;\nfunction zz() {\n  return missing.x;\n}\nlet n5 = 1; zz()', 3, 10);
await at('const a = ;', 1, 11);
await at('let a1 = 1;\nlet a1 = 2;', 2, 5);
await at('return 5', 1, 1);
await at('x.y.z.w', 1, 5);

/* ---------- format.js ---------- */

const T = '`'.repeat(3);
const nb = { title: 'A -- b --> c', cells: [{ type: 'text', source: '# Hi\n\nthere' }, { type: 'text', source: 'two\n\n' + T + 'js\nshown()\n' + T }, { type: 'code', source: 'const a = `\n' + T + 'js\nx\n' + T + '\n`;\n\n  a' }, { type: 'code', source: '' }, { type: 'text', source: T + T + 'md\n' + T + 'js\nin\n' + T + '\n' + T + T }, { type: 'code', source: '1' }, { type: 'text', source: 'open\n' + T + 'py\nx' }, { type: 'code', source: '2\n' }] };
const md = toMarkdown(nb); const back = fromMarkdown(md);
assert.equal(back.title, 'A – b – c');
assert.deepEqual(back.cells.map(c => c.type), nb.cells.map(c => c.type));
assert.equal(back.cells[1].source, 'two\n\n' + T + 'javascript\nshown()\n' + T);
assert.equal(back.cells[2].source, nb.cells[2].source);
assert.equal(back.cells[4].source, nb.cells[4].source);
assert.equal(back.cells[7].source, '2\n');
assert.deepEqual(fromMarkdown(toMarkdown(back)), back);
assert.deepEqual(fromMarkdown('# T\r\ntext\r\n' + T + 'javascript\r\n1\r\n' + T).cells, [{ type: 'text', source: '# T\ntext' }, { type: 'code', source: '1' }]);
assert.equal(fromMarkdown('# T #\n').title, 'T');
assert.deepEqual(fromJavaScript('// A \\\\\n// b \\\\\nx = 1;\n\n// C \\\\\ny').cells, [{ type: 'text', source: 'A\nb' }, { type: 'code', source: 'x = 1;' }, { type: 'text', source: 'C' }, { type: 'code', source: 'y' }]);
const id = 'aa5a315d61ae9438b18d'; for (const a of [id, 'https://gist.github.com/' + id, 'https://gist.github.com/some-one/' + id + '#file-x', ' https://gist.github.com/x/' + id + '/raw ']) assert.equal(gistIdFrom(a), id, a);
assert.equal(gistIdFrom('https://example.com/' + id), null);

/* ---------- embed.js ---------- */

const html = options => toHtml({ version: '1.4.2', ...options });
const src = 'https://cdn.jsdelivr.net/npm/myjs-notebook@1/dist/myjs-notebook.min.js';
assert.equal(html({ gist: id }), `<script src="${src}" data-gist="${id}"></script>\n`);
assert.equal(html({ cells: [{ type: 'code', source: ' ' }] }), `<script src="${src}" data-notebook></script>\n`);
assert.equal(html({ title: 'A "b" & <c>', cells: [{ type: 'text', source: 'Hi' }, { type: 'code', source: 'if (a) {\n\n  b\n}' }] }),
  `<script src="${src}" data-title="A &#34;b&#34; &#38; &#60;c&#62;">\n  Hi\n\n  ${T}js\n  if (a) {\n\n    b\n  }\n  ${T}\n</script>\n`);
// A block that's only shown would become a cell, if nothing said that this is a notebook
assert.match(html({ title: 'T', cells: [{ type: 'text', source: T + 'js\n1\n' + T }] }), /min\.js">\n  <!-- MyJS Notebook: T -->\n/);
assert.match(html({ isPage: true, title: '<T>' }), /<title>&#60;T&#62;<\/title>[^]* data-title="&#60;T&#62;" data-notebook><\/script>\n  <\/body>/);

console.log('ALL PASSED');
