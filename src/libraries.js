/* The libraries, from a CDN. Each is the newest of its major version, so that
   their fixes arrive without building this again. They're modules, so they
   don't add names to the page or replace the ones it uses.

   What each is for, and what happens without it:
     Vue               the notebook itself: nothing can be shown
     marked, DOMPurify Markdown, and making it safe: its text is shown as it was written
     Acorn             reading cells' code: they can't run. Loaded when they're about to.
     Ace (in ace.js)   the editor: a plain text box */
/** @type {string} */
export const CDN = 'https://cdn.jsdelivr.net/npm/';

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
export const loadVue = library('vue@3/dist/vue.runtime.esm-browser.prod.js');
/** @type {function(): Promise<object>} */
export const loadAcorn = library('acorn@8/dist/acorn.min.mjs');
/** @type {function(): Promise<object>} */
export const loadMarked = library('marked@18/lib/marked.esm.js');
/** @type {function(): Promise<object>} */
export const loadDOMPurify = library('dompurify@3/dist/purify.es.min.mjs');
