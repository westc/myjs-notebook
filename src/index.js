/* MyJS Notebook: a notebook of JavaScript and Markdown cells for any page.

   With a script tag, where the notebook should be:
     <script src="https://cdn.jsdelivr.net/npm/myjs-notebook@1/dist/myjs-notebook.min.js" data-gist="…"></script>
   Or with JavaScript:
     const notebook = MyJSNotebook.create('#here', { markdown: '…', storage: { save, open } });

   It's in a shadow root in the page itself rather than in a frame, so it's as
   tall as what's in it. Only the code in its cells runs in a frame, closed off
   from the page. See README.md for the options. */
import { makeApp } from './app.js';
import { loadMarkdown } from './parts.js';
import { loadVue } from './libraries.js';
import { loadAce } from './ace.js';
import { drafts } from './drafts.js';
import { fromFile, fromMarkdown, gistIdFrom, toMarkdown } from './format.js';
import { gistUrl, readGist } from './gist.js';
import styles from './notebook.css?text';

const lightMode = matchMedia('(prefers-color-scheme: light)');
/**
 * @param {*} value
 * @returns {string} The value if it's a string, or else ''
 */
const text = value => (typeof value === 'string' ? value : '');

/**
 * A notebook on a page. Make one with MyJSNotebook.create().
 *
 * @example
 * const notebook = MyJSNotebook.create('#here', { markdown: '# Hello' });
 * await notebook.ready;
 * notebook.runAll();
 */
class MyJSNotebook {
  /**
   * Vue's app.
   *
   * @type {object|null}
   */
  #app = null;
  /**
   * What's mounted: the data and methods in app.js.
   *
   * @type {object|null}
   */
  #vm = null; // until Vue is here (see #start())
  /**
   * Vue's markRaw().
   *
   * @type {function(T): T}
   */
  #markRaw;
  /**
   * Whether destroy() was called.
   *
   * @type {boolean}
   */
  #isGone = false;
  /** @type {HTMLElement} */
  #container;
  /** @type {Promise<void>} */
  #started;
  /** @type {HTMLElement} */
  #host;
  /** @type {'light'|'dark'|'auto'|undefined} */
  #themeChoice;
  /** @type {NotebookOptions} */
  #options;
  /** @returns {void} */
  #onScheme = () => this.#applyTheme();

