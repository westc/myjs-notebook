// A browser on a page of another site (host.html) that uses the built script.
// Nothing is served: the browser is given the files when it asks for them.
// With READABLE=1 it gets myjs-notebook.js instead of the .min.js.
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright-core';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const HOST = readFileSync(new URL('host.html', import.meta.url), 'utf8');

mkdirSync(new URL('shots', import.meta.url), { recursive: true });

export async function open(ok, { viewport = { width: 1280, height: 850 }, colorScheme = 'dark' } = {}) {
  const which = process.argv[2] ?? 'chrome';
  const URL = 'https://blog.example/';
  const b = which === 'webkit' ? await webkit.launch() : await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }), args: ['--mute-audio'] });
  const c = await b.newContext({ viewport, colorScheme });
  await c.addInitScript(() => {
    // Finds in the page and in its notebooks
    window.nbAll = selector => [document, ...[...document.querySelectorAll('myjs-notebook')].map(host => host.shadowRoot)].flatMap(root => [...root.querySelectorAll(selector)]);
  });
  await c.route(URL + '**', route => {
    const { pathname } = new globalThis.URL(route.request().url());
    if (pathname === '/') {
      return route.fulfill({ contentType: 'text/html', body: HOST });
    }
    if (pathname === '/plain') { // the script only
      return route.fulfill({ contentType: 'text/html', body: HOST.replace(/(<script [^>]*>)[^]*?<\/script>/, '$1</script>') });
    }
    const path = ROOT + (process.env.READABLE ? pathname.replace('notebook.min.js', 'notebook.js') : pathname).slice(1);
    return existsSync(path) ? route.fulfill({ path }) : route.fulfill({ status: 404 });
  });
  const p = await c.newPage();
  // (Errors in the cells are part of the test)
  p.on('pageerror', e => /cell-\d|blob:|^$/.test(e.stack ?? '') || /ResizeObserver loop/.test(e.message) || ok('no page errors', false, e.stack));
  p.on('console', m => { if (m.type() === 'error' && !/expected|Failed to load resource/.test(m.text())) ok('no console errors', false, m.text()); });
  return { b, c, p, which, URL };
}
