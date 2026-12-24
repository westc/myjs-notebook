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
export function toMarkdown({ title, cells }) {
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
export function fromMarkdown(markdown) {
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
export function fromJavaScript(code) {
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
export function fromFile(name, text) {
  const notebook = /\.(js|mjs|cjs)$/i.test(name) ? fromJavaScript(text) : fromMarkdown(text);
  return { ...notebook, title: notebook.title || name.replace(/\.[^.]*$/, '').replace(/[-_]+/g, ' ') };
}

/**
 * The id in a Gist's address (or the id by itself).
 *
 * @param {string} address
 * @returns {string|null} Null if it isn't one
 */
export function gistIdFrom(address) {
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
export function pickGistFile(files) {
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
export function filenameFor(title, extension) {
  const name = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  return `${name || 'notebook'}.${extension}`;
}
