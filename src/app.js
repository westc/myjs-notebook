/* The notebook itself: its cells, running them, and what's over them. Where
   notebooks come from and go to is up to the page (see index.js), so nothing
   here knows about accounts or servers. */
import { Runtime, cleanItem, isRepeat } from './runtime.js';
import { addParts, formatKeys } from './parts.js';
import { toMarkdown, filenameFor } from './format.js';
import { toHtml } from './embed.js';
import { drafts } from './drafts.js';
import template from './templates/notebook.html';
import runnerCode from './runner.js?text';

const DRAFT_MS = 900;
const RESULTS_MAX = 1_000_000;
// How long what GitHub (or a server) gives may still be from before a save
const STALE_MS = 6 * 60_000;
/**
 * The most characters a title can have.
 *
 * @type {number}
 */
export const TITLE_MAX = 120;
/**
 * The most cells a notebook can have.
 *
 * @type {number}
 */
export const CELLS_MAX = 300;
const isMac = /Mac|iP(hone|ad|od)/.test(navigator.platform);

/** @returns {string} 8 random letters and digits */
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => (byte % 36).toString(36)).join('');

/**
 * A short text that stands for another one, to tell whether a cell changed since it ran.
 *
 * @param {string} text
 * @returns {string}
 */
function hash(text) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  return ((b >>> 0).toString(36) + (a >>> 0).toString(36));
}

/**
 * Makes a cell for the screen from a saved one.
 *
 * @param {CellSource} cell
 * @returns {Cell}
 */
const makeCell = ({ id, type, source }) => ({
  id: typeof id === 'string' && /^[a-z0-9]{1,16}$/.test(id) ? id : newId(),
  type: type === 'text' ? 'text' : 'code',
  source: String(source ?? ''),
  // Text cells are shown as they'll look, except while they're being written
  isWriting: false,
  // The last run
  exec: null,
  state: null, // waiting, running, or null
  status: null, // ok, error or stopped
  ms: 0,
  ranHash: null,
  items: [],
  more: 0,
  isLive: false, // whether its values are still in the frame, to look inside
  keepHeight: 0,
});

/**
 * Makes the notebook's Vue app. What's in its data, computed and methods is what
 * index.js and the template use.
 *
 * @param {object} Vue
 * @param {ShadowRoot} root
 * @param {object} options  As index.js cleaned them
 * @param {'light'|'dark'} options.theme
 * @param {NotebookStorage|null} options.storage
 * @param {string|null} options.draft
 * @param {string|null} options.homeUrl
 * @param {NotebookAction[]} options.actions
 * @param {NotebookMenuItem[]} options.menu
 * @param {NotebookNote|null} options.note
 * @param {(function(MyJSNotebook): void|undefined)} options.onChange
 * @param {MyJSNotebook} notebook  The page's side of it: what callbacks get
 * @returns {object} The app, to mount
 */
