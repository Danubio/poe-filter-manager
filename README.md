# PoE Filter Manager

A desktop app for Path of Exile 1 and Path of Exile 2 loot filters. Pick your two game folders, keep as many filters as you like, and change how every drop looks and sounds, with a live preview of the ground.

## Screens

- **Welcome**: finds `Documents\My Games\Path of Exile` and `...\Path of Exile 2` (OneDrive too) or lets you choose them.
- **Library**: every filter per game, with thumbnails, rule counts, problems, and which one is active in game (read from the game's config file). Synced filters from pathofexile.com show read-only.
- **New filter**: start from NeverSink's filter (downloaded fresh from GitHub at the strictness you pick), a file, a copy of one of yours, or a simple start, with an optional look.
- **Looks**: the filter's looks grouped by section, with quick edits.
- **Style studio**: every option the game has for one look: show/hide/minimal, continue, text size, the three colours with transparency, alert sounds 1–16 with volume and position, your own sound files, drop sound, minimap icon size/colour/shape, light beam. Shows the exact lines written and a contrast check.
- **Which items**: the conditions of one rule as a form, limited to the conditions the filter's game understands.
- **Tiers**: switch whole tiers on or off (NeverSink and FilterBlade `$type`/`$tier` tags).
- **Item check**: paste an item copied in game (Ctrl+C) and see which rule decides it and how it will look.
- **Sounds**: a mixer of every alert, a master volume, your sound files, and the drop clink.
- **Themes**: put a built-in or saved theme on a filter, choosing which parts to take.
- **Rules**: the file as text, with search, problems, move, duplicate, edit and delete.
- **History**: every save keeps a copy with a note of what changed; compare and go back.

The editor only loads the options of the filter's own game. Saving changes only the lines that changed, and keeps the last 20 versions of each filter in the app's data folder.

## Run and build

```
npm install
npm start          # run the app
npm test           # unit tests (NEVERSINK_DIR=folder with p1.filter and p2.filter adds real-filter checks)
npm run dist       # Windows installer and portable exe in dist/
```

The exe is not code-signed, so Windows SmartScreen asks once: choose "More info", then "Run anyway".

Fonts: Inter, Manrope, JetBrains Mono and Spectral, bundled under the SIL Open Font License (see `src/renderer/fonts`).
