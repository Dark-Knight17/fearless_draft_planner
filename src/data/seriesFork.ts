import { createSeries, isSeriesOver, recordGame } from '../engine/rules'
import type { BestOf, EngineError, Game, Series, Team } from '../engine/types'
import type { ChampionNameResolver } from './championResolver'
import type { ImportedGame, ImportedSeries, ImportedTeam } from './seriesImport'

export type ForkSeriesError =
  | { code: 'UnknownChampions'; names: string[] }
  | { code: 'InvalidForkPoint' }
  | { code: 'SeriesAlreadyOver' }
  | { code: 'EngineRejected'; engineError: EngineError }

export type ForkSeriesResult =
  | { ok: true; value: Series }
  | { ok: false; error: ForkSeriesError }

export function inferBestOf(importedSeries: ImportedSeries): BestOf {
  const winsByTeamId = new Map<string, number>()

  for (const game of importedSeries.games) {
    if (!game.finished || game.winnerTeamId === null) continue
    if (
      importedSeries.teams !== null &&
      game.winnerTeamId !== importedSeries.teams[0].id &&
      game.winnerTeamId !== importedSeries.teams[1].id
    ) {
      continue
    }

    const nextWins = (winsByTeamId.get(game.winnerTeamId) ?? 0) + 1
    if (nextWins >= 3) {
      return 5
    }
    winsByTeamId.set(game.winnerTeamId, nextWins)
  }

  return importedSeries.games.length > 1 ? 3 : 1
}

export function getForkableGameNumbers(
  importedSeries: ImportedSeries,
  bestOf: BestOf,
): number[] {
  if (importedSeries.teams === null || importedSeries.validGameCount < 1) {
    return []
  }

  const [team1, team2] = importedSeries.teams
  const winsNeeded = (bestOf + 1) / 2
  const forkable: number[] = []
  let team1Wins = 0
  let team2Wins = 0

  const maxGames = Math.min(
    importedSeries.validGameCount,
    importedSeries.games.length,
  )

  for (let index = 0; index < maxGames; index += 1) {
    const game = importedSeries.games[index]
    if (!isValidImportedPrefixGame(game, index + 1, team1, team2)) {
      break
    }

    if (game.winnerTeamId === team1.id) {
      team1Wins += 1
    } else {
      team2Wins += 1
    }

    if (team1Wins >= winsNeeded || team2Wins >= winsNeeded) {
      break
    }

    forkable.push(game.gameNumber)
  }

  return forkable
}

export function buildForkedSeries(
  importedSeries: ImportedSeries,
  resolver: ChampionNameResolver,
  forkAfterGame: number,
  bestOf: BestOf,
): ForkSeriesResult {
  if (
    importedSeries.teams === null ||
    !Number.isInteger(forkAfterGame) ||
    forkAfterGame < 1 ||
    forkAfterGame > importedSeries.validGameCount ||
    forkAfterGame > importedSeries.games.length
  ) {
    return { ok: false, error: { code: 'InvalidForkPoint' } }
  }

  const [team1, team2] = importedSeries.teams
  const prefixGames: ImportedGame[] = []

  for (let index = 0; index < forkAfterGame; index += 1) {
    const game = importedSeries.games[index]
    if (!isValidImportedPrefixGame(game, index + 1, team1, team2)) {
      return { ok: false, error: { code: 'InvalidForkPoint' } }
    }
    prefixGames.push(game)
  }

  const winsNeeded = (bestOf + 1) / 2
  let team1Wins = 0
  let team2Wins = 0

  for (const game of prefixGames) {
    if (game.winnerTeamId === team1.id) {
      team1Wins += 1
    } else {
      team2Wins += 1
    }

    if (team1Wins >= winsNeeded || team2Wins >= winsNeeded) {
      return { ok: false, error: { code: 'SeriesAlreadyOver' } }
    }
  }

  const unknownNames: string[] = []
  const seenUnknownNames = new Set<string>()
  const resolvedGames: Game[] = []

  for (const game of prefixGames) {
    const rawTeam1Picks = game.picksByTeamId[team1.id] ?? []
    const rawTeam2Picks = game.picksByTeamId[team2.id] ?? []

    const resolvedTeam1Picks = resolveTeamPicks(
      rawTeam1Picks,
      resolver,
      unknownNames,
      seenUnknownNames,
    )
    const resolvedTeam2Picks = resolveTeamPicks(
      rawTeam2Picks,
      resolver,
      unknownNames,
      seenUnknownNames,
    )

    const winner: Team = game.winnerTeamId === team1.id ? 'team1' : 'team2'
    resolvedGames.push({
      gameNumber: game.gameNumber,
      picks: {
        team1: resolvedTeam1Picks,
        team2: resolvedTeam2Picks,
      },
      winner,
    })
  }

  if (unknownNames.length > 0) {
    return {
      ok: false,
      error: {
        code: 'UnknownChampions',
        names: unknownNames,
      },
    }
  }

  let series = createSeries(bestOf, team1.name, team2.name)

  for (const game of resolvedGames) {
    const recorded = recordGame(series, game)
    if (!recorded.ok) {
      return {
        ok: false,
        error: {
          code: 'EngineRejected',
          engineError: recorded.error,
        },
      }
    }
    series = recorded.value
  }

  if (isSeriesOver(series)) {
    return { ok: false, error: { code: 'SeriesAlreadyOver' } }
  }

  return { ok: true, value: series }
}

function isValidImportedPrefixGame(
  game: ImportedGame | undefined,
  expectedGameNumber: number,
  team1: ImportedTeam,
  team2: ImportedTeam,
): game is ImportedGame {
  if (game === undefined || game.gameNumber !== expectedGameNumber) {
    return false
  }
  if (!game.finished) {
    return false
  }
  if (game.winnerTeamId !== team1.id && game.winnerTeamId !== team2.id) {
    return false
  }

  const team1Picks = game.picksByTeamId[team1.id] ?? []
  const team2Picks = game.picksByTeamId[team2.id] ?? []
  return team1Picks.length === 5 && team2Picks.length === 5
}

function resolveTeamPicks(
  rawPicks: readonly string[],
  resolver: ChampionNameResolver,
  unknownNames: string[],
  seenUnknownNames: Set<string>,
): string[] {
  const resolved: string[] = []

  for (const rawName of rawPicks) {
    const championId = resolver(rawName)
    if (championId === null) {
      if (!seenUnknownNames.has(rawName)) {
        seenUnknownNames.add(rawName)
        unknownNames.push(rawName)
      }
    } else {
      resolved.push(championId)
    }
  }

  return resolved
}
