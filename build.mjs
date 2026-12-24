// Puts src/ into one file in dist/, twice, with its TypeScript types beside it:
//   myjs-notebook.min.js  the one that pages use
//   myjs-notebook.js      the same to read, with its comments (JSDoc)
//   npm run build    once
//   npm run dev      again after every change, with the demo page at http://localhost:3000/
import { context, transform } from 'esbuild';
import { rollup } from 'rollup';
import { compile } from '@vue/compiler-dom';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path => fileURLToPath(new URL(path, import.meta.url));
const { name, version, author, license, repository } = JSON.parse(readFileSync(here('package.json'), 'utf8'));
const banner = `/*! ${name} v${version} | (c) 2026-present ${author} | ${license} License | ${repository.url.replace(/^git\+|\.git$/g, '')} */`;
const out = here('dist/');
mkdirSync(out, { recursive: true });

/** 'file?text' is what's in the file, not something to run */
const asText = {
  name: 'text',
  setup(build) {
    build.onResolve({ filter: /\?text$/ }, ({ path, resolveDir }) => ({ path: `${resolveDir}/${path.replace(/\?text$/, '')}`, namespace: 'text' }));
    build.onLoad({ filter: /.*/, namespace: 'text' }, async ({ path }) => {
      let contents = readFileSync(path, 'utf8');
      if (/\.(js|css)$/.test(path)) {
        contents = (await transform(contents, { loader: path.split('.').pop(), minify: true, target: 'es2022' })).code;
      }
      return { contents, loader: 'text', watchFiles: [path] };
    });
  },
};

/** A template's render function, made here so that the page only needs the smaller Vue */
const renderFunction = html => {
  const { code } = compile(html, { mode: 'function', prefixIdentifiers: true, hoistStatic: true, comments: false });
  return `Vue => {\n${code}\n}`;
};

const templates = {
  name: 'templates',
  setup(build) {
    build.onLoad({ filter: /\.html$/ }, ({ path }) => ({ contents: `export default ${renderFunction(readFileSync(path, 'utf8'))};`, loader: 'js' }));
  },
};

/** For the file to read: esbuild would leave out its comments, but Rollup keeps them */
const readable = {
  name: 'readable',
  resolveId: (id, from) => (id.endsWith('?text') ? fileURLToPath(new URL(id, `file://${from}`)) + '?text' : null),
  load(id) {
    const path = id.replace(/\?text$/, '');
    const contents = readFileSync(path, 'utf8');
    const title = `/* ==================== ${basename(path)} ==================== */\n\n`;
    if (path.endsWith('.html')) {
      return `${title}/* Made by Vue's compiler from this template:\n\n${contents.trim().replaceAll('*/', '* /')}\n*/\nexport default ${renderFunction(contents)};`;
    }
    if (path.endsWith('.css')) {
      return `${title}export default \`\n${contents.replace(/[\\`]|\$\{/g, '\\$&')}\`;`;
    }
    if (id !== path) { // the runner, as a function whose text the frame gets
      const start = contents.indexOf('(() => {');
      const code = contents.slice(start + 1).trim().replace(/\)\(\);$/, '');
      return `${title}${contents.slice(0, start)}export default \`(\${${code}})();\`;`;
    }
    // (Comments before an import would go away with it)
    const imports = /^import .+\n/gm;
    return (contents.match(imports) ?? []).join('') + title + contents.replace(imports, '');
  },
  renderChunk: code => code.replaceAll('VERSION;', `${JSON.stringify(version)};`),
};

async function writeReadable() {
  const bundle = await rollup({ input: here('src/index.js'), plugins: [readable], treeshake: false });
  await bundle.write({
    file: `${out}myjs-notebook.js`,
    format: 'iife',
    indent: false,
    banner: `${banner}
/* This is the version to read. Pages should use myjs-notebook.min.js, which
   does the same and is much smaller. */`,
    intro: `/* ==================== types.js ==================== */\n\n${readFileSync(here('src/types.js'), 'utf8')}`,
  });
  await bundle.close();
  copyFileSync(here('src/myjs-notebook.d.ts'), `${out}myjs-notebook.d.ts`);
}

const build = await context({
  entryPoints: [here('src/index.js')],
  outfile: `${out}myjs-notebook.min.js`,
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  plugins: [asText, templates, {
    name: 'also-readable',
    setup: build => build.onEnd(({ errors }) => (errors.length ? undefined : writeReadable())),
  }],
  define: { VERSION: JSON.stringify(version) },
  legalComments: 'eof',
  banner: { js: banner },
  logLevel: 'info',
});
if (process.argv.includes('--watch')) {
  await build.watch();
  if (process.argv.includes('--serve')) {
    await build.serve({ servedir: here('.'), host: 'localhost', port: 3000 });
    console.log('http://localhost:3000/');
  }
} else {
  await build.rebuild();
  await build.dispose();
}
