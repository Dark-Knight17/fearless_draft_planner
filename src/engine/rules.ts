import type { BestOf, Game, Result, Series, Team } from './types'

export function createSeries(
  bestOf: BestOf,
  team1Name: string,
  team2Name: string,
): Series {
  return { bestOf, team1Name, team2Name, games: [] }
}

export function getWins(series: Series): Record<Team, number> {
  return series.games.reduce(
    (wins, game) => {
      wins[game.winner] += 1
      return wins
    },
    { team1: 0, team2: 0 },
  )
}

export function isSeriesOver(series: Series): boolean {
  const winsNeeded = (series.bestOf + 1) / 2
  const wins = getWins(series)

  return wins.team1 >= winsNeeded || wins.team2 >= winsNeeded
}

export function getLockedChampions(
  series: Series,
  beforeGameNumber: number = series.games.length + 1,
): Set<string> {
  const locked = new Set<string>()

  for (const game of series.games) {
    if (game.gameNumber >= beforeGameNumber) continue

    for (const team of ['team1', 'team2'] as const) {
      for (const championId of game.picks[team]) {
        locked.add(championId)
      }
    }
  }

  return locked
}

export function getAvailableChampions(
  series: Series,
  allChampionIds: string[],
): string[] {
  const locked = getLockedChampions(series)

  return allChampionIds.filter((championId) => !locked.has(championId))
}

export function undoLastGame(series: Series): Series {
  return { ...series, games: series.games.slice(0, -1) }
}

export function recordGame(series: Series, game: Game): Result<Series> {
  if (isSeriesOver(series)) {
    return { ok: false, error: { code: 'SeriesOver' } }
  }

  if (game.gameNumber !== series.games.length + 1) {
    return { ok: false, error: { code: 'WrongGameNumber' } }
  }

  for (const team of ['team1', 'team2'] as const) {
    if (game.picks[team].length !== 5) {
      return { ok: false, error: { code: 'WrongPickCount', team } }
    }
  }

  for (const team of ['team1', 'team2'] as const) {
    if ((game.bans?.[team]?.length ?? 0) > 5) {
      return { ok: false, error: { code: 'WrongBanCount', team } }
    }
  }

  const championIds = [
    ...game.picks.team1,
    ...game.picks.team2,
    ...(game.bans?.team1 ?? []),
    ...(game.bans?.team2 ?? []),
  ]
  const seen = new Set<string>()

  for (const championId of championIds) {
    if (seen.has(championId)) {
      return {
        ok: false,
        error: { code: 'DuplicateInGame', championId },
      }
    }

    seen.add(championId)
  }

  const locked = getLockedChampions(series)

  for (const championId of championIds) {
    if (locked.has(championId)) {
      return { ok: false, error: { code: 'ChampionLocked', championId } }
    }
  }

  const copiedGame: Game = {
    ...game,
    picks: {
      team1: [...game.picks.team1],
      team2: [...game.picks.team2],
    },
    ...(game.bans === undefined
      ? {}
      : {
          bans: {
            ...(game.bans.team1 === undefined
              ? {}
              : { team1: [...game.bans.team1] }),
            ...(game.bans.team2 === undefined
              ? {}
              : { team2: [...game.bans.team2] }),
          },
        }),
  }

  return {
    ok: true,
    value: { ...series, games: [...series.games, copiedGame] },
  }
}