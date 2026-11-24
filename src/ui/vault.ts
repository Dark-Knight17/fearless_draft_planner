import type { Series, Team } from '../engine/types'

export interface VaultGame {
  gameNumber: number
  winner: Team
  picks: {
    team1: string[]
    team2: string[]
  }
}

export function getVaultGames(series: Series): VaultGame[] {
  return series.games.map((game) => ({
    gameNumber: game.gameNumber,
    winner: game.winner,
    picks: {
      team1: [...game.picks.team1],
      team2: [...game.picks.team2],
    },
  }))
}

export function getLockGameMap(series: Series): Map<string, number> {
  const lockGameMap = new Map<string, number>()

  for (const game of series.games) {
    const gamePicks = [...game.picks.team1, ...game.picks.team2]
    for (const championId of gamePicks) {
      const existingGameNumber = lockGameMap.get(championId)
      if (
        existingGameNumber === undefined ||
        game.gameNumber < existingGameNumber
      ) {
        lockGameMap.set(championId, game.gameNumber)
      }
    }
  }

  return lockGameMap
}
