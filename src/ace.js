/* Ace, the code editor, from a CDN. If the page already has it, that one is used. */
import { CDN } from './libraries.js';

/**
 * Where Ace is, and where it gets its modes and themes from.
 *
 * @type {string}
 */
export const ACE_URL = `${CDN}ace-builds@1/src-min-noconflict/`;

/** @type {Promise<object|null>|null} */
let loading = null;

/**
 * Loads Ace, once for the whole page.
 *
 * @returns {Promise<object|null>} ace, or null if it couldn't be loaded
 */
export function loadAce() {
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
