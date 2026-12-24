/* The shapes that the script's JSDoc comments name. There's no code here, and
   nothing imports it. */

/* ---------- What a page uses ---------- */

/**
 * What MyJSNotebook.create() takes. The notebook comes from the first of gist,
 * id, src, markdown and cells that's there; with none of them it's empty.
 *
 * @typedef {object} NotebookOptions
 * @property {string|GistReference} [gist] A Gist's id or address, or an object with the file to open too.
 * @property {*} [id] What to ask storage.open() for.
 * @property {string} [src] The address of a .md or .js file.
 * @property {string} [markdown] The notebook, as Markdown.
 * @property {CellSource[]} [cells] The notebook, as cells.
 * @property {string} [title] Instead of the title it has.
 * @property {NotebookStorage} [storage] How the page opens and saves notebooks.
 * @property {string} [draft] The name to keep unsaved changes under in this browser. Without it they aren't kept.
 * @property {'light'|'dark'|'auto'} [theme] Anything but light and dark follows the browser.
 * @property {number|string} [top] The height in pixels of a header that sticks to the top of the page.
 * @property {string} [homeUrl] Where the arrow beside the title goes. Without it there's no arrow.
 * @property {NotebookAction[]} [actions] The page's own buttons.
 * @property {NotebookMenuItem[]} [menu] The page's own menu items.
 * @property {NotebookNote} [note] A line of text above the notebook.
 * @property {function(MyJSNotebook): void} [onReady] Called every time a notebook has been opened.
 * @property {function(MyJSNotebook): void} [onChange] Called after every change to the title or the cells.
 */

/**
 * How a page opens and saves notebooks.
 *
 * @typedef {object} NotebookStorage
 * @property {string} [label] What the Save button says. "Save" by default.
 * @property {string} [icon] An icon for that button: one of the names in ICONS.
 * @property {function(*): (OpenedNotebook|null|Promise<(OpenedNotebook|null)>)} [open] Gives a notebook, or null if it isn't there.
 * @property {function(MyJSNotebook): (SaveResult|null|Promise<(SaveResult|null)>)} [save] Saves the notebook. Null
 *   means that the person called it off. If it throws, the error's message is shown. Without this there's no Save button.
 */

/**
 * What a page's storage.save() gives after saving.
 *
 * @typedef {object} SaveResult
 * @property {string|number} [version] What this version is called.
 * @property {string} [message] What to say. "Saved" by default.
 * @property {string} [draft] The name to keep it under in this browser from now on.
 */

/**
 * @typedef {object} NotebookAction
 * @property {string} label
 * @property {string} [icon] One of the names in ICONS.
 * @property {function(MyJSNotebook): void} [onClick]
 */

/**
 * @typedef {object} NotebookMenuItem
 * @property {string} label
 * @property {string} [href] Makes it a link.
 * @property {boolean} [isNewTab] Whether the link opens in a new tab.
 * @property {boolean} [isDanger] Whether it's red.
 * @property {function(MyJSNotebook): void} [onClick] When it isn't a link.
 */

/**
 * @typedef {object} NotebookNote
 * @property {string} text
 * @property {string} [href] A link after the text.
 * @property {string} [link] What the link says.
 */

/* ---------- Notebooks ---------- */

/**
 * A cell as it's saved and opened.
 *
 * @typedef {object} CellSource
 * @property {'code'|'text'} type JavaScript or Markdown.
 * @property {string} source
 * @property {string} [id] Lowercase letters and digits, 16 at most. One is made if it isn't there.
 */

/**
 * A notebook that was read from somewhere.
 *
 * @typedef {object} OpenedNotebook
 * @property {string} [title]
 * @property {CellSource[]} [cells]
 * @property {string} [markdown] Instead of cells, from a page's storage.open().
 * @property {string|number|null} [version] What the version it's from is called.
 * @property {Object<string, CellResults>|null} [results] What its cells showed, by cell id.
 * @property {GistInfo} [gist] The Gist it's from.
 * @property {boolean} [isBlank] Whether it's a new, empty one.
 */

/**
 * @typedef {object} GistReference
 * @property {string} id The Gist's id or address.
 * @property {string} [file] The name of the file to open.
 * @property {string} [owner] The GitHub username of whoever has it.
 */

/**
 * @typedef {object} GistInfo
 * @property {string} id
 * @property {string} file The file that's the notebook, or '' if its name isn't known.
 * @property {string} owner Their GitHub username, or '' if it isn't known.
 * @property {string} url Its page on GitHub.
 * @property {boolean} isPublic False if it's secret, or if that isn't known.
 */

/**
 * A notebook that's kept in this browser.
 *
 * @typedef {object} Draft
 * @property {string} title
 * @property {CellSource[]} cells
 * @property {Object<string, CellResults>|null} results What its cells showed, by cell id.
 * @property {string|number|null} version The version it was made from, or was saved as.
 * @property {boolean} isSaved Whether it's also saved somewhere else, and is only here for its results.
 * @property {string} updatedAt When it was kept, in ISO 8601.
 * @property {string} [key] The name it's under. Only when it's read.
 */

