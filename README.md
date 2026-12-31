# Minnis

**A handwritten planner that remembers.** For e-ink tablets, starting with the Viwoods AiPaper.

[Français](README.fr.md)

<p>
<img src="docs/images/day.png" width="32%" alt="Today: overdue tasks, priorities, to-dos, meetings, notes and projects, all handwritten">
<img src="docs/images/ultrafocus.png" width="32%" alt="Ultrafocus: one task on a black card, the next two below, and a box to jot down a note">
<img src="docs/images/tasks.png" width="32%" alt="All tasks grouped by overdue, today, this week and later">
</p>

You write with the pen, as on paper. Minnis does what paper cannot: a line written once shows up everywhere it belongs, and what you did not finish today is waiting tomorrow.

**[Watch the one-minute video](https://oreglio.github.io/minnis/#film)**

**AI-driven, and made to be forked.** Open it with your own coding agent and turn it into your planner: [how it works](#fork-it-with-your-agents).

- **Day, week, calendar.** Tasks, meetings, decisions and notes, in your own handwriting.
- **Nothing gets lost.** Unfinished tasks carry over by themselves.
- **Ultrafocus.** One task on screen, the next ones below. Jot down a passing thought without leaving.
- **Projects, lists, habits, several notebooks.**
- **Pages you compose.** Choose what Home and Today show, and in which order. 17 fonts, text size to your eyes.
- **Handwriting recognition on the tablet**, to search your notes or turn them into text with one tap. Your ink is not sent anywhere to be read.
- **Works offline.** Daily backups in your Downloads folder.
- **Optional sync** to your phone or browser, end-to-end encrypted, through a server you host yourself.
- Interface in English, French, German, Spanish, Italian, Portuguese, Dutch and Czech.

## Try it in a browser

You need Node 22 or later.

```sh
cd ui
npm ci
npm run build
```

Then open `app/src/main/assets/index.html`: it is the whole app, with sample data kept in your browser.

## Install it on a tablet

> [!WARNING]
> **Viwoods firmware 3.16.16 (Android 16): do not update yet if you use Minnis.** A user reports that Minnis closes at startup on it, because apps can no longer reach the fast ink. Since 0.46 Minnis checks first and starts without the fast ink, but nobody has tried it on that firmware yet: follow [issue 3](https://github.com/oreglio/minnis/issues/3). Already updated? Do not uninstall Minnis: your notes are still on the tablet.

1. **[Download the APK](https://github.com/oreglio/minnis/releases/latest)**, from the tablet or from a computer. From a computer, copy it to the tablet over USB.
2. Open it from the tablet's file manager, and allow apps from this source.
3. If Play Protect blocks it, turn it off for the install, then back on.

No `adb` needed: some Viwoods firmware seems to block it (`not support command`).

**Updates**: from version 0.44, open Settings, then Updates. Minnis asks GitHub for the latest version, and Android asks you before installing it. It only checks when you ask, unless you choose once a day. Coming from an older version? Download 0.44 once and install it over the old one: your notes stay.

This APK has no sync. For sync with your phone, build your own.

### Build it yourself

You need JDK 21 and the Android SDK.

```sh
(cd ui && npm ci)
./gradlew assembleDebug
```

The APK is in `app/build/outputs/apk/debug/`. This debug build is for trying things out: it installs as a separate app. **For daily use, build a signed release**: see [Building a release](docs/BUILDING.md). An app you signed cannot replace the downloaded one, or the other way round: save a backup in Settings, uninstall, then restore it.

| Device | Status |
|---|---|
| Viwoods AiPaper 10.65″, Android 13 | Used every day, with fast ink |
| Viwoods AiPaper, firmware 3.16.16 (Android 16) | Reported to [close at startup](https://github.com/oreglio/minnis/issues/3) before 0.46; not tried since |
| Other Android 10+ tablets (64-bit ARM) | Should run with standard ink. Not tested: reports welcome |

## Sync with your phone

**[See it in 45 seconds](https://oreglio.github.io/minnis/#pair)**

Sync is off unless you build Minnis with the address of your own server. It takes a small machine and a domain name: the [self-hosting guide](docs/SELF-HOSTING.md) covers setup, checks and security.

## How it is made

One page in plain JavaScript with no runtime dependency (`ui/`), a small Android app around it (`app/`, Kotlin), and a one-file Python server (`web/`). [Contributing](CONTRIBUTING.md) explains where things are and how to run the tests.

## Fork it with your agents

Minnis is AI-driven: the code, the tests and these docs are written by AI agents, directed by a person who uses the planner every day.

Fork it and make it yours. Open the repository with your own coding agent, tell it what you want your planner to do, and let it work. [AGENTS.md](AGENTS.md) tells it where things are, how to run the tests and which rules to keep. If you self-host, your version then reaches your tablet [over the air](docs/SELF-HOSTING.md#update-the-tablet-over-the-air).

The history of versions is in the [changelog](CHANGELOG.md).

## License

[Apache 2.0](LICENSE). Fonts are under the SIL Open Font License. Handwriting recognition uses Google ML Kit, which is not open source: see [NOTICE](NOTICE).

Minnis is an independent project, not affiliated with Viwoods.
