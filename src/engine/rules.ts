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