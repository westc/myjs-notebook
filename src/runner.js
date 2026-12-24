/* Runs a notebook's cells. This is inside a sandboxed frame (see runtime.js),
   away from the site: it can't see the page, its cookies or its storage. It
   gets code from the page and sends back descriptions of what the code logged
   and returned; what the code draws (elements) is shown by the frame itself.

   How values are described is from MyJS Pad's runner: the page asks for what's
   inside a value, by its path, when someone opens it. */
(() => {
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
})();
