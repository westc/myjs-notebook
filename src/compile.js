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
import { loadAcorn } from './libraries.js';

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
export function useParser(parser) {
  parse = parser;
}

/**
 * Loads Acorn, if it isn't here yet.
 *
 * @returns {Promise<void>} Fails if it couldn't be loaded
 */
export async function loadParser() {
  if (!parse) {
    useParser((await loadAcorn()).parse);
  }
}

/**
 * Where packages that are imported by name come from.
 *
 * @type {string}
 */
export const PACKAGES_URL = 'https://esm.sh/';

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
export class CellSyntaxError extends Error {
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
export function positionAt(source, index) {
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
export function findSyntaxError(source) {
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
export function compileCell(source, { browserNames, setAside, replaced, guardLoops }) {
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
