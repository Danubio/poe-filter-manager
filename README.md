<p align="center"><img src="build/icon.png" width="112" alt="PoE Filter Manager icon"></p>

<h1 align="center">PoE Filter Manager</h1>

<p align="center">A desktop app for Path of Exile 1 and Path of Exile 2 loot filters.<br>
Keep several filters per game, change how every drop looks and sounds, and see the result before you load it in game.</p>

<p align="center">Early development · Windows · Free and open source (MIT) · No account · No telemetry</p>

> **⚠ Early development, vibe coded.** This app was built almost entirely with an AI coding assistant (Claude), directed and tested by a human player, but not reviewed line by line. It is under active development: expect bugs and changes, and don't treat it as stable until a 1.0 release. It edits your filter files, so keep it on files you can afford to break. The app keeps the last 20 versions of each filter in History, and you can go back to any of them.

---

![Library](docs/library.png)

## What it does

- **Finds your filter folders** (`Documents\My Games\Path of Exile` and `...\Path of Exile 2`, OneDrive included), or you choose them.
- **Keeps many filters per game** and shows which one is active in game.
- **Edits looks without touching syntax**: text size, colours, sounds, minimap icons and light beams, with a live preview of the drop.
- **Starts new filters from NeverSink**, downloaded fresh at the strictness you pick.
- **Item check**: paste an item copied in game (Ctrl+C) to see whether it shows and which rule decides it.
- **Tips for your build** (optional): tell it what you play, or paste a Path of Building code. It then suggests what to quiet down, like plain armour you'll never wear. It only suggests. Nothing changes until you click a tip, and Undo removes it.
- **History**: every save keeps a copy, so you can compare and go back.

| Style studio | Tips in Tiers | Item check |
|---|---|---|
| ![Style studio](docs/style-studio.png) | ![Tiers with tips](docs/tiers-tips.png) | ![Item check](docs/item-check.png) |

## Install

There's no download yet. A ready-made exe will be offered once the app is stable. Until then, build it yourself with the script in this repository. It takes a few minutes:

1. Get the code: on this page click **Code → Download ZIP** and unzip it, or `git clone https://github.com/Danubio/poe-filter-manager.git`.
2. In that folder, double-click **[`build-exe.cmd`](build-exe.cmd)**. If Git or Node.js is missing, it tells you the `winget` command to install it.
3. The finished `PoE-Filter-Manager-<version>-portable.exe` opens in the `release\` folder. It's portable, so there's no installer and nothing to uninstall.

More options are under [Build from source](#build-from-source).

The exe you build isn't code-signed, so Windows SmartScreen asks once: choose **More info**, then **Run anyway**.

After saving a filter, press the reload button next to **Item Filter** in the game's options.

## What it touches on your computer

All of this can be checked in [`src/main.js`](src/main.js), the only part of the app with disk or network access.

| Reads | Writes |
|---|---|
| `.filter` files in your two filter folders | Those `.filter` files, only when you press Save, Create, Rename or Delete. Delete moves the file to the Recycle Bin. |
| The game's `*config.ini` in those folders, only to show which filter is active | Nothing. Game settings are never changed. |
| Sound files and filter files you pick in a file dialog | A sound you pick is copied into the filter folder, because the game only plays sounds from there. |
| | Its own settings, saved themes and the last 20 versions of each filter, in `%APPDATA%\poe-filter-manager` |

Any path the window asks for is checked by the main process. A path outside your configured filter folders is refused.

## When it goes online

Only when you ask it to. Nothing is sent about you or your filters.

| When | Where | What |
|---|---|---|
| You make a filter "from NeverSink" | `raw.githubusercontent.com` (NeverSink's public repositories) | Downloads the filter text |
| You paste a build *link* | `pobb.in`, `poe.ninja` or `pastebin.com` only | Downloads the build code. Pasting the code itself needs no network. |

There are no analytics, update checks, crash reports or ads, and there's no sign-in.

## How it's built

- [Electron](https://www.electronjs.org/) 45. The window runs **sandboxed**, with `contextIsolation` on and `nodeIntegration` off. A strict Content-Security-Policy allows only the app's own scripts. The window can't navigate away, and links open in your browser.
- The window talks to the disk only through the small list of named actions in [`src/preload.js`](src/preload.js).
- Filters are parsed and written as text ([`src/lib/filter.js`](src/lib/filter.js)). Saving rewrites only the lines that changed. Your comments, order and formatting stay as they were.
- Build tips are in [`src/lib/advisor.js`](src/lib/advisor.js). Every rule they add carries the tag `!personal:<tip>:<action>`, so it's easy to see in the file and can be removed exactly.
- A pasted Path of Building code is decoded as data (base64, then zlib, then XML). It is never run.

## Build from source

**On Windows, double-click `build-exe.cmd`.** It checks Git and Node.js and tells you the `winget` command if one is missing. Then it installs dependencies, runs the tests and builds the exe. The exe and its SHA-256 land in `release\`. Run it again any time to update. `scripts\build-exe.ps1 -NoPull` builds what's on disk without updating, and `-SkipTests` skips the tests.

With a Git clone, it pulls the latest code first. From a ZIP, it builds the code as you downloaded it; download a new ZIP to update.

By hand (Node.js 20 or newer):

```
npm install
npm start          # run the app
npm test           # unit tests
npm run dist       # Windows installer and portable exe in dist/
```

`NEVERSINK_DIR=<folder with p1.filter and p2.filter> npm test` adds checks against NeverSink's real filters. For every build tip, they check that it applies without errors and that removing it restores the original file byte for byte.

## Contributing

This is a personal project. Pull requests aren't accepted for now. Fork it freely under the MIT licence, and issues with bug reports are welcome.

## Limits

- Filters can only see an item's base type. So a "unique" tip covers every unique on that base, not one specific item.
- Filters synced from pathofexile.com open read-only. Duplicate one to edit it.
- Tested with NeverSink's PoE 1 and PoE 2 filters. Other filters work, but Tiers needs the `$type`/`$tier` tags that NeverSink and FilterBlade write.

## Credits and licence

- MIT licence, see [LICENSE](LICENSE).
- NeverSink filters belong to [NeverSink](https://github.com/NeverSinkDev). This app only downloads them from NeverSink's public repositories.
- Fonts: Inter, Manrope, JetBrains Mono and Spectral, under the SIL Open Font License (`src/renderer/fonts`).
- This is a fan-made tool, not affiliated with or endorsed by Grinding Gear Games. Path of Exile is a trademark of Grinding Gear Games.
