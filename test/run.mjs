// Runs all the tests, one file after another:
//   node test/run.mjs           in Google Chrome (or the browser at CHROME_PATH)
//   node test/run.mjs webkit    in Safari's engine (npx playwright-core install webkit)
// With READABLE=1 they use dist/myjs-notebook.js instead of the .min.js.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const browser = process.argv[2] ?? 'chrome';
if (!['chrome', 'webkit'].includes(browser)) {
  console.error('The browser can be chrome or webkit.');
  process.exit(1);
}
const failed = ['units.mjs', 'cells.mjs', 'page.mjs', 'about.mjs', 'pages.mjs'].filter(file => {
  console.log(`\n== ${file}`);
  return spawnSync(process.execPath, [fileURLToPath(new URL(file, import.meta.url)), browser], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    stdio: 'inherit',
  }).status !== 0;
});
console.log(failed.length ? `\nFailed: ${failed.join(', ')}` : '\nAll of the tests passed.');
process.exitCode = failed.length ? 1 : 0;
