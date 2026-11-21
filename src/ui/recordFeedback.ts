import { getWins, isSeriesOver } from '../engine/rules'
import type { EngineError, Series, Team } from '../engine/types'

export interface FormatEngineErrorOptions {
  teamNames: Record<Team, string>
  resolveChampionName?: (championId: string) => string | undefined
}

export function formatEngineError(
  error: EngineError,
  options: FormatEngineErrorOptions,
): string {
  switch (error.code) {
    case 'ChampionLocked': {
      const championName =
        options.resolveChampionName?.(error.championId) ?? error.championId
      return `${championName} is locked from an earlier game in this series.`
    }

    case 'DuplicateInGame': {
      const championName =
        options.resolveChampionName?.(error.championId) ?? error.championId
      return `${championName} appears more than once in this game.`
    }

    case 'WrongPickCount':
      return `${options.teamNames[error.team]} must have exactly 5 picks.`

    case 'WrongBanCount':
      return `${options.teamNames[error.team]} cannot have more than 5 bans.`

    case 'WrongGameNumber':
      return 'This game number does not match the next game in the series.'

    case 'SeriesOver':
      return 'Cannot record another game because the series is already over.'

    case 'InvalidSeries':
      return 'The series data is invalid and cannot be updated.'

    default: {
      const exhaustiveCheck: never = error
      return exhaustiveCheck
    }
  }
}

export function formatRecordedGameStatus(
  series: Series,
  gameNumber: number,
): string {
  const wins = getWins(series)

  if (isSeriesOver(series)) {
    const isTeam1Winner = wins.team1 >= wins.team2
    const winnerName = isTeam1Winner ? series.team1Name : series.team2Name
    const winnerScore = isTeam1Winner ? wins.team1 : wins.team2
    const loserScore = isTeam1Winner ? wins.team2 : wins.team1

    return `Game ${gameNumber} recorded. ${winnerName} wins the series ${winnerScore}-${loserScore}.`
  }

  if (wins.team1 === wins.team2) {
    return `Game ${gameNumber} recorded. Series tied ${wins.team1}-${wins.team2}.`
  }

  const isTeam1Leading = wins.team1 > wins.team2
  const leaderName = isTeam1Leading ? series.team1Name : series.team2Name
  const leaderScore = isTeam1Leading ? wins.team1 : wins.team2
  const trailerScore = isTeam1Leading ? wins.team2 : wins.team1

  return `Game ${gameNumber} recorded. ${leaderName} leads ${leaderScore}-${trailerScore}.`
}
