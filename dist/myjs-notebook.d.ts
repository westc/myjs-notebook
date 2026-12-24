/**
 * Types for the `MyJSNotebook` global that loading MyJS Notebook provides. See
 * https://github.com/westc/myjs-notebook#javascript-api for more details.
 *
 * Use them in TypeScript (or in JavaScript checked by VS Code) with:
 *   /// <reference types="myjs-notebook" />
 */

declare namespace MyJSNotebook {
  /** A cell as it's saved and opened: JavaScript ("code") or Markdown ("text"). */
  interface Cell {
    type: 'code' | 'text';
    source: string;
  }

  /** A Gist to open: its id or address, or an object with the file to open too. */
  type GistReference = string | { id: string; file?: string; owner?: string };

  /** The Gist a notebook was opened from. */
  interface GistInfo {
    id: string;
    /** The file that's the notebook, or "" if its name isn't known. */
    file: string;
    /** The GitHub username of whoever has it, or "" if it isn't known. */
    owner: string;
    /** Its page on GitHub. */
    url: string;
    /** False if it's secret, or if that isn't known. */
    isPublic: boolean;
  }

  /** What `storage.open()` gives: Markdown or cells. */
  interface OpenedNotebook {
    title?: string;
    markdown?: string;
    cells?: Cell[];
    /** What this version is called, to tell later whether it changed. */
    version?: string | number | null;
  }

  /** What `storage.save()` gives after saving. */
  interface SaveResult {
    /** What the saved version is called. */
    version?: string | number;
    /** What to say. "Saved" by default. */
    message?: string;
    /** The name to keep it under in this browser from now on. */
    draft?: string;
  }

  /** How a page opens and saves notebooks. */
  interface Storage {
    /** What the Save button says. "Save" by default. */
    label?: string;
    /** An icon for that button. */
    icon?: string;
    /** Gives a notebook, or null if it isn't there. */
    open?(id: any): OpenedNotebook | null | Promise<OpenedNotebook | null>;
    /**
     * Saves the notebook. Null means that the person called it off. If it
     * throws, the error's message is shown. Without this there's no Save button.
     */
    save?(notebook: MyJSNotebook): SaveResult | null | Promise<SaveResult | null>;
  }

  /** One of the page's own buttons. */
  interface Action {
    label: string;
    icon?: string;
    onClick?(notebook: MyJSNotebook): void;
  }

  /** One of the page's own menu items: a link if it has an `href`. */
  interface MenuItem {
    label: string;
    href?: string;
    isNewTab?: boolean;
    /** Whether it's red. */
    isDanger?: boolean;
    onClick?(notebook: MyJSNotebook): void;
  }

  /** A line of text above the notebook. */
  interface Note {
    text: string;
    href?: string;
    /** What the link says. */
    link?: string;
  }

  /**
   * Where a notebook comes from: the first of these that's there. With none of
   * them it's empty.
   */
  interface Source {
    gist?: GistReference;
    /** What to ask `storage.open()` for. */
    id?: any;
    /** The address of a .md or .js file. */
    src?: string;
    markdown?: string;
    cells?: Cell[];
    /** Instead of the title it has. */
    title?: string;
  }

  interface Options extends Source {
    storage?: Storage;
    /**
     * The name to keep unsaved changes under in this browser (localStorage).
     * Without it they're gone when the page closes.
     */
    draft?: string;
    /** If not given, the theme follows the browser's. */
    theme?: 'light' | 'dark' | 'auto';
    /** The height in pixels of a header that sticks to the top of the page. */
    top?: number | string;
    /** Adds an arrow beside the title that goes there. */
    homeUrl?: string;
    actions?: Action[];
    menu?: MenuItem[];
    note?: Note;
    /** Called every time a notebook has been opened. */
    onReady?(notebook: MyJSNotebook): void;
    /** Called after every change to the title or the cells. */
    onChange?(notebook: MyJSNotebook): void;
  }

  /** A notebook that's kept in this browser. */
  interface Draft {
    /** The name it's under. */
    key?: string;
    title: string;
    cells: Cell[];
    /** What its cells showed, by cell id. */
    results: Record<string, any> | null;
    version: string | number | null;
    /** Whether it's also saved somewhere else, and is only here for its results. */
    isSaved: boolean;
    updatedAt: string;
  }

  /** The notebooks that are kept in this browser. */
  interface Drafts {
    get(key: string): Draft | null;
    /** All of them, the last changed first. */
    all(): Draft[];
    /** Keeps one, and says whether there was room for it. */
    set(key: string, draft: Draft): boolean;
    remove(key: string): void;
  }
}

declare class MyJSNotebook {
  private constructor();

  /** Makes a notebook inside an element (or the first one that matches a selector). */
  static create(target: Element | string, options?: MyJSNotebook.Options): MyJSNotebook;
  static readonly version: string;
  static readonly drafts: MyJSNotebook.Drafts;
  /** Reads a notebook from a Gist. The error's message, if it fails, is one to show. */
  static readGist(gist: MyJSNotebook.GistReference): Promise<{ title: string; cells: MyJSNotebook.Cell[]; gist: MyJSNotebook.GistInfo; version: string | null }>;
  /** The id in a Gist's address, or null if it isn't one. */
  static gistIdFrom(address: string): string | null;
  static fromMarkdown(markdown: string): { title: string; cells: MyJSNotebook.Cell[] };
  /** Reads a .md or .js file. */
  static fromFile(name: string, text: string): { title: string; cells: MyJSNotebook.Cell[] };
  static toMarkdown(notebook: { title: string; cells: MyJSNotebook.Cell[] }): string;

  /** Done when the notebook is shown, and fails if it can't be. */
  readonly ready: Promise<MyJSNotebook>;
  title: string;
  /** The notebook as a Markdown file, which can be opened again. */
  readonly markdown: string;
  /** Its cells, without their results. Changing these changes nothing. */
  readonly cells: MyJSNotebook.Cell[];
  /** Whether there are changes that haven't been saved. */
  readonly isChanged: boolean;
  /** The version it was opened from, or last saved as. */
  readonly version: string | number | null;
  /** The Gist it was opened from, if it was. */
  readonly gist: MyJSNotebook.GistInfo | null;
  /** What `storage.open()` was asked for, if it was. */
  id: any;
  /** The element it's in, on the page. */
  readonly element: HTMLElement;

  storage: MyJSNotebook.Storage | null;
  set actions(actions: MyJSNotebook.Action[]);
  set menu(items: MyJSNotebook.MenuItem[]);
  set note(note: MyJSNotebook.Note | null);
  get theme(): 'light' | 'dark';
  /** "auto" follows the browser. */
  set theme(theme: 'light' | 'dark' | 'auto');

  /** Opens another notebook in the same place. */
  open(from: MyJSNotebook.Source): Promise<MyJSNotebook>;
  /** Runs all the cells. It's done once they're in line, not when they've run. */
  runAll(): Promise<void>;
  /** Stops the cell that's running, and those that are waiting to. */
  stop(): void;
  /** Forgets every variable. */
  restart(): Promise<void>;
  /** Saves it with the page's storage, as the Save button does, and says whether it was saved. */
  save(): Promise<boolean>;
  /** Downloads it as a Markdown file. */
  download(): Promise<void>;
  /** Shows a short message at the bottom of the window. */
  say(message: string, ms?: number): Promise<void>;
  /** Puts the cursor in the first cell. */
  focus(): Promise<void>;
  /** Takes it out of the page. */
  destroy(): void;
}

interface Window {
  MyJSNotebook: typeof MyJSNotebook;
}