export function makeApp(Vue, root, options, notebook) {
  const { createApp, markRaw, nextTick } = Vue;
  const app = createApp({
    render: template(Vue),
    /**
     * What the parts under it can use.
     *
     * @returns {object}
     */
    provide() {
      const vm = this;
      return {
        notebook: {
          heights: this.heights,
          get theme() { return vm.theme; },
          describe: (cell, path) => (cell.isLive && this.runtime ? this.runtime.describe(cell.id, path) : { error: 'Run the cell again to look inside.' }),
          openValueMenu: (event, details) => this.openValueMenu(event, details),
          layOut: () => this.runtime?.layOut(),
        },
      };
    },
    data: () => ({
      titleMax: TITLE_MAX,
      theme: options.theme,
      view: 'loading', // or notebook, or failed
      failure: '',

      title: '',
      cells: [],
      source: null, // what it was opened with, to go back to
      version: null,
      heights: {},
      selected: null,
      isEditing: false,
      isRunning: false,

      // Saving
      storage: options.storage,
      draftKey: options.draft,
      isChanged: false,
      isSaving: false,
      hasSaved: false,
      hasDraft: false, // it was opened with changes from this browser
      isDraftOld: false, // and the notebook has changed since those were made
      saveError: '',

      // What the page adds
      homeUrl: options.homeUrl,
      actions: options.actions,
      menuItems: options.menu,
      note: options.note,

      // What's open over it
      dialog: null, // or keys, or about
      about: { tab: 'about', gist: null, what: 'this', isPage: false }, // tab can also be page
      menu: null,
      toast: null,
      removed: null,
    }),
    computed: {
      /** @returns {boolean} */
      canSave() { return typeof this.storage?.save === 'function'; },
      /** @returns {number} */
      selectedIndex() { return this.cells.findIndex(cell => cell.id === this.selected); },
      /** @returns {number} */
      codeCount() { return this.cells.filter(cell => cell.type === 'code').length; },
      /** @returns {boolean} */
      hasResults() { return this.cells.some(cell => cell.items.length || cell.exec); },
      /**
       * What the bar says about saving.
       *
       * @returns {string}
       */
      saveText() {
        if (this.isSaving) {
          return 'Saving…';
        }
        if (this.saveError) {
          return 'Not saved';
        }
        if (this.isChanged) {
          return this.canSave ? 'Not saved yet' : this.draftKey ? 'Kept in this browser' : '';
        }
        return this.hasSaved ? 'Saved' : '';
      },
      /** @returns {string} */
      scriptVersion: () => notebook.constructor.version,
      /**
       * The HTML that "Add it to a page" shows.
       *
       * @returns {string}
       */
      embedHtml() {
        const { what, gist, isPage } = this.about;
        return toHtml({
          version: this.scriptVersion,
          isPage,
          ...(what === 'gist' ? { gist, title: isPage ? this.title.trim() : '' } : what === 'this' ? { title: this.title.trim(), cells: this.cells } : {}),
        });
      },
      mod: () => (isMac ? '⌘' : 'Ctrl'),
      alt: () => (isMac ? '⌥' : 'Alt'),
    },
    watch: {
      /** @returns {void} */
      title() { this.changed(); },
    },
    /**
     * Sets what isn't shown, and so isn't in data().
     *
     * @returns {void}
     */
    created() {
      // Not reactive: what these do isn't shown
      this.changes = 0;
      this.savedChanges = 0;
      this.savedResults = '';
      this.resultsChanged = false;
      this.isOpening = true;
      this.listeners = [];
    },
    /** @returns {void} */
    mounted() {
      /**
       * Listens to something until the notebook is taken out of the page.
       *
       * @param {EventTarget} target
       * @param {string} type
       * @param {function(Event): void} listener
       * @param {boolean|AddEventListenerOptions} [how]
       * @returns {void}
       */
      const listen = (target, type, listener, how) => {
        target.addEventListener(type, listener, how);
        this.listeners.push(() => target.removeEventListener(type, listener, how));
      };
      listen(root, 'keydown', event => this.onKey(event));
      listen(window, 'pointerdown', event => {
        if (this.menu && !event.composedPath().includes(this.$refs.menu)) {
          this.menu = null;
        }
      }, true);
      listen(document, 'visibilitychange', () => document.hidden && this.keepDraftNow());
      listen(window, 'pagehide', () => this.keepDraftNow());
      listen(window, 'beforeunload', event => {
        this.keepDraftNow();
        if (this.canSave && this.isChanged && !this.draftKey) {
          event.preventDefault();
        }
      });
    },
    /**
     * Keeps the draft, and leaves nothing going.
     *
     * @returns {void}
     */
    beforeUnmount() {
      this.keepDraftNow();
      this.listeners.forEach(stop => stop());
      this.runtime?.destroy();
      clearTimeout(this.draftTimer);
      clearTimeout(this.toastTimer);
    },
    /** @returns {void} */
    updated() {
      this.runtime?.layOut();
    },
    methods: {
      /* ---------- Opening ---------- */

      /**
       * Shows a notebook: what load() gives, or the changes to it that are in this browser.
       *
       * @param {function(): (OpenedNotebook|Promise<OpenedNotebook>)} load
       * @returns {Promise<void>} Fails if it couldn't be opened and there's nothing in this browser either
       */
      async open(load) {
        const opening = Symbol('opening');
        this.opening = opening;
        this.view = 'loading';
        this.failure = '';
        const draft = this.draftKey ? drafts.get(this.draftKey) : null;
        let source = null;
        try {
          source = await load();
        } catch (error) {
          if (this.opening !== opening) {
            return;
          }
          if (!draft) {
            this.failure = error?.message || 'It couldn’t be opened.';
            this.view = 'failed';
            throw error;
          }
          this.say(error?.message || 'It couldn’t be opened.', null, 8000);
        }
        if (this.opening !== opening) {
          return; // something else was opened meanwhile
        }
        // null when a draft is all there is: a new notebook, or one that can't be reached
        this.source = source && !source.isBlank ? markRaw(source) : null;
        const isNew = !source || !!source.isBlank;
        const isSame = draft?.isSaved && (isNew || draft.version === (source.version ?? null) || Date.now() - new Date(draft.updatedAt) < STALE_MS);
        if (draft && (!draft.isSaved || isSame)) {
          if (draft.isSaved) {
            this.source = markRaw(draft);
          }
          this.show(draft);
          this.isChanged = !draft.isSaved;
          this.hasDraft = !draft.isSaved;
          this.isDraftOld = !draft.isSaved && !!draft.version && !!source?.version && draft.version !== source.version;
          this.changes += this.isChanged ? 1 : 0;
        } else {
          if (draft) {
            drafts.remove(this.draftKey);
          }
          this.show(source ?? { title: '', cells: [] });
        }
      },
      /**
       * Puts a notebook on the screen, in place of the one that's there.
       *
       * @param {OpenedNotebook|Draft} notebook
       * @returns {void}
       */
      show({ title, cells, results, version }) {
        this.isOpening = true;
        this.view = 'notebook';
        this.version = version ?? null;
        this.title = String(title ?? '').slice(0, TITLE_MAX);
        this.cells = cells.slice(0, CELLS_MAX).map(makeCell);
        if (!this.cells.length) {
          this.cells = [makeCell({ type: 'code', source: '' })];
        }
        this.selected = this.cells[0].id;
        this.useResults(results);
        this.savedResults = results ? JSON.stringify(results) : '';
        this.resultsChanged = false;
        this.savedChanges = this.changes;
        this.isChanged = false;
        this.hasDraft = false;
        this.isDraftOld = false;
        this.hasSaved = false;
        this.saveError = '';
        this.startRuntime();
        this.$nextTick(() => { this.isOpening = false; });
      },
      /**
       * Forgets the changes that are only in this browser.
       *
       * @returns {void}
       */
      discardDraft() {
        drafts.remove(this.draftKey);
        this.show(this.source);
        this.say('Back to how it was saved');
      },
      /**
       * Puts back the results that were saved with a notebook.
       *
       * @param {Object<string, CellResults>|null|undefined} results
       * @returns {void}
       */
      useResults(results) {
        for (const cell of this.cells) {
          const saved = results?.[cell.id];
          if (cell.type === 'code' && saved && typeof saved === 'object') {
            Object.assign(cell, {
              exec: Number.isInteger(saved.exec) ? saved.exec : null,
              status: /^(ok|error|stopped)$/.test(saved.status) ? saved.status : null,
              ms: Number(saved.ms) || 0,
              ranHash: typeof saved.ran === 'string' ? saved.ran : null,
              items: (Array.isArray(saved.items) ? saved.items : []).map(item => cleanItem(item)).filter(item => item && item.kind !== 'element'),
              more: Math.max(0, Math.floor(Number(saved.more)) || 0),
            });
          }
        }
      },

      /* ---------- Cells ---------- */

      /**
       * The title or the cells changed: keeps them soon, and tells the page.
       *
       * @returns {void}
       */
      changed() {
        if (this.isOpening || this.view !== 'notebook') {
          return;
        }
        this.changes++;
        this.isChanged = true;
        if (this.draftKey) {
          this.draftSoon();
        }
        options.onChange?.(notebook);
      },
      /**
       * @param {Cell} cell
       * @param {string} source
       * @returns {void}
       */
      setSource(cell, source) {
        if (cell.source !== source) {
          cell.source = source;
          this.changed();
        }
      },
      /**
       * @param {number} index  Where it goes
       * @param {'code'|'text'} type
       * @param {string} [source]
       * @returns {Cell|null} Null if there are too many already
       */
      addCell(index, type, source = '') {
        if (this.cells.length >= CELLS_MAX) {
          this.say(`A notebook can have up to ${CELLS_MAX} cells`);
          return null;
        }
        this.cells.splice(index, 0, makeCell({ type, source }));
        this.changed();
        // The one in the array, which is reactive
        return this.cells[index];
      },
      /**
       * Adds a cell and puts the cursor in it.
       *
       * @param {number} index
       * @param {'code'|'text'} type
       * @returns {Promise<void>}
       */
      async insert(index, type) {
        const cell = this.addCell(index, type);
        if (cell) {
          await this.edit(cell);
        }
      },
      /**
       * @param {Cell} cell
       * @param {number} by  -1 is up, and 1 is down
       * @returns {void}
       */
      move(cell, by) {
        const index = this.cells.indexOf(cell);
        const to = index + by;
        if (to >= 0 && to < this.cells.length) {
          this.cells.splice(index, 1);
          this.cells.splice(to, 0, cell);
          this.select(cell);
          this.changed();
        }
      },
      /**
       * Deletes a cell. It can be undone until the next one is deleted.
       *
       * @param {Cell} cell
       * @returns {void}
       */
      remove(cell) {
        const index = this.cells.indexOf(cell);
        this.freeze([cell]);
        this.cells.splice(index, 1);
        this.runtime.remove(cell.id);
        this.removed = markRaw({ cell: JSON.parse(JSON.stringify(cell)), index });
        if (!this.cells.length) {
          this.addCell(0, 'code');
        }
        this.changed();
        this.resultsChanged = true;
        this.select(this.cells[Math.min(index, this.cells.length - 1)]);
        this.say('Cell deleted', { label: 'Undo', act: () => this.undoRemove() }, 8000);
      },
      /**
       * Brings back the last deleted cell.
       *
       * @returns {void}
       */
      undoRemove() {
        if (this.removed) {
          const { cell, index } = this.removed;
          this.removed = null;
          this.cells.splice(index, 0, { ...cell, isLive: false, state: null });
          this.toast = null;
          this.resultsChanged = true;
          this.changed();
          this.select(this.cells[index]);
        }
      },
      /**
       * @param {Cell} cell
       * @param {'code'|'text'} type
       * @returns {void}
       */
      setType(cell, type) {
        if (cell.type !== type) {
          cell.type = type;
          cell.isWriting = type === 'text' && !cell.source.trim();
          this.clearResults([cell]);
          this.changed();
        }
      },
      /**
       * @param {Cell[]} cells
       * @returns {void}
       */
      clearResults(cells) {
        for (const cell of cells) {
          this.runtime.remove(cell.id);
          Object.assign(cell, { exec: null, status: null, ranHash: null, items: [], more: 0, isLive: false });
        }
        this.onResults();
      },
      /**
       * @param {Cell} cell
       * @returns {boolean} Whether it changed since it ran
       */
      isStale(cell) {
        return cell.ranHash !== null && !cell.state && cell.ranHash !== hash(cell.source);
      },
      /**
       * @param {Cell} cell
       * @returns {object|undefined} Its Editor, if it has one now
       */
      editorOf(cell) {
        return this.$refs.editors?.find(editor => editor.$attrs['data-cell'] === cell.id);
      },
      /**
       * Puts the cursor in a cell.
       *
       * @param {Cell} cell
       * @param {'start'|'end'|null} [at]
       * @returns {Promise<void>}
       */
      async edit(cell, at = null) {
        this.selected = cell.id;
        if (cell.type === 'text') {
          cell.isWriting = true;
        }
        await nextTick();
        this.editorOf(cell)?.focusEditor(at);
      },
      /**
       * Selects a cell without typing in it, so that keys act on the cell itself.
       *
       * @param {Cell|undefined} cell
       * @param {object} [options]
       * @param {boolean} [options.scroll]  Whether to scroll to it
       * @returns {Promise<void>}
       */
      async select(cell, { scroll = true } = {}) {
        if (!cell) {
          return;
        }
        this.selected = cell.id;
        this.isEditing = false;
        await nextTick();
        const element = root.getElementById(`cell-${cell.id}`);
        element?.focus({ preventScroll: true });
        if (scroll) {
          element?.scrollIntoView({ block: 'nearest' });
        }
      },
      /**
       * @param {Cell} cell
       * @returns {void}
       */
      onEditorFocus(cell) {
        this.selected = cell.id;
        this.isEditing = true;
      },
      /**
       * @param {Cell} cell
       * @returns {void}
       */
      onEditorBlur(cell) {
        if (this.selected === cell.id) {
          this.isEditing = false;
        }
      },
      /**
       * Keys that were pressed in an editor, for the notebook.
       *
       * @param {Cell} cell
       * @param {'run'|'run-next'|'run-insert'|'save'|'leave'|'previous'|'next'} name
       * @returns {void}
       */
      onEditorCommand(cell, name) {
        const index = this.cells.indexOf(cell);
        /**
         * Goes to another cell from an editor.
         *
         * @param {number} to  The cell's index
         * @param {'start'|'end'} at
         * @returns {void}
         */
        const go = (to, at) => {
          const next = this.cells[to];
          if (next?.type === 'code' || next?.isWriting) {
            this.edit(next, at);
          } else if (next) {
            this.select(next);
          }
        };
        switch (name) {
          case 'run': this.run(cell); break;
          case 'run-next': this.runAndGoOn(cell); break;
          case 'run-insert': this.run(cell); this.insert(index + 1, 'code'); break;
          case 'save': this.save(); break;
          case 'leave': this.editorOf(cell)?.blurEditor(); this.select(cell); break;
          case 'previous': go(index - 1, 'end'); break;
          case 'next': go(index + 1, 'start'); break;
        }
      },
      /**
       * Keys for the selected cell, when nobody's typing.
       *
       * @param {KeyboardEvent} event
       * @returns {void}
       */
      onKey(event) {
        const isSave = (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 's';
        if (this.view !== 'notebook' || event.defaultPrevented) {
          return;
        }
        if (isSave) {
          event.preventDefault();
          this.save();
          return;
        }
        if (event.key === 'Escape' && this.menu) {
          this.menu = null;
          return;
        }
        const cell = this.cells[this.selectedIndex];
        // Only when the cell itself has the keyboard, not something in it
        if (!cell || this.dialog || this.menu || event.target.id !== `cell-${cell.id}`) {
          return;
        }
        const index = this.selectedIndex;
        const wasD = this.lastKey === 'd' && Date.now() - this.lastKeyAt < 700;
        const keys = {
          'shift+Enter': () => this.runAndGoOn(cell),
          'mod+Enter': () => this.run(cell),
          'alt+Enter': () => { this.run(cell); this.insert(index + 1, 'code'); },
          Enter: () => this.edit(cell),
          ArrowUp: () => this.select(this.cells[index - 1]),
          ArrowDown: () => this.select(this.cells[index + 1]),
          k: () => this.select(this.cells[index - 1]),
          j: () => this.select(this.cells[index + 1]),
          a: () => this.insert(index, 'code'),
          b: () => this.insert(index + 1, 'code'),
          d: () => wasD && this.remove(cell),
          m: () => this.setType(cell, 'text'),
          y: () => this.setType(cell, 'code'),
          z: () => this.undoRemove(),
        };
        const prefix = event.shiftKey ? 'shift+' : event.metaKey || event.ctrlKey ? 'mod+' : event.altKey ? 'alt+' : '';
        const act = keys[prefix + (event.key.length === 1 ? event.key.toLowerCase() : event.key)];
        this.lastKey = wasD ? null : event.key.toLowerCase();
        this.lastKeyAt = Date.now();
        if (act) {
          event.preventDefault();
          act();
        }
      },

      /* ---------- Running ---------- */

      /**
       * Gets ready to run cells, with nothing left of what ran before.
       *
       * @returns {void}
       */
      startRuntime() {
        this.runtime?.destroy();
        this.runtime = null;
        this.isRunning = false;
        this.$nextTick(() => {
          if (!this.$refs.host) {
            return; // closed meanwhile
          }
          /**
           * @param {string} id
           * @returns {Cell|undefined}
           */
          const find = id => this.cells.find(cell => cell.id === id);
          /** @type {RuntimeCallbacks} */
          const on = {
            waiting: id => { find(id).state = 'waiting'; },
            started: (id, exec) => {
              const cell = find(id);
              if (cell) {
                // Its height is kept until it's done, so that the page doesn't jump
                cell.keepHeight = root.querySelector(`#cell-${id} .nb-outputs`)?.offsetHeight ?? 0;
                Object.assign(cell, { state: 'running', exec, status: null, items: [], more: 0, isLive: true, ranHash: hash(cell.source) });
                this.resultsChanged = true;
              }
            },
            output: (id, item) => {
              const cell = find(id);
              if (cell) {
                const last = cell.items[cell.items.length - 1];
                if (isRepeat(item, last)) {
                  last.count++;
                } else {
                  cell.items.push(item);
                }
                this.onResults();
              }
            },
            clear: id => {
              const cell = find(id);
              if (cell) {
                Object.assign(cell, { items: [], more: 0 });
                this.onResults();
              }
            },
            more: (id, count) => {
              const cell = find(id);
              if (cell) {
                cell.more = count;
                this.onResults();
              }
            },
            done: (id, { status, ms }) => {
              const cell = find(id);
              if (cell) {
                cell.state = null;
                if (status) {
                  Object.assign(cell, { status, ms });
                  this.onResults();
                }
                setTimeout(() => { cell.keepHeight = 0; }, 150);
              }
              this.isRunning = this.cells.some(({ state }) => state);
            },
            height: (slot, height) => { this.heights[slot] = height; },
            snapshots: snapshots => { this.lastSnapshots = { ...this.lastSnapshots, ...snapshots }; },
            restarted: reason => {
              this.freeze(this.cells);
              this.cells.forEach(cell => { cell.isLive = false; });
              this.isRunning = false;
              this.onResults();
              if (reason) {
                this.say(reason, null, 9000);
              }
            },
          };
          this.runtime = markRaw(new Runtime({ host: this.$refs.host, runnerCode, theme: this.theme, on }));
        });
      },
      /**
       * Turns what cells drew into pictures of it, as the frame that has it is going away.
       *
       * @param {Cell[]} cells
       * @returns {void}
       */
      freeze(cells) {
        for (const cell of cells) {
          cell.items = cell.items.map(item => (item.kind === 'element' ? this.savedElement(item) : item));
        }
      },
      /**
       * @param {ElementItem} item
       * @returns {SavedElementItem}
       */
      savedElement({ slot }) {
        return { kind: 'saved-element', html: this.lastSnapshots?.[slot]?.html ?? '', height: this.lastSnapshots?.[slot]?.height ?? 0 };
      },
      /**
       * Runs a code cell, or shows how a text cell looks.
       *
       * @param {Cell} cell
       * @returns {Promise<void>}
       */
      async run(cell) {
        if (cell.type === 'text') {
          cell.isWriting = false;
          if (this.isEditing) {
            this.select(cell);
          }
          return;
        }
        this.isRunning = true;
        await this.runtime.run(cell.id, cell.source);
      },
      /**
       * Runs a cell and goes to the next one, adding one if it was the last.
       *
       * @param {Cell} cell
       * @returns {void}
       */
      runAndGoOn(cell) {
        const index = this.cells.indexOf(cell);
        this.run(cell);
        const next = this.cells[index + 1] ?? this.addCell(index + 1, 'code');
        if (!next) {
          return;
        }
        if (next.type === 'code') {
          this.edit(next);
        } else {
          this.select(next);
        }
      },
      /** @returns {void} */
      runAll() {
        this.cells.forEach(cell => {
          if (cell.type === 'text') {
            cell.isWriting = false;
          } else if (cell.source.trim()) {
            this.run(cell);
          }
        });
      },
      /**
       * Forgets every variable.
       *
       * @param {boolean} [andRun]  Whether to run all the cells after that
       * @returns {Promise<void>}
       */
      async restart(andRun = false) {
        await this.runtime.restart();
        this.runtime.count = 0;
        if (andRun) {
          this.runAll();
        } else {
          this.say('Restarted: the variables are gone');
        }
      },
      /**
       * Something under a cell changed. The results stay in this browser, with the draft.
       *
       * @returns {void}
       */
      onResults() {
        this.resultsChanged = true;
        // Running a notebook that's kept nowhere doesn't keep it
        if (this.draftKey && (this.isChanged || this.version !== null)) {
          this.draftSoon();
        }
      },
      /**
       * @param {Cell} cell
       * @returns {string} How long it ran, or '' if that was less than a second
       */
      time(cell) {
        const { ms } = cell;
        return cell.status === 'stopped' ? 'stopped' : ms < 1000 ? '' : ms < 60_000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s`;
      },

      /* ---------- Saving ---------- */

      /** @returns {CellSource[]} */
      cellsToSave() {
        return this.cells.map(({ id, type, source }) => ({ id, type, source }));
      },
      /** @returns {string} */
      markdown() {
        return toMarkdown(this);
      },
      /**
       * The results as text, with pictures of what cells drew.
       *
       * @returns {Promise<string>} JSON of the CellResults by cell id, or '' if there are none
       */
      async resultsToSave() {
        if (!this.resultsChanged) {
          return this.savedResults;
        }
        this.resultsChanged = false;
        const hasElements = this.cells.some(cell => cell.items.some(item => item.kind === 'element'));
        if (hasElements && this.runtime) {
          this.lastSnapshots = await this.runtime.snapshots();
        }
        const results = {};
        for (const cell of this.cells) {
          if (cell.type === 'code' && (cell.items.length || cell.exec) && cell.state !== 'waiting') {
            results[cell.id] = {
              exec: cell.exec,
              status: cell.state === 'running' ? 'stopped' : cell.status,
              ms: Math.round(cell.ms),
              ran: cell.ranHash,
              more: cell.more,
              items: cell.items.map(item => (item.kind === 'element' ? this.savedElement(item) : item)),
            };
          }
        }
        // What was opened to look inside isn't kept, as it can't be opened further
        /**
         * @param {object} value
         * @returns {string} JSON
         */
        const write = value => JSON.stringify(value, (key, inner) => (key === 'inside' ? undefined : inner));
        const max = RESULTS_MAX;
        let json = Object.keys(results).length ? write(results) : '';
        if (new Blob([json]).size > max) {
          // Too much: first without the pictures, and then only the start of each cell's
          Object.values(results).forEach(result => result.items.forEach(item => { if (item.kind === 'saved-element') { item.html = ''; } }));
          json = write(results);
          if (new Blob([json]).size > max) {
            Object.values(results).forEach(result => {
              result.more += Math.max(0, result.items.length - 5);
              result.items = result.items.slice(0, 5).filter(item => write(item).length < 5000);
            });
            json = write(results);
          }
        }
        this.savedResults = json;
        return json;
      },
      /**
       * Keeps the notebook in this browser if the page asked for that, with its results.
       *
       * @returns {Promise<void>}
       */
      async keepDraft() {
        clearTimeout(this.draftTimer);
        if (!this.draftKey || this.view !== 'notebook') {
          return;
        }
        await this.resultsToSave();
        this.keepDraftNow();
      },
      /**
       * The same but at once, as the page may be closing: pictures of what cells drew may be from before.
       *
       * @returns {void}
       */
      keepDraftNow() {
        if (!this.draftKey || this.view !== 'notebook' || !this.isDraftDue) {
          return;
        }
        this.isDraftDue = false;
        const isKept = drafts.set(this.draftKey, {
          title: this.title.trim(),
          cells: this.cellsToSave(),
          results: this.savedResults ? JSON.parse(this.savedResults) : null,
          version: this.version,
          isSaved: !this.isChanged,
          updatedAt: new Date().toISOString(),
        });
        if (!isKept && this.isChanged && !this.wasWarned) {
          this.wasWarned = true;
          this.say('This browser has no room left to keep your changes. Save or download the notebook.', null, 9000);
        }
      },
      /**
       * Keeps it when it's been quiet for a moment.
       *
       * @returns {void}
       */
      draftSoon() {
        this.isDraftDue = true;
        clearTimeout(this.draftTimer);
        this.draftTimer = setTimeout(() => this.keepDraft(), DRAFT_MS);
      },
      /**
       * Gives the notebook to the page to save.
       *
       * @returns {Promise<boolean>} Whether it was saved
       */
      async save() {
        if (!this.canSave || this.isSaving || this.view !== 'notebook') {
          return false;
        }
        this.isSaving = true;
        this.saveError = '';
        const { changes } = this;
        try {
          const result = await this.storage.save(notebook);
          if (!result) {
            return false; // it was called off
          }
          this.savedChanges = changes;
          this.isChanged = this.changes !== changes;
          this.hasSaved = true;
          this.hasDraft = false;
          this.isDraftOld = false;
          this.version = result.version ?? null;
          this.source = markRaw({ title: this.title.trim(), cells: this.cellsToSave(), version: this.version });
          if (typeof result.draft === 'string' && result.draft !== this.draftKey) {
            drafts.remove(this.draftKey);
            this.draftKey = result.draft;
          }
          this.isDraftDue = true;
          await this.keepDraft();
          this.say(result.message || 'Saved');
          return true;
        } catch (error) {
          this.saveError = error instanceof TypeError ? 'It couldn’t be saved. Check your connection and try again.' : error?.message || 'It couldn’t be saved.';
          return false;
        } finally {
          this.isSaving = false;
        }
      },
      /**
       * Downloads the notebook as a Markdown file.
       *
       * @returns {void}
       */
      download() {
        this.menu = null;
        this.downloadText(this.markdown(), 'text/markdown', 'md');
      },
      /**
       * @param {string} text
       * @param {string} type
       * @param {string} extension  Of the file, which is named after the notebook
       * @returns {void}
       */
      downloadText(text, type, extension) {
        const url = URL.createObjectURL(new Blob([text], { type }));
        const link = document.createElement('a');
        link.href = url;
        link.download = filenameFor(this.title, extension);
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },

      /* ---------- What's open over the notebook ---------- */

      /**
       * One of the page's own buttons or menu items was clicked.
       *
       * @param {NotebookAction|NotebookMenuItem} action
       * @returns {void}
       */
      act(action) {
        this.menu = null;
        action.onClick?.(notebook);
      },

      /**
       * @param {string} name
       * @returns {void}
       */
      openDialog(name) {
        this.menu = null;
        this.dialog = name;
        this.$nextTick(() => this.$refs.dialog?.showModal());
      },
      /**
       * Opens what's about MyJS Notebook, or how to put this notebook on a page.
       *
       * @param {'about'|'page'} tab
       * @returns {void}
       */
      openAbout(tab) {
        const gist = notebook.gist?.id ?? null;
        this.about = { tab, gist, what: gist && !this.isChanged ? 'gist' : 'this', isPage: false };
        this.openDialog('about');
      },
      /** @returns {void} */
      closeDialog() {
        this.$refs.dialog?.close();
      },
      /** @returns {void} */
      onDialogClosed() {
        this.dialog = null;
      },
      /**
       * Opens a menu under the button that was clicked, or where a right click was.
       *
       * @param {MouseEvent} event
       * @param {{name: string, details: (object|undefined)}} menu
       * @returns {void}
       */
      placeMenu(event, menu) {
        const button = event.type === 'contextmenu' ? null : event.currentTarget.getBoundingClientRect();
        const x = button ? button.right - 230 : event.clientX;
        const y = button ? button.bottom + 4 : event.clientY;
        this.menu = { ...menu, x: Math.max(8, Math.min(x, innerWidth - 240)), y };
        this.$nextTick(() => {
          const element = this.$refs.menu;
          element.showPopover?.();
          const { height } = element.getBoundingClientRect();
          if (y + height > innerHeight - 8) {
            this.menu.y = Math.max(8, (button ? button.top - 4 : y) - height);
          }
          element.querySelector('button, a')?.focus({ preventScroll: true });
        });
      },
      /**
       * Opens or closes the notebook's own menu.
       *
       * @param {MouseEvent} event
       * @returns {void}
       */
      toggleMenu(event) {
        if (this.menu?.name === 'notebook') {
          this.menu = null;
        } else {
          this.placeMenu(event, { name: 'notebook' });
        }
      },
      /**
       * Opens the menu of a logged value.
       *
       * @param {MouseEvent} event
       * @param {{cell: Cell, value: ValueSummary, path: ValuePath, keys: string[]|null}} details
       * @returns {void}
       */
      openValueMenu(event, details) {
        this.placeMenu(event, { name: 'value', details: markRaw(details) });
      },
      /**
       * @param {KeyboardEvent} event
       * @returns {void}
       */
      onMenuKey(event) {
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (step) {
          event.preventDefault();
          const items = [...this.$refs.menu.querySelectorAll('button, a')];
          items[(items.indexOf(root.activeElement) + step + items.length) % items.length]?.focus();
        }
      },
      /**
       * Does something in the notebook's menu.
       *
       * @param {function(): void} action
       * @returns {void}
       */
      choose(action) {
        this.menu = null;
        action();
      },
      /**
       * Copies the value whose menu is open: as text, or as JSON if it's an object.
       *
       * @returns {Promise<void>}
       */
      async copyValue() {
        const { cell, value, path } = this.menu.details;
        this.menu = null;
        const plain = value.parts.map(part => part[1]).join('');
        if (value.isPrimitive || !cell.isLive) {
          // (A logged string is copied as it is, and a quoted one without its quotes)
          await this.copy(value.parts[0]?.[0] === 'string' && /^'.*'$/s.test(plain) ? plain.slice(1, -1) : plain, 'Copied');
          return;
        }
        const { json, circular, error } = await this.runtime.request('json', { cell: cell.id, path: [...path] });
        if (error || typeof json !== 'string') {
          this.say(String(error ?? 'That didn’t work'));
        } else {
          await this.copy(json, circular ? 'Copied as JSON, without what was inside itself' : 'Copied as JSON');
        }
      },
      /**
       * Copies the way to the value whose menu is open.
       *
       * @returns {Promise<void>}
       */
      async copyKeys() {
        const { keys } = this.menu.details;
        this.menu = null;
        await this.copy(formatKeys(keys), 'Path copied');
      },
      /**
       * Puts the value whose menu is open in a variable (temp1, temp2…) for cells to use.
       *
       * @returns {Promise<void>}
       */
      async keepValue() {
        const { cell, path } = this.menu.details;
        this.menu = null;
        const { name, error } = await this.runtime.request('store', { cell: cell.id, path: [...path] });
        this.say(/^temp\d+$/.test(name) ? `It’s in the variable ${name} now` : String(error));
      },
      /**
       * @param {string} text
       * @param {string} message  What to say when it's copied
       * @returns {Promise<void>}
       */
      async copy(text, message) {
        try {
          await navigator.clipboard.writeText(text);
          this.say(message);
        } catch {
          this.say('The browser didn’t let it be copied');
        }
      },
      /**
       * Shows a short message at the bottom of the window.
       *
       * @param {string} text
       * @param {({label: string, act: function(): void}|null)} [action]  A button in it
       * @param {number} [ms]  How long it stays
       * @returns {void}
       */
      say(text, action = null, ms = 3000) {
        clearTimeout(this.toastTimer);
        this.toast = { text, action: action && markRaw(action) };
        this.$nextTick(() => {
          const element = this.$refs.toast;
          if (element?.showPopover && !element.matches(':popover-open')) {
            element.showPopover();
          }
        });
        this.toastTimer = setTimeout(() => { this.toast = null; }, ms);
      },
    },
  });
  addParts(app, Vue);
  return app;
}
