# Sample CSV Pack

Invented data for trying the **Real series** tab and every scouting feature in Fearless Draft Planner. **Not GRID data.** All teams, series, game IDs, player IDs (`900001`+), dates, and results are fictional; champion names come from Riot Data Dragon.

## What the pack contains

Four CSV files matching the importer's exact table headers:

- `series.csv` — 26 invented series across four numeric patches (`14.8`, `14.9`, `14.10`, `14.11`), including a 5-game best-of-5 Finals (`Cinder Hawks vs Glass Harbor`), a best-of-3, a low-sample matchup, and a series with an unfinished game.
- `games.csv` — 75 game rows (74 finished, 1 unfinished) with `patch` and `game_id`.
- `rosters.csv` — 741 rows with invented `player_id` values (including one `inactive` benched-player row) so inferred player roles, a Top/Mid flex champion (`Jayce`), a mid-split roster change (`Cinder Hawks`), a `Low sample` team (`Amber Crest`, under 20 games), `vs team` deltas, and `Opp` tags in Pools all have real signal.
- `draft_actions.csv` — 1,479 tournament-order pick and ban rows across all 74 finished games (including one 19-row game with a skipped ban on turn 5, a ban-only target, and frequently banned champions).

## How to regenerate

The pack is generated deterministically from a fixed seed:

```bash
node scripts/generateSamples.ts
```

Running the script again overwrites the four CSV files in `samples/` with byte-for-byte identical output and validates every finished game against the draft-actions validator.
