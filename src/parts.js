/* The notebook's components: icons, editors (Ace), Markdown, and the results
   under a cell. How values look and open is from MyJS Pad.

   They get what they need from the notebook with inject: `notebook` has
   describe(), openValueMenu(), layOut(), heights and theme (see app.js). */
import { findSyntaxError, loadParser } from './compile.js';
import { loadDOMPurify, loadMarked } from './libraries.js';
import { savedElementPage } from './runtime.js';
import { loadAce } from './ace.js';
import icon from './templates/icon.html';
import editor from './templates/editor.html';
import markdown from './templates/markdown.html';
import value from './templates/value.html';
import outputs from './templates/outputs.html';

/**
 * An icon's drawing, made of lines.
 *
 * @param {string} path  An SVG path
 * @returns {string} SVG
 */
const line = path => `<path d="${path}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
/**
 * The icons, as SVG for a 16 × 16 box. These are the names that a page's buttons can use.
 *
 * @type {Object<string, string>}
 */
const ICONS = {
  run: '<path d="M4 2.5v11l9-5.5z" fill="currentColor"/>',
  runAll: '<path d="M2 3v10l6-5zM8 3v10l6-5z" fill="currentColor"/>',
  stop: '<rect x="3.5" y="3.5" width="9" height="9" rx="1.5" fill="currentColor"/>',
  restart: line('M3 8a5 5 0 1 0 1.6-3.7M3 2.5v2.6h2.6'),
  up: line('M8 13V3M4 7l4-4 4 4'),
  down: line('M8 3v10M4 9l4 4 4-4'),
  trash: line('M2.5 4.5h11M6 4.5v-2h4v2M4 4.5l.6 9h6.8l.6-9M6.7 7v4M9.3 7v4'),
  plus: line('M8 3v10M3 8h10'),
  code: line('M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5'),
  text: line('M3 4h10M3 8h10M3 12h6'),
  edit: line('M10.5 3l2.5 2.5L6 12.5l-3 .5.5-3z'),
  check: line('M3 8.5l3.5 3.5L13 4.5'),
  more: '<g fill="currentColor"><circle cx="3.5" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="12.5" cy="8" r="1.4"/></g>',
  share: line('M6.5 9.5l3-3M7 4.5l1.5-1.5a2.8 2.8 0 0 1 4 4L11 8.5M9 11.5L7.5 13a2.8 2.8 0 0 1-4-4L5 7.5'),
  github: '<path fill="currentColor" d="M8 .2a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.81.06 1.23.83 1.23.83.72 1.23 1.88.87 2.34.67.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.7 7.7 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.19c0 .21.15.46.55.38A8 8 0 0 0 8 .2"/>',
  file: line('M4 1.5h5L12.5 5v9.5H4zM9 1.5V5h3.5'),
  copy: line('M5.5 5.5h8v8h-8zM3.5 10.5h-1v-8h8v1'),
  close: line('M4 4l8 8M12 4l-8 8'),
  warning: '<path d="M8 1.75L14.75 14H1.25z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6v3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="11.75" r=".9" fill="currentColor"/>',
  error: '<circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.75v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.25" r=".9" fill="currentColor"/>',
  result: `${line('M9 4.5L5.5 8 9 11.5')}<circle cx="12" cy="8" r="1.1" fill="currentColor"/>`,
  back: line('M10 3L5 8l5 5'),
  logo: '<g transform="scale(0.5)"><path d="M1 10l7-7h23l-7 7z" fill="#4a4a4a"/><path d="M24 10l7-7v21l-7 7z" fill="#c7b000"/><rect x="1" y="10" width="23" height="21" rx="1.5" fill="#f7df1e"/><text x="22" y="28.5" text-anchor="end" font-size="11.5" font-weight="800" letter-spacing="-0.3" fill="#1a1a1a">JS</text></g>',
};

/** An icon, by its name. */
const Icon = {
  props: { name: { type: String, required: true } },
  computed: {
    /** @returns {string} SVG */
    svg() { return ICONS[this.name] ?? ''; },
  },
};

/* ---------- Editors ---------- */

/**
 * @param {'light'|'dark'} theme
 * @returns {string} Ace's theme for it
 */
const aceTheme = theme => `ace/theme/${theme === 'light' ? 'cloud_editor' : 'cloud_editor_dark'}`;

// Ace makes a lot of elements for each editor, so a cell's is made when it's
// nearly on screen. Until then its text is shown plainly.
/** @type {IntersectionObserver} */
const whenNear = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) {
      whenNear.unobserve(target);
      target.nbShow?.();
    }
  }
}, { rootMargin: '800px 0px' });

/** A cell's editor: Ace, or a plain text box if Ace can't be loaded. */
const Editor = {
  inject: ['notebook'],
  props: { modelValue: String, language: String, label: String, placeholder: String },
  emits: ['update:modelValue', 'command', 'focus', 'blur'],
  data: () => ({ isAce: false, isPlain: false }),
  watch: {
    /**
     * @param {'light'|'dark'} theme
     * @returns {void}
     */
    'notebook.theme'(theme) { this.editor?.setTheme(aceTheme(theme)); },
    /**
     * The source changed from outside the editor.
     *
     * @param {string} value
     * @returns {void}
     */
    modelValue(value) {
      if (this.editor && value !== this.editor.getValue()) {
        this.editor.setValue(value, -1);
      }
    },
  },
  /**
   * Waits to make the editor until the cell is near the screen.
   *
   * @returns {void}
   */
  mounted() {
    this.$el.nbShow = () => this.showAce();
    whenNear.observe(this.$el);
  },
  /** @returns {void} */
  beforeUnmount() {
    clearTimeout(this.checkTimer);
    whenNear.unobserve(this.$el);
    this.isGone = true;
    this.editor?.destroy();
    this.editor = null;
  },
  methods: {
    /**
     * Makes the editor, once Ace is here. Without Ace, a plain text box does.
     *
     * @returns {Promise<void>}
     */
    async showAce() {
      const ace = await loadAce();
      if (this.editor || this.isPlain || this.isGone) {
        return;
      }
      if (!ace) {
        this.isPlain = true;
        await this.$nextTick();
        this.fitPlain();
        return;
      }
      this.isAce = true;
      this.$refs.ace.style.display = ''; // now, as what's hidden can't be measured or focused
      // (Not reactive: Vue would wrap everything inside of it)
      const editor = ace.edit(this.$refs.ace, {
        value: this.modelValue,
        mode: `ace/mode/${this.language}`,
        theme: aceTheme(this.notebook.theme),
        keyboardHandler: 'ace/keyboard/vscode',
        fontSize: matchMedia('(pointer: coarse)').matches ? 16 : 14,
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        minLines: 1,
        maxLines: Infinity,
        tabSize: 2,
        useSoftTabs: true,
        wrap: true,
        indentedSoftWrap: false,
        useWorker: false, // its checker doesn't know that cells can use await; see check()
        showPrintMargin: false,
        showGutter: this.language === 'javascript',
        showFoldWidgets: false,
        highlightActiveLine: false,
        highlightGutterLine: false,
        scrollPastEnd: 0,
        placeholder: this.placeholder,
      });
      this.editor = editor;
      editor.renderer.attachToShadowRoot(); // where its styles go
      editor.container.classList.add('nb-ace');
      editor.renderer.setPadding(10);
      editor.renderer.setScrollMargin(8, 8, 0, 0);
      // The browser scrolls these to where the typing is, which hides the first line: they always fit
      for (const element of [editor.container, editor.renderer.scroller]) {
        element.addEventListener('scroll', () => element.scrollTo(0, 0));
      }
      editor.textInput.setAriaOptions?.({ activeDescendant: '' });
      editor.textInput.getElement().setAttribute('aria-label', this.label);
      editor.on('change', () => {
        this.$emit('update:modelValue', editor.getValue());
        this.checkSoon();
      });
      editor.on('focus', () => {
        loadParser().catch(() => {}); // it's about to be needed
        this.$emit('focus');
      });
      editor.on('blur', () => {
        editor.clearSelection();
        this.$emit('blur');
      });
      /**
       * Makes keys do something with the cell.
       *
       * @param {string} name  For the notebook's onEditorCommand()
       * @param {string} win  The keys, as Ace writes them
       * @param {string} [mac]  The keys on a Mac, if they're others
       * @returns {void}
       */
      const command = (name, win, mac = win) => editor.commands.addCommand({ name: `nb-${name}`, bindKey: { win, mac }, exec: () => this.$emit('command', name) });
      command('run-next', 'Shift-Enter');
      command('run', 'Ctrl-Enter', 'Command-Enter|Ctrl-Enter');
      command('run-insert', 'Alt-Enter');
      command('save', 'Ctrl-S', 'Command-S');
      // Esc leaves the editor (which is also how to get out with the keyboard, since Tab indents)
      editor.commands.addCommand({
        name: 'nb-leave',
        bindKey: 'Esc',
        exec: () => {
          if (editor.inMultiSelectMode || !editor.selection.isEmpty()) {
            editor.exitMultiSelectMode?.();
            editor.clearSelection();
          } else {
            this.$emit('command', 'leave');
          }
        },
      });
      // The arrows go on to the next cell from an editor's first and last lines
      const golineup = editor.commands.commands.golineup.exec;
      const golinedown = editor.commands.commands.golinedown.exec;
      editor.commands.addCommand({
        name: 'golineup',
        bindKey: { win: 'Up', mac: 'Up|Ctrl-P' },
        exec: (_, args) => (editor.selection.isEmpty() && editor.getCursorPositionScreen().row === 0 ? this.$emit('command', 'previous') : golineup(editor, args)),
        multiSelectAction: 'forEach',
        readOnly: true,
      });
      editor.commands.addCommand({
        name: 'golinedown',
        bindKey: { win: 'Down', mac: 'Down|Ctrl-N' },
        exec: (_, args) => (editor.selection.isEmpty() && editor.getCursorPositionScreen().row >= editor.session.getScreenLength() - 1 ? this.$emit('command', 'next') : golinedown(editor, args)),
        multiSelectAction: 'forEach',
        readOnly: true,
      });
    },
    /**
     * Marks the line with a syntax error, if there is one, when the typing stops.
     *
     * @returns {void}
     */
    checkSoon() {
      if (this.language !== 'javascript') {
        return;
      }
      clearTimeout(this.checkTimer);
      this.editor.session.clearAnnotations();
      this.checkTimer = setTimeout(async () => {
        await loadParser().catch(() => {});
        if (this.isGone) {
          return;
        }
        const error = findSyntaxError(this.editor.getValue());
        this.editor.session.setAnnotations(error ? [{ row: error.line - 1, column: error.column - 1, text: error.message, type: 'error' }] : []);
      }, 900);
    },
    /**
     * Puts the cursor in the editor.
     *
     * @param {'start'|'end'|null} [at]  Where. Null is where it was.
     * @returns {Promise<void>}
     */
    async focusEditor(at = null) {
      await this.showAce();
      if (this.isPlain) {
        this.$refs.plain.focus();
        return;
      }
      if (!this.editor) {
        return;
      }
      this.editor.focus();
      if (at) {
        const row = at === 'start' ? 0 : this.editor.session.getLength() - 1;
        this.editor.moveCursorTo(row, at === 'start' ? 0 : this.editor.session.getLine(row).length);
        this.editor.clearSelection();
      }
    },
    /** @returns {void} */
    blurEditor() {
      this.editor?.blur();
      this.$refs.plain?.blur();
    },
    /**
     * Something was typed in the plain text box.
     *
     * @param {InputEvent} event
     * @returns {void}
     */
    onPlain(event) {
      this.$emit('update:modelValue', event.target.value);
      this.fitPlain();
    },
    /**
     * Makes the plain text box as tall as what's in it.
     *
     * @returns {void}
     */
    fitPlain() {
      const box = this.$refs.plain;
      box.style.height = 'auto';
      box.style.height = `${box.scrollHeight + 2}px`;
    },
    /**
     * @param {KeyboardEvent} event
     * @returns {void}
     */
    onPlainKey(event) {
      if (event.key === 'Enter' && (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey)) {
        event.preventDefault();
        this.$emit('command', event.shiftKey ? 'run-next' : event.altKey ? 'run-insert' : 'run');
      } else if (event.key === 'Escape') {
        this.$emit('command', 'leave');
      }
    },
  },
};

/* ---------- Text cells ---------- */

/* Shared notebooks are written by other people, so their Markdown is cleaned:
   no scripts, and nothing that could cover the page or look like part of it. */
/**
 * Changes what's left after DOMPurify: links open in a new tab, pictures don't
 * say which page they're on, and the only fields are checkboxes that can't be used.
 *
 * @param {Element} node
 * @returns {void}
 */
function clean(node) {
  if (node.localName === 'a' && node.hasAttribute('href')) {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
  if (node.localName === 'img') {
    node.setAttribute('loading', 'lazy');
    node.setAttribute('referrerpolicy', 'no-referrer');
  }
  if (node.localName === 'input') {
    if (node.getAttribute('type') === 'checkbox') {
      node.setAttribute('disabled', '');
    } else {
      node.remove();
    }
  }
}

/** @type {object|null} */
let marked = null;
/** @type {object|null} */
let purifier = null;

/**
 * Loads what Markdown needs. Until this is done, or if it can't be, Markdown is
 * shown as it was written.
 *
 * @returns {Promise<void>} Fails if they couldn't be loaded
 */
export async function loadMarkdown() {
  const [{ marked: parser }, { default: DOMPurify }] = await Promise.all([loadMarked(), loadDOMPurify()]);
  if (!purifier) {
    const made = DOMPurify(window);
    if (!made.isSupported) {
      throw new Error('DOMPurify can’t clean anything in this browser');
    }
    made.addHook('afterSanitizeAttributes', clean);
    marked = parser;
    purifier = made;
  }
}

/**
 * Turns Markdown into HTML that's safe to show.
 *
 * @param {string} source
 * @returns {string|null} HTML, or null when it can't be made
 */
export function renderMarkdown(source) {
  if (!purifier) {
    return null;
  }
  return purifier.sanitize(marked.parse(source, { gfm: true }), {
    USE_PROFILES: { html: true, mathMl: true },
    FORBID_TAGS: ['style', 'form', 'button', 'textarea', 'select', 'option', 'dialog', 'video', 'audio'],
    FORBID_ATTR: ['style', 'class', 'id', 'name', 'popover', 'tabindex'],
  });
}

/** A text cell's text. */
const Markdown = {
  props: { source: String },
  computed: {
    /** @returns {string|null} */
    html() { return renderMarkdown(this.source); },
  },
};

/* ---------- Results ---------- */

/** A logged value, or one inside another. Objects open to show what's in them. */
const Value = {
  name: 'nb-value',
  inject: ['notebook'],
  // keys are the property names that lead here from what was logged, or null
  // where there aren't any (inside a Map)
  props: { cell: Object, value: Object, path: Array, name: String, isDim: Boolean, keys: Array },
  data: () => ({ isOpen: false, error: null }),
  computed: {
    /**
     * Whether it's inside another value, with a name.
     *
     * @returns {boolean}
     */
    isEntry() { return this.name !== undefined; },
    /** @returns {boolean} */
    canOpen() { return !this.value.isPrimitive; },
    /**
     * What's inside it, once it's open: its own entries, and then its prototype.
     *
     * @returns {Array<{key: string, isDim: Function, keys: Function}>}
     */
    groups() {
      const { value, keys } = this;
      return !value.inside ? [] : [
        { key: 'entries', isDim: entry => !entry[2], keys: entry => (keys && value.inside.areProperties ? [...keys, entry[0]] : null) },
        // A prototype's properties can be used from the object itself
        { key: 'protoEntries', isDim: () => true, keys: () => keys },
      ];
    },
  },
  methods: {
    /**
     * Opens or closes it, asking the frame what's inside the first time.
     *
     * @returns {Promise<void>}
     */
    async toggle() {
      if (!this.canOpen || String(getSelection())) {
        return;
      }
      this.isOpen = !this.isOpen;
      if (this.isOpen && !this.value.inside) {
        const inside = await this.notebook.describe(this.cell, this.path);
        if (inside.error) {
          this.error = inside.error;
        } else {
          this.value.inside = inside;
        }
      }
    },
    /**
     * @param {MouseEvent} event
     * @returns {void}
     */
    menu(event) {
      this.notebook.openValueMenu(event, { cell: this.cell, value: this.value, path: this.path, keys: this.keys });
    },
    /**
     * @param {KeyboardEvent} event
     * @returns {void}
     */
    onKey(event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        this.toggle();
      }
    },
  },
};

/** Everything under a cell. */
const Outputs = {
  inject: ['notebook'],
  props: { cell: Object },
  data: () => ({ toggled: {} }),
  computed: {
    /**
     * The items that aren't in a closed group, with their index.
     *
     * @returns {Array<{item: OutputItem, i: number}>}
     */
    shown() {
      // Groups (console.group) that are closed hide what's in them
      const closed = new Set(this.cell.items.filter(item => item.group && this.isClosed(item)).map(item => item.group));
      return this.cell.items.map((item, i) => ({ item, i })).filter(({ item }) => !item.groups?.some(group => closed.has(group)));
    },
  },
  /** @returns {void} */
  mounted() { this.notebook.layOut(); },
  /** @returns {void} */
  updated() { this.notebook.layOut(); },
  /** @returns {void} */
  beforeUnmount() { this.notebook.layOut(); },
  methods: {
    /**
     * @param {LogItem} item  One that starts a group
     * @returns {boolean}
     */
    isClosed(item) {
      return this.toggled[item.group] ?? item.isCollapsed;
    },
    /**
     * @param {LogItem} item  One that starts a group
     * @returns {void}
     */
    toggleGroup(item) {
      this.toggled[item.group] = !this.isClosed(item);
    },
    /**
     * @param {LogItem} item
     * @returns {string|undefined} The name of its icon, if it has one
     */
    icon(item) {
      return { warn: 'warning', error: 'error', assert: 'error', result: 'result' }[item.key];
    },
    page: savedElementPage,
  },
};

/**
 * Writes the way to a value as code: ["people", "0", "name"] is people[0].name
 *
 * @param {string[]} keys
 * @returns {string}
 */
export function formatKeys(keys) {
  return keys.map((key, i) => (/^\d+$/.test(key) ? `[${key}]` : /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(key) ? `${i ? '.' : ''}${key}` : `[${JSON.stringify(key)}]`)).join('');
}

/**
 * Adds the components to a notebook's app.
 *
 * @param {object} app  From Vue's createApp()
 * @param {object} Vue
 * @returns {void}
 */
export function addParts(app, Vue) {
  Icon.render = icon(Vue);
  Editor.render = editor(Vue);
  Markdown.render = markdown(Vue);
  Value.render = value(Vue);
  Outputs.render = outputs(Vue);
  app.component('nb-icon', Icon);
  app.component('nb-editor', Editor);
  app.component('nb-markdown', Markdown);
  app.component('nb-value', Value);
  app.component('nb-outputs', Outputs);
}
