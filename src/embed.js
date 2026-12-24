/* The HTML that puts a notebook on a page, for "Add it to a page" in the
   notebook's menu. */
import { fromMarkdown, toMarkdown } from './format.js';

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
export function toHtml({ version, gist = '', title = '', cells = [], isPage = false }) {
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
