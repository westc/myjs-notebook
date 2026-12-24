/**
 * Makes og-image.png (the picture shown when the landing page is shared) by
 * taking a screenshot of a page with a real notebook in Chrome. Run it with
 * `npm run og-image` after `npm run build`.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const NOTEBOOK = `
  The higher you stand, the farther you see.

  \`\`\`js
  const horizon = m => Math.round(3.57 * Math.sqrt(m));
  const views = { Lighthouse: 40, 'Eiffel Tower': 276, Everest: 8849 };
  \`\`\`

  \`\`\`js
  const chart = document.createElement('div');
  for (const [place, height] of Object.entries(views)) {
    const km = horizon(height);
    chart.append(bar(\`\${place}: \${km} km\`, km));
  }
  chart
  \`\`\`
`;

// What the chart's cell uses, run first and then taken out of the picture.
const SETUP = `
  \`\`\`js
  function bar(text, size) {
    const element = document.createElement('div');
    element.textContent = text;
    element.style.cssText = \`width: \${size / 3.4}%; min-width: 11em; box-sizing: border-box; margin: 5px 0; padding: 6px 10px; border-radius: 6px; background: #f7df1e; color: #14161c;\`;
    return element;
  }
  \`\`\`
`;

// The same logo as on the landing page.
const LOGO_SVG = readFileSync(ROOT + 'index.html', 'utf8').match(/<svg class="logo-mark"[^]*?<\/svg>/)[0];

const PAGE = `<!DOCTYPE html>
  <html><head><meta charset="utf-8"><style>
    html, body { margin: 0; height: 100%; overflow: hidden; }
    body {
      background: radial-gradient(circle at 20% 10%, #2a2b2f, #17181a 70%);
      color: #e6e6e6;
      display: flex;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      gap: 40px;
      padding: 48px 48px 48px 56px;
      box-sizing: border-box;
    }
    .text { display: flex; flex: 0 0 410px; flex-direction: column; justify-content: center; }
    .logo { align-items: center; display: flex; font-size: 36px; font-weight: 700; gap: 16px; letter-spacing: -0.01em; white-space: nowrap; }
    .logo svg { filter: drop-shadow(0 6px 12px rgb(0 0 0 / 0.35)); height: 68px; width: 68px; }
    .logo .my { font-weight: 400; opacity: 0.8; }
    h1 { font-size: 40px; letter-spacing: -0.03em; line-height: 1.12; margin: 30px 0 18px; }
    .highlight { background: linear-gradient(transparent 70%, rgb(247 223 30 / 0.35) 70%); }
    p { color: #9aa0a6; font-size: 19px; line-height: 1.5; margin: 0; }
    .notebook { background: #0f1117; border-radius: 10px; box-shadow: 0 12px 40px rgb(0 0 0 / 0.5); flex: 1; min-width: 0; overflow: hidden; }
  </style></head>
  <body>
    <div class="text">
      <div class="logo">${LOGO_SVG}<span><span class="my">My</span>JS Notebook</span></div>
      <h1>A JavaScript notebook you can <span class="highlight">drop into any page</span></h1>
      <p>One script tag. Text and code on one page. Results right below the code.</p>
    </div>
    <div class="notebook"><script src="/dist/myjs-notebook.min.js" data-theme="dark" data-title="How far is the horizon?">${SETUP}${NOTEBOOK}</script></div>
  </body></html>`;

const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }), args: ['--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
// Nothing is served: the browser is given the files when it asks for them.
await page.route('https://notebook.example/**', route => {
  const { pathname } = new URL(route.request().url());
  return pathname === '/' ? route.fulfill({ contentType: 'text/html', body: PAGE }) : route.fulfill({ path: ROOT + pathname.slice(1) });
});
await page.goto('https://notebook.example/');
await page.evaluate(async () => {
  const { notebook } = document.querySelector('.notebook script');
  await notebook.ready;
  await notebook.runAll();
});
await page.waitForTimeout(4000); // while the editors and the results are drawn
await page.evaluate(() => {
  const root = document.querySelector('myjs-notebook').shadowRoot;
  root.querySelector('.nb-cell').style.display = 'none';
  [...root.querySelectorAll('button')].filter(button => /^\W*(Code|Text)$/.test(button.textContent.trim())).forEach(button => { button.style.visibility = 'hidden'; });
  document.activeElement?.blur();
});
await page.waitForTimeout(500);
await page.screenshot({ path: ROOT + 'og-image.png' });
await browser.close();
console.log('Saved og-image.png');
