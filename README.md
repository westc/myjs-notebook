# MyJS Notebook

Embed a JavaScript notebook on any web page with one script tag. Text and code
cells on one page, like a Jupyter notebook: readers change the code, run it a
cell at a time, and see the results right below.

**[Live demo](https://westc.github.io/myjs-notebook/)** &middot;
[Examples](https://westc.github.io/myjs-notebook/#examples) &middot;
[Changelog](CHANGELOG.md)

![A notebook with text, a code cell that was run, a table and a bar chart](og-image.png)

## Usage

Put the script where the notebook should be, with the notebook inside it as
Markdown. Its `js` blocks become code cells:

````html
<script src="https://cdn.jsdelivr.net/npm/myjs-notebook@1/dist/myjs-notebook.min.js" data-title="Averages">
  Change the numbers and press **Run**.

  ```js
  const numbers = [3, 4, 8];
  numbers.reduce((a, b) => a + b) / numbers.length
  ```
</script>
````

Or open one that's somewhere else:

```html
<!-- A GitHub Gist, public or secret, with a Markdown or JavaScript file -->
<script src="https://cdn.jsdelivr.net/npm/myjs-notebook@1/dist/myjs-notebook.min.js" data-gist="GIST_ID"></script>

<!-- A .md or .js file -->
<script src="https://cdn.jsdelivr.net/npm/myjs-notebook@1/dist/myjs-notebook.min.js" data-src="/lesson.md"></script>
```

Every notebook can also write its own tag: choose **Add it to a page** in its
**⋯** menu, or press the logo below it.

The script is also on unpkg, at
`https://unpkg.com/myjs-notebook@1/dist/myjs-notebook.min.js`.

It needs no server. Without one, visitors can still change, run and download a
notebook. There's only a Save button if [the page says how to
save](#saving).

It's part of the page, not a frame, so the page gets taller as the notebook
does. It's in a shadow root, so the page's styles don't change it. To use the
page's own colors, set the variables at the top of
[`src/notebook.css`](src/notebook.css) on `myjs-notebook`.

### Attributes

| Attribute | Description |
| --- | --- |
| `data-title` | The notebook's title. |
| `data-gist` | A Gist's id or address. |
| `data-file` | Which of the Gist's files to open. Otherwise it's the first notebook, Markdown or JavaScript file. |
| `data-src` | The address of a `.md` or `.js` file. |
| `data-theme` | `light` or `dark`. If not given, it follows the browser. |
| `data-top` | The height in pixels of a header that sticks to the top of the page, so that the notebook's bar stops below it. |
| `data-draft` | A name to keep a visitor's changes under in their browser (`localStorage`). Without one, they're gone when the page closes. |
| `data-notebook` | Makes an empty notebook. |

The tag's `notebook` property is the notebook. A tag with none of these only
loads the [JavaScript API](#javascript-api).

### Cells

- Cells run in one place, so they share their variables.
- What a cell ends with is shown below it, as is what it logs. Objects can be
  opened, as in the browser's console.
- If a cell ends with an element, or gives one to `display()`, it's shown and
  it works. `display.html('<b>Hi</b>')` shows HTML.
- `await` works anywhere, and packages from npm can be imported by name (from
  [esm.sh](https://esm.sh/)): `import { format } from 'date-fns';`
- <kbd>Shift</kbd>+<kbd>Enter</kbd> runs a cell and goes to the next one, and
  <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>Enter</kbd> stays on it.

## JavaScript API

```js
const notebook = MyJSNotebook.create('#here', { markdown: '# Hello' });
await notebook.ready;
notebook.runAll();
```

| Option | Description |
| --- | --- |
| `gist` | Opens a Gist: its id or address, or `{ id, file, owner }`. |
| `id` | Opens what `storage.open(id)` gives. |
| `src`, `markdown`, `cells` | Or a file's address, Markdown text, or `[{ type: 'code' or 'text', source }]`. With none of these it's an empty notebook. |
| `title` | Instead of the one it has. |
| `storage` | How the page opens and saves notebooks. See [Saving](#saving). |
| `draft` | A name to keep unsaved changes under in the browser. |
| `theme`, `top` | Like the tag's. |
| `homeUrl` | Adds an arrow beside the title that goes there. |
| `actions`, `menu` | The page's own buttons, `[{ label, icon, onClick(notebook) }]`, and menu items, which can also have `href`, `isNewTab` and `isDanger`. |
| `note` | `{ text, href, link }`, shown above the notebook. |
| `onReady(notebook)`, `onChange(notebook)` | Called when a notebook has been opened, and after every change to it. |

A notebook has:

- `ready` (a promise), `title`, `markdown`, `cells`, `isChanged`, `version`,
  `gist`, `id` and `element`.
- `open(from)`, `runAll()`, `stop()`, `restart()`, `save()`, `download()`,
  `say(message)`, `focus()` and `destroy()`.
- `storage`, `actions`, `menu`, `note` and `theme`, which can be set later.

`MyJSNotebook` itself has `create()`, `drafts`, `readGist()`, `gistIdFrom()`,
`fromMarkdown()`, `fromFile()`, `toMarkdown()` and `version`. There are
TypeScript types in `dist/myjs-notebook.d.ts`.

### Saving

A page with a `storage` can open and save notebooks however it likes:

```js
const notebook = MyJSNotebook.create('#here', {
  id: 42,
  storage: {
    async open(id) {
      const { text, version } = await (await fetch(`/notebooks/${id}`)).json();
      return { markdown: text, version };
    },
    async save(notebook) {
      const response = await fetch(`/notebooks/${notebook.id}`, {
        method: 'PUT',
        body: JSON.stringify({ text: notebook.markdown, basedOn: notebook.version }),
      });
      if (!response.ok) {
        throw new Error('The server couldn’t save it.'); // shown in the notebook
      }
      return { version: (await response.json()).version };
    },
  },
});
```

- `open(id)` gives `{ markdown or cells, title, version }`, or null if it isn't
  there.
- `save(notebook)` gives `{ version, message, draft }` (all optional), or null
  if the person called it off. Without `save` there's no Save button. When it
  returns another `draft`, unsaved changes are kept under that name from then on.
- `label` and `icon` are for the Save button.

**Saving to Gists needs a server.** Any page can read a Gist, but writing one
takes a key from GitHub, and getting that takes a secret. A key can change all of
a person's Gists, so never give it to the page: keep it on the server, and save
from there.

## What to Know

- **Code runs in a frame** made from `srcdoc` with `sandbox` and without
  `allow-same-origin`, so it can't reach the page, its cookies or its storage.
  What the frame sends is only shown as text, and Markdown goes through
  DOMPurify. Nothing runs until someone runs it.
- **Results aren't in the Markdown**, so they aren't in a Gist. They're only
  kept in the browser that ran it, with its draft.
- **GitHub answers 60 times an hour** to one network without a key. After that
  the file itself is read instead, which has no limit but doesn't say which
  version it is. GitHub's answers can also be up to a few minutes old.
- **Its libraries come from jsDelivr** when they're needed: Vue, marked,
  DOMPurify, Acorn and Ace, each the newest of its major version, so that their
  security fixes arrive by themselves (a new major version has to be chosen in
  `src/libraries.js`). Without Vue there's no notebook. Without the others it
  does what it can: a plain text box instead of the editor, Markdown as it was
  written, or a message that code can't run.
- A page with a **Content-Security-Policy** has to allow the script,
  `cdn.jsdelivr.net`, inline styles, `api.github.com` and
  `gist.githubusercontent.com` (to open Gists), and whatever the cells use, since
  a `srcdoc` frame gets the page's policy. Cells need `'unsafe-eval'` and inline
  scripts to run at all.

## Development

Install the development dependencies by running `npm install`.

- `npm run dev` builds again after every change to `src/`, and serves the demo
  page and examples at http://localhost:3000/.
- `npm run build` builds the files in `dist/` once:
  - `myjs-notebook.min.js` is the one that pages use.
  - `myjs-notebook.js` is the same script to read, with its JSDoc comments.
  - `myjs-notebook.d.ts` has its TypeScript types.
- `npm test` builds and then runs the tests in `test/` using your installed copy
  of Google Chrome (set `CHROME_PATH` to use another Chromium based browser). An
  internet connection is needed for the libraries, and Node.js 20 or newer. `npm test -- webkit` runs them
  in Safari's engine instead (`npx playwright-core install webkit`), and with
  `READABLE=1` they use `myjs-notebook.js`.
- As you make changes, add notes for them under **Unreleased** in
  [CHANGELOG.md](CHANGELOG.md).
- `npm run release -- <patch|minor|major>` releases a new version: it checks that
  you're on an up to date, clean `main` and that CHANGELOG.md has notes under
  **Unreleased**, runs the tests, runs `npm version` (which also moves those notes
  into a dated section for the new version), pushes `main` and then the tag,
  publishes to npm and, once npm lists the new version, purges jsDelivr's cache.
  Add `--dry-run` to see what it would do or `--skip-tests` to skip the tests.
- `npm run og-image` makes `og-image.png` (the picture above, also shown when the
  demo page is shared) from the built files.
- `npm run purge-cdn` purges jsDelivr's cache so that URLs like `myjs-notebook@1`
  point to the latest version right away.

| In `src/` | |
| --- | --- |
| `index.js` | `MyJSNotebook` and the script tag |
| `libraries.js` | Where Vue, marked, DOMPurify and Acorn come from |
| `app.js`, `notebook.css` | The notebook: cells, keys, saving, drafts |
| `templates/` | Vue templates. `build.mjs` compiles them, so the page only needs Vue's smaller build. |
| `parts.js`, `ace.js` | Editors, Markdown, and how results look |
| `runtime.js`, `runner.js` | Running cells: the page's side and the frame's |
| `compile.js` | Turns a cell into code that shares its variables and can run again |
| `format.js`, `gist.js`, `drafts.js` | Markdown files, reading Gists, and `localStorage` |
| `embed.js` | The HTML that "Add it to a page" gives |
| `types.js` | The shapes that the JSDoc comments name |
| `myjs-notebook.d.ts` | The TypeScript types of what pages use |

Two things to keep:

- **Never give the frame `allow-same-origin`** or an address of its own:
  notebooks are other people's code.
- The comments are for [jsdoc](https://jsdoc.app/), which doesn't have
  TypeScript's types: `function(string): void`, not `(name: string) => void`.

## License

Released under the [MIT License](LICENSE).

Copyright (c) 2026-present Chris West
