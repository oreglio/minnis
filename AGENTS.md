# For coding agents

Minnis is a handwritten planner for e-ink tablets. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: folders, test commands, and the two rules (never lose a handwritten line, keep it calm). [Architecture](docs/ARCHITECTURE.md) and [data model](docs/DATA-MODEL.md) go further.

## Where to change things

| To change | Look in |
|---|---|
| A screen on the tablet | `ui/src/pages/`, one function per screen |
| What a tap does | `ui/src/actions/`: `data-a="name|arg"` calls the action `name` |
| A small window | `ui/src/ui/popups/` |
| A screen on the phone | `ui/src/web/phone/pages/`, styles in `web/web.css` |
| What the web may change | `ui/src/web/permissions.js` (what is allowed), `ui/src/web/read-only.js` (what is removed from the tablet's page) and `ui/src/sync/operations.js` (how the tablet applies it) |
| Text in every language | `ui/src/i18n/`: the interface is written in French, then translated. A new text goes in all the files: `ui/test/languages.test.js` names the missing ones |

## Working loop

1. Edit `ui/src`, `app/` or `web/`, never `app/src/main/assets/index.html`: it is generated.
2. `cd ui && npm run check`: format, lint, unit tests and build.
3. Look at the result: open `app/src/main/assets/index.html` in a browser. It is the whole app with sample data.
4. Add a browser test in `tests/`, then run `tests/tout.sh <python with Playwright>`.

## Keep in mind

- Kotlin is formatted with [ktfmt](https://github.com/facebook/ktfmt), `--kotlinlang-style`. The rest of the JavaScript and CSS with `npm run format`.
- Comments are in English. Say why, not what.
- A new version starts with its line at the top of `ui/src/news/versions.js`, then `npm run changelog`.
- A new kind of data must survive a backup and a restore: extend `tests/tablette7.py`.
- `tests/tablette*.py` erase the app's data. Run them on an emulator, never on a real tablet.
- An older phone page can talk to a newer tablet, and the other way round. Do not change the meaning of an existing request: add a new one.
- `keystore/` holds the signing key and the sync code. Never commit it, print it or publish an APK built with it.
- The names `app.folio.carnet`, `window.Folio` and `"app":"folio"` are from before the app was called Minnis. Changing them breaks existing data.
