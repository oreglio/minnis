# Data model

Field names are short because they are stored thousands of times. Changing them would break existing backups, so they stay, and they are explained here.

## Records

`state/store.js` splits everything into key → JSON pairs, and only writes the ones that changed.

| Key | Contents |
|---|---|
| `meta` | Settings, list of notebooks, open notebook |
| `<notebook>/i/<id>` | A task or a decision |
| `<notebook>/m/<id>` | A meeting |
| `<notebook>/z/<zone>/<n>` | A block of strokes from a page: `<n>` counts from 0, and every block but the last holds exactly 100. A backup with a missing or short block is refused |
| `<notebook>/x/<field>` | Another field of the notebook |

In memory, the open notebook sits directly in `state`; the others are in `state.shelf[id]`. `notebookData(id)` hides the difference.

## Settings of the pages and text (`meta`)

| Field | Contents |
|---|---|
| `pg` | Blocks shown, in order: `{ home: [...], day: [...] }`. Missing: the usual pages. Unknown names are ignored |
| `op` | Page of the first opening of the day: `day`, `week` or `last`. Empty: Home |
| `fn`, `fw` | Fonts of the app and of tasks |
| `zf`, `zw` | Size of the text of the app and of tasks, in points. Missing: 10. The web keeps its own on each device |

## Notebook

| Field | Contents |
|---|---|
| `items` | Tasks and decisions |
| `meets` | Meetings |
| `zones` | Ink of the pages, by zone (`m1`: notes of meeting `m1`) |
| `zt` | Last day each zone was written in |
| `names` | Names of projects (`P01`…) and lists (`B01`…) |
| `hab` | Habits. `off` lists the pauses, `[first day, last day]`, the last day empty while it lasts |
| `ord` | Order chosen by hand |
| `ocr` | Text read from the handwriting |
| `ln` | Empty lines added or removed, by block |
| `zp` | Number of open pages, by zone |

## Line (`items`)

| Field | Contents |
|---|---|
| `id` | Unique number **within its notebook**: a duplicated notebook has the same ones. The `meta.n` counter never goes back, even after an undo or a restore |
| `k` | Kind; `t`: task, `d`: decision, `n`: note |
| `e` | Ink |
| `due` | Planned day, `YYYY-MM-DD` |
| `w` | Planned week with no set day: its Monday. Never together with `due` |
| `first` | First planned date; used to count how often it was carried over |
| `done` | Day the line was ticked |
| `place` | Project or list |
| `pri` | Priority |
| `rep` | Repeat `{k, a}`: rhythm and start date |
| `src` | Ink that came from a notes page: zone and strokes |
| `tx` | Recognized text `{s, t}`: `s` is the signature of the ink that was read. If the ink changes, the text no longer counts |
| `tv` | 1: show the text instead of the ink |
| `av` | 1: to be read, then shown as text |
| `c` | Day of creation |
| `mt` | Last change of date or list, to settle between the tablet and the phone |

`tx`, `tv` and `av` work the same on meetings and on names.

An overdue task is **not copied**: `due` keeps its original date, and `tasksOfDay` shows it today.

## Meetings (`meets`)

`d` is the date. `h` holds a time (`HH:MM`) or an empty string. `allDay: 1` means the whole day, distinct from an empty time that has not been set. Choosing a time clears `allDay`.

Writing in a month box creates an all-day meeting marked `month: 1`. Its title `e` is the drawing in the box, not a copy. The drawing stays centered on the original 50 × 30 units and can extend beyond them when the grid expands. Hiding the panel or changing months fits the ink without changing the stored points. More strokes on that date extend the same title, even after setting a time. Tap the date number to open the day and edit the meeting. Other meetings remain separate.

## Stroke

`{ i, p }`: a number, and the list of points `[x, y, x, y…]`. Typed text is a stroke `{ i, t, x, y, s }`. A stroke never changes once made: it is replaced. Undo and saving rely on this to compare without reading everything again.

## Draft (`draft`)

A stroke written on an empty line becomes a task 1.3 s later. Quick notes wait for "Keep" instead. In between, the ink is already in the database, in `draft`, as soon as the pen lifts. The new line and the removal of the draft are written in the same transaction; on opening, a leftover draft becomes a line. It never goes to the server. If the last save failed, the next stroke saves everything, never the draft alone.

`pen: 1` on a draft means a stylus made contact. Even a single dot is kept when the draft becomes a line or is recovered after a restart. The accidental-tap filter still applies to finger and mouse input.

## Ink signature

`signatureOf` describes the ink that was read: number of points, first and last of each stroke, then `#` and a fingerprint of all the points. Readings from before 0.31 lack the part after `#` and stay valid (`isSameInk`).

## Requests from the web

The web sends `{ id, at, b, a, … }`: number, time, notebook, action. The tablet carries them out in `sync/operations.js` and keeps the numbers it has done in `state.ops`, so a request received twice only acts once. A request about a line that has not arrived yet returns `'waiting'`: neither recorded nor confirmed, and the server will send it again. A list or project created on the web keeps in `names[code].o` the number of its request: the tablet picks the code, so later requests name the list by `po` as well as `p`. A request older than 30 days is refused; the phone then gives its text back instead of making it disappear.

While they wait, the browser keeps them in IndexedDB, one entry per request (`q:<id>`): two tabs share that copy, and a single list would let one erase what the other added.