/**
 * A cell that's on the screen.
 *
 * @typedef {object} Cell
 * @property {string} id
 * @property {'code'|'text'} type
 * @property {string} source
 * @property {boolean} isWriting Whether a text cell shows its editor.
 * @property {number|null} exec The [number] beside it: the order it ran in.
 * @property {'waiting'|'running'|null} state
 * @property {'ok'|'error'|'stopped'|null} status How its last run went.
 * @property {number} ms How long that took.
 * @property {string|null} ranHash The hash() of the code that ran, to tell whether it changed since.
 * @property {OutputItem[]} items What it shows.
 * @property {number} more How many more there were than are shown.
 * @property {boolean} isLive Whether its values are still in the frame, to look inside.
 * @property {number} keepHeight The least height its results have for now, in pixels, so that the page doesn't jump.
 */

/**
 * What a cell showed, as it's kept.
 *
 * @typedef {object} CellResults
 * @property {number|null} exec
 * @property {'ok'|'error'|'stopped'|null} status
 * @property {number} ms
 * @property {string|null} ran The hash() of the code that ran.
 * @property {number} more
 * @property {OutputItem[]} items
 */

/* ---------- What's under a cell ---------- */

/**
 * One thing under a cell.
 *
 * @typedef {LogItem|ErrorItem|ElementItem|SavedElementItem} OutputItem
 */

/**
 * Something that was logged, or a cell's result.
 *
 * @typedef {object} LogItem
 * @property {'log'} kind
 * @property {string} id Its number in its run, to ask about its values.
 * @property {string} key The console's method, or result, or display.
 * @property {ValueSummary[]} values
 * @property {ValueTable|null} [table] For console.table().
 * @property {string[]} groups The console.group()s that it's in.
 * @property {string|null} [group] The group that it starts.
 * @property {boolean} [isCollapsed] Whether that group starts closed.
 * @property {string|null} [stack] For console.trace().
 * @property {number} [count] How many times in a row it was logged.
 */

/**
 * @typedef {object} ErrorItem
 * @property {'error'} kind
 * @property {string} text
 * @property {number} [count]
 */

/**
 * An element that the frame shows. The page only leaves room for it.
 *
 * @typedef {object} ElementItem
 * @property {'element'} kind
 * @property {string} slot
 */

/**
 * What an element looked like, when the frame that had it is gone.
 *
 * @typedef {object} SavedElementItem
 * @property {'saved-element'} kind
 * @property {string} html With no scripts, or '' if there's no picture of it.
 * @property {number} height In pixels.
 */

/**
 * A piece of a value's preview: its kind, which decides its color, and its
 * text. The kinds are text, key, string, number, null, symbol, regexp,
 * function, node and stack.
 *
 * @typedef {string[]} PreviewPart
 */

/**
 * A value as it's shown.
 *
 * @typedef {object} ValueSummary
 * @property {boolean} isPrimitive Whether there's nothing inside to look at.
 * @property {PreviewPart[]} parts
 * @property {string} [style] CSS, from %c.
 * @property {boolean} [isJoined] Whether it goes right after the one before it, with no space.
 * @property {ValueInside} [inside] Once it's been opened.
 */

/**
 * What's inside a value. An entry is its name, its value, and whether it's
 * enumerable (left out when that means nothing).
 *
 * @typedef {object} ValueInside
 * @property {Array<Array<(string|ValueSummary|boolean)>>} entries
 * @property {Array<Array<(string|ValueSummary)>>} protoEntries Its prototype, if it has one.
 * @property {boolean} areProperties Whether the entries are properties, not the items of a Map or the like.
 * @property {number} more How many more there are.
 */

/**
 * @typedef {object} ValueTable
 * @property {string[]} headers
 * @property {Array<{index: string, cells: Array<(ValueSummary|null)>}>} rows
 * @property {number} more How many more rows there are.
 */

/**
 * Where a value is: the log's id, the value's index in it, and then pairs of
 * 'entries' or 'protoEntries' and an index, for each value that was opened.
 *
 * @typedef {Array<(string|number)>} ValuePath
 */

/* ---------- Between the page and the frame ---------- */

/**
 * What a Runtime calls when something happens. Most get the cell's id first.
 *
 * @typedef {object} RuntimeCallbacks
 * @property {function(string): void} waiting It's in line to run.
 * @property {function(string, number): void} started With its [number].
 * @property {function(string, OutputItem): void} output It showed something.
 * @property {function(string): void} clear What it shows was cleared.
 * @property {function(string, number): void} more How many more things it showed than are kept.
 * @property {function(string, {status: (string|null), ms: (number|undefined)}): void} done A status of null means that it never ran.
 * @property {function(string, number): void} height An element's height changed: its slot, and the height in pixels.
 * @property {function(Object<string, {html: string, height: number}>): void} snapshots Pictures of the elements, before the frame goes away, by slot.
 * @property {function((string|null)): void} restarted With why, or null if they asked for it.
 */

/**
 * A cell that's running or waiting to.
 *
 * @typedef {object} Job
 * @property {string} cell The cell's id.
 * @property {string} source
 * @property {function(string): void} resolve Told how it went: ok, error or stopped.
 * @property {number} [started] When it started, by performance.now().
 * @property {number} [id] The run's number.
 */

/**
 * A place for an element, in pixels from the notebook's top left corner.
 *
 * @typedef {object} Place
 * @property {number} left
 * @property {number} top
 * @property {number} width
 */

/**
 * What the page sends the frame to run a cell.
 *
 * @typedef {object} RunMessage
 * @property {'run'} type
 * @property {number} run The run's number.
 * @property {string} cell The cell's id.
 * @property {number} exec The [number] beside the cell.
 * @property {string} code From compileCell().
 * @property {string[]} names The variables that are set aside (see compile.js).
 * @property {boolean} asScript Whether to load it as a script, so that errors say which cell they're from.
 */
