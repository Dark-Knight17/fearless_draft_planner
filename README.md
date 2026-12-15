# Fearless Draft Planner

Fearless Draft Planner helps a League of Legends coach plan a best-of-3 or best-of-5 series under Fearless Draft rules: every champion picked in a game is locked for both teams for the rest of the series, so each game shrinks the available pool and changes draft priority.

- **Live demo:** https://fearless-draft-planner.vercel.app
- **Demo video:** (link coming)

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

## Real series import

To use the **Real series** tab with hackathon match data, load your own local copy of the GRID CSV files (`series.csv`, `games.csv`, and `rosters.csv`) from your computer. The app parses the files directly in the browser, keeps them in memory only, and never uploads, persists, or bundles them. The licensed dataset is not included in this repository and must not be committed.

To try the **Real series** tab and all scouting features without the GRID dataset, load the four invented CSV files in [`samples/`](samples/README.md) (`samples/series.csv`, `samples/games.csv`, `samples/rosters.csv`, and `samples/draft_actions.csv`). The pack is completely fictional (6 invented teams, 26 series across patches `14.8`–`14.11`, invented player IDs starting at `900001`, a Top/Mid flex pick, a mid-split roster change, a low-sample team, ban data including a skipped-ban game, a 5-game Bo5, a benched row, and an unfinished game) and uses Data Dragon champion names. Regenerate it deterministically with `node scripts/generateSamples.ts`.

The live demo can also load a hosted copy of the hackathon series data, with the organisers' permission, for judging only. It is not part of this repository.

## How to run locally

**Prerequisites:** `package.json` does not declare an `engines` range; the project is built and tested with **Node.js v25.8.0** and npm.

```bash
npm install
npm run dev      # Start the Vite dev server
npm test         # Run the Vitest test suite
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