  /**
   * @param {HTMLElement} host  An empty element of the notebook's own
   * @param {NotebookOptions} options
   */
  constructor(host, options) {
    this.#host = host;
    this.#options = { ...options };
    this.#themeChoice = options.theme;
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = styles;
    this.#container = document.createElement('div');
    this.#showWait('Loading the notebook…');
    root.append(style, this.#container);
    host.style.setProperty('--nb-top', `${Number(options.top) || 0}px`);
    /**
     * The Gist it was opened from, if it was.
     *
     * @type {GistInfo|null}
     */
    this.gist = null;
    this.#applyTheme();
    lightMode.addEventListener('change', this.#onScheme);
    loadAce();
    this.#started = this.#start(root);
    /**
     * Done when the notebook is shown, and fails if it can't be.
     *
     * @type {Promise<MyJSNotebook>}
     */
    this.ready = this.open(this.#options);
    this.ready.catch(() => {}); // it's shown in the notebook
  }

  /**
   * Shows only a line of text, before there's an app.
   *
   * @param {string} message
   * @param {string} [className]
   * @returns {void}
   */
  #showWait(message, className = '') {
    const wait = document.createElement('div');
    wait.className = 'nb-wait';
    const text = document.createElement('p');
    text.className = className;
    text.textContent = message;
    wait.append(text);
    this.#container.replaceChildren(wait);
  }

  /**
   * Makes the notebook's app, once what it needs is loaded.
   *
   * @param {ShadowRoot} root
   * @returns {Promise<void>} Fails if Vue couldn't be loaded
   */
  async #start(root) {
    let Vue;
    try {
      // (Markdown can do without its libraries)
      [Vue] = await Promise.all([loadVue(), loadMarkdown().catch(() => {})]);
    } catch {
      const message = 'The notebook couldn’t be loaded. Check your connection and reload the page.';
      this.#showWait(message, 'nb-failure');
      throw new Error(message);
    }
    if (this.#isGone) {
      return;
    }
    this.#markRaw = Vue.markRaw;
    const options = this.#options;
    this.#app = makeApp(Vue, root, {
      theme: this.theme,
      storage: this.#forApp(options.storage),
      draft: text(options.draft) || null,
      homeUrl: text(options.homeUrl) || null,
      actions: this.#list(options.actions),
      menu: this.#list(options.menu),
      note: options.note ?? null,
      onChange: options.onChange,
    }, this);
    this.#vm = this.#app.mount(this.#container);
  }

  /* Copies of what the page gives, so that Vue doesn't change or wrap its objects */
  /**
   * @template T
   * @param {T[]|undefined} value
   * @returns {T[]}
   */
  #list(value) {
    return Array.isArray(value) ? value.map(item => this.#markRaw({ ...item })) : [];
  }

  /**
   * @param {NotebookStorage|null|undefined} storage
   * @returns {NotebookStorage|null}
   */
  #forApp(storage) {
    return storage ? this.#markRaw({
      label: storage.label,
      icon: storage.icon,
      save: typeof storage.save === 'function' ? notebook => storage.save(notebook) : null,
    }) : null;
  }

  /**
   * Opens another notebook in the same place.
   *
   * @param {NotebookOptions} from  One of gist, id, src, markdown or cells, and maybe a
   *   title. With none of them it's a new notebook. The other options stay as they were.
   * @returns {Promise<MyJSNotebook>} Once it's shown. Fails if it couldn't be opened.
   */
  async open(from) {
    this.gist = null;
    /**
     * What storage.open() was asked for, if it was.
     *
     * @type {*}
     */
    this.id = from.id ?? null;
    const reading = this.#read(from); // while Vue loads
    reading.catch(() => {}); // (it's waited for below)
    await this.#started;
    if (this.#isGone) {
      return this;
    }
    await this.#vm.open(async () => {
      const opened = await reading;
      this.gist = opened.gist ?? null;
      return { ...opened, title: from.title || opened.title };
    });
    // (In case it's open from this browser because the Gist can't be reached)
    if (from.gist && !this.gist) {
      const id = gistIdFrom(String(from.gist.id ?? from.gist));
      this.gist = { id, file: from.gist.file ?? '', owner: from.gist.owner ?? '', url: gistUrl(id), isPublic: false };
    }
    this.#options.onReady?.(this);
    return this;
  }

  /**
   * Gets a notebook from wherever the options say it is.
   *
   * @param {NotebookOptions} from
   * @returns {Promise<OpenedNotebook>}
   * @throws {Error} With a message to show
   */
  async #read({ gist, id, src, markdown, cells, title }) {
    if (gist) {
      return readGist(gist);
    }
    if (id != null && this.#options.storage?.open) {
      const opened = await this.#options.storage.open(id);
      if (!opened) {
        throw new Error('That notebook isn’t there anymore.');
      }
      return opened.cells ? opened : { ...fromMarkdown(text(opened.markdown)), ...opened };
    }
    if (src) {
      const response = await fetch(src).catch(() => null);
      if (!response?.ok) {
        throw new Error('The notebook’s file couldn’t be loaded.');
      }
      return fromFile(new URL(src, document.baseURI).pathname.split('/').pop(), await response.text());
    }
    if (typeof markdown === 'string' && markdown.trim()) {
      return fromMarkdown(markdown);
    }
    return Array.isArray(cells) && cells.length ? { title, cells } : { title: '', cells: [], isBlank: true };
  }

  /* ---------- What's in it ---------- */

  // (Until it's ready, it's empty)
  /**
   * The title. Setting it before the notebook is ready changes what it opens with.
   *
   * @type {string}
   */
  get title() { return this.#vm?.title.trim() ?? ''; }
  set title(title) {
    if (this.#vm) {
      this.#vm.title = String(title ?? '').slice(0, 120);
    } else {
      this.#options.title = title; // what it opens with
    }
  }
  /**
   * The notebook as a Markdown file, which can be opened again.
   *
   * @type {string}
   * @readonly
   */
  get markdown() { return this.#vm?.markdown() ?? ''; }
  /**
   * The cells, without their results. Changing these changes nothing.
   *
   * @type {CellSource[]}
   * @readonly
   */
  get cells() { return this.#vm?.cells.map(({ type, source }) => ({ type, source })) ?? []; }
  /**
   * Whether there are changes that haven't been saved.
   *
   * @type {boolean}
   * @readonly
   */
  get isChanged() { return this.#vm?.isChanged ?? false; }
  /**
   * The version it was opened from, or last saved as: whatever the page's storage (or GitHub) calls it.
   *
   * @type {string|number|null}
   * @readonly
   */
  get version() { return this.#vm?.version ?? null; }
  /**
   * The element it's in, on the page.
   *
   * @type {HTMLElement}
   * @readonly
   */
  get element() { return this.#host; }

  /* ---------- What it can do ---------- */

  /* These wait until it's ready, and do nothing if it can't be opened */
  /**
   * @template T
   * @param {function(object): T} action
   * @returns {Promise<T|undefined>}
   */
  async #do(action) {
    if (this.#vm?.view !== 'notebook') {
      await this.ready.catch(() => {});
      // (What was opened is drawn after that)
      await this.#vm?.$nextTick();
    }
    return this.#vm?.view === 'notebook' && !this.#isGone ? action(this.#vm) : undefined;
  }

  /**
   * Runs all the cells.
   *
   * @returns {Promise<void>} Once they're in line, not when they're done
   */
  runAll() { return this.#do(vm => vm.runAll()); }
  /**
   * Stops the cell that's running, and those that are waiting to.
   *
   * @returns {void}
   */
  stop() { this.#vm?.runtime?.stop(); }
  /**
   * Forgets every variable.
   *
   * @returns {Promise<void>}
   */
  restart() { return this.#do(vm => vm.restart()); }
  /**
   * Saves it with the page's storage, as the Save button does.
   *
   * @returns {Promise<boolean>} Whether it was saved
   */
  async save() { return await this.#do(vm => vm.save()) ?? false; }
  /**
   * Downloads it as a Markdown file.
   *
   * @returns {Promise<void>}
   */
  download() { return this.#do(vm => vm.download()); }
  /**
   * Shows a short message at the bottom of the window.
   *
   * @param {string} message
   * @param {number} [ms]  How long it stays. 3 seconds by default.
   * @returns {Promise<void>}
   */
  say(message, ms) { return this.#do(vm => vm.say(String(message), null, ms)); }
  /**
   * Puts the cursor in the first cell.
   *
   * @returns {Promise<void>}
   */
  focus() { return this.#do(vm => vm.edit(vm.cells[0])); }

  /* ---------- What the page adds to it, which can change ---------- */

  /**
   * How the page opens and saves notebooks.
   *
   * @type {NotebookStorage|null}
   */
  get storage() { return this.#options.storage ?? null; }
  set storage(storage) {
    this.#options.storage = storage ?? null;
    if (this.#vm) {
      this.#vm.storage = this.#forApp(storage);
    }
  }
  /**
   * The page's own buttons.
   *
   * @param {NotebookAction[]} actions
   */
  set actions(actions) {
    this.#options.actions = actions;
    if (this.#vm) {
      this.#vm.actions = this.#list(actions);
    }
  }
  /**
   * The page's own menu items.
   *
   * @param {NotebookMenuItem[]} items
   */
  set menu(items) {
    this.#options.menu = items;
    if (this.#vm) {
      this.#vm.menuItems = this.#list(items);
    }
  }
  /**
   * The line of text above the notebook.
   *
   * @param {NotebookNote|null} note
   */
  set note(note) {
    this.#options.note = note;
    if (this.#vm) {
      this.#vm.note = note ?? null;
    }
  }
  /**
   * light or dark, whichever it shows now. Set it to auto to follow the browser.
   *
   * @type {'light'|'dark'|'auto'}
   */
  get theme() {
    return this.#themeChoice === 'light' || this.#themeChoice === 'dark' ? this.#themeChoice : lightMode.matches ? 'light' : 'dark';
  }
  set theme(theme) {
    this.#themeChoice = theme;
    this.#applyTheme();
  }

  /** @returns {void} */
  #applyTheme() {
    this.#host.dataset.theme = this.theme;
    if (this.#vm) {
      this.#vm.theme = this.theme;
      this.#vm.runtime?.setTheme(this.theme);
    }
  }

  /**
   * Takes it out of the page. What isn't saved is kept as a draft first, if it has a name for that.
   *
   * @returns {void}
   */
  destroy() {
    lightMode.removeEventListener('change', this.#onScheme);
    this.#isGone = true;
    this.#app?.unmount();
    this.#host.remove();
  }

  /* ---------- Without a notebook ---------- */

  /**
   * Makes a notebook inside an element.
   *
   * @param {Element|string} target  The element, or a selector for it
   * @param {NotebookOptions} [options]
   * @returns {MyJSNotebook}
   * @throws {TypeError} If there's no such element
   */
  static create(target, options = {}) {
    const parent = typeof target === 'string' ? document.querySelector(target) : target;
    if (!(parent instanceof Element)) {
      throw new TypeError(`MyJSNotebook.create(): there's no element ${typeof target === 'string' ? `for ${JSON.stringify(target)}` : 'to put it in'}`);
    }
    const host = document.createElement('myjs-notebook');
    parent.append(host);
    return new MyJSNotebook(host, options);
  }

  /**
   * The notebooks that are kept in this browser.
   *
   * @type {object}
   */
  static drafts = drafts;
  /**
   * Reads a notebook from a Gist: see readGist().
   *
   * @type {Function}
   */
  static readGist = readGist;
  /**
   * The id in a Gist's address: see gistIdFrom().
   *
   * @type {Function}
   */
  static gistIdFrom = gistIdFrom;
  /**
   * Reads a notebook from Markdown: see fromMarkdown().
   *
   * @type {Function}
   */
  static fromMarkdown = fromMarkdown;
  /**
   * Reads a notebook from a file's text: see fromFile().
   *
   * @type {Function}
   */
  static fromFile = fromFile;
  /**
   * Writes a notebook as Markdown: see toMarkdown().
   *
   * @type {Function}
   */
  static toMarkdown = toMarkdown;
  /**
   * This script's version.
   *
   * @type {string}
   */
  static version = VERSION; // from package.json, by build.mjs
}

window.MyJSNotebook ??= MyJSNotebook;

/* A script tag with a notebook in it, or with where one is, becomes it. One
   with neither is only for using MyJSNotebook.create(). */
const { currentScript } = document;
if (currentScript) {
  const { gist, file, src, title, theme, top, draft } = currentScript.dataset;
  const lines = currentScript.textContent.replace(/^\s*\n|\s+$/g, '').split('\n');
  const indent = Math.min(...lines.filter(line => line.trim()).map(line => /^\s*/.exec(line)[0].length));
  const markdown = Number.isFinite(indent) ? lines.map(line => line.slice(indent)).join('\n') : '';
  if (gist || src || markdown || 'notebook' in currentScript.dataset) {
    const host = document.createElement('myjs-notebook');
    currentScript.after(host);
    currentScript.notebook = new MyJSNotebook(host, { gist: gist && { id: gist, file }, src, markdown, title, theme, top, draft });
  }
}
