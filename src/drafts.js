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
export const drafts = {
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
