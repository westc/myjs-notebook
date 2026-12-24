/*! myjs-notebook v1.1.0 | (c) 2026-present Chris West | MIT License | https://github.com/westc/myjs-notebook */
/* This is the version to read. Pages should use myjs-notebook.min.js, which
   does the same and is much smaller. */
(function () {
'use strict';

/* ==================== types.js ==================== */

/* The shapes that the script's JSDoc comments name. There's no code here, and
   nothing imports it. */

/* ---------- What a page uses ---------- */

/**
 * What MyJSNotebook.create() takes. The notebook comes from the first of gist,
 * id, src, markdown and cells that's there; with none of them it's empty.
 *
 * @typedef {object} NotebookOptions
 * @property {string|GistReference} [gist] A Gist's id or address, or an object with the file to open too.
 * @property {*} [id] What to ask storage.open() for.
 * @property {string} [src] The address of a .md or .js file.
 * @property {string} [markdown] The notebook, as Markdown.
 * @property {CellSource[]} [cells] The notebook, as cells.
 * @property {string} [title] Instead of the title it has.
 * @property {NotebookStorage} [storage] How the page opens and saves notebooks.
 * @property {string} [draft] The name to keep unsaved changes under in this browser. Without it they aren't kept.
 * @property {'light'|'dark'|'auto'} [theme] Anything but light and dark follows the browser.
 * @property {number|string} [top] The height in pixels of a header that sticks to the top of the page.
 * @property {string} [homeUrl] Where the arrow beside the title goes. Without it there's no arrow.
 * @property {NotebookAction[]} [actions] The page's own buttons.
 * @property {NotebookMenuItem[]} [menu] The page's own menu items.
 * @property {NotebookNote} [note] A line of text above the notebook.
 * @property {function(MyJSNotebook): void} [onReady] Called every time a notebook has been opened.
 * @property {function(MyJSNotebook): void} [onChange] Called after every change to the title or the cells.
 */

/**
 * How a page opens and saves notebooks.
 *
 * @typedef {object} NotebookStorage
 * @property {string} [label] What the Save button says. "Save" by default.
 * @property {string} [icon] An icon for that button: one of the names in ICONS.
 * @property {function(*): (OpenedNotebook|null|Promise<(OpenedNotebook|null)>)} [open] Gives a notebook, or null if it isn't there.
 * @property {function(MyJSNotebook): (SaveResult|null|Promise<(SaveResult|null)>)} [save] Saves the notebook. Null
 *   means that the person called it off. If it throws, the error's message is shown. Without this there's no Save button.
 */

/**
 * What a page's storage.save() gives after saving.
 *
 * @typedef {object} SaveResult
 * @property {string|number} [version] What this version is called.
 * @property {string} [message] What to say. "Saved" by default.
 * @property {string} [draft] The name to keep it under in this browser from now on.
 */

/**
 * @typedef {object} NotebookAction
 * @property {string} label
 * @property {string} [icon] One of the names in ICONS.
 * @property {function(MyJSNotebook): void} [onClick]
 */

/**
 * @typedef {object} NotebookMenuItem
 * @property {string} label
 * @property {string} [href] Makes it a link.
 * @property {boolean} [isNewTab] Whether the link opens in a new tab.
 * @property {boolean} [isDanger] Whether it's red.
 * @property {function(MyJSNotebook): void} [onClick] When it isn't a link.
 */

/**
 * @typedef {object} NotebookNote
 * @property {string} text
 * @property {string} [href] A link after the text.
 * @property {string} [link] What the link says.
 */

/* ---------- Notebooks ---------- */

/**
 * A cell as it's saved and opened.
 *
 * @typedef {object} CellSource
 * @property {'code'|'text'} type JavaScript or Markdown.
 * @property {string} source
 * @property {string} [id] Lowercase letters and digits, 16 at most. One is made if it isn't there.
 */

/**
 * A notebook that was read from somewhere.
 *
 * @typedef {object} OpenedNotebook
 * @property {string} [title]
 * @property {CellSource[]} [cells]
 * @property {string} [markdown] Instead of cells, from a page's storage.open().
 * @property {string|number|null} [version] What the version it's from is called.
 * @property {Object<string, CellResults>|null} [results] What its cells showed, by cell id.
 * @property {GistInfo} [gist] The Gist it's from.
 * @property {boolean} [isBlank] Whether it's a new, empty one.
 */

/**
 * @typedef {object} GistReference
 * @property {string} id The Gist's id or address.
 * @property {string} [file] The name of the file to open.
 * @property {string} [owner] The GitHub username of whoever has it.
 */

/**
 * @typedef {object} GistInfo
 * @property {string} id
 * @property {string} file The file that's the notebook, or '' if its name isn't known.
 * @property {string} owner Their GitHub username, or '' if it isn't known.
 * @property {string} url Its page on GitHub.
 * @property {boolean} isPublic False if it's secret, or if that isn't known.
 */

/**
 * A notebook that's kept in this browser.
 *
 * @typedef {object} Draft
 * @property {string} title
 * @property {CellSource[]} cells
 * @property {Object<string, CellResults>|null} results What its cells showed, by cell id.
 * @property {string|number|null} version The version it was made from, or was saved as.
 * @property {boolean} isSaved Whether it's also saved somewhere else, and is only here for its results.
 * @property {string} updatedAt When it was kept, in ISO 8601.
 * @property {string} [key] The name it's under. Only when it's read.
 */

/**
 * A cell that's on the screen.
 *
 * @typedef {object} Cell
 * @property {string} id
 * @property {'code'|'text'} type
 * @property {string} source
 * @property {boolean} isWriting Whether a text cell shows its editor.
 * @property {number|null} exec The [number] beside it: the order it ran in.
 * @property {'waiting'|'running'|null} state
 * @property {'ok'|'error'|'stopped'|null} status How its last run went.
 * @property {number} ms How long that took.
 * @property {string|null} ranHash The hash() of the code that ran, to tell whether it changed since.
 * @property {OutputItem[]} items What it shows.
 * @property {number} more How many more there were than are shown.
 * @property {boolean} isLive Whether its values are still in the frame, to look inside.
 * @property {number} keepHeight The least height its results have for now, in pixels, so that the page doesn't jump.
 */

/**
 * What a cell showed, as it's kept.
 *
 * @typedef {object} CellResults
 * @property {number|null} exec
 * @property {'ok'|'error'|'stopped'|null} status
 * @property {number} ms
 * @property {string|null} ran The hash() of the code that ran.
 * @property {number} more
 * @property {OutputItem[]} items
 */

/* ---------- What's under a cell ---------- */

/**
 * One thing under a cell.
 *
 * @typedef {LogItem|ErrorItem|ElementItem|SavedElementItem} OutputItem
 */

/**
 * Something that was logged, or a cell's result.
 *
 * @typedef {object} LogItem
 * @property {'log'} kind
 * @property {string} id Its number in its run, to ask about its values.
 * @property {string} key The console's method, or result, or display.
 * @property {ValueSummary[]} values
 * @property {ValueTable|null} [table] For console.table().
 * @property {string[]} groups The console.group()s that it's in.
 * @property {string|null} [group] The group that it starts.
 * @property {boolean} [isCollapsed] Whether that group starts closed.
 * @property {string|null} [stack] For console.trace().
 * @property {number} [count] How many times in a row it was logged.
 */

/**
 * @typedef {object} ErrorItem
 * @property {'error'} kind
 * @property {string} text
 * @property {number} [count]
 */

/**
 * An element that the frame shows. The page only leaves room for it.
 *
 * @typedef {object} ElementItem
 * @property {'element'} kind
 * @property {string} slot
 */

/**
 * What an element looked like, when the frame that had it is gone.
 *
 * @typedef {object} SavedElementItem
 * @property {'saved-element'} kind
 * @property {string} html With no scripts, or '' if there's no picture of it.
 * @property {number} height In pixels.
 */

/**
 * A piece of a value's preview: its kind, which decides its color, and its
 * text. The kinds are text, key, string, number, null, symbol, regexp,
 * function, node and stack.
 *
 * @typedef {string[]} PreviewPart
 */

/**
 * A value as it's shown.
 *
 * @typedef {object} ValueSummary
 * @property {boolean} isPrimitive Whether there's nothing inside to look at.
 * @property {PreviewPart[]} parts
 * @property {string} [style] CSS, from %c.
 * @property {boolean} [isJoined] Whether it goes right after the one before it, with no space.
 * @property {ValueInside} [inside] Once it's been opened.
 */

/**
 * What's inside a value. An entry is its name, its value, and whether it's
 * enumerable (left out when that means nothing).
 *
 * @typedef {object} ValueInside
 * @property {Array<Array<(string|ValueSummary|boolean)>>} entries
 * @property {Array<Array<(string|ValueSummary)>>} protoEntries Its prototype, if it has one.
 * @property {boolean} areProperties Whether the entries are properties, not the items of a Map or the like.
 * @property {number} more How many more there are.
 */

/**
 * @typedef {object} ValueTable
 * @property {string[]} headers
 * @property {Array<{index: string, cells: Array<(ValueSummary|null)>}>} rows
 * @property {number} more How many more rows there are.
 */

/**
 * Where a value is: the log's id, the value's index in it, and then pairs of
 * 'entries' or 'protoEntries' and an index, for each value that was opened.
 *
 * @typedef {Array<(string|number)>} ValuePath
 */

/* ---------- Between the page and the frame ---------- */

/**
 * What a Runtime calls when something happens. Most get the cell's id first.
 *
 * @typedef {object} RuntimeCallbacks
 * @property {function(string): void} waiting It's in line to run.
 * @property {function(string, number): void} started With its [number].
 * @property {function(string, OutputItem): void} output It showed something.
 * @property {function(string): void} clear What it shows was cleared.
 * @property {function(string, number): void} more How many more things it showed than are kept.
 * @property {function(string, {status: (string|null), ms: (number|undefined)}): void} done A status of null means that it never ran.
 * @property {function(string, number): void} height An element's height changed: its slot, and the height in pixels.
 * @property {function(Object<string, {html: string, height: number}>): void} snapshots Pictures of the elements, before the frame goes away, by slot.
 * @property {function((string|null)): void} restarted With why, or null if they asked for it.
 */

/**
 * A cell that's running or waiting to.
 *
 * @typedef {object} Job
 * @property {string} cell The cell's id.
 * @property {string} source
 * @property {function(string): void} resolve Told how it went: ok, error or stopped.
 * @property {number} [started] When it started, by performance.now().
 * @property {number} [id] The run's number.
 */

/**
 * A place for an element, in pixels from the notebook's top left corner.
 *
 * @typedef {object} Place
 * @property {number} left
 * @property {number} top
 * @property {number} width
 */

/**
 * What the page sends the frame to run a cell.
 *
 * @typedef {object} RunMessage
 * @property {'run'} type
 * @property {number} run The run's number.
 * @property {string} cell The cell's id.
 * @property {number} exec The [number] beside the cell.
 * @property {string} code From compileCell().
 * @property {string[]} names The variables that are set aside (see compile.js).
 * @property {boolean} asScript Whether to load it as a script, so that errors say which cell they're from.
 */


/* ==================== libraries.js ==================== */

/* The libraries, from a CDN. Each is the newest of its major version, so that
   their fixes arrive without building this again. They're modules, so they
   don't add names to the page or replace the ones it uses.

   What each is for, and what happens without it:
     Vue               the notebook itself: nothing can be shown
     marked, DOMPurify Markdown, and making it safe: its text is shown as it was written
     Acorn             reading cells' code: they can't run. Loaded when they're about to.
     Ace (in ace.js)   the editor: a plain text box */
/** @type {string} */
const CDN = 'https://cdn.jsdelivr.net/npm/';

/**
 * Makes a function that loads a library the first time it's called, and gives the
 * same one from then on. If it fails, the next call tries again.
 *
 * @param {string} path  The library's path on the CDN, with its major version
 * @returns {function(): Promise<object>} Gives the library's module
 */
const library = path => {
  let loading = null;
  return () => {
    loading ??= import(CDN + path).catch(error => {
      loading = null; // it may work the next time
      throw error;
    });
    return loading;
  };
};

/** @type {function(): Promise<object>} */
const loadVue = library('vue@3/dist/vue.runtime.esm-browser.prod.js');
/** @type {function(): Promise<object>} */
const loadAcorn = library('acorn@8/dist/acorn.min.mjs');
/** @type {function(): Promise<object>} */
const loadMarked = library('marked@18/lib/marked.esm.js');
/** @type {function(): Promise<object>} */
const loadDOMPurify = library('dompurify@3/dist/purify.es.min.mjs');

/* ==================== compile.js ==================== */

/* Turns a cell's code into code the runner can run (see runner.js).

   Each cell becomes the body of an async function, so it can use await. What
   it declares at its top level is assigned instead of declared, so that other
   cells can use it, and so that running the cell again doesn't complain that
   it's already declared:

     const total = add(1, 2);          add = function add(a, b) { … };
     function add(a, b) { … }    →     (total = add(1, 2));
     total * 2                         return { value: (total * 2) };

   Variables whose names mean something to the browser already (name, status,
   top, location…) can't be set that way: `const location = 'Paris'` would
   leave the page. Those go in an object that the code runs inside of, using
   `with`. Only cells that need it do that, as it makes code slower. */

/**
 * Acorn's parse(), once it's here.
 *
 * @type {(function(string, object): object|null)}
 */
let parse = null;

/**
 * What reads the code: Acorn's parse(). Nothing else here works before it's there.
 *
 * @param {function(string, object): object} parser
 * @returns {void}
 */
function useParser(parser) {
  parse = parser;
}

/**
 * Loads Acorn, if it isn't here yet.
 *
 * @returns {Promise<void>} Fails if it couldn't be loaded
 */
async function loadParser() {
  if (!parse) {
    useParser((await loadAcorn()).parse);
  }
}

/**
 * Where packages that are imported by name come from.
 *
 * @type {string}
 */
const PACKAGES_URL = 'https://esm.sh/';

/**
 * Whether an import is a package's name, not an address or a path.
 *
 * @param {string} specifier
 * @returns {boolean}
 */
const isPackageName = specifier => !/^(\.{0,2}\/|#|[a-z][a-z\d+.-]*:)/i.test(specifier);
/**
 * The address to import something from.
 *
 * @param {string} specifier  As it's written in the code
 * @returns {string}
 */
const importUrl = specifier => (isPackageName(specifier) ? PACKAGES_URL + specifier : specifier);

/** A syntax error in a cell, with where it is. */
class CellSyntaxError extends Error {
  /**
   * @param {string} message
   * @param {number} line  From 1
   * @param {number} column  From 1
   */
  constructor(message, line, column) {
    super(message);
    this.line = line;
    this.column = column;
  }
}

/**
 * Where an index in the source is, counting lines and columns from 1.
 *
 * @param {string} source
 * @param {number} index
 * @returns {{line: number, column: number}}
 */
function positionAt(source, index) {
  const before = source.slice(0, index).split('\n');
  return { line: before.length, column: before[before.length - 1].length + 1 };
}

/**
 * Visits a node of the syntax tree and everything in it, from the outside in.
 *
 * @param {object|object[]} node
 * @param {function(object): void} visit
 * @returns {void}
 */
function walk(node, visit) {
  if (Array.isArray(node)) {
    node.forEach(child => walk(child, visit));
  } else if (node && typeof node.type === 'string') {
    visit(node);
    for (const key of Object.keys(node)) {
      if (node[key] && typeof node[key] === 'object') {
        walk(node[key], visit);
      }
    }
  }
}

/**
 * The names a declaration's pattern declares: `{ a, b: [c] }` has a and c.
 *
 * @param {object|null} pattern  From the syntax tree
 * @returns {string[]}
 */
function namesIn(pattern) {
  switch (pattern?.type) {
    case 'Identifier': return [pattern.name];
    case 'ObjectPattern': return pattern.properties.flatMap(property => namesIn(property.type === 'RestElement' ? property.argument : property.value));
    case 'ArrayPattern': return pattern.elements.flatMap(namesIn);
    case 'AssignmentPattern': return namesIn(pattern.left);
    case 'RestElement': return namesIn(pattern.argument);
    default: return [];
  }
}

/** How Acorn reads a cell: as a script, but with await and import anywhere. */
const PARSE_OPTIONS = {
  ecmaVersion: 'latest',
  sourceType: 'script',
  allowAwaitOutsideFunction: true,
  allowImportExportEverywhere: true,
  allowHashBang: true,
};

/**
 * Reads a cell's code.
 *
 * @param {string} source
 * @returns {{object: true}|{body: object[]}} Its statements, or that all of it is one object, like `{ a: 1 }`
 * @throws {CellSyntaxError}
 */
function parseCell(source) {
  // `{ a: 1, b: 2 }` on its own is an object, as it is in the browser's console
  if (/^\s*\{/.test(source)) {
    try {
      const expression = parse(`(${source.replace(/;\s*$/, '')}\n)`, PARSE_OPTIONS).body;
      if (expression.length === 1 && expression[0].expression?.type === 'ObjectExpression') {
        return { object: true };
      }
    } catch {
      // It's a block then
    }
  }
  try {
    return { body: parse(source, PARSE_OPTIONS).body };
  } catch (error) {
    if (!error.loc) {
      throw error;
    }
    throw new CellSyntaxError(error.message.replace(/ \(\d+:\d+\)$/, ''), error.loc.line, error.loc.column + 1);
  }
}

/**
 * The syntax error in a cell, if there is one, for its editor to mark.
 *
 * @param {string} source
 * @returns {CellSyntaxError|null} Also null while Acorn isn't here
 */
function findSyntaxError(source) {
  if (!parse) {
    return null;
  }
  try {
    parseCell(source);
    return null;
  } catch (error) {
    return error instanceof CellSyntaxError ? error : null;
  }
}

/**
 * Turns a cell's code into code the runner can run.
 *
 * @param {string} source
 * @param {object} options
 * @param {Set<string>} options.browserNames  The names the browser uses in the runner's window
 * @param {Set<string>} options.setAside  Which of those the notebook has used for variables (this adds to it)
 * @param {Set<string>} options.replaced  Which of our own names (console, display) the notebook has used (this adds to it)
 * @param {boolean} options.guardLoops  Whether to add a check to every loop, so an endless one can be stopped
 * @returns {{code: string, names: string[], toSource: function(number, number): {line: number, column: number}}}
 *   names are the variables it declares, and toSource() turns a place in the code into one in the source
 * @throws {CellSyntaxError}
 */
function compileCell(source, { browserNames, setAside, replaced, guardLoops }) {
  const parsed = parseCell(source);
  // The code is put together from pieces of the source and pieces of our own.
  // `copies` has where each piece of the source ended up, so that the lines in
  // errors can be turned back into the source's.
  let code = '';
  const copies = [];
  /**
   * @param {string} text
   * @returns {void}
   */
  const add = text => { code += text; };
  // Changes inside the pieces that are copied: { start, end, text }
  const changes = [];
  /**
   * Adds a piece of the source to the code, with the changes that are inside it.
   *
   * @param {number} start
   * @param {number} end
   * @returns {void}
   */
  const copy = (start, end) => {
    let at = start;
    /**
     * Copies the source as it is, up to an index.
     *
     * @param {number} until
     * @returns {void}
     */
    const plain = until => {
      if (until > at) {
        copies.push({ code: code.length, source: at, length: until - at });
        code += source.slice(at, until);
        at = until;
      }
    };
    for (const change of changes) {
      if (change.start >= start && change.end <= end) {
        plain(change.start);
        code += change.text;
        at = change.end;
      }
    }
    plain(end);
  };

  const names = [];
  if (parsed.object) {
    add('return { value: (');
    copy(0, source.replace(/;\s*$/, '').length);
    add('\n) };');
  } else {
    const { body } = parsed;
    walk(body, node => {
      if (node.type === 'ImportExpression' && typeof node.source.value === 'string' && isPackageName(node.source.value)) {
        changes.push({ start: node.source.start, end: node.source.end, text: JSON.stringify(importUrl(node.source.value)) });
      }
      if (guardLoops && /^(For|ForIn|ForOf|While|DoWhile)Statement$/.test(node.type)) {
        const { body: loop } = node;
        if (loop.type === 'BlockStatement') {
          changes.push({ start: loop.start + 1, end: loop.start + 1, text: '$notebookLoop();' });
        } else {
          changes.push({ start: loop.start, end: loop.start, text: '{$notebookLoop();' });
          changes.push({ start: loop.end, end: loop.end, text: '}' });
        }
      }
    });
    // (Inserted text at the same place keeps its order: an inner loop's } comes before an outer one's)
    changes.forEach((change, i) => { change.order = change.text === '}' ? -i : i; });
    changes.sort((a, b) => a.start - b.start || a.order - b.order);

    // `export` means nothing here, so what it exports is just declared
    const statements = body.flatMap(node => {
      if (node.type === 'ExportNamedDeclaration') {
        return node.declaration ? [node.declaration] : [];
      }
      if (node.type === 'ExportDefaultDeclaration') {
        const { declaration } = node;
        return /^(Function|Class)Declaration$/.test(declaration.type) && declaration.id
          ? [declaration]
          : [{ type: 'ExpressionStatement', expression: declaration }];
      }
      return node.type === 'ExportAllDeclaration' || node.type === 'EmptyStatement' ? [] : [node];
    });

    // Imports and functions come first, as they do in JavaScript
    for (const node of statements.filter(({ type }) => type === 'ImportDeclaration')) {
      const url = JSON.stringify(importUrl(node.source.value));
      const parts = [];
      const rest = [];
      for (const { type, local, imported } of node.specifiers) {
        names.push(local.name);
        if (type === 'ImportNamespaceSpecifier') {
          rest.push(`(${local.name} = $module);`);
        } else {
          const key = type === 'ImportDefaultSpecifier' ? 'default' : imported.name ?? imported.value;
          parts.push(`(${local.name} = $pick($module, ${JSON.stringify(key)}, ${JSON.stringify(node.source.value)}));`);
        }
      }
      add(`{ const $module = await import(${url}); ${parts.join(' ')} ${rest.join(' ')} }\n`);
    }
    for (const node of statements.filter(({ type }) => type === 'FunctionDeclaration')) {
      names.push(node.id.name);
      add(`${node.id.name} = `);
      copy(node.start, node.end);
      add(';\n');
    }
    const others = statements.filter(({ type }) => type !== 'ImportDeclaration' && type !== 'FunctionDeclaration');
    others.forEach((node, i) => {
      if (node.type === 'ClassDeclaration') {
        names.push(node.id.name);
        add(`${node.id.name} = `);
        copy(node.start, node.end);
        add(';\n');
      } else if (node.type === 'VariableDeclaration' && /^(var|let|const)$/.test(node.kind)) {
        node.declarations.forEach(({ id, init, start, end }, d) => {
          names.push(...namesIn(id));
          add(d ? ', ' : ';(');
          if (init) {
            copy(start, end);
          } else {
            // `var x;` leaves an x that's already there alone
            add(node.kind === 'var' ? `${id.name} = typeof ${id.name} === 'undefined' ? undefined : ${id.name}` : `${id.name} = undefined`);
          }
        });
        add(');\n');
      } else if (node.type === 'ExpressionStatement' && i === others.length - 1 && node.directive !== 'use strict') {
        // The last thing in a cell is its result
        add('return { value: (');
        copy(node.expression.start, node.expression.end);
        add('\n) };\n');
      } else if (node.directive !== 'use strict') {
        copy(node.start, node.end);
        add('\n');
      }
    });
  }

  names.forEach(name => browserNames.has(name) && setAside.add(name));
  // A notebook's own `display` or `console` replaces ours, in every cell from then on
  names.forEach(name => /^(console|display)$/.test(name) && replaced.add(name));
  const parameters = ['$pick', '$notebookLoop', ...['console', 'display'].map(name => (replaced.has(name) ? `$${name}` : name))].join(', ');
  const inside = setAside.size > 0;
  const head = inside
    ? `(function ($names) { with ($names) { return async function (${parameters}) {\n`
    : `(async function (${parameters}) {\n`;
  const tail = inside ? '\n}; } })' : '\n})';

  return {
    code: head + code + tail,
    names: [...new Set(names)],
    /**
     * Turns a place in the code into the place in the source that it's from.
     *
     * @param {number} line  From 1
     * @param {number} column  From 1
     * @returns {{line: number, column: number}}
     */
    toSource(line, column) {
      // From a line and column in the code to an index in it, then to the source's
      const lines = (head + code).split('\n');
      const index = lines.slice(0, line - 1).reduce((sum, text) => sum + text.length + 1, 0) + column - 1 - head.length;
      let best = copies[0];
      for (const piece of copies) {
        if (piece.code <= index) {
          best = piece;
        }
      }
      return positionAt(source, best ? best.source + Math.max(0, Math.min(index - best.code, best.length)) : 0);
    },
  };
}

/* ==================== runtime.js ==================== */

/* The page's side of running cells: makes the sandboxed frame that runs them
   (see runner.js), queues them, and keeps the frame's elements in place.

   The frame's code is written by whoever wrote the notebook, so nothing it
   sends is trusted: only known things are kept, as text.

   The frame lies over the whole notebook, but only the parts of it where cells
   show elements can be seen and clicked (its clip-path). That way one frame
   has all the variables, and elements still scroll with their cells. */

const SLOT_HEIGHT_MAX = 4000;
const LEFT = 'The code left its page, so everything was restarted. Run the cells again to get their variables back.';
const STOP_MS = 800; // to answer "stop", before the frame is thrown away

// On computers, Chrome (and Edge…) runs sandboxed frames in a process of their
// own, so an endless loop in one doesn't freeze the page. Elsewhere, and on
// phones, where that isn't certain, loops are checked (see compile.js).
const hasOwnProcess = /Chrome\//.test(navigator.userAgent) && !/Android|Mobile/.test(navigator.userAgent);

/* What code sees of the notebook's look: enough for charts to fit in, in light and dark. */
const FRAME_STYLES = `
:root { color-scheme: dark; --text: #e8eaf0; --muted: #9aa1b2; --border: #3a4152; --background: #171a23; --accent: #f7df1e; }
:root[data-theme=light] { color-scheme: light; --text: #171a21; --muted: #596071; --border: #c3c9d4; --background: #ffffff; --accent: #7a5f00; }
html, body { margin: 0; height: 100%; background: transparent; overflow: hidden; }
body { color: var(--text); font: 15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
a { color: var(--accent); }
.notebook-slot { position: absolute; display: flow-root; max-height: ${SLOT_HEIGHT_MAX}px; overflow: auto; }
.notebook-slot > canvas, .notebook-slot > svg, .notebook-slot > img { display: block; max-width: 100%; }
.notebook-slot > canvas, .notebook-slot > img { height: auto; }
`;

/**
 * A saved element's page: the frame's look, but with nothing that can run.
 *
 * @param {string} html
 * @param {'light'|'dark'} theme
 * @returns {string} For an iframe's srcdoc
 */
function savedElementPage(html, theme) {
  return `<!DOCTYPE html><html data-theme="${theme === 'light' ? 'light' : 'dark'}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; style-src 'unsafe-inline' https:; font-src https: data:"><base target="_blank"><style>${FRAME_STYLES}.notebook-slot { position: static; max-height: none; }</style></head><body><div class="notebook-slot">${html}</div></body></html>`;
}

/** Runs a notebook's cells, one at a time, in a frame that it makes when it's needed. */
class Runtime {
  /**
   * @param {object} options
   * @param {HTMLElement} options.host  What the frame lies over: the cells
   * @param {string} options.runnerCode  runner.js, as text
   * @param {'light'|'dark'} options.theme
   * @param {RuntimeCallbacks} options.on
   */
  constructor({ host, runnerCode, theme, on }) {
    this.host = host;
    this.on = on;
    this.theme = theme;
    this.runnerCode = runnerCode;
    this.queue = [];
    this.running = null;
    this.count = 0; // the [number] of the last cell that ran
    this.requests = new Map();
    this.requestCount = 0;
    this.heights = {};
    this.onMessage = event => this.receive(event);
    addEventListener('message', this.onMessage);
    this.sizes = new ResizeObserver(() => this.layOut());
    this.sizes.observe(host);
    this.onScroll = () => this.isAwake() || this.layOut();
    // (Captured, since the page may scroll it inside something else)
    addEventListener('scroll', this.onScroll, { passive: true, capture: true });
    this.reset();
  }

  /**
   * Removes the frame and stops listening.
   *
   * @returns {void}
   */
  destroy() {
    removeEventListener('message', this.onMessage);
    removeEventListener('scroll', this.onScroll, { capture: true });
    this.sizes.disconnect();
    this.frame?.remove();
    this.frame = null;
    cancelAnimationFrame(this.layoutFrame);
  }

  /**
   * Forgets the frame and everything about what's in it.
   *
   * @returns {void}
   */
  reset() {
    this.frame?.remove();
    this.frame = null;
    this.ready = null;
    this.places = '';
    this.setAside = new Set();
    this.replaced = new Set();
    this.toSource = new Map();
    this.runs = new Map(); // cell id → the run whose messages count
    this.requests.forEach(resolve => resolve({ error: 'Run the cell again to look inside.' }));
    this.requests.clear();
  }

  /* ---------- The frame ---------- */

  /**
   * Makes the frame the first time that something runs.
   *
   * @returns {Promise<void>} Once it can run code
   */
  start() {
    this.ready ??= new Promise(resolve => {
      const frame = document.createElement('iframe');
      frame.className = 'nb-frame';
      frame.title = 'What the cells show';
      // No allow-same-origin: it can't see the site, or anything else, as the person who's logged in
      frame.setAttribute('sandbox', 'allow-scripts allow-modals allow-downloads allow-forms allow-popups allow-popups-to-escape-sandbox');
      frame.setAttribute('allow', 'fullscreen; autoplay; clipboard-write');
      frame.style.clipPath = 'inset(100%)';
      // It's made from text, not from an address, so that no other page can open it and send it code
      frame.srcdoc = `<!DOCTYPE html><html lang="en" data-theme="${this.theme}"><head><meta charset="utf-8"><base target="_blank"><style data-notebook>${FRAME_STYLES}</style></head><body><script>${this.runnerCode.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
      this.onReady = resolve;
      // It loads once. If it does again, the code went to another address.
      let loads = 0;
      frame.addEventListener('load', () => {
        if (++loads > 1 && this.frame === frame) {
          this.restart(LEFT);
        }
      });
      this.frame = frame;
      this.host.append(frame);
      this.layOut();
    });
    return this.ready;
  }

  /**
   * @param {'light'|'dark'} theme
   * @returns {void}
   */
  setTheme(theme) {
    this.theme = theme;
    this.send({ type: 'theme', theme });
  }

  /**
   * Sends the frame a message, if there's a frame.
   *
   * @param {{type: string}} message
   * @returns {void}
   */
  send(message) {
    this.frame?.contentWindow?.postMessage(message, '*');
  }

  /**
   * Throws the frame away, with every variable. What cells showed stays, as a picture of it.
   *
   * @param {string|null} [reason]  Why, to tell the person. Null when they asked for it.
   * @returns {Promise<void>}
   */
  async restart(reason = null) {
    const { running } = this;
    const waiting = this.queue.splice(0);
    if (this.frame && !running) {
      this.on.snapshots(await this.snapshots());
    }
    this.running = null;
    this.reset();
    if (running) {
      this.on.done(running.cell, { status: 'stopped', ms: performance.now() - running.started });
      running.resolve('stopped');
    }
    waiting.forEach(({ cell, resolve }) => {
      this.on.done(cell, { status: null });
      resolve('stopped');
    });
    this.on.restarted(reason);
  }

  /* ---------- Running ---------- */

  /**
   * Runs a cell when the ones before it are done.
   *
   * @param {string} cell  Its id
   * @param {string} source
   * @returns {Promise<'ok'|'error'|'stopped'|'waiting'>} How it went, or waiting if it was in line already
   */
  run(cell, source) {
    if (this.running?.cell === cell || this.queue.some(waiting => waiting.cell === cell)) {
      return Promise.resolve('waiting');
    }
    return new Promise(resolve => {
      this.queue.push({ cell, source, resolve });
      this.on.waiting(cell);
      this.next();
    });
  }

  /**
   * Runs the next cell in line, if nothing is running.
   *
   * @returns {Promise<void>}
   */
  async next() {
    if (this.running || !this.queue.length) {
      return;
    }
    const job = this.queue.shift();
    this.running = job;
    job.started = performance.now();
    /**
     * Ends the run before it got to the frame.
     *
     * @param {string} text  What to show under the cell
     * @returns {void}
     */
    const fail = text => {
      this.on.output(job.cell, { kind: 'error', text });
      this.finish(job, 'error', 0);
    };
    const [, parser] = await Promise.allSettled([this.start(), loadParser()]);
    if (this.running !== job) {
      return; // restarted meanwhile
    }
    const exec = ++this.count;
    this.on.started(job.cell, exec);
    job.id = exec;
    if (parser.status === 'rejected') {
      fail('What runs the code couldn’t be loaded. Check your connection and run it again.');
      return;
    }
    let compiled;
    try {
      compiled = compileCell(job.source, { browserNames: this.browserNames, setAside: this.setAside, replaced: this.replaced, guardLoops: !hasOwnProcess });
    } catch (error) {
      this.send({ type: 'remove', cell: job.cell });
      fail(error instanceof CellSyntaxError ? describeSyntaxError(error, job.source) : String(error));
      return;
    }
    this.toSource.set(exec, compiled.toSource);
    this.runs.set(job.cell, exec);
    this.send({ type: 'run', run: exec, cell: job.cell, exec, code: compiled.code, names: [...this.setAside], asScript: !hasOwnProcess });
  }

  /**
   * Ends a run, and starts the next one.
   *
   * @param {Job} job
   * @param {'ok'|'error'|'stopped'} status
   * @param {number} ms
   * @returns {void}
   */
  finish(job, status, ms) {
    this.running = null;
    this.on.done(job.cell, { status, ms });
    job.resolve(status);
    // An error stops the cells that were waiting, as they may need what this one didn't do
    if (status !== 'ok') {
      this.queue.splice(0).forEach(({ cell, resolve }) => {
        this.on.done(cell, { status: null });
        resolve('stopped');
      });
    }
    this.next();
  }

  /**
   * Stops the cell that's running and forgets those in line. If the code doesn't
   * let itself be stopped, the frame is thrown away.
   *
   * @returns {void}
   */
  stop() {
    const { running } = this;
    this.queue.splice(0).forEach(({ cell, resolve }) => {
      this.on.done(cell, { status: null });
      resolve('stopped');
    });
    if (running) {
      this.send({ type: 'stop', cell: running.cell });
      setTimeout(() => {
        if (this.running === running) {
          this.restart('The code didn’t let itself be stopped, so everything was restarted. Run the cells again to get their variables back.');
        }
      }, STOP_MS);
    }
  }

  /**
   * A cell was deleted, or its results were cleared.
   *
   * @param {string} cell  Its id
   * @returns {void}
   */
  remove(cell) {
    this.runs.delete(cell);
    this.send({ type: 'remove', cell });
  }

  /* ---------- Messages from the frame ---------- */

  /**
   * Takes a message, if it's from this notebook's frame.
   *
   * @param {MessageEvent} event
   * @returns {void}
   */
  receive(event) {
    if (!this.frame || event.source !== this.frame.contentWindow) {
      return;
    }
    const message = Object(event.data);
    switch (message.type) {
      case 'ready':
        if (this.onReady) {
          this.browserNames = new Set(Array.from(message.names ?? [], String));
          this.onReady();
          this.onReady = null;
        } else {
          this.restart(LEFT);
        }
        return;
      case 'sizes':
        for (const [slot, height] of Object.entries(Object(message.heights))) {
          if (/^s\d+$/.test(slot) && Number.isFinite(height)) {
            this.heights[slot] = Math.min(Math.max(0, height), SLOT_HEIGHT_MAX);
            this.on.height(slot, this.heights[slot]);
          }
        }
        return;
      case 'answer':
        this.requests.get(message.request)?.(message);
        this.requests.delete(message.request);
        return;
    }
    // The rest is about a cell's run, and only counts for its last one
    const { cell, run } = message;
    if (typeof cell !== 'string' || this.runs.get(cell) !== run) {
      return;
    }
    if (message.type === 'output') {
      const item = cleanItem(message.item, text => this.toSourceLines(text));
      if (item) {
        this.on.output(cell, item);
      }
    } else if (message.type === 'clear') {
      this.on.clear(cell);
    } else if (message.type === 'more') {
      this.on.more(cell, Math.max(0, Math.floor(Number(message.count)) || 0));
    } else if (message.type === 'done' && this.running?.id === run) {
      this.finish(this.running, /^(ok|error|stopped)$/.test(message.status) ? message.status : 'error', Number(message.ms) || 0);
    }
  }

  /**
   * "cell-3.js:7:18" in a stack is "[3] line 2": where it is in the cell.
   *
   * @param {string} text
   * @returns {string}
   */
  toSourceLines(text) {
    return text
      .replace(/^(\s*at )(?:async )?(?:(?:Object|Window)\.<anonymous>|<anonymous>|eval|Window\.eval) \((.*cell-\d+\.js:\d+:\d+)\)$/gm, '$1$2')
      .replace(/^(\S*)@(.*cell-\d+\.js:\d+:\d+)$/gm, (_, name, at) => `    at ${name && !/^(anonymous|eval code)$/.test(name) ? `${name} (${at})` : at}`)
      .replace(/(?:[\w:/.-]*\/)?cell-(\d+)\.js:(\d+):(\d+)/g, (_, exec, line, column) => {
        const at = this.toSource.get(Number(exec))?.(Number(line), Number(column));
        return at ? `[${exec}] line ${at.line}` : `[${exec}]`;
      });
  }

  /**
   * Asks the frame for something.
   *
   * @param {'describe'|'json'|'store'|'snapshots'} type
   * @param {object} [details]  What to send with it
   * @param {number} [ms]  How long to wait for the answer
   * @returns {Promise<object>} The answer. It has an error if it couldn't be done.
   */
  request(type, details = {}, ms = 5000) {
    if (!this.frame || this.onReady) {
      return Promise.resolve({ error: 'Run the cell again to look inside.' });
    }
    return new Promise(resolve => {
      const request = ++this.requestCount;
      this.requests.set(request, resolve);
      this.send({ type, request, ...details });
      setTimeout(() => {
        if (this.requests.delete(request)) {
          resolve({ error: 'The code is busy. Try again when it’s done.' });
        }
      }, ms);
    });
  }

  /**
   * Asks what's inside a value.
   *
   * @param {string} cell  Its cell's id
   * @param {ValuePath} path
   * @returns {Promise<ValueInside|{error: string}>}
   */
  async describe(cell, path) {
    const { description, error } = await this.request('describe', { cell, path: toPlain(path) });
    return error || !description ? { error: String(error ?? 'gone') } : cleanInside(description);
  }

  /**
   * What each element looks like now.
   *
   * @returns {Promise<Object<string, {html: string, height: number}>>} By slot
   */
  async snapshots() {
    const { snapshots } = await this.request('snapshots', {}, 1500);
    const result = {};
    for (const [slot, html] of Array.isArray(snapshots) ? snapshots : []) {
      if (/^s\d+$/.test(slot) && typeof html === 'string') {
        result[slot] = { html, height: this.heights[slot] ?? 0 };
      }
    }
    return result;
  }

  /* ---------- Keeping elements in place ---------- */

  /**
   * Whether the pixel that keeps the frame awake (see layOut()) is on screen.
   *
   * @returns {boolean}
   */
  isAwake() {
    const y = this.host.getBoundingClientRect().top + this.awakeAt;
    return y > 0 && y < innerHeight;
  }

  /**
   * Tells the frame where its elements go, once the page has settled.
   *
   * @returns {void}
   */
  layOut() {
    this.layoutFrame ??= requestAnimationFrame(() => {
      this.layoutFrame = null;
      if (!this.frame) {
        return;
      }
      const host = this.host.getBoundingClientRect();
      const places = {};
      const holes = [];
      for (const element of this.host.querySelectorAll('[data-slot]')) {
        const box = element.getBoundingClientRect();
        if (!box.width) {
          continue; // folded away
        }
        const place = { left: box.left - host.left, top: box.top - host.top, width: box.width };
        places[element.dataset.slot] = place;
        holes.push(`M${place.left} ${place.top}h${box.width}v${box.height}h${-box.width}z`);
      }
      // Where the next one is likely to go, so that code can measure how wide it is
      const area = this.host.querySelector('[data-output-area]')?.getBoundingClientRect() ?? host;
      places.next = { left: area.left - host.left, top: 0, width: area.width };
      // Browsers put a frame to sleep when none of it can be seen, and the code
      // would stop at its next animation frame. So one pixel always can be.
      this.awakeAt = Math.round(Math.min(Math.max(0, innerHeight / 2 - host.top), host.height - 1));
      holes.push(`M0 ${this.awakeAt}h1v1h-1z`);
      const now = JSON.stringify(places);
      const clip = `path("${holes.join('')}")`;
      if (this.frame.style.clipPath !== clip) {
        this.frame.style.clipPath = clip;
      }
      if (now !== this.places) {
        this.places = now;
        this.send({ type: 'places', places });
      }
    });
  }
}

/**
 * A copy that can be sent to the frame, without Vue's wrapping.
 *
 * @template T
 * @param {T} value
 * @returns {T}
 */
const toPlain = value => JSON.parse(JSON.stringify(value));

/**
 * A syntax error in words, with its line and an arrow at where it is.
 *
 * @param {CellSyntaxError} error
 * @param {string} source
 * @returns {string}
 */
function describeSyntaxError(error, source) {
  const line = source.split('\n')[error.line - 1] ?? '';
  const short = line.length > 120 ? null : `\n    ${line.replace(/\t/g, ' ')}\n    ${' '.repeat(error.column - 1)}^`;
  return `SyntaxError: ${error.message} (line ${error.line})${short ?? ''}`;
}

/* ---------- Keeping only what's expected ---------- */

/**
 * @param {*} value
 * @returns {Array} The value if it's an array, or else an empty one
 */
const array = value => (Array.isArray(value) ? value : []);
/**
 * @param {*} value
 * @returns {string}
 */
const text$1 = value => String(value ?? '');

/**
 * @param {*} value  Whatever the frame sent
 * @param {function(string): string} [fixText]  For stacks (see Runtime.toSourceLines())
 * @returns {ValueSummary}
 */
function cleanValue(value, fixText = same) {
  value = Object(value);
  return {
    isPrimitive: !!value.isPrimitive,
    parts: array(value.parts).map(part => {
      const kind = /^[a-z]+$/.test(Object(part)[0]) ? part[0] : 'text';
      return [kind, kind === 'stack' ? fixText(text$1(part[1])) : text$1(Object(part)[1])];
    }),
  };
}

/**
 * @param {*} description  Whatever the frame sent
 * @returns {ValueInside}
 */
function cleanInside(description) {
  /**
   * @param {'entries'|'protoEntries'} key
   * @returns {Array}
   */
  const entries = key => array(description[key]).map(entry => [text$1(Object(entry)[0]), cleanValue(Object(entry)[1]), Object(entry)[2] !== false]);
  return { entries: entries('entries'), protoEntries: entries('protoEntries'), areProperties: !!description.areProperties, more: Math.floor(Number(description.more)) || 0 };
}

/**
 * @param {string} value
 * @returns {string} The same
 */
const same = value => value;

/**
 * An output as the page shows it, from the frame or from a saved notebook.
 *
 * @param {*} item  Whatever was sent or saved
 * @param {function(string): string} [fixText]  For errors and stacks (see Runtime.toSourceLines())
 * @returns {OutputItem|null} Null if it isn't one
 */
function cleanItem(item, fixText = same) {
  item = Object(item);
  if (item.kind === 'error') {
    return { kind: 'error', text: fixText(text$1(item.text)), count: 1 };
  }
  if (item.kind === 'element') {
    return typeof item.slot === 'string' && /^s\d+$/.test(item.slot) ? { kind: 'element', slot: item.slot } : null;
  }
  if (item.kind === 'saved-element') {
    return { kind: 'saved-element', html: text$1(item.html), height: Math.min(SLOT_HEIGHT_MAX, Math.max(0, Number(item.height) || 0)) };
  }
  if (item.kind !== 'log') {
    return null;
  }
  const { table } = item;
  return {
    kind: 'log',
    id: text$1(item.id),
    key: /^[a-zA-Z]+$/.test(item.key) ? item.key : 'log',
    values: array(item.values).map(value => ({ ...cleanValue(value, fixText), style: cleanStyle(value?.style), isJoined: !!value?.isJoined })),
    table: table ? {
      headers: array(table.headers).map(text$1),
      rows: array(table.rows).map(row => ({ index: text$1(row?.index), cells: array(row?.cells).map(cell => cell && cleanValue(cell)) })),
      more: Math.floor(Number(table.more)) || 0,
    } : null,
    groups: array(item.groups).map(text$1),
    group: item.group == null ? null : text$1(item.group),
    isCollapsed: !!item.isCollapsed,
    stack: item.stack ? fixText(text$1(item.stack)) : null,
    count: Math.max(1, Math.floor(Number(item.count)) || 1),
  };
}

/**
 * Only the CSS that the browser's console allows with %c, and nothing that loads an address.
 *
 * @param {*} style
 * @returns {string}
 */
function cleanStyle(style) {
  if (typeof style !== 'string' || !style.trim()) {
    return '';
  }
  const element = document.createElement('span');
  element.style.cssText = style;
  const allowed = /^(background|border|box-shadow|color|cursor|display|font|letter-spacing|line-height|margin|outline|padding|text|white-space|word)(-|$)/;
  return Array.from(element.style)
    .filter(name => allowed.test(name))
    .map(name => [name, element.style.getPropertyValue(name)])
    .filter(([, value]) => !/\b(url|image|image-set|cross-fade|element)\s*\(/i.test(value))
    .map(([name, value]) => `${name}: ${value}`)
    .join('; ');
}

/**
 * Whether a log is the same as the one before it, so that it's shown once with a count.
 *
 * @param {OutputItem} item
 * @param {OutputItem|undefined} last
 * @returns {boolean}
 */
function isRepeat(item, last) {
  if (!last || item.kind !== last.kind) {
    return false;
  }
  if (item.kind === 'error') {
    return item.text === last.text;
  }
  /**
   * Whether it's a log simple enough to count instead of repeating.
   *
   * @param {LogItem} item
   * @returns {boolean}
   */
  const comparable = ({ kind, key, table, group, stack, values }) => kind === 'log' && key !== 'result' && !table && !group && !stack && values.every(value => value.isPrimitive);
  return comparable(item) && comparable(last) && JSON.stringify([item.key, item.groups, item.values]) === JSON.stringify([last.key, last.groups, last.values]);
}

/* ==================== ace.js ==================== */

/* Ace, the code editor, from a CDN. If the page already has it, that one is used. */

/**
 * Where Ace is, and where it gets its modes and themes from.
 *
 * @type {string}
 */
const ACE_URL = `${CDN}ace-builds@1/src-min-noconflict/`;

/** @type {Promise<object|null>|null} */
let loading = null;

/**
 * Loads Ace, once for the whole page.
 *
 * @returns {Promise<object|null>} ace, or null if it couldn't be loaded
 */
function loadAce() {
  loading ??= new Promise(resolve => {
    if (window.ace?.edit) {
      resolve(window.ace);
      return;
    }
    const script = document.createElement('script');
    script.src = `${ACE_URL}ace.js`;
    script.onload = () => {
      window.ace?.config.set('basePath', ACE_URL);
      resolve(window.ace ?? null);
    };
    script.onerror = () => resolve(null);
    document.head.append(script);
  });
  return loading;
}

/* ==================== icon.html ==================== */

/* Made by Vue's compiler from this template:

<svg class="nb-icon" viewBox="0 0 16 16" aria-hidden="true" v-html="svg"></svg>
*/
var icon = Vue => {
const { openBlock: _openBlock, createElementBlock: _createElementBlock } = Vue;

const _hoisted_1 = ["innerHTML"];

return function render(_ctx, _cache) {
  return (_openBlock(), _createElementBlock("svg", {
    class: "nb-icon",
    viewBox: "0 0 16 16",
    "aria-hidden": "true",
    innerHTML: _ctx.svg
  }, null, 8 /* PROPS */, _hoisted_1))
}
};

/* ==================== editor.html ==================== */

/* Made by Vue's compiler from this template:

<div :class="['nb-editor', 'is-' + language]">
  <textarea v-if="isPlain" ref="plain" :value="modelValue" :aria-label="label" :placeholder="placeholder" spellcheck="false" autocapitalize="off" autocomplete="off"
    @input="onPlain" @keydown="onPlainKey" @focus="$emit('focus')" @blur="$emit('blur')"></textarea>
  <template v-else>
    <div v-show="isAce" ref="ace"></div>
    <pre v-if="!isAce" class="nb-editor-wait">{{ modelValue + '\n' }}</pre>
  </template>
</div>
*/
var editor = Vue => {
const { openBlock: _openBlock, createElementBlock: _createElementBlock, createCommentVNode: _createCommentVNode, vShow: _vShow, createElementVNode: _createElementVNode, withDirectives: _withDirectives, toDisplayString: _toDisplayString, Fragment: _Fragment, normalizeClass: _normalizeClass } = Vue;

const _hoisted_1 = ["value", "aria-label", "placeholder", "onInput", "onKeydown", "onFocus", "onBlur"];
const _hoisted_2 = { ref: "ace" };
const _hoisted_3 = {
  key: 0,
  class: "nb-editor-wait"
};

return function render(_ctx, _cache) {
  return (_openBlock(), _createElementBlock("div", {
    class: _normalizeClass(['nb-editor', 'is-' + _ctx.language])
  }, [
    (_ctx.isPlain)
      ? (_openBlock(), _createElementBlock("textarea", {
          key: 0,
          ref: "plain",
          value: _ctx.modelValue,
          "aria-label": _ctx.label,
          placeholder: _ctx.placeholder,
          spellcheck: "false",
          autocapitalize: "off",
          autocomplete: "off",
          onInput: _ctx.onPlain,
          onKeydown: _ctx.onPlainKey,
          onFocus: $event => (_ctx.$emit('focus')),
          onBlur: $event => (_ctx.$emit('blur'))
        }, null, 40 /* PROPS, NEED_HYDRATION */, _hoisted_1))
      : (_openBlock(), _createElementBlock(_Fragment, { key: 1 }, [
          _withDirectives(_createElementVNode("div", _hoisted_2, null, 512 /* NEED_PATCH */), [
            [_vShow, _ctx.isAce]
          ]),
          (!_ctx.isAce)
            ? (_openBlock(), _createElementBlock("pre", _hoisted_3, _toDisplayString(_ctx.modelValue + '\n'), 1 /* TEXT */))
            : _createCommentVNode("v-if", true)
        ], 64 /* STABLE_FRAGMENT */))
  ], 2 /* CLASS */))
}
};

/* ==================== markdown.html ==================== */

/* Made by Vue's compiler from this template:

<div v-if="html !== null" class="nb-markdown" v-html="html"></div>
<div v-else class="nb-plain">{{ source }}</div>
*/
var markdown = Vue => {
const { openBlock: _openBlock, createElementBlock: _createElementBlock, createCommentVNode: _createCommentVNode, toDisplayString: _toDisplayString } = Vue;

const _hoisted_1 = ["innerHTML"];
const _hoisted_2 = {
  key: 1,
  class: "nb-plain"
};

return function render(_ctx, _cache) {
  return (_ctx.html !== null)
    ? (_openBlock(), _createElementBlock("div", {
        key: 0,
        class: "nb-markdown",
        innerHTML: _ctx.html
      }, null, 8 /* PROPS */, _hoisted_1))
    : (_openBlock(), _createElementBlock("div", _hoisted_2, _toDisplayString(_ctx.source), 1 /* TEXT */))
}
};

/* ==================== value.html ==================== */

/* Made by Vue's compiler from this template:

<div :class="['nb-value', isEntry || isOpen ? 'is-block' : '']">
  <span :class="['nb-value-head', canOpen ? 'can-open' : '']" :role="canOpen ? 'button' : null" :tabindex="canOpen ? 0 : null" :aria-expanded="canOpen ? isOpen : null"
    @click="toggle" @keydown="onKey" @contextmenu.prevent.stop="menu"><span
    v-if="canOpen || isEntry" :class="['nb-arrow', canOpen ? 'can-open' : '', isOpen ? 'is-open' : '']"></span><template
    v-if="isEntry"><span :class="['t-entry', isDim ? 'is-dim' : '']">{{ name }}</span>: </template><span
    v-for="part in value.parts" :class="'t-' + part[0]">{{ part[1] }}</span></span>
  <div v-if="isOpen" class="nb-inside">
    <div v-if="error" class="nb-dim">{{ error }}</div>
    <div v-else-if="!value.inside" class="nb-dim">Loading…</div>
    <template v-else>
      <template v-for="group in groups" :key="group.key">
        <nb-value v-for="(entry, i) in value.inside[group.key]" :key="i" :cell="cell" :value="entry[1]" :name="entry[0]" :is-dim="group.isDim(entry)" :keys="group.keys(entry)" :path="[...path, group.key, i]"></nb-value>
        <div v-if="group.key === 'entries' && value.inside.more" class="nb-dim">and {{ value.inside.more.toLocaleString() }} more</div>
      </template>
    </template>
  </div>
</div>
*/
var value = Vue => {
const { normalizeClass: _normalizeClass, openBlock: _openBlock, createElementBlock: _createElementBlock, createCommentVNode: _createCommentVNode, toDisplayString: _toDisplayString, createElementVNode: _createElementVNode, createTextVNode: _createTextVNode, Fragment: _Fragment, renderList: _renderList, withModifiers: _withModifiers, resolveComponent: _resolveComponent, createBlock: _createBlock } = Vue;

const _hoisted_1 = ["role", "tabindex", "aria-expanded", "onClick", "onKeydown", "onContextmenu"];
const _hoisted_2 = {
  key: 0,
  class: "nb-inside"
};
const _hoisted_3 = {
  key: 0,
  class: "nb-dim"
};
const _hoisted_4 = {
  key: 1,
  class: "nb-dim"
};
const _hoisted_5 = {
  key: 0,
  class: "nb-dim"
};

return function render(_ctx, _cache) {
  const _component_nb_value = _resolveComponent("nb-value");

  return (_openBlock(), _createElementBlock("div", {
    class: _normalizeClass(['nb-value', _ctx.isEntry || _ctx.isOpen ? 'is-block' : ''])
  }, [
    _createElementVNode("span", {
      class: _normalizeClass(['nb-value-head', _ctx.canOpen ? 'can-open' : '']),
      role: _ctx.canOpen ? 'button' : null,
      tabindex: _ctx.canOpen ? 0 : null,
      "aria-expanded": _ctx.canOpen ? _ctx.isOpen : null,
      onClick: _ctx.toggle,
      onKeydown: _ctx.onKey,
      onContextmenu: _withModifiers(_ctx.menu, ["prevent","stop"])
    }, [
      (_ctx.canOpen || _ctx.isEntry)
        ? (_openBlock(), _createElementBlock("span", {
            key: 0,
            class: _normalizeClass(['nb-arrow', _ctx.canOpen ? 'can-open' : '', _ctx.isOpen ? 'is-open' : ''])
          }, null, 2 /* CLASS */))
        : _createCommentVNode("v-if", true),
      (_ctx.isEntry)
        ? (_openBlock(), _createElementBlock(_Fragment, { key: 1 }, [
            _createElementVNode("span", {
              class: _normalizeClass(['t-entry', _ctx.isDim ? 'is-dim' : ''])
            }, _toDisplayString(_ctx.name), 3 /* TEXT, CLASS */),
            _cache[0] || (_cache[0] = _createTextVNode(": ", -1 /* CACHED */))
          ], 64 /* STABLE_FRAGMENT */))
        : _createCommentVNode("v-if", true),
      (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(_ctx.value.parts, (part) => {
        return (_openBlock(), _createElementBlock("span", {
          class: _normalizeClass('t-' + part[0])
        }, _toDisplayString(part[1]), 3 /* TEXT, CLASS */))
      }), 256 /* UNKEYED_FRAGMENT */))
    ], 42 /* CLASS, PROPS, NEED_HYDRATION */, _hoisted_1),
    (_ctx.isOpen)
      ? (_openBlock(), _createElementBlock("div", _hoisted_2, [
          (_ctx.error)
            ? (_openBlock(), _createElementBlock("div", _hoisted_3, _toDisplayString(_ctx.error), 1 /* TEXT */))
            : (!_ctx.value.inside)
              ? (_openBlock(), _createElementBlock("div", _hoisted_4, "Loading…"))
              : (_openBlock(true), _createElementBlock(_Fragment, { key: 2 }, _renderList(_ctx.groups, (group) => {
                  return (_openBlock(), _createElementBlock(_Fragment, {
                    key: group.key
                  }, [
                    (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(_ctx.value.inside[group.key], (entry, i) => {
                      return (_openBlock(), _createBlock(_component_nb_value, {
                        key: i,
                        cell: _ctx.cell,
                        value: entry[1],
                        name: entry[0],
                        "is-dim": group.isDim(entry),
                        keys: group.keys(entry),
                        path: [..._ctx.path, group.key, i]
                      }, null, 8 /* PROPS */, ["cell", "value", "name", "is-dim", "keys", "path"]))
                    }), 128 /* KEYED_FRAGMENT */)),
                    (group.key === 'entries' && _ctx.value.inside.more)
                      ? (_openBlock(), _createElementBlock("div", _hoisted_5, "and " + _toDisplayString(_ctx.value.inside.more.toLocaleString()) + " more", 1 /* TEXT */))
                      : _createCommentVNode("v-if", true)
                  ], 64 /* STABLE_FRAGMENT */))
                }), 128 /* KEYED_FRAGMENT */))
        ]))
      : _createCommentVNode("v-if", true)
  ], 2 /* CLASS */))
}
};

/* ==================== outputs.html ==================== */

/* Made by Vue's compiler from this template:

<div class="nb-outputs" data-output-area>
  <template v-for="{ item, i } in shown" :key="i">
    <div v-if="item.kind === 'element'" class="nb-element" :data-slot="item.slot" :style="{ height: (notebook.heights[item.slot] ?? 0) + 'px' }"></div>
    <iframe v-else-if="item.kind === 'saved-element' && item.html" class="nb-saved-element" title="What the cell showed" sandbox="allow-popups allow-popups-to-escape-sandbox" :srcdoc="page(item.html, notebook.theme)" :style="{ height: item.height + 'px' }"></iframe>
    <div v-else-if="item.kind === 'saved-element'" class="nb-row nb-dim">Run the cell to see what it draws.</div>
    <div v-else-if="item.kind === 'error'" class="nb-row nb-error" role="alert"><span v-if="item.count > 1" class="nb-count">{{ item.count }}</span><nb-icon v-else class="nb-row-icon" name="error"></nb-icon>{{ item.text }}</div>
    <div v-else :class="['nb-row', 'log-' + item.key]" :style="item.groups.length ? { '--depth': item.groups.length } : null">
      <span v-if="item.count > 1" class="nb-count">{{ item.count }}</span>
      <button v-else-if="item.group" type="button" class="nb-row-icon nb-group" :aria-expanded="!isClosed(item)" :aria-label="isClosed(item) ? 'Open the group' : 'Close the group'" @click="toggleGroup(item)"><span :class="['nb-arrow can-open', isClosed(item) ? '' : 'is-open']"></span></button>
      <nb-icon v-else-if="icon(item)" class="nb-row-icon" :name="icon(item)"></nb-icon>
      <div v-if="item.table" class="nb-table-wrap">
        <table class="nb-table">
          <thead><tr><th v-for="header in item.table.headers" scope="col">{{ header }}</th></tr></thead>
          <tbody><tr v-for="row in item.table.rows"><th scope="row">{{ row.index }}</th><td v-for="cell in row.cells"><span v-for="part in cell?.parts" :class="'t-' + part[0]">{{ part[1] }}</span></td></tr></tbody>
        </table>
        <div v-if="item.table.more" class="nb-dim">and {{ item.table.more.toLocaleString() }} more rows</div>
      </div>
      <div class="nb-values"><nb-value v-for="(value, v) in item.values" :key="v" :class="value.isJoined ? 'is-joined' : ''" :style="value.style" :cell="cell" :value="value" :path="[item.id, v]" :keys="[]"></nb-value></div>
      <div v-if="item.stack" class="nb-dim nb-stack">{{ item.stack }}</div>
      <button v-if="item.values.length" type="button" class="nb-row-menu" aria-label="Copy or keep this value" @click="notebook.openValueMenu($event, { cell, value: item.values[0], path: [item.id, 0], keys: [] })"><nb-icon name="more"></nb-icon></button>
    </div>
  </template>
  <div v-if="cell.more" class="nb-row nb-dim">and {{ cell.more.toLocaleString() }} more that {{ cell.more === 1 ? 'isn’t' : 'aren’t' }} shown</div>
</div>
*/
var outputs = Vue => {
const { renderList: _renderList, Fragment: _Fragment, openBlock: _openBlock, createElementBlock: _createElementBlock, normalizeStyle: _normalizeStyle, createCommentVNode: _createCommentVNode, toDisplayString: _toDisplayString, resolveComponent: _resolveComponent, createBlock: _createBlock, createTextVNode: _createTextVNode, normalizeClass: _normalizeClass, createElementVNode: _createElementVNode, createVNode: _createVNode } = Vue;

const _hoisted_1 = {
  class: "nb-outputs",
  "data-output-area": ""
};
const _hoisted_2 = ["data-slot"];
const _hoisted_3 = ["srcdoc"];
const _hoisted_4 = {
  key: 2,
  class: "nb-row nb-dim"
};
const _hoisted_5 = {
  key: 3,
  class: "nb-row nb-error",
  role: "alert"
};
const _hoisted_6 = {
  key: 0,
  class: "nb-count"
};
const _hoisted_7 = {
  key: 0,
  class: "nb-count"
};
const _hoisted_8 = ["aria-expanded", "aria-label", "onClick"];
const _hoisted_9 = {
  key: 3,
  class: "nb-table-wrap"
};
const _hoisted_10 = { class: "nb-table" };
const _hoisted_11 = { scope: "col" };
const _hoisted_12 = { scope: "row" };
const _hoisted_13 = {
  key: 0,
  class: "nb-dim"
};
const _hoisted_14 = { class: "nb-values" };
const _hoisted_15 = {
  key: 4,
  class: "nb-dim nb-stack"
};
const _hoisted_16 = ["onClick"];
const _hoisted_17 = {
  key: 0,
  class: "nb-row nb-dim"
};

return function render(_ctx, _cache) {
  const _component_nb_icon = _resolveComponent("nb-icon");
  const _component_nb_value = _resolveComponent("nb-value");

  return (_openBlock(), _createElementBlock("div", _hoisted_1, [
    (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(_ctx.shown, ({ item, i }) => {
      return (_openBlock(), _createElementBlock(_Fragment, { key: i }, [
        (item.kind === 'element')
          ? (_openBlock(), _createElementBlock("div", {
              key: 0,
              class: "nb-element",
              "data-slot": item.slot,
              style: _normalizeStyle({ height: (_ctx.notebook.heights[item.slot] ?? 0) + 'px' })
            }, null, 12 /* STYLE, PROPS */, _hoisted_2))
          : (item.kind === 'saved-element' && item.html)
            ? (_openBlock(), _createElementBlock("iframe", {
                key: 1,
                class: "nb-saved-element",
                title: "What the cell showed",
                sandbox: "allow-popups allow-popups-to-escape-sandbox",
                srcdoc: _ctx.page(item.html, _ctx.notebook.theme),
                style: _normalizeStyle({ height: item.height + 'px' })
              }, null, 12 /* STYLE, PROPS */, _hoisted_3))
            : (item.kind === 'saved-element')
              ? (_openBlock(), _createElementBlock("div", _hoisted_4, "Run the cell to see what it draws."))
              : (item.kind === 'error')
                ? (_openBlock(), _createElementBlock("div", _hoisted_5, [
                    (item.count > 1)
                      ? (_openBlock(), _createElementBlock("span", _hoisted_6, _toDisplayString(item.count), 1 /* TEXT */))
                      : (_openBlock(), _createBlock(_component_nb_icon, {
                          key: 1,
                          class: "nb-row-icon",
                          name: "error"
                        })),
                    _createTextVNode(_toDisplayString(item.text), 1 /* TEXT */)
                  ]))
                : (_openBlock(), _createElementBlock("div", {
                    key: 4,
                    class: _normalizeClass(['nb-row', 'log-' + item.key]),
                    style: _normalizeStyle(item.groups.length ? { '--depth': item.groups.length } : null)
                  }, [
                    (item.count > 1)
                      ? (_openBlock(), _createElementBlock("span", _hoisted_7, _toDisplayString(item.count), 1 /* TEXT */))
                      : (item.group)
                        ? (_openBlock(), _createElementBlock("button", {
                            key: 1,
                            type: "button",
                            class: "nb-row-icon nb-group",
                            "aria-expanded": !_ctx.isClosed(item),
                            "aria-label": _ctx.isClosed(item) ? 'Open the group' : 'Close the group',
                            onClick: $event => (_ctx.toggleGroup(item))
                          }, [
                            _createElementVNode("span", {
                              class: _normalizeClass(['nb-arrow can-open', _ctx.isClosed(item) ? '' : 'is-open'])
                            }, null, 2 /* CLASS */)
                          ], 8 /* PROPS */, _hoisted_8))
                        : (_ctx.icon(item))
                          ? (_openBlock(), _createBlock(_component_nb_icon, {
                              key: 2,
                              class: "nb-row-icon",
                              name: _ctx.icon(item)
                            }, null, 8 /* PROPS */, ["name"]))
                          : _createCommentVNode("v-if", true),
                    (item.table)
                      ? (_openBlock(), _createElementBlock("div", _hoisted_9, [
                          _createElementVNode("table", _hoisted_10, [
                            _createElementVNode("thead", null, [
                              _createElementVNode("tr", null, [
                                (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(item.table.headers, (header) => {
                                  return (_openBlock(), _createElementBlock("th", _hoisted_11, _toDisplayString(header), 1 /* TEXT */))
                                }), 256 /* UNKEYED_FRAGMENT */))
                              ])
                            ]),
                            _createElementVNode("tbody", null, [
                              (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(item.table.rows, (row) => {
                                return (_openBlock(), _createElementBlock("tr", null, [
                                  _createElementVNode("th", _hoisted_12, _toDisplayString(row.index), 1 /* TEXT */),
                                  (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(row.cells, (cell) => {
                                    return (_openBlock(), _createElementBlock("td", null, [
                                      (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(cell?.parts, (part) => {
                                        return (_openBlock(), _createElementBlock("span", {
                                          class: _normalizeClass('t-' + part[0])
                                        }, _toDisplayString(part[1]), 3 /* TEXT, CLASS */))
                                      }), 256 /* UNKEYED_FRAGMENT */))
                                    ]))
                                  }), 256 /* UNKEYED_FRAGMENT */))
                                ]))
                              }), 256 /* UNKEYED_FRAGMENT */))
                            ])
                          ]),
                          (item.table.more)
                            ? (_openBlock(), _createElementBlock("div", _hoisted_13, "and " + _toDisplayString(item.table.more.toLocaleString()) + " more rows", 1 /* TEXT */))
                            : _createCommentVNode("v-if", true)
                        ]))
                      : _createCommentVNode("v-if", true),
                    _createElementVNode("div", _hoisted_14, [
                      (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(item.values, (value, v) => {
                        return (_openBlock(), _createBlock(_component_nb_value, {
                          key: v,
                          class: _normalizeClass(value.isJoined ? 'is-joined' : ''),
                          style: _normalizeStyle(value.style),
                          cell: _ctx.cell,
                          value: value,
                          path: [item.id, v],
                          keys: []
                        }, null, 8 /* PROPS */, ["class", "style", "cell", "value", "path"]))
                      }), 128 /* KEYED_FRAGMENT */))
                    ]),
                    (item.stack)
                      ? (_openBlock(), _createElementBlock("div", _hoisted_15, _toDisplayString(item.stack), 1 /* TEXT */))
                      : _createCommentVNode("v-if", true),
                    (item.values.length)
                      ? (_openBlock(), _createElementBlock("button", {
                          key: 5,
                          type: "button",
                          class: "nb-row-menu",
                          "aria-label": "Copy or keep this value",
                          onClick: $event => (_ctx.notebook.openValueMenu($event, { cell: _ctx.cell, value: item.values[0], path: [item.id, 0], keys: [] }))
                        }, [
                          _createVNode(_component_nb_icon, { name: "more" })
                        ], 8 /* PROPS */, _hoisted_16))
                      : _createCommentVNode("v-if", true)
                  ], 6 /* CLASS, STYLE */))
      ], 64 /* STABLE_FRAGMENT */))
    }), 128 /* KEYED_FRAGMENT */)),
    (_ctx.cell.more)
      ? (_openBlock(), _createElementBlock("div", _hoisted_17, "and " + _toDisplayString(_ctx.cell.more.toLocaleString()) + " more that " + _toDisplayString(_ctx.cell.more === 1 ? 'isn’t' : 'aren’t') + " shown", 1 /* TEXT */))
      : _createCommentVNode("v-if", true)
  ]))
}
};

/* ==================== parts.js ==================== */

/* The notebook's components: icons, editors (Ace), Markdown, and the results
   under a cell. How values look and open is from MyJS Pad.

   They get what they need from the notebook with inject: `notebook` has
   describe(), openValueMenu(), layOut(), heights and theme (see app.js). */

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
async function loadMarkdown() {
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
function renderMarkdown(source) {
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
function formatKeys(keys) {
  return keys.map((key, i) => (/^\d+$/.test(key) ? `[${key}]` : /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(key) ? `${i ? '.' : ''}${key}` : `[${JSON.stringify(key)}]`)).join('');
}

/**
 * Adds the components to a notebook's app.
 *
 * @param {object} app  From Vue's createApp()
 * @param {object} Vue
 * @returns {void}
 */
function addParts(app, Vue) {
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

/* ==================== format.js ==================== */

/* Notebooks as Markdown files, for Gists and downloads:

     <!-- MyJS Notebook: Comparing prices -->

     # A text cell is just Markdown

     ```js
     // and a code cell is a js block
     ```

   So a notebook reads well on GitHub, and any Markdown file can be opened as
   a notebook. Results aren't in it: running it brings them back. */

const HEADER = /^\s*<!-- MyJS Notebook(?:: (.*?))? -->[^\S\n]*\n?/;
const BETWEEN = '<!-- cell -->'; // between two text cells, which would be one otherwise
const FENCE = /^(`{3,}|~{3,})\s*([^`\s]*)[^`]*$/;

/**
 * Goes through a file's lines, telling which are in a block (```), and which
 * open and close one.
 *
 * @param {string} text
 * @param {function(string, {opens: (string|null), closes: boolean, inside: boolean}): void} visit
 *   opens is the language of the block that the line opens ('' if it has none), or null if it doesn't open one
 * @returns {string|null} The ``` of the block that was left open, if any
 */
function eachLine(text, visit) {
  let fence = null;
  for (const line of text.split('\n')) {
    if (fence) {
      const closes = line.trimEnd().length >= fence.length && line.trimEnd() === fence[0].repeat(line.trimEnd().length);
      visit(line, { opens: null, closes, inside: true });
      if (closes) {
        fence = null;
      }
    } else {
      const [, marks, language] = FENCE.exec(line) ?? [];
      fence = marks ?? null;
      visit(line, { opens: marks ? language.toLowerCase() : null, closes: false, inside: false });
    }
  }
  return fence; // the one left open, if any
}

/**
 * Writes a notebook as a Markdown file.
 *
 * @param {{title: string, cells: CellSource[]}} notebook
 * @returns {string}
 */
function toMarkdown({ title, cells }) {
  const blocks = [`<!-- MyJS Notebook${title ? `: ${title.replace(/--+>?/g, '–')}` : ''} -->`];
  let last = null;
  for (const { type, source } of cells) {
    if (type === 'code') {
      const longest = Math.max(2, ...[...source.matchAll(/^\s*(`{3,})/gm)].map(match => match[1].length));
      const fence = '`'.repeat(longest + 1);
      blocks.push(`${fence}js\n${source}\n${fence}`);
    } else {
      const lines = [];
      // A js block that's only being shown in a text cell isn't a cell
      const open = eachLine(source.replace(/^\s*\n|\s+$/g, ''), (line, { opens }) => {
        lines.push(opens === 'js' ? line.replace(/js/i, 'javascript') : line);
      });
      if (open) {
        lines.push(open);
      }
      const text = lines.join('\n');
      if (!text.trim()) {
        continue;
      }
      if (last === 'text') {
        blocks.push(BETWEEN);
      }
      blocks.push(text);
    }
    last = type;
  }
  return `${blocks.join('\n\n')}\n`;
}

/**
 * Reads a notebook from Markdown: one that toMarkdown() wrote, or any other file,
 * whose js blocks become code cells.
 *
 * @param {string} markdown
 * @returns {{title: string, cells: CellSource[]}}
 */
function fromMarkdown(markdown) {
  let text = markdown.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const header = HEADER.exec(text);
  if (header) {
    text = text.slice(header[0].length);
  }
  // In a file from somewhere else, blocks can have JavaScript's other names
  const isCode = header ? /^js$/ : /^(js|javascript|mjs|node)$/;
  const cells = [];
  let lines = [];
  let inCode = false;
  /**
   * Makes a cell of the lines so far.
   *
   * @param {'code'|'text'} type
   * @returns {void}
   */
  const finish = type => {
    const source = type === 'code' ? lines.join('\n') : lines.join('\n').replace(/^(\s*\n)+|\s+$/g, '');
    if (type === 'code' || source) {
      cells.push({ type, source });
    }
    lines = [];
  };
  eachLine(text, (line, { opens, closes, inside }) => {
    if (inCode && closes) {
      finish('code');
      inCode = false;
    } else if (opens !== null && isCode.test(opens)) {
      finish('text');
      inCode = true;
    } else if (!inside && line.trim() === BETWEEN) {
      finish('text');
    } else {
      lines.push(line);
    }
  });
  finish(inCode ? 'code' : 'text');
  const title = header ? header[1] ?? '' : /^#\s+(.+?)\s*#*$/m.exec(text)?.[1] ?? '';
  return { title, cells };
}

/**
 * Reads a notebook from a .js file. Lines like "// Title \\", which divide MyJS
 * Pad's code into groups, become text cells.
 *
 * @param {string} code
 * @returns {{title: string, cells: CellSource[]}}
 */
function fromJavaScript(code) {
  const cells = [];
  let type = null;
  let lines = [];
  /**
   * Makes a cell of the lines so far.
   *
   * @returns {void}
   */
  const finish = () => {
    const source = lines.join('\n').replace(/^(\s*\n)+|\s+$/g, '');
    if (source) {
      cells.push({ type, source });
    }
    lines = [];
  };
  for (const line of code.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n')) {
    const isHeader = /^\/\/.*\\\\$/.test(line);
    if (type !== (isHeader ? 'text' : 'code')) {
      finish();
      type = isHeader ? 'text' : 'code';
    }
    lines.push(isHeader ? line.replace(/^\/+\s*|\s*\\+$/g, '') : line);
  }
  finish();
  return { title: '', cells };
}

/**
 * Reads any file that can be opened, by its name.
 *
 * @param {string} name  The file's name, which is also the title if it doesn't have one
 * @param {string} text  What's in it
 * @returns {{title: string, cells: CellSource[]}}
 */
function fromFile(name, text) {
  const notebook = /\.(js|mjs|cjs)$/i.test(name) ? fromJavaScript(text) : fromMarkdown(text);
  return { ...notebook, title: notebook.title || name.replace(/\.[^.]*$/, '').replace(/[-_]+/g, ' ') };
}

/**
 * The id in a Gist's address (or the id by itself).
 *
 * @param {string} address
 * @returns {string|null} Null if it isn't one
 */
function gistIdFrom(address) {
  const [, id] = /^(?:https?:\/\/gist\.github(?:usercontent)?\.com\/(?:[\w-]+\/)?)?([0-9a-f]{20,64})(?:[/#?].*)?$/i.exec(address.trim()) ?? [];
  return id?.toLowerCase() ?? null;
}

/**
 * The file to open in a Gist from GitHub's API: a notebook if there is one, or
 * else Markdown, or JavaScript.
 *
 * @param {(Object<string, {filename: string, content: (string|undefined)}>|null|undefined)} files
 * @returns {({filename: string, content: (string|undefined), truncated: (boolean|undefined), raw_url: (string|undefined)}|null)}
 */
function pickGistFile(files) {
  const all = Object.values(files ?? {}).filter(Boolean);
  return all.find(file => HEADER.test(file.content ?? '')) ?? all.find(file => /\.(md|markdown)$/i.test(file.filename)) ?? all.find(file => /\.(js|mjs)$/i.test(file.filename)) ?? null;
}

/**
 * "Comparing prices!" is comparing-prices.md.
 *
 * @param {string} title
 * @param {string} extension  Without its dot
 * @returns {string}
 */
function filenameFor(title, extension) {
  const name = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  return `${name || 'notebook'}.${extension}`;
}

/* ==================== embed.js ==================== */

/* The HTML that puts a notebook on a page, for "Add it to a page" in the
   notebook's menu. */

/**
 * @param {string} text
 * @returns {string} The text, to go inside an attribute's quotes or an element
 */
const escapeHtml = text => text.replace(/[&"<>]/g, char => `&#${char.charCodeAt(0)};`);

/**
 * Keeps Markdown from ending the script tag that it's in. A backslash before
 * these doesn't change what they mean in a string or in Markdown.
 *
 * @param {string} markdown
 * @returns {string}
 */
function forScript(markdown) {
  const safe = markdown.replace(/<\/(script)/gi, '<\\/$1');
  // After "<!--" and "<script", the tag's own end wouldn't count, unless there's a "-->" between
  return /<script/i.test(safe) ? safe.replace(/<!--(?! cell -->| MyJS Notebook[^\n]*-->)/g, '<\\!--') : safe;
}

/**
 * Writes a notebook the way it goes inside a script tag: its first line, which
 * says it's a notebook, is only there if it would be read differently without it.
 *
 * @param {string} title
 * @param {CellSource[]} cells
 * @returns {{markdown: string, hasTitle: boolean}} Whether the title is in it
 */
function forTag(title, cells) {
  const whole = toMarkdown({ title, cells }).trimEnd();
  const plain = whole.replace(/^.*\n*/, '');
  const isSame = JSON.stringify(fromMarkdown(plain).cells) === JSON.stringify(fromMarkdown(whole).cells);
  return { markdown: forScript(isSame ? plain : whole), hasTitle: !isSame };
}

/**
 * Writes the script tag for a notebook, or a page with it.
 *
 * @param {object} options
 * @param {string} options.version  This script's version. The tag asks for the newest with the same major version.
 * @param {string} [options.gist]  The id of the Gist to open, instead of having the notebook in the tag
 * @param {string} [options.title]
 * @param {CellSource[]} [options.cells]  With none that have anything in them, it's an empty notebook
 * @param {boolean} [options.isPage]  Whether to write a whole page
 * @returns {string}
 */
function toHtml({ version, gist = '', title = '', cells = [], isPage = false }) {
  const src = `https://cdn.jsdelivr.net/npm/myjs-notebook@${version.split('.')[0]}/dist/myjs-notebook.min.js`;
  const { markdown, hasTitle } = gist || !cells.some(({ source }) => source.trim()) ? { markdown: '', hasTitle: false } : forTag(title, cells);
  const attributes = [
    `src="${src}"`,
    ...(gist ? [`data-gist="${escapeHtml(gist)}"`] : []),
    ...(!gist && title && !hasTitle ? [`data-title="${escapeHtml(title)}"`] : []),
    ...(!gist && !markdown ? ['data-notebook'] : []),
  ].join(' ');
  /**
   * (A line without anything in it stays that way)
   *
   * @param {string} text
   * @param {string} by
   * @returns {string}
   */
  const indent = (text, by) => text.replace(/^(?=.)/gm, by);
  const tag = markdown ? `<script ${attributes}>\n${indent(markdown, '  ')}\n</script>` : `<script ${attributes}></script>`;
  return isPage ? `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title || 'Notebook')}</title>
    <style>
      :root { color-scheme: light dark; }
      body { max-width: 960px; margin: 0 auto; }
    </style>
  </head>
  <body>
${indent(tag, '    ')}
  </body>
</html>
` : `${tag}\n`;
}

/* ==================== drafts.js ==================== */

/* What isn't saved yet, kept in this browser (localStorage) under a key the
   page chooses. After saving, a draft stays for a while with isSaved, since it
   has the results, which aren't in a notebook's file. */
const PREFIX = 'myjs-notebook-draft:';
const SAVED_MAX = 30;

/**
 * @param {string} key
 * @returns {Draft|null} Null if there isn't one, or it can't be read
 */
function read(key) {
  try {
    const draft = JSON.parse(localStorage.getItem(PREFIX + key));
    return Array.isArray(draft?.cells) ? { ...draft, key } : null;
  } catch {
    return null;
  }
}

/**
 * The notebooks that are kept in this browser.
 *
 * @namespace
 */
const drafts = {
  /** @type {function(string): (Draft|null)} */
  get: read,

  /**
   * All of them, the last changed first.
   *
   * @returns {Draft[]}
   */
  all() {
    try {
      return Object.keys(localStorage)
        .filter(name => name.startsWith(PREFIX))
        .map(name => read(name.slice(PREFIX.length)))
        .filter(Boolean)
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    } catch {
      return []; // storage is turned off
    }
  },

  /**
   * Keeps one, making room by removing old ones that are saved somewhere else.
   *
   * @param {string} key
   * @param {Draft} draft
   * @returns {boolean} Whether there was room for it, at least without its results
   */
  set(key, draft) {
    /**
     * @param {Draft} value
     * @returns {boolean} Whether there was room
     */
    const write = value => {
      try {
        localStorage.setItem(PREFIX + key, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    };
    /**
     * Keeps it, without its results if there isn't room for them.
     *
     * @returns {boolean|null} Whether it was kept
     */
    const isKept = () => write(draft) || (draft.results && write({ ...draft, results: null }));
    const saved = drafts.all().filter(other => other.isSaved && other.key !== key);
    saved.slice(SAVED_MAX).forEach(other => drafts.remove(other.key));
    if (isKept()) {
      return true;
    }
    // Those that are saved somewhere else can go
    saved.forEach(other => drafts.remove(other.key));
    return !!isKept();
  },

  /**
   * @param {string} key
   * @returns {void}
   */
  remove(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      // Storage is turned off, so there's nothing in it
    }
  },
};

/* ==================== notebook.html ==================== */

/* Made by Vue's compiler from this template:

<div v-if="view === 'loading'" class="nb-wait"><p>Loading the notebook…</p></div>
  <div v-else-if="view === 'failed'" class="nb-wait"><p class="nb-failure" role="alert">{{ failure }}</p><p v-if="homeUrl"><a :href="homeUrl">All notebooks</a></p></div>

  <div v-else class="nb-page">
    <div class="nb-bar">
      <a v-if="homeUrl" class="nb-tool" :href="homeUrl" title="All notebooks" aria-label="All notebooks"><nb-icon name="back"></nb-icon></a>
      <input v-model="title" class="nb-title" type="text" :maxlength="titleMax" placeholder="Untitled notebook" aria-label="Title" spellcheck="false" autocomplete="off" @keydown.enter="$event.target.blur()">
      <span :class="['nb-status', saveError ? 'is-failed' : '']" role="status">{{ saveText }}</span>
      <div class="nb-actions">
        <button v-if="isRunning" type="button" class="btn btn-small" @click="runtime.stop()"><nb-icon name="stop"></nb-icon> <span>Stop</span></button>
        <button v-else type="button" :class="['btn btn-small', canSave && isChanged ? 'btn-ghost' : '']" :disabled="!codeCount" @click="runAll"><nb-icon name="runAll"></nb-icon> <span>Run all</span></button>
        <button v-if="canSave" type="button" :class="['btn btn-small nb-save', isChanged ? '' : 'btn-ghost']" :disabled="isSaving" :title="'Save (' + mod + ' + S)'" @click="save"><nb-icon v-if="storage.icon" :name="storage.icon"></nb-icon> <span>{{ storage.label || 'Save' }}</span></button>
        <button v-for="action in actions" :key="action.label" type="button" class="btn btn-small btn-ghost" :title="action.label" @click="act(action)"><nb-icon v-if="action.icon" :name="action.icon"></nb-icon> <span :class="action.icon ? 'nb-wide' : ''">{{ action.label }}</span></button>
        <button type="button" class="nb-tool" aria-label="More" title="More" aria-haspopup="menu" :aria-expanded="menu?.name === 'notebook'" @click="toggleMenu"><nb-icon name="more"></nb-icon></button>
      </div>
    </div>

    <div class="nb-body">
      <p v-if="note" class="nb-note">{{ note.text }} <a v-if="note.href" :href="note.href" target="_blank" rel="noopener">{{ note.link }}</a></p>
      <p v-if="hasDraft && isChanged && source" class="nb-note">You changed this notebook, and the changes are only in this browser. <template v-if="isDraftOld">It has also been changed somewhere else since. </template><button type="button" class="nb-link" @click="discardDraft">Discard my changes</button></p>
      <p v-if="saveError" class="nb-note is-failed" role="alert">{{ saveError }}</p>

      <div ref="host" class="nb-host">
        <div v-for="(cell, index) in cells" :id="'cell-' + cell.id" :key="cell.id" tabindex="-1" role="group" :aria-label="(cell.type === 'code' ? 'Code' : 'Text') + ' cell ' + (index + 1)"
          :class="['nb-cell', 'is-' + cell.type, selected === cell.id ? 'is-selected' : '', selected === cell.id && isEditing ? 'is-editing' : '', cell.state ? 'is-' + cell.state : '']" @pointerdown="selected = cell.id">
          <div class="nb-side">
            <template v-if="cell.type === 'code'">
              <button v-if="cell.state === 'running'" type="button" class="nb-run is-stop" title="Stop" aria-label="Stop" @click="runtime.stop()"><nb-icon name="stop"></nb-icon></button>
              <button v-else type="button" class="nb-run" :disabled="cell.state === 'waiting'" :title="'Run (' + mod + ' + Enter)'" aria-label="Run this cell" @click="run(cell)"><nb-icon name="run"></nb-icon></button>
              <span class="nb-exec" :title="cell.exec ? 'The order it ran in' : null">{{ cell.state ? '[*]' : cell.exec ? '[' + cell.exec + ']' : '[ ]' }}</span>
            </template>
          </div>

          <div class="nb-main">
            <div v-if="cell.type === 'code' || cell.isWriting" class="nb-box">
              <nb-editor ref="editors" :data-cell="cell.id" :model-value="cell.source" :language="cell.type === 'code' ? 'javascript' : 'markdown'" :label="cell.type === 'code' ? 'JavaScript' : 'Markdown'"
                :placeholder="cell.type === 'code' ? (cells.length === 1 ? 'Type JavaScript, then press Shift + Enter' : '') : 'Type text in Markdown, then press Shift + Enter'"
                @update:model-value="setSource(cell, $event)" @command="onEditorCommand(cell, $event)" @focus="onEditorFocus(cell)" @blur="onEditorBlur(cell)"></nb-editor>
            </div>
            <div v-else class="nb-text" title="Double-click to change it" @dblclick="edit(cell)">
              <nb-markdown v-if="cell.source.trim()" :source="cell.source"></nb-markdown>
              <p v-else class="nb-dim">Empty text. Double-click to write.</p>
            </div>
            <div v-if="cell.type === 'code'" class="nb-results" :style="cell.keepHeight ? { minHeight: cell.keepHeight + 'px' } : null">
              <p v-if="isStale(cell) || time(cell)" class="nb-ran"><span v-if="time(cell)">{{ time(cell) }}</span><span v-if="isStale(cell)">Changed since it ran</span></p>
              <nb-outputs v-if="cell.items.length || cell.more" :cell="cell"></nb-outputs>
              <div v-else data-output-area></div>
            </div>
          </div>

          <div class="nb-tools" role="toolbar" aria-label="Cell">
            <button v-if="cell.type === 'text'" type="button" class="nb-tool" :title="cell.isWriting ? 'Done (Shift + Enter)' : 'Change the text (Enter)'" :aria-label="cell.isWriting ? 'Done' : 'Change the text'" @click="cell.isWriting ? run(cell) : edit(cell)"><nb-icon :name="cell.isWriting ? 'check' : 'edit'"></nb-icon></button>
            <button type="button" class="nb-tool" :title="cell.type === 'code' ? 'Turn into text (M)' : 'Turn into code (Y)'" :aria-label="cell.type === 'code' ? 'Turn into text' : 'Turn into code'" @click="setType(cell, cell.type === 'code' ? 'text' : 'code')"><nb-icon :name="cell.type === 'code' ? 'text' : 'code'"></nb-icon></button>
            <button type="button" class="nb-tool" title="Move up" aria-label="Move up" :disabled="index === 0" @click="move(cell, -1)"><nb-icon name="up"></nb-icon></button>
            <button type="button" class="nb-tool" title="Move down" aria-label="Move down" :disabled="index === cells.length - 1" @click="move(cell, 1)"><nb-icon name="down"></nb-icon></button>
            <button type="button" class="nb-tool" title="Delete (D, D)" aria-label="Delete" @click="remove(cell)"><nb-icon name="trash"></nb-icon></button>
          </div>

          <div :class="['nb-add', index === cells.length - 1 ? 'is-last' : '']">
            <button type="button" class="nb-add-button" @click="insert(index + 1, 'code')"><nb-icon name="plus"></nb-icon> Code</button>
            <button type="button" class="nb-add-button" @click="insert(index + 1, 'text')"><nb-icon name="plus"></nb-icon> Text</button>
          </div>
        </div>
      </div>
    </div>
    <div class="nb-foot"><button type="button" class="nb-brand" title="About MyJS Notebook" @click="openAbout('about')"><nb-icon name="logo"></nb-icon> MyJS Notebook</button></div>
  </div>

  <!-- Menus -->
  <div v-if="menu" ref="menu" popover="manual" class="nb-menu" role="menu" :style="{ left: menu.x + 'px', top: menu.y + 'px' }" @keydown="onMenuKey">
    <template v-if="menu.name === 'notebook'">
      <button type="button" role="menuitem" @click="choose(() => restart())">Restart (forget the variables)</button>
      <button type="button" role="menuitem" @click="choose(() => restart(true))">Restart and run all</button>
      <button type="button" role="menuitem" :disabled="!hasResults" @click="choose(() => clearResults(cells))">Clear all results</button>
      <hr>
      <button type="button" role="menuitem" @click="download">Download as Markdown</button>
      <button type="button" role="menuitem" @click="openDialog('keys')">Keyboard shortcuts</button>
      <template v-if="menuItems.length">
        <hr>
        <template v-for="item in menuItems" :key="item.label">
          <a v-if="item.href" role="menuitem" :href="item.href" :target="item.isNewTab ? '_blank' : null" rel="noopener" @click="menu = null">{{ item.label }}</a>
          <button v-else type="button" role="menuitem" :class="item.isDanger ? 'is-danger' : ''" @click="act(item)">{{ item.label }}</button>
        </template>
      </template>
      <hr>
      <button type="button" role="menuitem" @click="openAbout('page')">Add it to a page</button>
      <button type="button" role="menuitem" @click="openAbout('about')">About MyJS Notebook</button>
    </template>
    <template v-else>
      <button type="button" role="menuitem" @click="copyValue">{{ menu.details.value.isPrimitive || !menu.details.cell.isLive ? 'Copy' : 'Copy as JSON' }}</button>
      <button v-if="menu.details.keys?.length" type="button" role="menuitem" @click="copyKeys">Copy the path to it</button>
      <button v-if="menu.details.cell.isLive" type="button" role="menuitem" @click="keepValue">Keep in a variable</button>
    </template>
  </div>

  <div v-if="toast" ref="toast" popover="manual" class="nb-toast" role="status">{{ toast.text }} <button v-if="toast.action" type="button" @click="toast.action.act()">{{ toast.action.label }}</button></div>

  <!-- Dialogs -->
  <dialog v-if="dialog" ref="dialog" :class="['nb-dialog', dialog === 'about' && about.tab === 'page' ? 'is-wide' : '']" aria-labelledby="nb-dialog-title" @close="onDialogClosed" @click.self="closeDialog">
    <div class="nb-dialog-body">
      <button type="button" class="nb-dialog-close" aria-label="Close" @click="closeDialog"><nb-icon name="close"></nb-icon></button>
      <template v-if="dialog === 'keys'">
        <h2 id="nb-dialog-title">Keyboard shortcuts</h2>
        <dl class="nb-keys">
          <div><dt><kbd>Shift</kbd> <kbd>Enter</kbd></dt><dd>Run the cell and go to the next one</dd></div>
          <div><dt><kbd>{{ mod }}</kbd> <kbd>Enter</kbd></dt><dd>Run the cell and stay</dd></div>
          <div><dt><kbd>{{ alt }}</kbd> <kbd>Enter</kbd></dt><dd>Run the cell and add one below</dd></div>
          <div><dt><kbd>Esc</kbd></dt><dd>Stop typing, to use the keys below</dd></div>
          <div><dt><kbd>Enter</kbd></dt><dd>Type in the selected cell</dd></div>
          <div><dt><kbd>↑</kbd> <kbd>↓</kbd></dt><dd>Go to another cell</dd></div>
          <div><dt><kbd>A</kbd> <kbd>B</kbd></dt><dd>Add a cell above or below</dd></div>
          <div><dt><kbd>M</kbd> <kbd>Y</kbd></dt><dd>Turn the cell into text or code</dd></div>
          <div><dt><kbd>D</kbd> <kbd>D</kbd></dt><dd>Delete the cell</dd></div>
          <div><dt><kbd>Z</kbd></dt><dd>Bring back the last deleted cell</dd></div>
        </dl>
      </template>
      <template v-else>
        <h2 id="nb-dialog-title" class="nb-about-name"><nb-icon name="logo"></nb-icon> MyJS Notebook</h2>
        <div class="nb-tabs">
          <button type="button" :aria-pressed="about.tab === 'about'" @click="about.tab = 'about'">About</button>
          <button type="button" :aria-pressed="about.tab === 'page'" @click="about.tab = 'page'">Add it to a page</button>
        </div>
        <template v-if="about.tab === 'about'">
          <p>A JavaScript notebook that anyone can put on their own page with one script tag. The code in it runs in a closed-off frame, away from the page.</p>
          <p class="nb-links">
            <a href="https://westc.github.io/myjs-notebook/" target="_blank" rel="noopener">Website</a>
            <a href="https://github.com/westc/myjs-notebook#readme" target="_blank" rel="noopener">Documentation</a>
            <a href="https://github.com/westc/myjs-notebook" target="_blank" rel="noopener">GitHub</a>
            <a href="https://github.com/westc/myjs-notebook/issues" target="_blank" rel="noopener">Report an issue</a>
          </p>
          <p class="nb-fine">Version {{ scriptVersion }} · MIT License © 2026-present Chris West</p>
        </template>
        <template v-else>
          <p>{{ about.isPage ? 'Save this as an .html file, and it’s a page with only the notebook.' : 'Paste this into your page’s HTML, where the notebook should be.' }}</p>
          <div class="nb-choices">
            <div class="nb-tabs" role="group" aria-label="Which notebook">
              <button v-if="about.gist" type="button" :aria-pressed="about.what === 'gist'" @click="about.what = 'gist'">From its Gist</button>
              <button type="button" :aria-pressed="about.what === 'this'" @click="about.what = 'this'">This notebook</button>
              <button type="button" :aria-pressed="about.what === 'empty'" @click="about.what = 'empty'">An empty one</button>
            </div>
            <div class="nb-tabs" role="group" aria-label="How much HTML">
              <button type="button" :aria-pressed="!about.isPage" @click="about.isPage = false">Script tag</button>
              <button type="button" :aria-pressed="about.isPage" @click="about.isPage = true">Whole page</button>
            </div>
          </div>
          <pre class="nb-html" tabindex="0" aria-label="HTML">{{ embedHtml }}</pre>
          <p class="nb-fine"><template v-if="about.what === 'gist'">It opens the Gist, so what’s saved there later shows up too.<template v-if="isChanged"> Your unsaved changes aren’t in it.</template></template><template v-else-if="about.what === 'this'">The notebook is inside the tag, as it is now. It’s Markdown, so you can change it there.</template><template v-else>Your visitors start with nothing in it.</template> <a href="https://github.com/westc/myjs-notebook#attributes" target="_blank" rel="noopener">What else the tag can do</a></p>
          <div class="nb-choices">
            <button type="button" class="btn btn-small" @click="copy(embedHtml, 'Copied')"><nb-icon name="copy"></nb-icon> Copy</button>
            <button v-if="about.isPage" type="button" class="btn btn-small btn-ghost" @click="downloadText(embedHtml, 'text/html', 'html')">Download</button>
          </div>
        </template>
      </template>
    </div>
  </dialog>
*/
var template = Vue => {
const { createElementVNode: _createElementVNode, openBlock: _openBlock, createElementBlock: _createElementBlock, createCommentVNode: _createCommentVNode, toDisplayString: _toDisplayString, resolveComponent: _resolveComponent, createVNode: _createVNode, vModelText: _vModelText, withKeys: _withKeys, withDirectives: _withDirectives, normalizeClass: _normalizeClass, createTextVNode: _createTextVNode, createBlock: _createBlock, renderList: _renderList, Fragment: _Fragment, normalizeStyle: _normalizeStyle, withModifiers: _withModifiers, createStaticVNode: _createStaticVNode } = Vue;

const _hoisted_1 = {
  key: 0,
  class: "nb-wait"
};
const _hoisted_2 = {
  key: 1,
  class: "nb-wait"
};
const _hoisted_3 = {
  class: "nb-failure",
  role: "alert"
};
const _hoisted_4 = { key: 0 };
const _hoisted_5 = ["href"];
const _hoisted_6 = {
  key: 2,
  class: "nb-page"
};
const _hoisted_7 = { class: "nb-bar" };
const _hoisted_8 = ["href"];
const _hoisted_9 = ["onUpdate:modelValue", "maxlength", "onKeydown"];
const _hoisted_10 = { class: "nb-actions" };
const _hoisted_11 = ["onClick"];
const _hoisted_12 = ["disabled", "onClick"];
const _hoisted_13 = ["disabled", "title", "onClick"];
const _hoisted_14 = ["title", "onClick"];
const _hoisted_15 = ["aria-expanded", "onClick"];
const _hoisted_16 = { class: "nb-body" };
const _hoisted_17 = {
  key: 0,
  class: "nb-note"
};
const _hoisted_18 = ["href"];
const _hoisted_19 = {
  key: 1,
  class: "nb-note"
};
const _hoisted_20 = ["onClick"];
const _hoisted_21 = {
  key: 2,
  class: "nb-note is-failed",
  role: "alert"
};
const _hoisted_22 = {
  ref: "host",
  class: "nb-host"
};
const _hoisted_23 = ["id", "aria-label", "onPointerdown"];
const _hoisted_24 = { class: "nb-side" };
const _hoisted_25 = ["onClick"];
const _hoisted_26 = ["disabled", "title", "onClick"];
const _hoisted_27 = ["title"];
const _hoisted_28 = { class: "nb-main" };
const _hoisted_29 = {
  key: 0,
  class: "nb-box"
};
const _hoisted_30 = ["onDblclick"];
const _hoisted_31 = {
  key: 1,
  class: "nb-dim"
};
const _hoisted_32 = {
  key: 0,
  class: "nb-ran"
};
const _hoisted_33 = { key: 0 };
const _hoisted_34 = { key: 1 };
const _hoisted_35 = {
  key: 2,
  "data-output-area": ""
};
const _hoisted_36 = {
  class: "nb-tools",
  role: "toolbar",
  "aria-label": "Cell"
};
const _hoisted_37 = ["title", "aria-label", "onClick"];
const _hoisted_38 = ["title", "aria-label", "onClick"];
const _hoisted_39 = ["disabled", "onClick"];
const _hoisted_40 = ["disabled", "onClick"];
const _hoisted_41 = ["onClick"];
const _hoisted_42 = ["onClick"];
const _hoisted_43 = ["onClick"];
const _hoisted_44 = { class: "nb-foot" };
const _hoisted_45 = ["onClick"];
const _hoisted_46 = ["onKeydown"];
const _hoisted_47 = ["onClick"];
const _hoisted_48 = ["onClick"];
const _hoisted_49 = ["disabled", "onClick"];
const _hoisted_50 = ["onClick"];
const _hoisted_51 = ["onClick"];
const _hoisted_52 = ["href", "target", "onClick"];
const _hoisted_53 = ["onClick"];
const _hoisted_54 = ["onClick"];
const _hoisted_55 = ["onClick"];
const _hoisted_56 = ["onClick"];
const _hoisted_57 = ["onClick"];
const _hoisted_58 = ["onClick"];
const _hoisted_59 = {
  key: 4,
  ref: "toast",
  popover: "manual",
  class: "nb-toast",
  role: "status"
};
const _hoisted_60 = ["onClick"];
const _hoisted_61 = ["onClose", "onClick"];
const _hoisted_62 = { class: "nb-dialog-body" };
const _hoisted_63 = ["onClick"];
const _hoisted_64 = { class: "nb-keys" };
const _hoisted_65 = {
  id: "nb-dialog-title",
  class: "nb-about-name"
};
const _hoisted_66 = { class: "nb-tabs" };
const _hoisted_67 = ["aria-pressed", "onClick"];
const _hoisted_68 = ["aria-pressed", "onClick"];
const _hoisted_69 = { class: "nb-fine" };
const _hoisted_70 = { class: "nb-choices" };
const _hoisted_71 = {
  class: "nb-tabs",
  role: "group",
  "aria-label": "Which notebook"
};
const _hoisted_72 = ["aria-pressed", "onClick"];
const _hoisted_73 = ["aria-pressed", "onClick"];
const _hoisted_74 = ["aria-pressed", "onClick"];
const _hoisted_75 = {
  class: "nb-tabs",
  role: "group",
  "aria-label": "How much HTML"
};
const _hoisted_76 = ["aria-pressed", "onClick"];
const _hoisted_77 = ["aria-pressed", "onClick"];
const _hoisted_78 = {
  class: "nb-html",
  tabindex: "0",
  "aria-label": "HTML"
};
const _hoisted_79 = { class: "nb-fine" };
const _hoisted_80 = { class: "nb-choices" };
const _hoisted_81 = ["onClick"];
const _hoisted_82 = ["onClick"];

return function render(_ctx, _cache) {
  const _component_nb_icon = _resolveComponent("nb-icon");
  const _component_nb_editor = _resolveComponent("nb-editor");
  const _component_nb_markdown = _resolveComponent("nb-markdown");
  const _component_nb_outputs = _resolveComponent("nb-outputs");

  return (_openBlock(), _createElementBlock(_Fragment, null, [
    (_ctx.view === 'loading')
      ? (_openBlock(), _createElementBlock("div", _hoisted_1, [...(_cache[0] || (_cache[0] = [
          _createElementVNode("p", null, "Loading the notebook…", -1 /* CACHED */)
        ]))]))
      : (_ctx.view === 'failed')
        ? (_openBlock(), _createElementBlock("div", _hoisted_2, [
            _createElementVNode("p", _hoisted_3, _toDisplayString(_ctx.failure), 1 /* TEXT */),
            (_ctx.homeUrl)
              ? (_openBlock(), _createElementBlock("p", _hoisted_4, [
                  _createElementVNode("a", { href: _ctx.homeUrl }, "All notebooks", 8 /* PROPS */, _hoisted_5)
                ]))
              : _createCommentVNode("v-if", true)
          ]))
        : (_openBlock(), _createElementBlock("div", _hoisted_6, [
            _createElementVNode("div", _hoisted_7, [
              (_ctx.homeUrl)
                ? (_openBlock(), _createElementBlock("a", {
                    key: 0,
                    class: "nb-tool",
                    href: _ctx.homeUrl,
                    title: "All notebooks",
                    "aria-label": "All notebooks"
                  }, [
                    _createVNode(_component_nb_icon, { name: "back" })
                  ], 8 /* PROPS */, _hoisted_8))
                : _createCommentVNode("v-if", true),
              _withDirectives(_createElementVNode("input", {
                "onUpdate:modelValue": $event => ((_ctx.title) = $event),
                class: "nb-title",
                type: "text",
                maxlength: _ctx.titleMax,
                placeholder: "Untitled notebook",
                "aria-label": "Title",
                spellcheck: "false",
                autocomplete: "off",
                onKeydown: _withKeys($event => ($event.target.blur()), ["enter"])
              }, null, 40 /* PROPS, NEED_HYDRATION */, _hoisted_9), [
                [_vModelText, _ctx.title]
              ]),
              _createElementVNode("span", {
                class: _normalizeClass(['nb-status', _ctx.saveError ? 'is-failed' : '']),
                role: "status"
              }, _toDisplayString(_ctx.saveText), 3 /* TEXT, CLASS */),
              _createElementVNode("div", _hoisted_10, [
                (_ctx.isRunning)
                  ? (_openBlock(), _createElementBlock("button", {
                      key: 0,
                      type: "button",
                      class: "btn btn-small",
                      onClick: $event => (_ctx.runtime.stop())
                    }, [
                      _createVNode(_component_nb_icon, { name: "stop" }),
                      _cache[1] || (_cache[1] = _createTextVNode()),
                      _cache[2] || (_cache[2] = _createElementVNode("span", null, "Stop", -1 /* CACHED */))
                    ], 8 /* PROPS */, _hoisted_11))
                  : (_openBlock(), _createElementBlock("button", {
                      key: 1,
                      type: "button",
                      class: _normalizeClass(['btn btn-small', _ctx.canSave && _ctx.isChanged ? 'btn-ghost' : '']),
                      disabled: !_ctx.codeCount,
                      onClick: _ctx.runAll
                    }, [
                      _createVNode(_component_nb_icon, { name: "runAll" }),
                      _cache[3] || (_cache[3] = _createTextVNode()),
                      _cache[4] || (_cache[4] = _createElementVNode("span", null, "Run all", -1 /* CACHED */))
                    ], 10 /* CLASS, PROPS */, _hoisted_12)),
                (_ctx.canSave)
                  ? (_openBlock(), _createElementBlock("button", {
                      key: 2,
                      type: "button",
                      class: _normalizeClass(['btn btn-small nb-save', _ctx.isChanged ? '' : 'btn-ghost']),
                      disabled: _ctx.isSaving,
                      title: 'Save (' + _ctx.mod + ' + S)',
                      onClick: _ctx.save
                    }, [
                      (_ctx.storage.icon)
                        ? (_openBlock(), _createBlock(_component_nb_icon, {
                            key: 0,
                            name: _ctx.storage.icon
                          }, null, 8 /* PROPS */, ["name"]))
                        : _createCommentVNode("v-if", true),
                      _cache[5] || (_cache[5] = _createTextVNode()),
                      _createElementVNode("span", null, _toDisplayString(_ctx.storage.label || 'Save'), 1 /* TEXT */)
                    ], 10 /* CLASS, PROPS */, _hoisted_13))
                  : _createCommentVNode("v-if", true),
                (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(_ctx.actions, (action) => {
                  return (_openBlock(), _createElementBlock("button", {
                    key: action.label,
                    type: "button",
                    class: "btn btn-small btn-ghost",
                    title: action.label,
                    onClick: $event => (_ctx.act(action))
                  }, [
                    (action.icon)
                      ? (_openBlock(), _createBlock(_component_nb_icon, {
                          key: 0,
                          name: action.icon
                        }, null, 8 /* PROPS */, ["name"]))
                      : _createCommentVNode("v-if", true),
                    _cache[6] || (_cache[6] = _createTextVNode()),
                    _createElementVNode("span", {
                      class: _normalizeClass(action.icon ? 'nb-wide' : '')
                    }, _toDisplayString(action.label), 3 /* TEXT, CLASS */)
                  ], 8 /* PROPS */, _hoisted_14))
                }), 128 /* KEYED_FRAGMENT */)),
                _createElementVNode("button", {
                  type: "button",
                  class: "nb-tool",
                  "aria-label": "More",
                  title: "More",
                  "aria-haspopup": "menu",
                  "aria-expanded": _ctx.menu?.name === 'notebook',
                  onClick: _ctx.toggleMenu
                }, [
                  _createVNode(_component_nb_icon, { name: "more" })
                ], 8 /* PROPS */, _hoisted_15)
              ])
            ]),
            _createElementVNode("div", _hoisted_16, [
              (_ctx.note)
                ? (_openBlock(), _createElementBlock("p", _hoisted_17, [
                    _createTextVNode(_toDisplayString(_ctx.note.text) + " ", 1 /* TEXT */),
                    (_ctx.note.href)
                      ? (_openBlock(), _createElementBlock("a", {
                          key: 0,
                          href: _ctx.note.href,
                          target: "_blank",
                          rel: "noopener"
                        }, _toDisplayString(_ctx.note.link), 9 /* TEXT, PROPS */, _hoisted_18))
                      : _createCommentVNode("v-if", true)
                  ]))
                : _createCommentVNode("v-if", true),
              (_ctx.hasDraft && _ctx.isChanged && _ctx.source)
                ? (_openBlock(), _createElementBlock("p", _hoisted_19, [
                    _cache[7] || (_cache[7] = _createTextVNode("You changed this notebook, and the changes are only in this browser. ", -1 /* CACHED */)),
                    (_ctx.isDraftOld)
                      ? (_openBlock(), _createElementBlock(_Fragment, { key: 0 }, [
                          _createTextVNode("It has also been changed somewhere else since. ")
                        ], 64 /* STABLE_FRAGMENT */))
                      : _createCommentVNode("v-if", true),
                    _createElementVNode("button", {
                      type: "button",
                      class: "nb-link",
                      onClick: _ctx.discardDraft
                    }, "Discard my changes", 8 /* PROPS */, _hoisted_20)
                  ]))
                : _createCommentVNode("v-if", true),
              (_ctx.saveError)
                ? (_openBlock(), _createElementBlock("p", _hoisted_21, _toDisplayString(_ctx.saveError), 1 /* TEXT */))
                : _createCommentVNode("v-if", true),
              _createElementVNode("div", _hoisted_22, [
                (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(_ctx.cells, (cell, index) => {
                  return (_openBlock(), _createElementBlock("div", {
                    id: 'cell-' + cell.id,
                    key: cell.id,
                    tabindex: "-1",
                    role: "group",
                    "aria-label": (cell.type === 'code' ? 'Code' : 'Text') + ' cell ' + (index + 1),
                    class: _normalizeClass(['nb-cell', 'is-' + cell.type, _ctx.selected === cell.id ? 'is-selected' : '', _ctx.selected === cell.id && _ctx.isEditing ? 'is-editing' : '', cell.state ? 'is-' + cell.state : '']),
                    onPointerdown: $event => (_ctx.selected = cell.id)
                  }, [
                    _createElementVNode("div", _hoisted_24, [
                      (cell.type === 'code')
                        ? (_openBlock(), _createElementBlock(_Fragment, { key: 0 }, [
                            (cell.state === 'running')
                              ? (_openBlock(), _createElementBlock("button", {
                                  key: 0,
                                  type: "button",
                                  class: "nb-run is-stop",
                                  title: "Stop",
                                  "aria-label": "Stop",
                                  onClick: $event => (_ctx.runtime.stop())
                                }, [
                                  _createVNode(_component_nb_icon, { name: "stop" })
                                ], 8 /* PROPS */, _hoisted_25))
                              : (_openBlock(), _createElementBlock("button", {
                                  key: 1,
                                  type: "button",
                                  class: "nb-run",
                                  disabled: cell.state === 'waiting',
                                  title: 'Run (' + _ctx.mod + ' + Enter)',
                                  "aria-label": "Run this cell",
                                  onClick: $event => (_ctx.run(cell))
                                }, [
                                  _createVNode(_component_nb_icon, { name: "run" })
                                ], 8 /* PROPS */, _hoisted_26)),
                            _createElementVNode("span", {
                              class: "nb-exec",
                              title: cell.exec ? 'The order it ran in' : null
                            }, _toDisplayString(cell.state ? '[*]' : cell.exec ? '[' + cell.exec + ']' : '[ ]'), 9 /* TEXT, PROPS */, _hoisted_27)
                          ], 64 /* STABLE_FRAGMENT */))
                        : _createCommentVNode("v-if", true)
                    ]),
                    _createElementVNode("div", _hoisted_28, [
                      (cell.type === 'code' || cell.isWriting)
                        ? (_openBlock(), _createElementBlock("div", _hoisted_29, [
                            _createVNode(_component_nb_editor, {
                              ref_for: true,
                              ref: "editors",
                              "data-cell": cell.id,
                              "model-value": cell.source,
                              language: cell.type === 'code' ? 'javascript' : 'markdown',
                              label: cell.type === 'code' ? 'JavaScript' : 'Markdown',
                              placeholder: cell.type === 'code' ? (_ctx.cells.length === 1 ? 'Type JavaScript, then press Shift + Enter' : '') : 'Type text in Markdown, then press Shift + Enter',
                              "onUpdate:modelValue": $event => (_ctx.setSource(cell, $event)),
                              onCommand: $event => (_ctx.onEditorCommand(cell, $event)),
                              onFocus: $event => (_ctx.onEditorFocus(cell)),
                              onBlur: $event => (_ctx.onEditorBlur(cell))
                            }, null, 8 /* PROPS */, ["data-cell", "model-value", "language", "label", "placeholder", "onUpdate:modelValue", "onCommand", "onFocus", "onBlur"])
                          ]))
                        : (_openBlock(), _createElementBlock("div", {
                            key: 1,
                            class: "nb-text",
                            title: "Double-click to change it",
                            onDblclick: $event => (_ctx.edit(cell))
                          }, [
                            (cell.source.trim())
                              ? (_openBlock(), _createBlock(_component_nb_markdown, {
                                  key: 0,
                                  source: cell.source
                                }, null, 8 /* PROPS */, ["source"]))
                              : (_openBlock(), _createElementBlock("p", _hoisted_31, "Empty text. Double-click to write."))
                          ], 40 /* PROPS, NEED_HYDRATION */, _hoisted_30)),
                      (cell.type === 'code')
                        ? (_openBlock(), _createElementBlock("div", {
                            key: 2,
                            class: "nb-results",
                            style: _normalizeStyle(cell.keepHeight ? { minHeight: cell.keepHeight + 'px' } : null)
                          }, [
                            (_ctx.isStale(cell) || _ctx.time(cell))
                              ? (_openBlock(), _createElementBlock("p", _hoisted_32, [
                                  (_ctx.time(cell))
                                    ? (_openBlock(), _createElementBlock("span", _hoisted_33, _toDisplayString(_ctx.time(cell)), 1 /* TEXT */))
                                    : _createCommentVNode("v-if", true),
                                  (_ctx.isStale(cell))
                                    ? (_openBlock(), _createElementBlock("span", _hoisted_34, "Changed since it ran"))
                                    : _createCommentVNode("v-if", true)
                                ]))
                              : _createCommentVNode("v-if", true),
                            (cell.items.length || cell.more)
                              ? (_openBlock(), _createBlock(_component_nb_outputs, {
                                  key: 1,
                                  cell: cell
                                }, null, 8 /* PROPS */, ["cell"]))
                              : (_openBlock(), _createElementBlock("div", _hoisted_35))
                          ], 4 /* STYLE */))
                        : _createCommentVNode("v-if", true)
                    ]),
                    _createElementVNode("div", _hoisted_36, [
                      (cell.type === 'text')
                        ? (_openBlock(), _createElementBlock("button", {
                            key: 0,
                            type: "button",
                            class: "nb-tool",
                            title: cell.isWriting ? 'Done (Shift + Enter)' : 'Change the text (Enter)',
                            "aria-label": cell.isWriting ? 'Done' : 'Change the text',
                            onClick: $event => (cell.isWriting ? _ctx.run(cell) : _ctx.edit(cell))
                          }, [
                            _createVNode(_component_nb_icon, {
                              name: cell.isWriting ? 'check' : 'edit'
                            }, null, 8 /* PROPS */, ["name"])
                          ], 8 /* PROPS */, _hoisted_37))
                        : _createCommentVNode("v-if", true),
                      _createElementVNode("button", {
                        type: "button",
                        class: "nb-tool",
                        title: cell.type === 'code' ? 'Turn into text (M)' : 'Turn into code (Y)',
                        "aria-label": cell.type === 'code' ? 'Turn into text' : 'Turn into code',
                        onClick: $event => (_ctx.setType(cell, cell.type === 'code' ? 'text' : 'code'))
                      }, [
                        _createVNode(_component_nb_icon, {
                          name: cell.type === 'code' ? 'text' : 'code'
                        }, null, 8 /* PROPS */, ["name"])
                      ], 8 /* PROPS */, _hoisted_38),
                      _createElementVNode("button", {
                        type: "button",
                        class: "nb-tool",
                        title: "Move up",
                        "aria-label": "Move up",
                        disabled: index === 0,
                        onClick: $event => (_ctx.move(cell, -1))
                      }, [
                        _createVNode(_component_nb_icon, { name: "up" })
                      ], 8 /* PROPS */, _hoisted_39),
                      _createElementVNode("button", {
                        type: "button",
                        class: "nb-tool",
                        title: "Move down",
                        "aria-label": "Move down",
                        disabled: index === _ctx.cells.length - 1,
                        onClick: $event => (_ctx.move(cell, 1))
                      }, [
                        _createVNode(_component_nb_icon, { name: "down" })
                      ], 8 /* PROPS */, _hoisted_40),
                      _createElementVNode("button", {
                        type: "button",
                        class: "nb-tool",
                        title: "Delete (D, D)",
                        "aria-label": "Delete",
                        onClick: $event => (_ctx.remove(cell))
                      }, [
                        _createVNode(_component_nb_icon, { name: "trash" })
                      ], 8 /* PROPS */, _hoisted_41)
                    ]),
                    _createElementVNode("div", {
                      class: _normalizeClass(['nb-add', index === _ctx.cells.length - 1 ? 'is-last' : ''])
                    }, [
                      _createElementVNode("button", {
                        type: "button",
                        class: "nb-add-button",
                        onClick: $event => (_ctx.insert(index + 1, 'code'))
                      }, [
                        _createVNode(_component_nb_icon, { name: "plus" }),
                        _cache[8] || (_cache[8] = _createTextVNode(" Code", -1 /* CACHED */))
                      ], 8 /* PROPS */, _hoisted_42),
                      _createElementVNode("button", {
                        type: "button",
                        class: "nb-add-button",
                        onClick: $event => (_ctx.insert(index + 1, 'text'))
                      }, [
                        _createVNode(_component_nb_icon, { name: "plus" }),
                        _cache[9] || (_cache[9] = _createTextVNode(" Text", -1 /* CACHED */))
                      ], 8 /* PROPS */, _hoisted_43)
                    ], 2 /* CLASS */)
                  ], 42 /* CLASS, PROPS, NEED_HYDRATION */, _hoisted_23))
                }), 128 /* KEYED_FRAGMENT */))
              ], 512 /* NEED_PATCH */)
            ]),
            _createElementVNode("div", _hoisted_44, [
              _createElementVNode("button", {
                type: "button",
                class: "nb-brand",
                title: "About MyJS Notebook",
                onClick: $event => (_ctx.openAbout('about'))
              }, [
                _createVNode(_component_nb_icon, { name: "logo" }),
                _cache[10] || (_cache[10] = _createTextVNode(" MyJS Notebook", -1 /* CACHED */))
              ], 8 /* PROPS */, _hoisted_45)
            ])
          ])),
    (_ctx.menu)
      ? (_openBlock(), _createElementBlock("div", {
          key: 3,
          ref: "menu",
          popover: "manual",
          class: "nb-menu",
          role: "menu",
          style: _normalizeStyle({ left: _ctx.menu.x + 'px', top: _ctx.menu.y + 'px' }),
          onKeydown: _ctx.onMenuKey
        }, [
          (_ctx.menu.name === 'notebook')
            ? (_openBlock(), _createElementBlock(_Fragment, { key: 0 }, [
                _createElementVNode("button", {
                  type: "button",
                  role: "menuitem",
                  onClick: $event => (_ctx.choose(() => _ctx.restart()))
                }, "Restart (forget the variables)", 8 /* PROPS */, _hoisted_47),
                _createElementVNode("button", {
                  type: "button",
                  role: "menuitem",
                  onClick: $event => (_ctx.choose(() => _ctx.restart(true)))
                }, "Restart and run all", 8 /* PROPS */, _hoisted_48),
                _createElementVNode("button", {
                  type: "button",
                  role: "menuitem",
                  disabled: !_ctx.hasResults,
                  onClick: $event => (_ctx.choose(() => _ctx.clearResults(_ctx.cells)))
                }, "Clear all results", 8 /* PROPS */, _hoisted_49),
                _cache[12] || (_cache[12] = _createElementVNode("hr", null, null, -1 /* CACHED */)),
                _createElementVNode("button", {
                  type: "button",
                  role: "menuitem",
                  onClick: _ctx.download
                }, "Download as Markdown", 8 /* PROPS */, _hoisted_50),
                _createElementVNode("button", {
                  type: "button",
                  role: "menuitem",
                  onClick: $event => (_ctx.openDialog('keys'))
                }, "Keyboard shortcuts", 8 /* PROPS */, _hoisted_51),
                (_ctx.menuItems.length)
                  ? (_openBlock(), _createElementBlock(_Fragment, { key: 0 }, [
                      _cache[11] || (_cache[11] = _createElementVNode("hr", null, null, -1 /* CACHED */)),
                      (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(_ctx.menuItems, (item) => {
                        return (_openBlock(), _createElementBlock(_Fragment, {
                          key: item.label
                        }, [
                          (item.href)
                            ? (_openBlock(), _createElementBlock("a", {
                                key: 0,
                                role: "menuitem",
                                href: item.href,
                                target: item.isNewTab ? '_blank' : null,
                                rel: "noopener",
                                onClick: $event => (_ctx.menu = null)
                              }, _toDisplayString(item.label), 9 /* TEXT, PROPS */, _hoisted_52))
                            : (_openBlock(), _createElementBlock("button", {
                                key: 1,
                                type: "button",
                                role: "menuitem",
                                class: _normalizeClass(item.isDanger ? 'is-danger' : ''),
                                onClick: $event => (_ctx.act(item))
                              }, _toDisplayString(item.label), 11 /* TEXT, CLASS, PROPS */, _hoisted_53))
                        ], 64 /* STABLE_FRAGMENT */))
                      }), 128 /* KEYED_FRAGMENT */))
                    ], 64 /* STABLE_FRAGMENT */))
                  : _createCommentVNode("v-if", true),
                _cache[13] || (_cache[13] = _createElementVNode("hr", null, null, -1 /* CACHED */)),
                _createElementVNode("button", {
                  type: "button",
                  role: "menuitem",
                  onClick: $event => (_ctx.openAbout('page'))
                }, "Add it to a page", 8 /* PROPS */, _hoisted_54),
                _createElementVNode("button", {
                  type: "button",
                  role: "menuitem",
                  onClick: $event => (_ctx.openAbout('about'))
                }, "About MyJS Notebook", 8 /* PROPS */, _hoisted_55)
              ], 64 /* STABLE_FRAGMENT */))
            : (_openBlock(), _createElementBlock(_Fragment, { key: 1 }, [
                _createElementVNode("button", {
                  type: "button",
                  role: "menuitem",
                  onClick: _ctx.copyValue
                }, _toDisplayString(_ctx.menu.details.value.isPrimitive || !_ctx.menu.details.cell.isLive ? 'Copy' : 'Copy as JSON'), 9 /* TEXT, PROPS */, _hoisted_56),
                (_ctx.menu.details.keys?.length)
                  ? (_openBlock(), _createElementBlock("button", {
                      key: 0,
                      type: "button",
                      role: "menuitem",
                      onClick: _ctx.copyKeys
                    }, "Copy the path to it", 8 /* PROPS */, _hoisted_57))
                  : _createCommentVNode("v-if", true),
                (_ctx.menu.details.cell.isLive)
                  ? (_openBlock(), _createElementBlock("button", {
                      key: 1,
                      type: "button",
                      role: "menuitem",
                      onClick: _ctx.keepValue
                    }, "Keep in a variable", 8 /* PROPS */, _hoisted_58))
                  : _createCommentVNode("v-if", true)
              ], 64 /* STABLE_FRAGMENT */))
        ], 44 /* STYLE, PROPS, NEED_HYDRATION */, _hoisted_46))
      : _createCommentVNode("v-if", true),
    (_ctx.toast)
      ? (_openBlock(), _createElementBlock("div", _hoisted_59, [
          _createTextVNode(_toDisplayString(_ctx.toast.text) + " ", 1 /* TEXT */),
          (_ctx.toast.action)
            ? (_openBlock(), _createElementBlock("button", {
                key: 0,
                type: "button",
                onClick: $event => (_ctx.toast.action.act())
              }, _toDisplayString(_ctx.toast.action.label), 9 /* TEXT, PROPS */, _hoisted_60))
            : _createCommentVNode("v-if", true)
        ], 512 /* NEED_PATCH */))
      : _createCommentVNode("v-if", true),
    (_ctx.dialog)
      ? (_openBlock(), _createElementBlock("dialog", {
          key: 5,
          ref: "dialog",
          class: _normalizeClass(['nb-dialog', _ctx.dialog === 'about' && _ctx.about.tab === 'page' ? 'is-wide' : '']),
          "aria-labelledby": "nb-dialog-title",
          onClose: _ctx.onDialogClosed,
          onClick: _withModifiers(_ctx.closeDialog, ["self"])
        }, [
          _createElementVNode("div", _hoisted_62, [
            _createElementVNode("button", {
              type: "button",
              class: "nb-dialog-close",
              "aria-label": "Close",
              onClick: _ctx.closeDialog
            }, [
              _createVNode(_component_nb_icon, { name: "close" })
            ], 8 /* PROPS */, _hoisted_63),
            (_ctx.dialog === 'keys')
              ? (_openBlock(), _createElementBlock(_Fragment, { key: 0 }, [
                  _cache[22] || (_cache[22] = _createElementVNode("h2", { id: "nb-dialog-title" }, "Keyboard shortcuts", -1 /* CACHED */)),
                  _createElementVNode("dl", _hoisted_64, [
                    _cache[20] || (_cache[20] = _createElementVNode("div", null, [
                      _createElementVNode("dt", null, [
                        _createElementVNode("kbd", null, "Shift"),
                        _createTextVNode(),
                        _createElementVNode("kbd", null, "Enter")
                      ]),
                      _createElementVNode("dd", null, "Run the cell and go to the next one")
                    ], -1 /* CACHED */)),
                    _createElementVNode("div", null, [
                      _createElementVNode("dt", null, [
                        _createElementVNode("kbd", null, _toDisplayString(_ctx.mod), 1 /* TEXT */),
                        _cache[14] || (_cache[14] = _createTextVNode()),
                        _cache[15] || (_cache[15] = _createElementVNode("kbd", null, "Enter", -1 /* CACHED */))
                      ]),
                      _cache[16] || (_cache[16] = _createElementVNode("dd", null, "Run the cell and stay", -1 /* CACHED */))
                    ]),
                    _createElementVNode("div", null, [
                      _createElementVNode("dt", null, [
                        _createElementVNode("kbd", null, _toDisplayString(_ctx.alt), 1 /* TEXT */),
                        _cache[17] || (_cache[17] = _createTextVNode()),
                        _cache[18] || (_cache[18] = _createElementVNode("kbd", null, "Enter", -1 /* CACHED */))
                      ]),
                      _cache[19] || (_cache[19] = _createElementVNode("dd", null, "Run the cell and add one below", -1 /* CACHED */))
                    ]),
                    _cache[21] || (_cache[21] = _createStaticVNode("<div><dt><kbd>Esc</kbd></dt><dd>Stop typing, to use the keys below</dd></div><div><dt><kbd>Enter</kbd></dt><dd>Type in the selected cell</dd></div><div><dt><kbd>↑</kbd> <kbd>↓</kbd></dt><dd>Go to another cell</dd></div><div><dt><kbd>A</kbd> <kbd>B</kbd></dt><dd>Add a cell above or below</dd></div><div><dt><kbd>M</kbd> <kbd>Y</kbd></dt><dd>Turn the cell into text or code</dd></div><div><dt><kbd>D</kbd> <kbd>D</kbd></dt><dd>Delete the cell</dd></div><div><dt><kbd>Z</kbd></dt><dd>Bring back the last deleted cell</dd></div>", 7))
                  ])
                ], 64 /* STABLE_FRAGMENT */))
              : (_openBlock(), _createElementBlock(_Fragment, { key: 1 }, [
                  _createElementVNode("h2", _hoisted_65, [
                    _createVNode(_component_nb_icon, { name: "logo" }),
                    _cache[23] || (_cache[23] = _createTextVNode(" MyJS Notebook", -1 /* CACHED */))
                  ]),
                  _createElementVNode("div", _hoisted_66, [
                    _createElementVNode("button", {
                      type: "button",
                      "aria-pressed": _ctx.about.tab === 'about',
                      onClick: $event => (_ctx.about.tab = 'about')
                    }, "About", 8 /* PROPS */, _hoisted_67),
                    _createElementVNode("button", {
                      type: "button",
                      "aria-pressed": _ctx.about.tab === 'page',
                      onClick: $event => (_ctx.about.tab = 'page')
                    }, "Add it to a page", 8 /* PROPS */, _hoisted_68)
                  ]),
                  (_ctx.about.tab === 'about')
                    ? (_openBlock(), _createElementBlock(_Fragment, { key: 0 }, [
                        _cache[24] || (_cache[24] = _createStaticVNode("<p>A JavaScript notebook that anyone can put on their own page with one script tag. The code in it runs in a closed-off frame, away from the page.</p><p class=\"nb-links\"><a href=\"https://westc.github.io/myjs-notebook/\" target=\"_blank\" rel=\"noopener\">Website</a><a href=\"https://github.com/westc/myjs-notebook#readme\" target=\"_blank\" rel=\"noopener\">Documentation</a><a href=\"https://github.com/westc/myjs-notebook\" target=\"_blank\" rel=\"noopener\">GitHub</a><a href=\"https://github.com/westc/myjs-notebook/issues\" target=\"_blank\" rel=\"noopener\">Report an issue</a></p>", 2)),
                        _createElementVNode("p", _hoisted_69, "Version " + _toDisplayString(_ctx.scriptVersion) + " · MIT License © 2026-present Chris West", 1 /* TEXT */)
                      ], 64 /* STABLE_FRAGMENT */))
                    : (_openBlock(), _createElementBlock(_Fragment, { key: 1 }, [
                        _createElementVNode("p", null, _toDisplayString(_ctx.about.isPage ? 'Save this as an .html file, and it’s a page with only the notebook.' : 'Paste this into your page’s HTML, where the notebook should be.'), 1 /* TEXT */),
                        _createElementVNode("div", _hoisted_70, [
                          _createElementVNode("div", _hoisted_71, [
                            (_ctx.about.gist)
                              ? (_openBlock(), _createElementBlock("button", {
                                  key: 0,
                                  type: "button",
                                  "aria-pressed": _ctx.about.what === 'gist',
                                  onClick: $event => (_ctx.about.what = 'gist')
                                }, "From its Gist", 8 /* PROPS */, _hoisted_72))
                              : _createCommentVNode("v-if", true),
                            _createElementVNode("button", {
                              type: "button",
                              "aria-pressed": _ctx.about.what === 'this',
                              onClick: $event => (_ctx.about.what = 'this')
                            }, "This notebook", 8 /* PROPS */, _hoisted_73),
                            _createElementVNode("button", {
                              type: "button",
                              "aria-pressed": _ctx.about.what === 'empty',
                              onClick: $event => (_ctx.about.what = 'empty')
                            }, "An empty one", 8 /* PROPS */, _hoisted_74)
                          ]),
                          _createElementVNode("div", _hoisted_75, [
                            _createElementVNode("button", {
                              type: "button",
                              "aria-pressed": !_ctx.about.isPage,
                              onClick: $event => (_ctx.about.isPage = false)
                            }, "Script tag", 8 /* PROPS */, _hoisted_76),
                            _createElementVNode("button", {
                              type: "button",
                              "aria-pressed": _ctx.about.isPage,
                              onClick: $event => (_ctx.about.isPage = true)
                            }, "Whole page", 8 /* PROPS */, _hoisted_77)
                          ])
                        ]),
                        _createElementVNode("pre", _hoisted_78, _toDisplayString(_ctx.embedHtml), 1 /* TEXT */),
                        _createElementVNode("p", _hoisted_79, [
                          (_ctx.about.what === 'gist')
                            ? (_openBlock(), _createElementBlock(_Fragment, { key: 0 }, [
                                _cache[25] || (_cache[25] = _createTextVNode("It opens the Gist, so what’s saved there later shows up too.", -1 /* CACHED */)),
                                (_ctx.isChanged)
                                  ? (_openBlock(), _createElementBlock(_Fragment, { key: 0 }, [
                                      _createTextVNode(" Your unsaved changes aren’t in it.")
                                    ], 64 /* STABLE_FRAGMENT */))
                                  : _createCommentVNode("v-if", true)
                              ], 64 /* STABLE_FRAGMENT */))
                            : (_ctx.about.what === 'this')
                              ? (_openBlock(), _createElementBlock(_Fragment, { key: 1 }, [
                                  _createTextVNode("The notebook is inside the tag, as it is now. It’s Markdown, so you can change it there.")
                                ], 64 /* STABLE_FRAGMENT */))
                              : (_openBlock(), _createElementBlock(_Fragment, { key: 2 }, [
                                  _createTextVNode("Your visitors start with nothing in it.")
                                ], 64 /* STABLE_FRAGMENT */)),
                          _cache[26] || (_cache[26] = _createTextVNode()),
                          _cache[27] || (_cache[27] = _createElementVNode("a", {
                            href: "https://github.com/westc/myjs-notebook#attributes",
                            target: "_blank",
                            rel: "noopener"
                          }, "What else the tag can do", -1 /* CACHED */))
                        ]),
                        _createElementVNode("div", _hoisted_80, [
                          _createElementVNode("button", {
                            type: "button",
                            class: "btn btn-small",
                            onClick: $event => (_ctx.copy(_ctx.embedHtml, 'Copied'))
                          }, [
                            _createVNode(_component_nb_icon, { name: "copy" }),
                            _cache[28] || (_cache[28] = _createTextVNode(" Copy", -1 /* CACHED */))
                          ], 8 /* PROPS */, _hoisted_81),
                          (_ctx.about.isPage)
                            ? (_openBlock(), _createElementBlock("button", {
                                key: 0,
                                type: "button",
                                class: "btn btn-small btn-ghost",
                                onClick: $event => (_ctx.downloadText(_ctx.embedHtml, 'text/html', 'html'))
                              }, "Download", 8 /* PROPS */, _hoisted_82))
                            : _createCommentVNode("v-if", true)
                        ])
                      ], 64 /* STABLE_FRAGMENT */))
                ], 64 /* STABLE_FRAGMENT */))
          ])
        ], 42 /* CLASS, PROPS, NEED_HYDRATION */, _hoisted_61))
      : _createCommentVNode("v-if", true)
  ], 64 /* STABLE_FRAGMENT */))
}
};

/* ==================== runner.js ==================== */

/* Runs a notebook's cells. This is inside a sandboxed frame (see runtime.js),
   away from the site: it can't see the page, its cookies or its storage. It
   gets code from the page and sends back descriptions of what the code logged
   and returned; what the code draws (elements) is shown by the frame itself.

   How values are described is from MyJS Pad's runner: the page asks for what's
   inside a value, by its path, when someone opens it. */
var runnerCode = `(${() => {
  'use strict';

  // The code can change anything here, so what this needs is kept first
  const page = window.parent;
  const nativeSetTimeout = window.setTimeout.bind(window);
  const nativeClearTimeout = window.clearTimeout.bind(window);
  const nativeSetInterval = window.setInterval.bind(window);
  const nativeClearInterval = window.clearInterval.bind(window);
  const nativeFrame = window.requestAnimationFrame.bind(window);
  const nativeCancelFrame = window.cancelAnimationFrame.bind(window);
  const nativeEval = window.eval; // called by another name, so it runs in the global scope
  const { Node, Promise, Map, Set, Error, JSON, Date, ResizeObserver, MutationObserver, performance } = window;
  const nativeConsole = { ...console };
  /**
   * Sends the page a message.
   *
   * @param {{type: string}} message
   * @returns {void}
   */
  const send = message => page.postMessage(message, '*');

  const ITEMS_MAX = 500; // that a run can show; the rest are counted
  const TEXT_MAX = 100_000;
  const ENTRIES_MAX = 1000;
  const SNAPSHOT_MAX = 200_000;
  const LOOP_SECONDS = 15;

  /* ---------- Names ---------- */

  // The browser's own names, which cells' variables can't replace (see compile.js)
  /** @type {Set<string>} */
  const browserNames = new Set();
  for (let object = window; object && object !== Object.prototype; object = Object.getPrototypeOf(object)) {
    Object.getOwnPropertyNames(object).forEach(name => browserNames.add(name));
  }
  /**
   * Variables whose names the browser uses, which can't be on the window (see compile.js).
   *
   * @type {Object<string, *>}
   */
  const setAside = Object.create(null);

  /* ---------- Runs ---------- */

  // A run is one time that a cell runs. Running a cell again ends its last
  // run: its timers stop, and what it still logs goes nowhere.
  /** @type {Map<string, Run>} */
  const runs = new Map(); // by cell id
  /** @type {Map<number, Run>} */
  const runsByNumber = new Map(); // by the [number] beside the cell
  /**
   * The run whose code is running now.
   *
   * @type {Run|null}
   */
  let current = null;
  /**
   * The last one that started.
   *
   * @type {Run|null}
   */
  let lastRun = null;
  // Who something belongs to when it isn't in a cell's own code: a promise's
  // callback after the cell finished, say
  /** @returns {Run|null} */
  const owner = () => current ?? lastRun;
  /** What a run's promise fails with when it's stopped. */
  const STOPPED = { stopped: true };

  /** One time that a cell runs, with everything that it left going. */
  class Run {
    /**
     * @param {number} id
     * @param {string} cell  The cell's id
     */
    constructor(id, cell) {
      this.id = id;
      this.cell = cell;
      this.isOver = false;
      this.timers = new Set();
      this.intervals = new Set();
      this.frames = new Set();
      this.listeners = [];
      this.logs = new Map();
      this.itemCount = 0;
      this.logCount = 0;
      this.counts = {};
      this.timings = {};
      this.groups = [];
      this.groupCount = 0;
      this.slots = new Set();
      this.shown = new WeakSet();
      this.stopped = new Promise((resolve, reject) => { this.stop = () => reject(STOPPED); });
      this.stopped.catch(() => {});
      this.console = makeConsole(this);
      this.display = makeDisplay(this);
    }

    /**
     * Adds to what's shown under the cell.
     *
     * @param {OutputItem} [item]  Only left out past the most that are shown, to count one more
     * @returns {void}
     */
    show(item) {
      if (this.isOver) {
        return;
      }
      if (++this.itemCount > ITEMS_MAX) {
        this.more ??= nativeSetTimeout(() => {
          this.more = undefined;
          send({ type: 'more', run: this.id, cell: this.cell, count: this.itemCount - ITEMS_MAX });
        }, 100);
        return;
      }
      send({ type: 'output', run: this.id, cell: this.cell, item });
    }

    /**
     * Takes away everything that's shown under the cell.
     *
     * @returns {void}
     */
    clear() {
      nativeClearTimeout(this.more);
      this.more = undefined;
      this.itemCount = 0;
      this.logs.clear();
      this.groups = [];
      this.slots.forEach(removeSlot);
      this.slots.clear();
      if (!this.isOver) {
        send({ type: 'clear', run: this.id, cell: this.cell });
      }
    }

    /**
     * Stops what it left going, but keeps what it shows.
     *
     * @returns {void}
     */
    end() {
      this.isOver = true;
      nativeClearTimeout(this.more);
      this.timers.forEach(nativeClearTimeout);
      this.intervals.forEach(nativeClearInterval);
      this.frames.forEach(nativeCancelFrame);
      this.listeners.forEach(({ target, args }) => nativeRemove.apply(target, args));
    }
  }

  // Calls something for a run, so that its timers and logs are the run's
  /**
   * Calls something for a run, so that its timers and logs are the run's.
   *
   * @param {Run|null} run
   * @param {Function|string} f  Timers can also be given code as text
   * @param {function(): void} [before]  Called first, even if the run is over
   * @returns {Function}
   */
  const callback = (run, f, before) => function (...args) {
    before?.();
    if (run?.isOver) {
      return undefined;
    }
    const previous = current;
    current = run;
    try {
      return typeof f === 'function' ? f.apply(this, args) : (0, nativeEval)(String(f));
    } finally {
      current = previous;
    }
  };

  /**
   * The browser's, but stopped when the cell runs again.
   *
   * @param {Function|string} f
   * @param {number} [ms]
   * @param {...*} args
   * @returns {number}
   */
  window.setTimeout = function setTimeout(f, ms, ...args) {
    const run = owner();
    const id = nativeSetTimeout(callback(run, f, () => run?.timers.delete(id)), ms, ...args);
    run?.timers.add(id);
    return id;
  };
  /**
   * The browser's, but stopped when the cell runs again.
   *
   * @param {Function|string} f
   * @param {number} [ms]
   * @param {...*} args
   * @returns {number}
   */
  window.setInterval = function setInterval(f, ms, ...args) {
    const run = owner();
    const id = nativeSetInterval(callback(run, f), ms, ...args);
    run?.intervals.add(id);
    return id;
  };
  /**
   * The browser's, but stopped when the cell runs again.
   *
   * @param {FrameRequestCallback} f
   * @returns {number}
   */
  window.requestAnimationFrame = function requestAnimationFrame(f) {
    const run = owner();
    const id = nativeFrame(callback(run, f, () => run?.frames.delete(id)));
    run?.frames.add(id);
    return id;
  };

  // What a cell listens to on the whole frame (keys, mostly) stops when the
  // cell runs again. What it adds to its own elements goes away with them.
  const nativeAdd = EventTarget.prototype.addEventListener;
  const nativeRemove = EventTarget.prototype.removeEventListener;
  /**
   * @param {...*} args  The browser's own
   * @returns {void}
   */
  EventTarget.prototype.addEventListener = function addEventListener(...args) {
    const target = this ?? window;
    if (current && (target === window || target === document || target === document.body)) {
      current.listeners.push({ target, args });
    }
    return nativeAdd.apply(target, args);
  };

  /* ---------- Endless loops ---------- */

  // Chrome gives the frame a process of its own, so the page can stop it. In
  // other browsers an endless loop would freeze the page too, so there every
  // loop calls this (see compile.js), and it ends those that don't let up.
  const channel = new MessageChannel();
  let blockedSince = 0;
  let steps = 0;
  channel.port1.onmessage = () => { blockedSince = 0; };
  /**
   * Called by every loop, where loops are checked.
   *
   * @returns {void}
   * @throws {RangeError} If the loop has kept the page frozen for too long
   */
  function loop() {
    if (++steps % 1000) {
      return;
    }
    const now = performance.now();
    if (!blockedSince) {
      blockedSince = now;
      channel.port2.postMessage(0);
    } else if (now - blockedSince > LOOP_SECONDS * 1000) {
      blockedSince = 0;
      throw new RangeError(`Stopped a loop that kept the page frozen for ${LOOP_SECONDS} seconds. Is it endless?`);
    }
  }

  /* ---------- Running code ---------- */

  /**
   * Gets something that a cell imports from a module.
   *
   * @param {object} module
   * @param {string} name
   * @param {string} from  What the cell called the module, for the error
   * @returns {*}
   * @throws {SyntaxError} If the module doesn't have it
   */
  function pick(module, name, from) {
    if (name in module) {
      return module[name];
    }
    // Older packages have everything in their default export
    if (module.default != null && name in Object(module.default)) {
      return module.default[name];
    }
    throw new SyntaxError(name === 'default' ? `${from} doesn’t have a default export. Try: import * as name from '${from}'` : `${from} doesn’t export “${name}”`);
  }

  // Errors only say which cell they're from if its code has a name. Chrome
  // names evaluated code by its sourceURL, but Safari doesn't: there it's loaded
  // as a script of its own, whose address stands for the cell.
  /** @type {Map<string, string>} */
  const scripts = new Map(); // address → cell-3.js
  /**
   * Turns a cell's code into the function that runs it.
   *
   * @param {string} code  From compileCell()
   * @param {number} exec
   * @param {boolean} asScript
   * @returns {Function|Promise<Function>} A promise only with asScript
   */
  function load(code, exec, asScript) {
    /** @returns {Function} The cell's function */
    const evaluate = () => (0, nativeEval)(`${code}\n//# sourceURL=cell-${exec}.js`);
    if (!asScript) {
      return evaluate();
    }
    return new Promise(resolve => {
      const url = URL.createObjectURL(new Blob([`window.$notebookCell = ${code}`], { type: 'text/javascript' }));
      scripts.set(url, `cell-${exec}.js`);
      const script = document.createElement('script');
      script.crossOrigin = 'anonymous';
      script.onload = () => {
        const f = window.$notebookCell;
        delete window.$notebookCell;
        resolve(f);
      };
      script.onerror = () => resolve(evaluate());
      script.src = url;
      document.head.append(script);
      script.remove();
    });
  }
  /**
   * Turns the addresses of cells' scripts into cell-3.js and so on.
   *
   * @param {string} text
   * @returns {string}
   */
  const nameCells = text => text.replace(/blob:[^\s)]*?(?=:\d+:\d+|\s|$)/g, url => scripts.get(url) ?? url);

  /**
   * Runs a cell, and tells the page how it went.
   *
   * @param {RunMessage} message
   * @returns {Promise<void>}
   */
  async function runCode({ run: id, cell, exec, code, names, asScript }) {
    const last = runs.get(cell);
    if (last) {
      last.end();
      last.clear();
    }
    const run = new Run(id, cell);
    runs.set(cell, run);
    runsByNumber.set(exec, run);
    names.forEach(name => {
      if (!(name in setAside)) {
        setAside[name] = undefined;
      }
    });

    const started = performance.now();
    let status = 'ok';
    // It stays the current one while it waits (cells run one at a time)
    current = lastRun = run;
    try {
      let f = load(code, exec, asScript);
      if (asScript) {
        f = await f;
      }
      if (names.length) {
        f = f(setAside);
      }
      const result = await Promise.race([f.call(window, pick, loop, run.console, run.display), run.stopped]);
      if (result) {
        showResult(run, result.value instanceof Promise ? await Promise.race([result.value, run.stopped]) : result.value);
      }
    } catch (error) {
      if (error === STOPPED) {
        status = 'stopped';
        run.end();
      } else {
        status = 'error';
        showError(run, error);
      }
    }
    if (current === run) {
      current = null;
    }
    send({ type: 'done', run: id, cell, status, ms: performance.now() - started });
  }

  /**
   * Shows what a cell ended with, if it's something.
   *
   * @param {Run} run
   * @param {*} value
   * @returns {void}
   */
  function showResult(run, value) {
    if (isNewNode(value)) {
      showNode(run, value);
    } else if (value !== undefined && !(value instanceof Node && run.shown.has(value))) {
      // Like in the browser's console, strings are quoted (but logged ones aren't)
      log(run, 'result', [value], {}, typeof value === 'string' ? 1 : 0);
    }
  }

  /**
   * @param {Run} run
   * @param {*} error  Code can throw anything
   * @param {boolean} [isInPromise]  Whether nobody was waiting for it
   * @returns {void}
   */
  function showError(run, error, isInPromise) {
    run.show({ kind: 'error', text: (isInPromise ? 'In a promise: ' : '') + describeError(error) });
  }

  /**
   * @param {*} error
   * @returns {string} Its message, where it happened, and what caused it
   */
  function describeError(error) {
    if (!(error instanceof Error) && typeof error?.stack !== 'string') {
      try {
        return `Uncaught ${getPreviewParts(error, 1).map(part => part[1]).join('')}`;
      } catch {
        return 'Uncaught error';
      }
    }
    const heading = `${error.name}: ${error.message}`;
    const stack = nameCells(String(error.stack ?? ''));
    // (Safari's and Firefox's stacks don't start with the message)
    const lines = cleanStack(stack.startsWith(heading) ? stack.slice(heading.length) : stack.replace(/^[^\n]*(Error|Exception)\b[^\n]*\n(?=\s+at )/, ''));
    const cause = error.cause === undefined ? '' : `\nCaused by ${describeError(error.cause)}`;
    return cut(`${heading}${lines && `\n${lines}`}${cause}`);
  }

  /**
   * Leaves only the lines about cells and packages, not the ones about this file.
   *
   * @param {string} stack
   * @returns {string}
   */
  function cleanStack(stack) {
    return stack.split('\n')
      .filter(line => line.trim() && (/cell-\d+\.js/.test(line) || !/about:srcdoc|<anonymous>|\[native code\]|\(index \d+\)|^[^@/]*@?$/.test(line)))
      .join('\n');
  }

  // Errors in callbacks (timers, clicks) are shown under the cell they come from
  /**
   * @param {*} error
   * @param {string} [file]  The file that the browser says it's from
   * @returns {Run|null|undefined}
   */
  function runOfError(error, file) {
    const [, number] = /cell-(\d+)\.js/.exec(nameCells(`${error?.stack ?? ''} ${file ?? ''}`)) ?? [];
    return runsByNumber.get(Number(number)) ?? owner();
  }
  nativeAdd.call(window, 'error', event => {
    if (event.message !== undefined && !/^ResizeObserver loop/.test(event.message)) {
      const run = runOfError(event.error, event.filename);
      if (run) {
        showError(run, event.error ?? event.message);
      }
    }
  });
  nativeAdd.call(window, 'unhandledrejection', event => {
    const run = runOfError(event.reason);
    if (run && event.reason !== STOPPED) {
      showError(run, event.reason, true);
    }
  });

  /* ---------- What code can show ---------- */

  /**
   * Makes the display() that a cell gets.
   *
   * @param {Run} run
   * @returns {Function} It shows any value, and its html() shows HTML and gives the element
   */
  function makeDisplay(run) {
    /**
     * @param {*} value
     * @returns {void}
     */
    const display = value => {
      if (isNewNode(value)) {
        showNode(run, value);
      } else {
        log(run, 'display', [value]);
      }
    };
    display.html = html => {
      const holder = document.createElement('div');
      holder.innerHTML = String(html);
      showNode(run, holder);
      return holder;
    };
    return display;
  }

  // An element that isn't on the page yet is shown; one that is, is described
  /**
   * @param {*} value
   * @returns {boolean}
   */
  const isNewNode = value => value instanceof Node && !value.isConnected
    && [Node.ELEMENT_NODE, Node.TEXT_NODE, Node.DOCUMENT_FRAGMENT_NODE].includes(value.nodeType);

  // Elements are shown by the frame, which lies over the notebook. The page
  // leaves room for each one (a slot) and says where that is.
  /** @type {Map<string, HTMLElement>} */
  const slots = new Map();
  let slotCount = 0;
  /**
   * Where the page says each slot goes. next is where the next one is likely to.
   *
   * @type {Object<string, Place>}
   */
  let places = {};

  const resizes = new ResizeObserver(entries => {
    const heights = {};
    for (const { target } of entries) {
      heights[target.dataset.slot] = Math.ceil(target.getBoundingClientRect().height);
    }
    send({ type: 'sizes', heights });
  });

  /**
   * Shows an element under its cell, in a slot of its own.
   *
   * @param {Run} run
   * @param {Node} node
   * @returns {void}
   */
  function showNode(run, node) {
    if (run.isOver || run.itemCount >= ITEMS_MAX) {
      return;
    }
    run.shown.add(node);
    const id = `s${++slotCount}`;
    const slot = document.createElement('div');
    slot.className = 'notebook-slot';
    slot.dataset.slot = id;
    slots.set(id, slot);
    run.slots.add(id);
    // It's put in its place first, so that charts can see how wide they can be
    place(id);
    document.body.append(slot);
    slot.append(node);
    run.show({ kind: 'element', slot: id });
    // Its height now, and then every time that it changes
    send({ type: 'sizes', heights: { [id]: Math.ceil(slot.getBoundingClientRect().height) } });
    resizes.observe(slot);
  }

  /**
   * @param {string} id
   * @returns {void}
   */
  function removeSlot(id) {
    const slot = slots.get(id);
    if (slot) {
      resizes.unobserve(slot);
      slot.remove();
      slots.delete(id);
    }
  }

  /**
   * Puts a slot where the page says.
   *
   * @param {string} id
   * @returns {void}
   */
  function place(id) {
    const slot = slots.get(id);
    const at = places[id] ?? places.next;
    if (slot && at) {
      slot.style.cssText = `left:${at.left}px;top:${places[id] ? at.top : 0}px;width:${at.width}px`;
    }
  }

  // Many libraries add what they make to the page's body: that goes under the cell
  new MutationObserver(changes => {
    for (const { addedNodes } of changes) {
      for (const node of addedNodes) {
        const run = owner();
        if (run && !run.isOver && node.nodeType === Node.ELEMENT_NODE && node.parentNode === document.body
          && !node.classList.contains('notebook-slot') && !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(node.nodeName)) {
          node.remove();
          showNode(run, node);
        }
      }
    }
  }).observe(document.body, { childList: true });

  /**
   * What an output looks like now, as HTML with no scripts, to show when the notebook is opened again.
   *
   * @param {HTMLElement} slot
   * @returns {string|null} Null if it's too much, or can't be read
   */
  function snapshot(slot) {
    try {
      const copy = slot.cloneNode(true);
      const canvases = [...slot.querySelectorAll('canvas')];
      [...copy.querySelectorAll('canvas')].forEach((canvas, i) => {
        const image = document.createElement('img');
        image.src = canvases[i].toDataURL('image/webp', 0.85);
        const { width, height } = canvases[i].getBoundingClientRect();
        image.style.cssText = `${canvas.style.cssText};width:${width}px;height:${height}px`;
        canvas.replaceWith(image);
      });
      const fields = [...slot.querySelectorAll('input, textarea, select')];
      [...copy.querySelectorAll('input, textarea, select')].forEach((field, i) => {
        if (field.localName === 'textarea') {
          field.textContent = fields[i].value;
        } else if (field.localName === 'select') {
          [...field.options].forEach((option, o) => option.toggleAttribute('selected', !!fields[i].options[o]?.selected));
        } else if (!/^(password|file)$/.test(field.type)) {
          field.setAttribute('value', fields[i].value);
          field.toggleAttribute('checked', fields[i].checked);
        }
      });
      copy.querySelectorAll('script, iframe, object, embed').forEach(element => element.remove());
      const styles = [...document.querySelectorAll('head style:not([data-notebook]), body > style')].map(style => style.outerHTML).join('');
      const html = styles + copy.innerHTML;
      return html.length <= SNAPSHOT_MAX ? html : null;
    } catch {
      return null; // a canvas with a picture from another site, which can't be read back
    }
  }

  /* ---------- The console ---------- */

  /**
   * Makes the console that a cell gets.
   *
   * @param {Run} run
   * @returns {Console}
   */
  function makeConsole(run) {
    const own = { ...nativeConsole };
    for (const key of ['assert', 'clear', 'count', 'countReset', 'debug', 'dir', 'dirxml', 'error', 'group', 'groupCollapsed', 'groupEnd', 'info', 'log', 'table', 'time', 'timeEnd', 'timeLog', 'trace', 'warn']) {
      own[key] = (...args) => {
        if (key !== 'clear') {
          nativeConsole[key]?.(...args);
        }
        onConsole(run, key, args);
      };
    }
    return own;
  }

  // Packages use the frame's own console: what they log is shown under the cell that's running
  for (const key of ['assert', 'debug', 'dir', 'error', 'info', 'log', 'table', 'trace', 'warn']) {
    console[key] = (...args) => {
      nativeConsole[key](...args);
      const run = owner();
      if (run) {
        onConsole(run, key, args);
      }
    };
  }

  /**
   * Shows what a console method was called with.
   *
   * @param {Run} run
   * @param {string} key  The method's name
   * @param {Array} args
   * @returns {void}
   */
  function onConsole(run, key, args) {
    if (run.isOver) {
      return;
    }
    const label = args.length && args[0] !== undefined ? `${args[0]}` : 'default';
    if (key === 'clear') {
      run.clear();
    } else if (key === 'assert') {
      if (args[0]) {
        return;
      }
      const rest = args.slice(1);
      logFormatted(run, 'assert', !rest.length ? ['Assertion failed'] : typeof rest[0] === 'string' ? [`Assertion failed: ${rest[0]}`, ...rest.slice(1)] : ['Assertion failed:', ...rest]);
    } else if (key === 'count') {
      run.counts[label] = (run.counts[label] || 0) + 1;
      log(run, 'count', [`${label}: ${run.counts[label]}`]);
    } else if (key === 'countReset') {
      run.counts[label] = 0;
    } else if (key === 'time') {
      run.timings[label] = performance.now();
    } else if (key === 'timeLog' || key === 'timeEnd') {
      if (!Object.hasOwn(run.timings, label)) {
        log(run, 'warn', [`Timer '${label}' does not exist`]);
        return;
      }
      const ms = performance.now() - run.timings[label];
      if (key === 'timeEnd') {
        delete run.timings[label];
      }
      log(run, key, [`${label}: ${+ms.toFixed(3)} ms`, ...(key === 'timeLog' ? args.slice(1) : [])]);
    } else if (key === 'trace') {
      logFormatted(run, 'trace', args.length ? args : ['console.trace'], { stack: cleanStack(nameCells(new Error().stack ?? '').replace(/^Error\n/, '')) });
    } else if (key === 'group' || key === 'groupCollapsed') {
      const group = `${++run.groupCount}`;
      logFormatted(run, key, args.length ? args : ['console.group'], { group, isCollapsed: key === 'groupCollapsed' });
      run.groups.push(group);
    } else if (key === 'groupEnd') {
      run.groups.pop();
    } else if (key === 'table' || key === 'dir' || key === 'dirxml') {
      const table = key === 'table' ? parseTable(args[0], args[1]) : null;
      log(run, key, table ? args.slice(0, 1) : args, { table });
    } else {
      logFormatted(run, key, args);
    }
  }

  /**
   * Logs values, the first of which may say how to format the others.
   *
   * @param {Run} run
   * @param {string} key
   * @param {Array} args
   * @param {Partial<LogItem>} [extra]
   * @returns {void}
   */
  function logFormatted(run, key, args, extra) {
    const { values, formats } = formatArgs(args);
    log(run, key, values, extra, 0, formats);
  }

  /**
   * Shows values under the cell, and keeps them so that they can be opened.
   *
   * @param {Run} run
   * @param {string} key  The console's method, or result, or display
   * @param {Array} args
   * @param {Partial<LogItem>} [extra]  What else the item has
   * @param {number} [depth]  See "Describing values"
   * @param {Array<{depth: (number|undefined), style: (string|undefined), isJoined: (boolean|undefined)}>} [formats]  How to show each value
   * @returns {void}
   */
  function log(run, key, args, extra, depth = 0, formats = []) {
    if (run.isOver) {
      return;
    }
    // Past the most that are shown, they're only counted
    if (run.itemCount >= ITEMS_MAX) {
      run.show();
      return;
    }
    // The values are kept, so that they can be opened later
    const id = `${++run.logCount}`;
    run.logs.set(id, args.map(value => ({ value })));
    run.show({
      kind: 'log',
      id,
      key,
      values: args.map((value, i) => ({ ...summarize(value, formats[i]?.depth ?? depth), style: formats[i]?.style, isJoined: formats[i]?.isJoined })),
      groups: run.groups.slice(),
      ...extra,
    });
  }

  /**
   * Applies the format specifiers (%s, %c…) in the first argument, like the browser's console does.
   *
   * @param {Array} args
   * @returns {{values: Array, formats: Array<{depth: (number|undefined), style: string, isJoined: boolean}>}}
   */
  function formatArgs(args) {
    const [format, ...rest] = args;
    if (typeof format !== 'string' || !format.includes('%')) {
      return { values: args, formats: [] };
    }
    const values = [];
    const formats = [];
    let text = '';
    let style = '';
    /**
     * Adds the text so far, and then a value if there's a depth for it.
     *
     * @param {*} [value]
     * @param {number} [depth]
     * @returns {void}
     */
    const add = (value, depth) => {
      if (text) {
        values.push(text);
        formats.push({ style, isJoined: values.length > 1 });
        text = '';
      }
      if (depth != null) {
        values.push(value);
        formats.push({ depth, style, isJoined: values.length > 1 });
      }
    };
    let last = 0;
    for (const match of format.matchAll(/%([sdifoOc%])/g)) {
      const [whole, specifier] = match;
      text += format.slice(last, match.index);
      last = match.index + whole.length;
      if (specifier === '%') {
        text += '%';
      } else if (!rest.length) {
        text += whole; // one with no value is left as it is
      } else {
        const value = rest.shift();
        if (specifier === 'c') {
          add();
          style = `${value}`;
        } else if (specifier === 'd' || specifier === 'i') {
          text += typeof value === 'symbol' ? 'NaN' : parseInt(value, 10);
        } else if (specifier === 'f') {
          text += typeof value === 'symbol' ? 'NaN' : parseFloat(value);
        } else if (specifier === 's' && (value === null || (typeof value !== 'object' && typeof value !== 'function'))) {
          text += typeof value === 'bigint' ? `${value}n` : String(value);
        } else {
          add(value, specifier === 'o' && typeof value === 'string' ? 1 : 0);
        }
      }
    }
    text += format.slice(last);
    add();
    return { values: [...values, ...rest], formats };
  }

  /**
   * Arranges what console.table() was given.
   *
   * @param {*} data
   * @param {string[]} [columns]  The only ones to show
   * @returns {ValueTable|null} Null if it isn't something with rows
   */
  function parseTable(data, columns) {
    if (data === null || typeof data !== 'object') {
      return null;
    }
    /**
     * @param {*} value
     * @returns {boolean}
     */
    const isObject = value => value !== null && (typeof value === 'object' || typeof value === 'function');
    const all = data instanceof Map ? [...data]
      : data instanceof Set ? [...data].map((value, i) => [i, value])
        : Object.keys(data).map(key => [key, data[key]]);
    const rows = all.slice(0, ITEMS_MAX);
    const headers = Array.isArray(columns) ? columns.map(String) : [...new Set(rows.flatMap(([, row]) => (isObject(row) ? Object.keys(row) : [])))].slice(0, 50);
    const hasValues = !Array.isArray(columns) && rows.some(([, row]) => !isObject(row));
    return {
      headers: ['', ...headers, ...(hasValues ? ['Value'] : [])],
      rows: rows.map(([index, row]) => ({
        index: String(index),
        cells: [
          ...headers.map(header => (isObject(row) && Object.hasOwn(row, header) ? summarize(row[header], 2) : null)),
          ...(hasValues ? [isObject(row) ? null : summarize(row, 2)] : []),
        ],
      })),
      more: all.length - rows.length,
    };
  }

  /* ---------- Describing values (from MyJS Pad) ---------- */

  // A value's preview is made of parts, [kind, text], so that the page can
  // color each one. The kinds are text, key, string, number, null, symbol,
  // regexp, function, node and stack.
  //
  // depth is 0 for values that were logged, 1 for those inside one that was
  // opened, and 2 for those inside another's preview.

  const PREVIEW_PROPERTIES = 5;
  const PREVIEW_ITEMS = 100;

  /**
   * @param {string} text
   * @returns {string} The text, or its start and how much more there was
   */
  function cut(text) {
    return text.length > TEXT_MAX ? `${text.slice(0, TEXT_MAX)}… (${(text.length - TEXT_MAX).toLocaleString()} more characters)` : text;
  }

  /**
   * @param {*} value
   * @returns {string} Like Array, Map or Object, and in lowercase for functions and what isn't an object
   */
  function getTypeName(value) {
    if (value === null || value === undefined) {
      return `${value}`;
    }
    const type = typeof value;
    // (document.all's type is undefined)
    return type === 'object' || type === 'undefined' ? Object.prototype.toString.call(value).slice(8, -1) : type;
  }

  /**
   * @param {*} value
   * @param {string} typeName  For when it doesn't have a class
   * @returns {string}
   */
  function getClassName(value, typeName) {
    try {
      const name = Object.getPrototypeOf(value)?.constructor?.name;
      if (name && typeof name === 'string') {
        return name;
      }
    } catch {
      // A proxy that doesn't let it be seen
    }
    return typeName;
  }

  /**
   * @param {*} value
   * @param {number} [depth]
   * @param {boolean} [isPrototype]  Whether to only say what it's the prototype of
   * @returns {ValueSummary}
   */
  function summarize(value, depth = 0, isPrototype = false) {
    const typeName = getTypeName(value);
    return {
      isPrimitive: typeName !== 'function' && typeName === typeName.toLowerCase(),
      parts: isPrototype ? [['text', typeName !== 'Object' ? typeName : getClassName(value, typeName)]] : getPreviewParts(value, depth, typeName),
    };
  }

  /**
   * @param {*} value
   * @param {number} depth
   * @param {string} [typeName]
   * @returns {PreviewPart[]}
   */
  function getPreviewParts(value, depth, typeName = getTypeName(value)) {
    switch (typeName) {
      case 'string':
        if (!depth) {
          return [['text', cut(value)]];
        }
        return [['string', quote(depth > 1 && value.length > 100 ? `${value.slice(0, 99)}…` : cut(value))]];
      case 'number': return [['number', Object.is(value, -0) ? '-0' : `${value}`]];
      case 'bigint': return [['number', `${value}n`]];
      case 'boolean': return [['number', `${value}`]];
      case 'null':
      case 'undefined': return [['null', typeName]];
      case 'symbol': return [['symbol', value.toString()]];
      case 'function': return getFunctionPreviewParts(value, depth);
    }
    // This can throw, for objects like Map.prototype that say they're a Map
    try {
      return getObjectPreviewParts(value, depth, typeName);
    } catch {
      return [['text', typeName]];
    }
  }

  /**
   * @param {string} string
   * @returns {string} With single quotes, or double ones if it has a single one in it
   */
  function quote(string) {
    const json = JSON.stringify(string);
    return string.includes("'") ? json : `'${json.slice(1, -1).replace(/\\"/g, '"')}'`;
  }

  /**
   * @param {Function} value
   * @param {number} depth
   * @returns {PreviewPart[]}
   */
  function getFunctionPreviewParts(value, depth) {
    let source = '';
    try {
      source = Function.prototype.toString.call(value);
    } catch {
      // Not a real function
    }
    const isClass = /^class\b/.test(source);
    if (!depth) {
      return [['text', cut(isClass ? source : source.replace(/^(async\s+)?function\b\s*/, '$1ƒ '))]];
    }
    return [['function', depth > 1 ? 'ƒ' : isClass ? `class ${value.name}` : `ƒ ${value.name}()`]];
  }

  /**
   * @param {object} value
   * @param {number} depth
   * @param {string} typeName
   * @returns {PreviewPart[]}
   */
  function getObjectPreviewParts(value, depth, typeName) {
    const className = getClassName(value, typeName);
    const isArrayLike = /^Array(?:[^a-z]|$)|[^A-Z]Array$/.test(typeName);
    if (typeName === 'Date') {
      return [['text', isNaN(value) ? 'Invalid Date' : Date.prototype.toString.call(value)]];
    }
    if (typeName === 'RegExp') {
      return [['regexp', `${value}`]];
    }
    if (typeName === 'Promise') {
      return [['text', `${className} {…}`]];
    }
    if (value instanceof Node) {
      if (value.nodeType === Node.ELEMENT_NODE) {
        return [['node', value.localName + (value.id ? `#${value.id}` : '') + [...value.classList].map(c => `.${c}`).join('')]];
      }
      return value.nodeType === Node.TEXT_NODE ? [['string', quote(value.data)]] : [['node', value.nodeName]];
    }
    if (value instanceof Error) {
      return depth ? [['text', `${value.name}: ${value.message}`]] : [['stack', describeError(value)]];
    }
    if (depth > 1) {
      if (isArrayLike) {
        return [['text', `${className}(${value.length})`]];
      }
      if (typeName === 'Map' || typeName === 'Set') {
        return [['text', `${className}(${value.size})`]];
      }
      return [['text', className === 'Object' ? '{…}' : className]];
    }

    const parts = [];
    /**
     * Adds items with commas between them, and … if there are more.
     *
     * @param {Array} items
     * @param {number} total
     * @param {function(*): void} addItem
     * @returns {void}
     */
    const addItems = (items, total, addItem) => {
      items.forEach((item, i) => {
        if (i) {
          parts.push(['text', ', ']);
        }
        addItem(item);
      });
      if (total > items.length) {
        parts.push(['text', `${items.length ? ', ' : ''}…`]);
      }
    };
    if (isArrayLike) {
      const { length } = value;
      parts.push(['text', typeName === 'Array' && className === 'Array' ? `(${length}) [` : `${className}(${length}) [`]);
      addItems(
        Array.from({ length: Math.min(length, PREVIEW_ITEMS) }, (_, i) => i),
        length,
        i => parts.push(...(i in value ? getPreviewParts(value[i], 2) : [['null', 'empty']])),
      );
      parts.push(['text', ']']);
    } else if (typeName === 'Map' || typeName === 'Set') {
      const items = [];
      for (const item of value) {
        if (items.push(item) >= PREVIEW_ITEMS) {
          break;
        }
      }
      parts.push(['text', `${className}(${value.size}) {`]);
      addItems(items, value.size, item => {
        if (typeName === 'Map') {
          parts.push(...getPreviewParts(item[0], 2), ['text', ' => '], ...getPreviewParts(item[1], 2));
        } else {
          parts.push(...getPreviewParts(item, 2));
        }
      });
      parts.push(['text', '}']);
    } else {
      const keys = Object.keys(value);
      if (className !== 'Object') {
        parts.push(['text', `${className} `]);
      }
      parts.push(['text', '{']);
      if (/^(Number|String|Boolean)$/.test(typeName)) {
        parts.push(...getPreviewParts(value.valueOf(), 2));
      } else {
        addItems(keys.slice(0, PREVIEW_PROPERTIES), keys.length, key => {
          // Getters aren't called just for a preview
          const descriptor = Object.getOwnPropertyDescriptor(value, key);
          parts.push(['key', key], ['text', ': '], ...('value' in descriptor ? getPreviewParts(descriptor.value, 2) : [['text', '(…)']]));
        });
      }
      parts.push(['text', '}']);
    }
    return parts;
  }

  /**
   * What's inside a value.
   *
   * @param {*} value
   * @param {*} [receiver]  The object that the getters on its prototypes are for
   * @returns {{description: ValueInside, $entries: Array<{value: *}>, $protoEntries: Array<{value: *, receiver: *}>}}
   *   The $ ones are the values themselves, to be opened later
   */
  function describe(value, receiver = value) {
    const typeName = getTypeName(value);
    const entries = [];
    const $entries = [];
    const protoEntries = [];
    const $protoEntries = [];
    let wasIterated = false;
    let more = 0;

    if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
      try {
        const isMap = typeName === 'Map';
        if (isMap || (!/^(Array|function)$/.test(typeName) && typeof value[Symbol.iterator] === 'function')) {
          let i = 0;
          for (const item of value) {
            if (i >= ENTRIES_MAX) {
              more = (value.size ?? value.length ?? i + 1) - i;
              break;
            }
            const inside = isMap ? item[1] : item;
            entries.push([isMap ? getPreviewParts(item[0], 2).map(part => part[1]).join('') : `${i}`, summarize(inside, 1)]);
            $entries.push({ value: inside });
            i++;
          }
          wasIterated = true;
        }
      } catch {
        // Prototypes such as Map.prototype look like they can be iterated, but can't
        entries.length = $entries.length = 0;
      }
      if (!wasIterated) {
        const keys = Object.getOwnPropertyNames(value);
        more = Math.max(0, keys.length - ENTRIES_MAX);
        for (const key of keys.slice(0, ENTRIES_MAX)) {
          try {
            const descriptor = Object.getOwnPropertyDescriptor(value, key);
            const inside = 'value' in descriptor ? descriptor.value : Reflect.get(value, key, receiver);
            entries.push([key, summarize(inside, 1), descriptor.enumerable]);
            $entries.push({ value: inside });
          } catch {
            // A getter that throws
          }
        }
      }
      const prototype = Object.getPrototypeOf(value);
      if (prototype !== null) {
        protoEntries.push(['[[Prototype]]', summarize(prototype, 1, true)]);
        $protoEntries.push({ value: prototype, receiver });
      }
    }
    return { description: { entries, protoEntries, areProperties: !wasIterated, more }, $entries, $protoEntries };
  }

  /**
   * Finds a logged value, or one inside it.
   *
   * @param {string} cell  Its cell's id
   * @param {ValuePath} path
   * @returns {({value: *, receiver: *}|undefined)}
   */
  function findLevel(cell, [id, index, ...rest]) {
    let level = runs.get(cell)?.logs.get(id)?.[index];
    for (let i = 0; level && i < rest.length; i += 2) {
      level = level[`$${rest[i]}`]?.[rest[i + 1]];
    }
    return level;
  }

  /**
   * Like JSON.stringify(), but Maps and Sets are arrays, BigInts are strings, and
   * circular references are left out.
   *
   * @param {*} value
   * @returns {{json: string, circular: number}|{error: string}} circular is how many were left out
   */
  function toJson(value) {
    let circular = 0;
    const stack = [];
    const json = JSON.stringify(value, function (key, item) {
      // `this` is what holds the key, so anything after it has been done already
      while (stack.length && stack[stack.length - 1].converted !== this) {
        stack.pop();
      }
      if (typeof item === 'bigint') {
        return `${item}`;
      }
      if (item !== null && typeof item === 'object') {
        const original = item;
        if (stack.some(level => level.original === original)) {
          circular++;
          return undefined;
        }
        if (item instanceof Map || item instanceof Set) {
          item = [...item];
        }
        stack.push({ original, converted: item });
      }
      return item;
    }, 2);
    return json === undefined ? { error: 'This can’t be written as JSON.' } : { json, circular };
  }

  /* ---------- Messages from the page ---------- */

  const GONE = 'That value isn’t there anymore. Run the cell again.';

  /** What the page can ask for, by the message's type. Each gives its answer. */
  const requests = {
    /**
     * @param {{cell: string, path: ValuePath}} message
     * @returns {{description: ValueInside}|{error: string}}
     */
    describe({ cell, path }) {
      const level = findLevel(cell, path);
      if (!level) {
        return { error: GONE };
      }
      const { description, $entries, $protoEntries } = describe(level.value, 'receiver' in level ? level.receiver : level.value);
      Object.assign(level, { $entries, $protoEntries });
      return { description };
    },
    /**
     * @param {{cell: string, path: ValuePath}} message
     * @returns {{json: string, circular: number}|{error: string}}
     */
    json({ cell, path }) {
      const level = findLevel(cell, path);
      return level ? toJson(level.value) : { error: GONE };
    },
    /**
     * Puts a value in a new variable.
     *
     * @param {{cell: string, path: ValuePath}} message
     * @returns {{name: string}|{error: string}}
     */
    store({ cell, path }) {
      const level = findLevel(cell, path);
      if (!level) {
        return { error: GONE };
      }
      let i = 1;
      while (`temp${i}` in window) {
        i++;
      }
      window[`temp${i}`] = level.value;
      return { name: `temp${i}` };
    },
    /** @returns {{snapshots: Array<Array<(string|null)>>}} Each is a slot and its HTML */
    snapshots() {
      return { snapshots: [...slots].map(([id, slot]) => [id, snapshot(slot)]) };
    },
  };

  nativeAdd.call(window, 'message', event => {
    if (event.source !== page || typeof event.data?.type !== 'string') {
      return;
    }
    // Code that listens for messages itself doesn't get these
    event.stopImmediatePropagation();
    const message = event.data;
    if (message.type === 'run') {
      runCode(message);
    } else if (message.type === 'stop') {
      runs.get(message.cell)?.stop();
    } else if (message.type === 'remove') {
      const run = runs.get(message.cell);
      if (run) {
        run.end();
        run.clear();
        runs.delete(message.cell);
      }
    } else if (message.type === 'theme') {
      document.documentElement.dataset.theme = message.theme;
    } else if (message.type === 'places') {
      ({ places } = message);
      slots.forEach((slot, id) => place(id));
    } else if (Object.hasOwn(requests, message.type)) {
      let answer;
      try {
        answer = requests[message.type](message);
      } catch (error) {
        answer = { error: `That didn’t work: ${error?.message ?? error}` };
      }
      send({ type: 'answer', request: message.request, ...answer });
    }
  });

  send({ type: 'ready', names: [...browserNames] });
}})();`;

/* ==================== app.js ==================== */

/* The notebook itself: its cells, running them, and what's over them. Where
   notebooks come from and go to is up to the page (see index.js), so nothing
   here knows about accounts or servers. */

const DRAFT_MS = 900;
const RESULTS_MAX = 1_000_000;
// How long what GitHub (or a server) gives may still be from before a save
const STALE_MS = 6 * 60_000;
/**
 * The most characters a title can have.
 *
 * @type {number}
 */
const TITLE_MAX = 120;
/**
 * The most cells a notebook can have.
 *
 * @type {number}
 */
const CELLS_MAX = 300;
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
function makeApp(Vue, root, options, notebook) {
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

/* ==================== gist.js ==================== */

/* Notebooks from GitHub Gists, straight from the browser: GitHub lets any page
   read any Gist whose id it has, secret ones too. */

const RAW_URL = 'https://gist.githubusercontent.com/raw/';

/** Why a Gist couldn't be opened, in words for whoever is opening it. */
class GistError extends Error {}

/**
 * Reads a notebook from a Gist.
 *
 * @param {string|GistReference} gist  An id or address, or an object with the file it's in too
 * @returns {Promise<OpenedNotebook>} Its version is null when GitHub's API
 *   wouldn't answer and the file came without one
 * @throws {GistError} With a message to show
 */
async function readGist(gist) {
  const id = gistIdFrom(String(gist?.id ?? gist ?? ''));
  if (!id) {
    throw new GistError('That isn’t a Gist’s address.');
  }
  try {
    // (no-cache asks GitHub whether a kept answer is still right)
    const response = await fetch(`https://api.github.com/gists/${id}`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-cache' });
    if (response.status === 404) {
      throw new GistError('GitHub doesn’t have that Gist. It may have been deleted.');
    }
    if (!response.ok) {
      // Its API allows 60 requests an hour from one network, but the files themselves don't have that limit
      return await readRaw(id, gist?.file, gist?.owner);
    }
    const data = await response.json();
    const file = data.files?.[gist?.file] ?? pickGistFile(data.files);
    if (!file) {
      throw new GistError('There’s no Markdown or JavaScript file in that Gist.');
    }
    const text = file.truncated ? await fetch(file.raw_url).then(raw => raw.text()) : file.content;
    const notebook = fromFile(file.filename, text);
    return {
      ...notebook,
      title: notebook.title || data.description || '',
      version: data.history?.[0]?.version ?? null,
      gist: { id, file: file.filename, owner: data.owner?.login ?? '', url: gistUrl(id), isPublic: !!data.public },
    };
  } catch (error) {
    throw error instanceof GistError ? error : new GistError('Couldn’t reach GitHub. Check your connection and try again.');
  }
}

/**
 * Reads it without the API. If the file's name isn't known, GitHub gives the
 * Gist's first one.
 *
 * @param {string} id
 * @param {string} [file]
 * @param {string} [owner]
 * @returns {Promise<OpenedNotebook>}
 * @throws {GistError}
 */
async function readRaw(id, file = '', owner = '') {
  const response = await fetch(RAW_URL + id + (file ? `/${encodeURIComponent(file)}` : ''));
  if (!response.ok) {
    throw new GistError(response.status === 404 ? 'GitHub doesn’t have that Gist. It may have been deleted.' : 'GitHub isn’t answering right now. Try again in a few minutes.');
  }
  const notebook = fromFile(file || 'notebook.md', await response.text());
  return { ...notebook, version: null, gist: { id, file, owner, url: gistUrl(id), isPublic: false } };
}

/**
 * A Gist's page on GitHub.
 *
 * @param {string} id
 * @returns {string}
 */
const gistUrl = id => `https://gist.github.com/${id}`;

/* ==================== notebook.css ==================== */

var styles = `
/* MyJS Notebook, in a shadow root: the page's styles don't get in here, and
   these don't get out. Sizes are in px, as a page may have changed what a rem
   is. A page can choose its own colors by setting these on myjs-notebook.
   The colors are myjs.dev's, and those of values are MyJS Pad's, which are
   like the browser's console. */
:host {
  all: initial;
  display: block;
  color-scheme: dark;
  color: var(--text);
  font: 16px/1.6 var(--font);
  --font: system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --bg: #0f1117;
  --bg-raised: #171a23;
  --bg-sunken: #0b0d12;
  --border: #262b38;
  --border-strong: #3a4152;
  --text: #e8eaf0;
  --muted: #9aa1b2;
  --accent: #f7df1e;
  --accent-hover: #ffe94d;
  --on-accent: #14161c;
  --accent-text: #f7df1e;
  --focus-ring: rgb(247 223 30 / 0.5);
  --danger-text: #ff8a80;
  --warning-text: #ffb74d;
  --shadow: rgb(0 0 0 / 0.45);
  --nb-string: #f28b54;
  --nb-number: #a08bff;
  --nb-dim: #8e94a3;
  --nb-entry: #5db0d7;
  --nb-key: #9aa0a6;
  --nb-warn-bg: #2b2608;
  --nb-error-bg: #2a1214;
  --nb-editor-bg: #1b1f29;
}

:host([data-theme=light]) {
  color-scheme: light;
  --bg: #f6f7f9;
  --bg-raised: #ffffff;
  --bg-sunken: #eceef2;
  --border: #dde1e8;
  --border-strong: #c3c9d4;
  --text: #171a21;
  --muted: #596071;
  --accent-hover: #ecd20c;
  --accent-text: #7a5f00;
  --focus-ring: rgb(122 95 0 / 0.55);
  --danger-text: #bb2d24;
  --warning-text: #995200;
  --shadow: rgb(15 17 23 / 0.12);
  --nb-string: #c41a16;
  --nb-number: #1a1aa6;
  --nb-dim: #6b7280;
  --nb-entry: #881391;
  --nb-key: #5f6368;
  --nb-warn-bg: #fffbe5;
  --nb-error-bg: #fff0f0;
  --nb-editor-bg: #ffffff;
}

:host([hidden]) {
  display: none;
}

*, *::before, *::after {
  box-sizing: border-box;
}

a {
  color: var(--accent-text);
}

p {
  margin: 0 0 12px;
}

/* How wide the notebook itself is decides how it's laid out, not the window */
.nb-page {
  container-type: inline-size;
  background: var(--bg);
}

.nb-body {
  --nb-side: 52px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45em;
  padding: 7px 16px;
  border: 1px solid var(--accent);
  border-radius: 999px;
  background: var(--accent);
  color: var(--on-accent);
  font: 600 14.4px/1.6 var(--font);
  white-space: nowrap;
  cursor: pointer;
}

.btn:hover:not(:disabled) {
  background: var(--accent-hover);
}

.btn-ghost {
  border-color: var(--border-strong);
  background: transparent;
  color: var(--text);
}

.btn-ghost:hover:not(:disabled) {
  border-color: var(--muted);
  background: var(--bg-raised);
}

.btn:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.nb-icon {
  width: 1em;
  height: 1em;
  flex: none;
  vertical-align: -0.125em;
}

.btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.nb-wait {
  padding: 32px 16px;
  color: var(--muted);
}

.nb-dim {
  color: var(--nb-dim);
}

.nb-failure,
.is-failed {
  color: var(--danger-text);
}

/* ---------- The bar at the top ---------- */

.nb-bar {
  display: flex;
  align-items: center;
  gap: 9.6px;
  min-height: 54.4px;
  padding-inline: 8px;
  position: sticky;
  z-index: 5;
  top: var(--nb-top, 0);
  border-bottom: 1px solid var(--border);
  background: var(--bg);
}

.nb-title {
  flex: 1;
  min-width: 0;
  padding: 5.6px 8px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: none;
  color: var(--text);
  font: 600 17.6px/1.4 var(--font);
  text-overflow: ellipsis;
}

.nb-title:hover {
  border-color: var(--border);
}

.nb-title:focus {
  border-color: var(--border-strong);
  outline: 2px solid var(--focus-ring);
  background: var(--bg-raised);
}

.nb-status {
  border: 0;
  background: none;
  color: var(--muted);
  font: 13.6px var(--font);
  white-space: nowrap;
}

button.nb-status {
  cursor: pointer;
  text-decoration: underline;
}

.nb-actions {
  display: flex;
  align-items: center;
  gap: 7.2px;
}

.nb-tool {
  display: inline-grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--muted);
  font-size: 16px;
  cursor: pointer;
}

.nb-tool:hover:not(:disabled) {
  background: var(--bg-sunken);
  color: var(--text);
}

.nb-tool:disabled {
  opacity: 0.35;
  cursor: default;
}

.nb-tool:focus-visible,
.nb-run:focus-visible,
.nb-add-button:focus-visible,
.nb-link:focus-visible,
.nb-value-head:focus-visible {
  outline: 2px solid var(--focus-ring);
}

.nb-link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--accent-text);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}

.nb-note {
  margin: 0 0 16px;
  padding: 9.6px 14.4px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-raised);
  color: var(--muted);
  font-size: 14.72px;
}

/* ---------- Cells ---------- */

.nb-body {
  padding: 20px 8px 60px;
}

.nb-host {
  position: relative;
}

/* What cells draw is in this frame, over the whole notebook, cut out to only
   where it's drawn (see runtime.js) */
.nb-frame {
  position: absolute;
  z-index: 1;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  background: transparent;
}

.nb-cell {
  position: relative;
  display: grid;
  grid-template-columns: var(--nb-side) minmax(0, 1fr);
  padding: 4.8px 9.6px 4.8px 0;
  border-left: 3px solid transparent;
  outline: none;
  /* Clear of the bars that stick to the top */
  scroll-margin: calc(var(--nb-top, 0px) + 80px) 0 80px;
}

.nb-cell.is-selected {
  border-left-color: var(--border-strong);
}

.nb-cell.is-selected:focus,
.nb-cell.is-editing {
  border-left-color: var(--accent);
}

.nb-side {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.6px;
  padding-top: 4px;
}

.nb-run {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 50%;
  background: none;
  color: var(--muted);
  font-size: 16px;
  cursor: pointer;
}

.nb-run:hover:not(:disabled),
.nb-cell.is-selected .nb-run {
  border-color: var(--border-strong);
  color: var(--text);
}

.nb-run.is-stop {
  border-color: var(--accent);
  color: var(--accent-text);
  animation: nb-pulse 1.2s ease-in-out infinite alternate;
}

@keyframes nb-pulse {
  to { opacity: 0.5; }
}

@media (prefers-reduced-motion: reduce) {
  .nb-run.is-stop { animation: none; }
}

.nb-exec {
  color: var(--nb-dim);
  font: 12px var(--mono);
}

.nb-main {
  min-width: 0;
}

.nb-box {
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--nb-editor-bg);
}

.nb-cell.is-editing .nb-box {
  border-color: var(--border-strong);
}

.nb-editor .nb-ace {
  background: transparent;
}

.nb-editor .nb-ace .ace_gutter {
  background: transparent;
  color: var(--nb-dim);
}

.nb-editor .nb-ace .ace_placeholder {
  margin: 0;
  padding: 0;
  transform: none;
  opacity: 0.65;
  font-family: inherit;
}

.nb-editor-wait,
.nb-editor textarea {
  display: block;
  width: 100%;
  margin: 0;
  padding: 8px 10px;
  border: 0;
  background: none;
  color: var(--text);
  font: 14px/17px var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  resize: none;
}

.nb-editor.is-javascript .nb-editor-wait {
  padding-left: 51px;
}

.nb-text {
  min-height: 38.4px;
  padding: 5.6px 6.4px;
}

/* Markdown */
.nb-markdown {
  overflow-wrap: anywhere;
}

/* Without the libraries for it */
.nb-plain {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.nb-markdown > :first-child {
  margin-top: 0;
}

.nb-markdown > :last-child {
  margin-bottom: 0;
}

.nb-markdown h1,
.nb-markdown h2,
.nb-markdown h3,
.nb-markdown h4 {
  margin: 1.2em 0 0.4em;
  line-height: 1.25;
}

.nb-markdown h1 { font-size: 28.8px; }
.nb-markdown h2 { font-size: 22.4px; }
.nb-markdown h3 { font-size: 18.4px; }
.nb-markdown h4 { font-size: 16px; }

.nb-markdown p,
.nb-markdown ul,
.nb-markdown ol,
.nb-markdown pre,
.nb-markdown blockquote,
.nb-markdown table {
  margin: 0 0 0.8em;
}

.nb-markdown a {
  text-decoration: underline;
}

.nb-markdown img {
  max-width: 100%;
  height: auto;
}

.nb-markdown code {
  padding: 0.1em 0.35em;
  border-radius: 5px;
  background: var(--bg-sunken);
  font: 0.88em var(--mono);
}

.nb-markdown pre {
  padding: 12px 16px;
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-sunken);
}

.nb-markdown pre code {
  padding: 0;
  background: none;
}

.nb-markdown blockquote {
  padding-left: 16px;
  border-left: 3px solid var(--border-strong);
  color: var(--muted);
}

.nb-markdown table {
  display: block;
  overflow-x: auto;
  border-collapse: collapse;
}

.nb-markdown th,
.nb-markdown td {
  padding: 5.6px 11.2px;
  border: 1px solid var(--border);
}

/* The selected cell's buttons, over its corner */
.nb-tools {
  position: absolute;
  z-index: 3;
  top: -14.4px;
  right: 16px;
  display: none;
  border: 1px solid var(--border-strong);
  border-radius: 9px;
  background: var(--bg-raised);
  box-shadow: 0 4px 14px var(--shadow);
}

.nb-tools .nb-tool {
  width: 30.4px;
  height: 28.8px;
  font-size: 15.2px;
}

.nb-cell.is-selected > .nb-tools,
.nb-tools:focus-within {
  display: flex;
}

@media (hover: hover) {
  .nb-cell:hover > .nb-tools {
    display: flex;
  }

  .nb-host:has(.nb-cell:hover) .nb-cell.is-selected:not(:hover) > .nb-tools:not(:focus-within) {
    display: none;
  }
}

/* + Code, + Text: between two cells, when the pointer is there, and after the last one */
.nb-add {
  position: absolute;
  z-index: 2;
  right: 0;
  bottom: -12px;
  left: var(--nb-side);
  display: flex;
  justify-content: center;
  gap: 8px;
  height: 24px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s;
}

.nb-add-button {
  display: inline-flex;
  align-items: center;
  gap: 0.35em;
  padding: 0 11.2px;
  border: 1px solid var(--border-strong);
  border-radius: 99px;
  background: var(--bg-raised);
  color: var(--muted);
  font: 12.8px var(--font);
  cursor: pointer;
}

.nb-add-button:hover {
  border-color: var(--accent-text);
  color: var(--text);
}

.nb-add:focus-within {
  opacity: 1;
  pointer-events: auto;
}

@media (hover: hover) {
  .nb-cell:hover > .nb-add {
    opacity: 1;
    pointer-events: auto;
  }
}

.nb-add.is-last {
  bottom: -44px;
  height: 30.4px;
  opacity: 1;
  pointer-events: auto;
}

.nb-add.is-last .nb-add-button {
  padding-inline: 16px;
  font-size: 14.4px;
}

/* ---------- Results ---------- */

.nb-ran {
  display: flex;
  gap: 12.8px;
  margin: 4.8px 0 0;
  padding-left: 8px;
  color: var(--nb-dim);
  font-size: 12.48px;
}

.nb-outputs {
  margin: 5.6px 0 6.4px;
}

.nb-element {
  margin-block: 6.4px;
}

.nb-saved-element {
  display: block;
  width: 100%;
  margin-block: 6.4px;
  border: 0;
  background: transparent;
}

.nb-row {
  position: relative;
  padding: 3.2px 32px 3.2px calc(25.6px + var(--depth, 0) * 16px);
  border-bottom: 1px solid var(--border);
  font: 13px/1.5 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.nb-row:last-child {
  border-bottom: 0;
}

.nb-row-icon,
.nb-count {
  position: absolute;
  top: 6.08px;
  left: calc(5.6px + var(--depth, 0) * 16px);
}

.nb-row-icon {
  width: 14px;
  height: 14px;
  color: var(--nb-dim);
}

.nb-count {
  left: calc(1.6px + var(--depth, 0) * 16px);
  min-width: 18px;
  padding: 0 4px;
  border-radius: 8px;
  background: var(--border-strong);
  color: var(--text);
  font: 11px/16px var(--font);
  text-align: center;
}

.nb-error,
.log-error,
.log-assert {
  background: var(--nb-error-bg);
  color: var(--danger-text);
}

.log-warn {
  background: var(--nb-warn-bg);
  color: var(--warning-text);
}

.nb-error .nb-row-icon,
.log-error .nb-row-icon,
.log-assert .nb-row-icon,
.log-warn .nb-row-icon {
  color: inherit;
}

.log-group > .nb-values,
.log-groupCollapsed > .nb-values {
  font-weight: 700;
}

.nb-group {
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}

.nb-stack {
  padding-left: 1ch;
}

.nb-row-menu {
  position: absolute;
  top: 1.6px;
  right: 3.2px;
  display: grid;
  place-items: center;
  width: 27.2px;
  height: 22.4px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--nb-dim);
  font-size: 14.4px;
  cursor: pointer;
  opacity: 0;
}

.nb-row:hover > .nb-row-menu,
.nb-row-menu:focus-visible {
  opacity: 1;
}

@media (hover: none) {
  .nb-row-menu {
    opacity: 0.7;
  }
}

.nb-row-menu:hover {
  background: var(--bg-sunken);
  color: var(--text);
}

.nb-value {
  display: inline-block;
  max-width: 100%;
  vertical-align: top;
}

.nb-value.is-block {
  display: block;
}

.nb-values > .nb-value + .nb-value {
  margin-left: 1ch;
}

.nb-values > .nb-value + .nb-value.is-joined {
  margin-left: 0;
}

.nb-value-head.can-open {
  cursor: pointer;
}

.nb-inside {
  padding-left: 14.4px;
}

.nb-arrow {
  position: relative;
  display: inline-block;
  width: 13px;
  height: 10px;
}

.nb-arrow.can-open::before {
  position: absolute;
  top: 1px;
  left: 2px;
  border: solid transparent;
  border-width: 4px 0 4px 6px;
  border-left-color: var(--nb-dim);
  content: '';
  transform-origin: 3px 4px;
  transition: transform 0.1s;
}

.nb-arrow.is-open::before {
  transform: rotate(90deg);
}

.t-entry,
.t-node { color: var(--nb-entry); }
.t-entry.is-dim { opacity: 0.65; }
.t-key { color: var(--nb-key); }
.t-string,
.t-symbol,
.t-regexp { color: var(--nb-string); }
.t-number { color: var(--nb-number); }
.t-null { color: var(--nb-dim); }
.t-function { font-style: italic; }

.nb-table-wrap {
  overflow-x: auto;
  white-space: nowrap;
}

.nb-table {
  margin: 2.4px 0 5.6px;
  border: 1px solid var(--border-strong);
  border-collapse: collapse;
}

.nb-table th,
.nb-table td {
  max-width: 352px;
  padding: 2.4px 9.6px;
  overflow: hidden;
  border: 1px solid var(--border);
  text-align: left;
  text-overflow: ellipsis;
}

.nb-table thead th {
  background: var(--bg-sunken);
}

.nb-table tbody th {
  color: var(--nb-dim);
  font-weight: 400;
}

/* ---------- Menus and dialogs ---------- */

.nb-menu {
  position: fixed;
  z-index: 30;
  inset: auto;
  margin: 0;
  color: var(--text);
  display: flex;
  flex-direction: column;
  width: 232px;
  padding: 4.8px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  background: var(--bg-raised);
  box-shadow: 0 12px 32px var(--shadow);
}

.nb-menu button,
.nb-menu a {
  padding: 7.2px 11.2px;
  border: 0;
  border-radius: 7px;
  background: none;
  color: var(--text);
  font: 14.72px var(--font);
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}

.nb-menu button:hover:not(:disabled),
.nb-menu a:hover,
.nb-menu :focus-visible {
  outline: none;
  background: var(--bg-sunken);
}

.nb-menu button:disabled {
  opacity: 0.45;
  cursor: default;
}

.nb-menu .is-danger {
  color: var(--danger-text);
}

.nb-menu hr {
  width: 100%;
  margin: 4.8px 0;
  border: 0;
  border-top: 1px solid var(--border);
}

.nb-toast {
  position: fixed;
  z-index: 40;
  inset: auto auto 24px 50%;
  margin: 0;
  border: 0;
  max-width: min(544px, 100% - 32px);
  padding: 9.6px 16px;
  border-radius: 10px;
  background: var(--text);
  color: var(--bg);
  font-size: 14.88px;
  box-shadow: 0 8px 24px var(--shadow);
  transform: translateX(-50%);
}

.nb-toast button {
  margin-left: 8px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}

.nb-dialog {
  width: min(496px, 100% - 32px);
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--bg-raised);
  color: var(--muted);
  font: 15.2px/1.6 var(--font);
  box-shadow: 0 24px 48px var(--shadow);
}

.nb-dialog::backdrop {
  background: rgb(0 0 0 / 0.5);
}

.nb-dialog-close {
  position: absolute;
  top: 12px;
  right: 12px;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: none;
  color: var(--muted);
  font-size: 16px;
  cursor: pointer;
}

.nb-dialog-close:hover {
  border-color: var(--border-strong);
  color: var(--text);
}

.nb-dialog-body {
  position: relative;
  padding: 22.4px 24px;
}

.nb-dialog h2 {
  margin: 0 40px 12.8px 0;
  color: var(--text);
  font-size: 20px;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.nb-dialog.is-wide {
  width: min(720px, 100% - 32px);
}

.nb-dialog p {
  margin: 0 0 12.8px;
}

.nb-dialog a {
  color: var(--accent-text);
}

.nb-dialog .nb-about-name {
  display: flex;
  align-items: center;
  gap: 9.6px;
}

.nb-about-name .nb-icon {
  width: 28px;
  height: 28px;
}

.nb-tabs {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 3.2px;
  max-width: 100%;
  margin-bottom: 12.8px;
  padding: 3.2px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-sunken);
}

.nb-tabs button {
  padding: 4.8px 12.8px;
  border: 0;
  border-radius: 7px;
  background: none;
  color: var(--muted);
  font: 14.4px/1.5 var(--font);
  cursor: pointer;
}

.nb-tabs button:hover {
  color: var(--text);
}

.nb-tabs [aria-pressed=true] {
  background: var(--bg-raised);
  color: var(--text);
  box-shadow: 0 1px 3px var(--shadow);
}

.nb-tabs button:focus-visible,
.nb-brand:focus-visible,
.nb-html:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 1px;
}

.nb-choices {
  display: flex;
  flex-wrap: wrap;
  column-gap: 9.6px;
}

.nb-html {
  max-height: 40vh;
  margin: 0 0 9.6px;
  padding: 11.2px 14.4px;
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-sunken);
  color: var(--text);
  font: 12.8px/1.6 var(--mono);
  white-space: pre;
  tab-size: 2;
}

.nb-links {
  display: flex;
  flex-wrap: wrap;
  gap: 4.8px 19.2px;
}

.nb-dialog .nb-fine {
  font-size: 13.6px;
}

.nb-foot {
  display: flex;
  justify-content: flex-end;
  padding: 0 12.8px 9.6px;
}

.nb-brand {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3.2px 6.4px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--muted);
  font: 12.8px var(--font);
  cursor: pointer;
}

.nb-brand:hover {
  color: var(--text);
}

.nb-brand .nb-icon {
  width: 16px;
  height: 16px;
}

.nb-keys {
  display: grid;
  gap: 7.2px;
  margin: 0;
}

.nb-keys div {
  display: grid;
  grid-template-columns: 128px 1fr;
}

.nb-keys dd {
  margin: 0;
}

.nb-keys kbd {
  padding: 0.8px 6.4px;
  border: 1px solid var(--border-strong);
  border-bottom-width: 2px;
  border-radius: 5px;
  background: var(--bg-sunken);
  color: var(--text);
  font: 12.8px var(--mono);
}

@container (max-width: 680px) {
  .nb-body {
    --nb-side: 38.4px;
  }

  .nb-cell {
    padding-right: 0;
  }

  .nb-bar {
    flex-wrap: wrap;
    row-gap: 0;
    padding-block: 6.4px;
  }

  .nb-title {
    flex-basis: calc(100% - 48px);
  }

  .nb-status {
    flex: 1;
    padding-left: 6.4px;
    text-align: left;
  }

  .nb-wide {
    display: none;
  }
}
`;

/* ==================== index.js ==================== */

/* MyJS Notebook: a notebook of JavaScript and Markdown cells for any page.

   With a script tag, where the notebook should be:
     <script src="https://cdn.jsdelivr.net/npm/myjs-notebook@1/dist/myjs-notebook.min.js" data-gist="…"></script>
   Or with JavaScript:
     const notebook = MyJSNotebook.create('#here', { markdown: '…', storage: { save, open } });

   It's in a shadow root in the page itself rather than in a frame, so it's as
   tall as what's in it. Only the code in its cells runs in a frame, closed off
   from the page. See README.md for the options. */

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
  static version = "1.1.0"; // from package.json, by build.mjs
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

})();
