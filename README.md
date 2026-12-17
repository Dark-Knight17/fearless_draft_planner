# Fearless Draft Planner

Fearless Draft Planner helps a League of Legends coach plan a best-of-3 or best-of-5 series under Fearless Draft rules: every champion picked in a game is locked for both teams for the rest of the series, so each game shrinks the available pool and changes draft priority.

- **Live demo:** https://fearless-draft-planner.vercel.app
- **Demo video:** [Watch on YouTube](https://youtu.be/UhC87GFHVWM)

## Try it in 30 seconds

1. Open the [live demo](https://fearless-draft-planner.vercel.app).
2. Press **Try a demo series** to load a sample best-of-5 already at Game 3.
3. Fill the remaining picks on the draft board and record Game 3 to watch the newly picked champions lock for Game 4.
4. Open the **Pools** tab to inspect and edit both teams' role pools with locked champions highlighted.

## Features

- **Series setup:** configure a best-of-1, best-of-3, or best-of-5 series with team names, or start from a demo series.
- **Tournament draft board:** follows the tournament ban/pick order, with a **First pick** toggle that defaults to the loser of the previous game.
- **Fast champion entry:** tap a champion tile to place it into the next slot, with full keyboard support across slots and tiles.
- **Fearless locks everywhere:** locked champions are marked on every champion tile and collected in the Fearless vault.
- **Role pools:** track **High Prio**, **Semi Prio**, and **Fearless Prio** champions per role, edited in a side sheet on desktop or a bottom sheet with role tabs on phones.
- **Real series import:** browse imported match series in a detail sheet and fork any series at game *N* to play out alternative drafts.
- **Phone-friendly pinned board:** the pinned draft board collapses into a compact strip on smaller viewports.
- **Browser persistence:** the active series, in-progress draft, and both teams' role pools save locally in the browser.

### Scouting from real data

Scouting views show facts from loaded match data and leave every decision to the coach — the app never recommends picks, bans, priorities, or scores.

- **Team tendencies:** shown on both the **Real series** and **Pools** tabs, with games, record and win rate, vs-team delta, presence, pick phase, last played date, and collapsible **Their bans** and **Banned against them** lists.
- **Window, roster, and role filters:** filter by patch window (**Same patch**, **Last 3**, **All patches**), toggle **Current roster only** (games with at least 3 of the 5 starting players), and filter by role with available counts.
- **Low sample flag:** teams with fewer than 20 games in the current window are tagged **Low sample**.
- **Availability with lock sources:** available champions appear first; champions locked earlier in the series are grouped below with the game number and picking team.
- **Picker stats and `Opp` tags on Pools:** when a team is linked to loaded data, the Pools champion picker shows role-scoped stats and the matrix marks champions the opponent picked in 3 or more games (`Opp X`).
- **Team linking in a fresh series:** link either or both teams to the loaded dataset in series setup or series settings to bring tendencies, picker stats, and `Opp` tags into a new series.

## Real series import

To use the **Real series** tab with hackathon match data, load your own local copy of the GRID CSV files (`series.csv`, `games.csv`, and `rosters.csv`) from your computer. The app parses the files directly in the browser, keeps them in memory only, and never uploads, persists, or bundles them. The licensed dataset is not included in this repository and must not be committed.

- **Optional draft actions table (`draft_actions.csv`):** built from the match event feeds with columns `series_id, game_id, sequence, team_id, action, champion`. It unlocks presence, pick phase, and both ban lists. The app works without it and displays **"Ban data not loaded"** where ban data would appear.

The live demo can also load a hosted copy of the hackathon series data, with the organisers' permission, for judging only. It is not part of this repository.

### Rebuilding hosted data files

Both scripts refuse to write inside this repository — always point `<output folder>` to a directory outside the repo, and never commit the generated files.

```bash
node scripts/trimHostedData.ts <input meta folder> <output folder>
node scripts/extractDraftActions.ts <input folder> <output folder>
```

1. **`trimHostedData.ts`** finds `series.csv` in `<input>/lol`, `../lol`, or `<input>` and `games.csv` / `rosters.csv` in `<input>` (or `lol`), keeps only `title == "lol"` rows and the columns the importer needs (including `player_id` in `rosters.csv` for role inference and the roster filter, never player names), and writes `series.csv`, `games.csv`, and `rosters.csv` to `<output folder>`.
2. **`extractDraftActions.ts`** reads `games.csv` and `rosters.csv` from `<input>` or `<input>/meta` and `.jsonl` / `.jsonl.zst` event feeds from `<input>/lol` (or a sibling `lol` folder), then writes `draft_actions.csv` to `<output folder>`.
   - The validator checks each game for 10 picks matching `rosters.csv`, 8–10 bans, and valid tournament turn order (turns 1–20). Games with skipped bans are kept with the skipped turn left empty (later turns are not renumbered); games that fail validation are left out. On the hackathon dataset, **1,739** games were checked and **1,731** passed.

### Sample pack

To try the **Real series** tab and every scouting feature without the GRID dataset, load the four invented CSV files in [`samples/`](samples/README.md) (`samples/series.csv`, `samples/games.csv`, `samples/rosters.csv`, and `samples/draft_actions.csv`). Every team, player ID (`900001`+), series, date, and result is fictional (not GRID data), using Riot Data Dragon champion names: 6 teams, 26 series across 4 numeric patches (`14.8`–`14.11`), a Top/Mid flex pick, a mid-split roster change, low-sample teams, ban data including a skipped-ban game, a 5-game Bo5, a benched inactive row, and an unfinished game. Regenerate the pack deterministically with:

```bash
node scripts/generateSamples.ts
```

## Limitations

- **Forked games carry picks, not bans:** forking a real series copies its picks (and resulting Fearless locks) into the planner, not per-game bans.
- **No side data:** blue and red side are not recorded in the imported tables.
- **Inferred roles:** roles are inferred from each player's picks across the loaded dataset and fall back to the champion role map labelled `approx.` when a player has fewer than 5 games or no role reaches 60%.
- **Hard Fearless only:** Soft Fearless rules are not implemented.

## How to run locally

**Prerequisites:** `package.json` does not declare an `engines` range; the project is built and tested with **Node.js v25.8.0** and npm.

```bash
npm install
npm run dev      # Start the Vite dev server
npm test         # Run the Vitest test suite (483 tests across 66 files)
npm run build    # Type-check with tsc -b and build for production
npm run lint     # Lint with oxlint
```

## Tech stack and structure

- **Stack:** React, TypeScript, Vite, Tailwind CSS, and Vitest (linted with oxlint).
- **Architecture:**
  - [`src/engine`](src/engine/rules.ts) — pure Fearless Draft rules and immutable series state with no React or browser APIs.
  - [`src/data`](src/data/seriesImport.ts) — CSV parsing, Data Dragon champion loading/resolution, series forking, and browser storage.
  - [`src/ui`](src/ui/App.tsx) — React components, sheets, dialogs, and UI state helpers.
- **Design system:** dark-theme Material Design 3 colour, typography, shape, elevation, motion, and breakpoint tokens defined in [`src/theme/dark.css`](src/theme/dark.css) and [`src/index.css`](src/index.css), enforced across source files by the token vocabulary guard test in [`src/ui/tokenVocabulary.test.ts`](src/ui/tokenVocabulary.test.ts).

## Built with JetBrains

This project was developed in **WebStorm** using **Junie** as the coding agent. Project guidelines for the agent live in [`.junie/AGENTS.md`](.junie/AGENTS.md), and the AI workflow write-up is in [`AI_SHOWCASE.md`](AI_SHOWCASE.md).

## Accessibility

- Full keyboard navigation across tabs, draft slots, champion tiles, dialogs, and sheets, with clear focus indicators.
- Live-region announcements for draft progress, completed picks, game recording, and undo feedback for screen readers.
- Colour is never the only signal: team identity, lock states, and slot boundaries pair colour with text labels, markers, or icons.

## Licence and attribution

- Released under the [MIT License](LICENSE).
- UI icons are inline Material Symbols (Apache 2.0); see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- Champion names and icons are loaded at runtime from Riot Games' Data Dragon CDN.

> Fearless Draft Planner isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
