/* The page's side of running cells: makes the sandboxed frame that runs them
   (see runner.js), queues them, and keeps the frame's elements in place.

   The frame's code is written by whoever wrote the notebook, so nothing it
   sends is trusted: only known things are kept, as text.

   The frame lies over the whole notebook, but only the parts of it where cells
   show elements can be seen and clicked (its clip-path). That way one frame
   has all the variables, and elements still scroll with their cells. */
import { compileCell, loadParser, CellSyntaxError } from './compile.js';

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
export function savedElementPage(html, theme) {
  return `<!DOCTYPE html><html data-theme="${theme === 'light' ? 'light' : 'dark'}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; style-src 'unsafe-inline' https:; font-src https: data:"><base target="_blank"><style>${FRAME_STYLES}.notebook-slot { position: static; max-height: none; }</style></head><body><div class="notebook-slot">${html}</div></body></html>`;
}

/** Runs a notebook's cells, one at a time, in a frame that it makes when it's needed. */
export class Runtime {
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
export function describeSyntaxError(error, source) {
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
const text = value => String(value ?? '');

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
      return [kind, kind === 'stack' ? fixText(text(part[1])) : text(Object(part)[1])];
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
  const entries = key => array(description[key]).map(entry => [text(Object(entry)[0]), cleanValue(Object(entry)[1]), Object(entry)[2] !== false]);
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
export function cleanItem(item, fixText = same) {
  item = Object(item);
  if (item.kind === 'error') {
    return { kind: 'error', text: fixText(text(item.text)), count: 1 };
  }
  if (item.kind === 'element') {
    return typeof item.slot === 'string' && /^s\d+$/.test(item.slot) ? { kind: 'element', slot: item.slot } : null;
  }
  if (item.kind === 'saved-element') {
    return { kind: 'saved-element', html: text(item.html), height: Math.min(SLOT_HEIGHT_MAX, Math.max(0, Number(item.height) || 0)) };
  }
  if (item.kind !== 'log') {
    return null;
  }
  const { table } = item;
  return {
    kind: 'log',
    id: text(item.id),
    key: /^[a-zA-Z]+$/.test(item.key) ? item.key : 'log',
    values: array(item.values).map(value => ({ ...cleanValue(value, fixText), style: cleanStyle(value?.style), isJoined: !!value?.isJoined })),
    table: table ? {
      headers: array(table.headers).map(text),
      rows: array(table.rows).map(row => ({ index: text(row?.index), cells: array(row?.cells).map(cell => cell && cleanValue(cell)) })),
      more: Math.floor(Number(table.more)) || 0,
    } : null,
    groups: array(item.groups).map(text),
    group: item.group == null ? null : text(item.group),
    isCollapsed: !!item.isCollapsed,
    stack: item.stack ? fixText(text(item.stack)) : null,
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
export function isRepeat(item, last) {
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
