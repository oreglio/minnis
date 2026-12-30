# Contributing

Bug reports, translations and tests on other tablets are all welcome. In English or in French.

For anything bigger than a fix, open an issue first, so we can agree on it before you spend time on it.

## Where things are

| Folder | What |
|---|---|
| `ui/` | The page: every screen and all the logic, in plain JavaScript |
| `app/` | The Android app: storage, fast ink, calendar, handwriting recognition, sync |
| `web/` | The same page in a browser, and the server that relays encrypted data |
| `tests/` | Browser and emulator tests |

`app/src/main/assets/index.html` is generated: never edit it. [Architecture](docs/ARCHITECTURE.md) and [data model](docs/DATA-MODEL.md) go further (in French for now).

## Before you send a change

```sh
cd ui && npm run check          # format, lint, unit tests: a few seconds
./gradlew testDebugUnitTest     # Kotlin
tests/tout.sh <python>          # every screen in Chrome; needs Python with Playwright
```

**Never run `tests/tablette*.py` on a real tablet: they erase the app's data.** They are for the emulator.

## Two rules we do not bend

1. **Never lose a handwritten line.** A new kind of data must survive a backup and a restore, with a test that proves it.
2. **Keep it calm.** Black on white, no animation, few buttons. It is an e-ink screen, and a page to think on.

By contributing, you agree that your work is released under the Apache 2.0 license.
