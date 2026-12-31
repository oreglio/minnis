# Architecture

The app has three parts:

| Folder | Role |
|---|---|
| `ui/` | The page: every screen and all the logic. JavaScript with no runtime dependency. |
| `app/` | The Android app (Kotlin): SQLite storage, fast ink, calendar, handwriting recognition, sync. |
| `web/` | The small server that relays encrypted data, and what turns the page into a website. |

`ui/build.mjs` assembles the page into a single file, `app/src/main/assets/index.html`. It is generated, so it is not in git: never edit it by hand. Gradle assembles it before each build.

## Three ways to open the same page

`platform/env.js` looks at what surrounds it:

- **`native`** (`window.Folio`): the Android app. Data comes from SQLite, and the pen goes through fast ink.
- **`remote`** (`window.FolioRO`): the web. The page writes nothing itself; it sends requests that the tablet carries out.
- **neither**: the demo, kept in the browser.

## What happens on a tap

1. A button carries `data-a="action|argument|argument"`.
2. `input/clicks.js` saves any ink still waiting on a line, then calls `actions[action](...arguments)`.
3. The action changes `state` (saved) or `session` (forgotten on close).
4. `render()` redraws the page and saves what changed.

There are no partial updates: everything is redrawn, except while a stroke is in progress. It is simple, and an e-ink screen refreshes in one go anyway.

One exception: the two switches of the Ultrafocus note bar (`ulto`) neither save nor redraw, so the ink stays on screen until "Keep" is pressed.

## Where things go in `ui/src/`

| Folder | Contents | Depends on |
|---|---|---|
| `lib/` | Dates, text, geometry: pure calculations, no app data | nothing |
| `i18n/` | Language and translations | `lib` |
| `state/` | Data, saving, undo, session state | `lib`, `i18n`, `platform/env.js` |
| `tasks/`, `habits/`, `meetings/`, `notebooks/`, `focus/`, `reading/`, `sync/`, `settings/` | One subject per folder: its rules and its pieces of display | the layers above |
| `ink/`, `input/` | Strokes and zones; pen, eraser, lasso, gestures | |
| `ui/` | Buttons, popups, rendering | |
| `pages/` | One function per screen, returning HTML | |
| `actions/` | One function per button | |

| `web/` | The web version: linking a device, decrypting, asking the tablet for changes, the phone screens | `lib` only |

`main.js` is the only file that does anything when it loads. All the others only declare.

### Rules checked by `test/architecture.test.js`

- No import cycles between files.
- `lib`, `i18n` and `state` know nothing of the layers built on them.
- Outside `actions/`, an action is triggered through `actions/registry.js`, never by importing its file.
- A file has at most 460 lines (translations aside).

`ui/refresh.js` and `actions/registry.js` start empty and are filled by `main.js`. They let a rule ask for a redraw or an action without depending on the pages.

### The web version

`ui/src/web/` is a script of its own (`boot.js`), loaded before the page:

| In `ui/src/web/` | Role |
|---|---|
| `link.js` | The screen that asks for the code, then the first opening |
| `vault/` | The code, the keys, encryption, the local copy |
| `sync/` | Receiving changes, the queue of requests, live updates. Several tabs may be open: unlinking in one stops the others |
| `permissions.js` | What the web may do |
| `read-only.js` | On a computer: the tablet's page, without the buttons that would do nothing |
| `phone/` | The phone screens |
| `forms/` | Add, move, write a note |

It never imports the page: the two meet through `web/remote.js` (what the page asks of the web) and `platform/remote.js` (what the page lends to the web). `test/web.test.js` checks that nothing is missing on either side.

## Adding something

- **A block of Home or Today**: its name and place in `settings/my-pages.js`, its drawing in `pages/blocks.js`, its room in `pages/compose.js`. `tests/t72.py` tries many combinations: nothing may overflow, no task may disappear.
- **A size of text**: `var(--t)` in `font-size`, which follows the size chosen in Settings. Everything else uses `var(--u)`.
- **A screen**: a function in `pages/`, declared in `pages/index.js`, opened with `go|name|`.
- **A button**: a function in the `actions/` file for that subject, then `renderPill('Text', 'name|argument')`.
- **A popup**: a function in `ui/popups/`, declared in `ui/popup.js`, opened with `session.popup = { t: 'name' }`.
- **Some text**: written in French in the code, translated in each file of `i18n/`. `test/languages.test.js` fails while a language misses one.
- **A language**: its line in `i18n/languages.js` (name, days, months, handwriting model), its file copied from `i18n/de.js`, and its line in `i18n/index.js`. Check it with `SHOW=de node --import ./test/browser.js --test test/languages.test.js`, which prints every sentence that holds a number or a name.
- **A saved setting**: its default value in `fillMissingFields`, so that older backups still open.

## Tests

| What | Command |
|---|---|
| Rules, format and logic, in a few seconds | `cd ui && npm run check` |
| Every screen, in a real browser | `tests/tout.sh <python with playwright>` |
| Kotlin | `./gradlew testDebugUnitTest` |
| The app on an **emulator**, never on a real tablet | `tests/tablette.py`, `tablette2.py` to `tablette7.py` |

A calculation is tested in `ui/test/`. A gesture or a screen is tested in `tests/`. Two of those tests talk to the logic directly, through `ui/test/page.js`.

`tablette6.py` waits for the emulator to settle after it starts: under heavy load, a stroke takes over 200 ms to reach the database instead of about 10, and the test would cut the app before it.

## Minnis and Folio

The app was called Folio up to version 0.30. Minnis (`app.minnis`) installs next to it, with separate data, sync and updates.

- The backup format has not changed (`"app":"folio"`): backups move from one app to the other. `tests/tablette7.py` exports every kind of data from 0.30, imports it into Minnis and compares everything. **A new notebook field makes this test fail until it is added there.**
- A backup holds the notes and the page settings. It does not hold what belongs to the device: sync pairing, calendar permission, recognition model, fast ink choice.
- The server has one update channel per app: `/api/maj/` for Folio, `/api/minnis/` for Minnis.
- Still named Folio, with no visible effect: the Kotlin package `app.folio.carnet`, the `window.Folio` bridge, the browser storage keys.
