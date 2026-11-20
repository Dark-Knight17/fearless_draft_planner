import type { BestOf, Series, Team } from './types'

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