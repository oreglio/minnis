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

- **`native`** (`window.Folio`): the Android app. Data comes from SQLite. The page draws pen contact immediately, even when the native fast-ink preview is active.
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
- **Settings → Open notebook → Android calendar → Link a calendar** requests read access to Android's calendar provider. Choose a notebook under each calendar to import its meetings. **Sync now** rereads the local provider, not the remote account. Calendars kept private by another app (including Viwoods Daily) cannot be read. A missing source or failed query leaves existing meetings and the last successful read time intact.
- Each selected calendar shows how many events Android returned, counting a multi-day event once. The month shows only the open notebook. Tap its name to switch notebooks without changing months, or tap a date or **+N** to see that day's meetings.
- The tablet month starts at **Fit to page**. Under **Zoom** at the bottom of the panel, **+** and **−** change week height by 10% (100–200%) while keeping all seven days across. Swipe vertically with a finger or drag the scrollbar to reach later weeks. The icon at the top of the panel hides it to widen the columns; tap the icon at the top right to bring it back. The size and panel choice last for the session.
- Each calendar's access label describes account rights reported by Android (`CALENDAR_ACCESS_LEVEL`), not Minnis permissions. If unavailable, the label is **Access unknown** and reading can continue.
- In the month, tap an appointment or the pencil/time next to a handwritten entry, then **Delete**. Local deletion includes notes and cannot remove separately exported copies. Only a fresh provider read can link an import. After confirmation, Minnis requests `WRITE_CALENDAR` for a verified single event, rechecks identity and access, and removes its day rows only after Android confirms success. Rows with handwriting stay as local meetings. Android success does not prove Outlook sync. For recurring events use **Open calendar** and select only this occurrence; Minnis never deletes a series.
- **Open calendar editor** on a local meeting first shows an editable title. Minnis uses typed or cached title text, or asks the on-device reader to recognize the title strokes if available. Enter or correct the title, then open the Android `ACTION_INSERT` editor. Only the confirmed title, date and proposed duration (one hour or one day) are shared. Choose the destination calendar and review before saving. Saving or cancelling leaves the original in Minnis. A linked calendar may import the saved event as a second meeting.
- **Settings → My data → Clear all data** asks for confirmation before Android clears this installation's private storage and closes the app. This removes all notebooks, drafts, device settings and local pairing, not backups in Downloads or data on other devices. Reopening creates empty notebooks. The browser demo and remote clients cannot run this action.
- The server has one update channel per app: `/api/maj/` for Folio, `/api/minnis/` for Minnis.
- Still named Folio, with no visible effect: the Kotlin package `app.folio.carnet`, the `window.Folio` bridge, the browser storage keys.
