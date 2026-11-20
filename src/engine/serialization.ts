import { createSeries, recordGame } from './rules'
import type { BestOf, Game, Result, Series, Team } from './types'

const teams: Team[] = ['team1', 'team2']

export function serializeSeries(series: Series): string {
  return JSON.stringify(series)
}

export function deserializeSeries(text: string): Result<Series> {
  let parsed: unknown

  try {
    parsed = JSON.parse(text)
  } catch {
    return invalidSeriesResult()
  }

  if (
    !isRecord(parsed) ||
    !isBestOf(parsed.bestOf) ||
    typeof parsed.team1Name !== 'string' ||
    typeof parsed.team2Name !== 'string' ||
    !Array.isArray(parsed.games)
  ) {
    return invalidSeriesResult()
  }

  let series = createSeries(
    parsed.bestOf,
    parsed.team1Name,
    parsed.team2Name,
  )

  for (const rawGame of parsed.games) {
    const game = parseGame(rawGame)
    if (!game) return invalidSeriesResult()

    const result = recordGame(series, game)
    if (!result.ok) return result
    series = result.value
  }

  return { ok: true, value: series }
}

function parseGame(value: unknown): Game | null {
  if (!isRecord(value)) return null

  const gameNumber = value.gameNumber
  const picks = value.picks
  const winner = value.winner

  if (
    typeof gameNumber !== 'number' ||
    !Number.isInteger(gameNumber) ||
    gameNumber < 1 ||
    !isRecord(picks) ||
    !isStringArray(picks.team1) ||
    !isStringArray(picks.team2) ||
    !isTeam(winner)
  ) {
    return null
  }

  let bans: Game['bans']
  if (value.bans !== undefined) {
    if (!isRecord(value.bans)) return null

    const parsedBans: Game['bans'] = {}
    for (const team of teams) {
      const teamBans = value.bans[team]
      if (teamBans === undefined) continue
      if (!isStringArray(teamBans)) return null
      parsedBans[team] = teamBans
    }
    bans = parsedBans
  }

  return {
    gameNumber,
    picks: { team1: picks.team1, team2: picks.team2 },
    ...(bans === undefined ? {} : { bans }),
    winner,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isBestOf(value: unknown): value is BestOf {
  return value === 1 || value === 3 || value === 5
}

function isTeam(value: unknown): value is Team {
  return value === 'team1' || value === 'team2'
}

function invalidSeriesResult(): Result<Series> {
  return { ok: false, error: { code: 'InvalidSeries' } }
}