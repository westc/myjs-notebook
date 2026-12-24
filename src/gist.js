/* Notebooks from GitHub Gists, straight from the browser: GitHub lets any page
   read any Gist whose id it has, secret ones too. */
import { fromFile, gistIdFrom, pickGistFile } from './format.js';

const RAW_URL = 'https://gist.githubusercontent.com/raw/';

/** Why a Gist couldn't be opened, in words for whoever is opening it. */
export class GistError extends Error {}

/**
 * Reads a notebook from a Gist.
 *
 * @param {string|GistReference} gist  An id or address, or an object with the file it's in too
 * @returns {Promise<OpenedNotebook>} Its version is null when GitHub's API
 *   wouldn't answer and the file came without one
 * @throws {GistError} With a message to show
 */
export async function readGist(gist) {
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
export const gistUrl = id => `https://gist.github.com/${id}`;
