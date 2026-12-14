import { getLockedChampions } from '../engine/rules'
import type { Game, Series } from '../engine/types'
import { normalizeChampionName } from './championName'
import type { Champion } from './championParser'
import type { ChampionNameResolver } from './championResolver'
import type { ImportedSeries } from './seriesImport'

export interface TendencyDateRange {
  earliestIso: string
  latestIso: string
  earliestMs: number
  latestMs: number
}

export interface TeamTendencyRow {
  championKey: string
  championId: string | null
  championName: string
  games: number
  wins: number
  lastPlayedIso: string
  lastPlayedMs: number
}

export interface TeamTendenciesResult {
  teamId: string
  rows: readonly TeamTendencyRow[]
  gameCount: number
  dateRange: TendencyDateRange | null
}

export type ChampionLockStatus = 'Available' | 'Locked'

export interface AggregateTeamTendenciesOptions {
  resolver?: ChampionNameResolver | null
  championsById?: ReadonlyMap<string, Champion>
}

const DAY_MONTH_YEAR_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const DAY_MONTH_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

export function parseDateToMs(value: Date | string | number): number | null {
  if (value instanceof Date) {
    const ms = value.getTime()
    return Number.isFinite(ms) ? ms : null
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }

  const trimmed = value.trim()
  if (trimmed.length === 0) {
    return null
  }

  const ms = Date.parse(trimmed)
  return Number.isNaN(ms) ? null : ms
}

export function getSeriesCutoffMs(series: ImportedSeries): number | null {
  return parseDateToMs(series.scheduledStart)
}

function toChampionKey(
  rawName: string,
  resolver: ChampionNameResolver | null,
): { key: string; championId: string | null } {
  if (resolver !== null) {
    const resolvedId = resolver(rawName)
    if (resolvedId !== null) {
      return { key: resolvedId, championId: resolvedId }
    }
  }

  const normalized = normalizeChampionName(rawName)
  return {
    key: normalized.length > 0 ? normalized : rawName.trim().toLowerCase(),
    championId: null,
  }
}

interface ChampionAccumulator {
  championKey: string
  championId: string | null
  championName: string
  games: number
  wins: number
  lastPlayedMs: number
  lastPlayedIso: string
}

export function aggregateTeamTendencies(
  allSeries: readonly ImportedSeries[],
  teamId: string,
  cutoffDate: Date | string | number,
  options: AggregateTeamTendenciesOptions = {},
): TeamTendenciesResult {
  const normalizedTeamId = teamId.trim()
  const cutoffMs = parseDateToMs(cutoffDate)
  const resolver = options.resolver ?? null
  const championsById = options.championsById

  if (normalizedTeamId.length === 0 || cutoffMs === null) {
    return {
      teamId: normalizedTeamId,
      rows: [],
      gameCount: 0,
      dateRange: null,
    }
  }

  const byChampionKey = new Map<string, ChampionAccumulator>()
  let gameCount = 0
  let earliestMs: number | null = null
  let latestMs: number | null = null

  for (const series of allSeries) {
    const seriesMs = getSeriesCutoffMs(series)
    if (seriesMs === null || seriesMs >= cutoffMs) {
      continue
    }

    const seriesIso = new Date(seriesMs).toISOString()

    for (const game of series.games) {
      if (!game.finished) {
        continue
      }

      const rawPicks = game.picksByTeamId[normalizedTeamId]
      if (rawPicks === undefined || rawPicks.length === 0) {
        continue
      }

      const seenInGame = new Set<string>()
      const uniquePicks: {
        key: string
        championId: string | null
        championName: string
      }[] = []

      for (const rawName of rawPicks) {
        const trimmedName = rawName.trim()
        if (trimmedName.length === 0) {
          continue
        }

        const { key, championId } = toChampionKey(trimmedName, resolver)
        if (seenInGame.has(key)) {
          continue
        }
        seenInGame.add(key)

        const catalogName =
          championId !== null ? championsById?.get(championId)?.name : undefined
        uniquePicks.push({
          key,
          championId,
          championName: catalogName ?? trimmedName,
        })
      }

      if (uniquePicks.length === 0) {
        continue
      }

      gameCount += 1
      if (earliestMs === null || seriesMs < earliestMs) {
        earliestMs = seriesMs
      }
      if (latestMs === null || seriesMs > latestMs) {
        latestMs = seriesMs
      }

      const teamWon = game.winnerTeamId === normalizedTeamId

      for (const pick of uniquePicks) {
        const existing = byChampionKey.get(pick.key)
        if (existing === undefined) {
          byChampionKey.set(pick.key, {
            championKey: pick.key,
            championId: pick.championId,
            championName: pick.championName,
            games: 1,
            wins: teamWon ? 1 : 0,
            lastPlayedMs: seriesMs,
            lastPlayedIso: seriesIso,
          })
        } else {
          existing.games += 1
          if (teamWon) {
            existing.wins += 1
          }
          if (seriesMs > existing.lastPlayedMs) {
            existing.lastPlayedMs = seriesMs
            existing.lastPlayedIso = seriesIso
          }
        }
      }
    }
  }

  const rows: TeamTendencyRow[] = [...byChampionKey.values()].sort(
    (left, right) => {
      if (right.games !== left.games) {
        return right.games - left.games
      }
      if (right.wins !== left.wins) {
        return right.wins - left.wins
      }
      return left.championName.localeCompare(right.championName, 'en')
    },
  )

  const dateRange: TendencyDateRange | null =
    earliestMs !== null && latestMs !== null
      ? {
          earliestIso: new Date(earliestMs).toISOString(),
          latestIso: new Date(latestMs).toISOString(),
          earliestMs,
          latestMs,
        }
      : null

  return {
    teamId: normalizedTeamId,
    rows,
    gameCount,
    dateRange,
  }
}

export function getLockedChampionsForImportedSeries(
  importedSeries: ImportedSeries,
  selectedGameNumber: number,
  resolver: ChampionNameResolver | null = null,
): Set<string> {
  const team1Id = importedSeries.teams?.[0].id ?? null
  const team2Id = importedSeries.teams?.[1].id ?? null

  const games: Game[] = importedSeries.games.map((game) => {
    let team1Raw: readonly string[]
    let team2Raw: readonly string[]

    if (team1Id !== null && team2Id !== null) {
      team1Raw = game.picksByTeamId[team1Id] ?? []
      team2Raw = game.picksByTeamId[team2Id] ?? []
    } else {
      const pickLists = Object.values(game.picksByTeamId)
      team1Raw = pickLists[0] ?? []
      team2Raw = pickLists[1] ?? []
    }

    return {
      gameNumber: game.gameNumber,
      picks: {
        team1: team1Raw
          .map((name) => name.trim())
          .filter((name) => name.length > 0)
          .map((name) => toChampionKey(name, resolver).key),
        team2: team2Raw
          .map((name) => name.trim())
          .filter((name) => name.length > 0)
          .map((name) => toChampionKey(name, resolver).key),
      },
      winner:
        team1Id !== null && game.winnerTeamId === team1Id ? 'team1' : 'team2',
    }
  })

  const engineSeries: Series = {
    bestOf: 5,
    team1Name: importedSeries.teams?.[0].name ?? '',
    team2Name: importedSeries.teams?.[1].name ?? '',
    games,
  }

  return getLockedChampions(engineSeries, selectedGameNumber)
}

export function getChampionLockStatus(
  championKey: string,
  lockedChampions: ReadonlySet<string>,
): ChampionLockStatus {
  return lockedChampions.has(championKey) ? 'Locked' : 'Available'
}

export function formatTendencyDate(ms: number): string {
  return DAY_MONTH_YEAR_FORMATTER.format(new Date(ms))
}

export function formatTendencySampleLine(
  gameCount: number,
  dateRange: TendencyDateRange | null,
): string {
  if (gameCount <= 0 || dateRange === null) {
    return 'No earlier games for this team in the loaded data.'
  }

  const gameWord = gameCount === 1 ? 'game' : 'games'
  const earliest = new Date(dateRange.earliestMs)
  const latest = new Date(dateRange.latestMs)

  const sameYear = earliest.getUTCFullYear() === latest.getUTCFullYear()
  const sameDay =
    sameYear &&
    earliest.getUTCMonth() === latest.getUTCMonth() &&
    earliest.getUTCDate() === latest.getUTCDate()

  if (sameDay) {
    return `Based on ${gameCount} ${gameWord}, ${formatTendencyDate(dateRange.latestMs)}`
  }

  if (sameYear) {
    return `Based on ${gameCount} ${gameWord}, ${DAY_MONTH_FORMATTER.format(earliest)} – ${formatTendencyDate(dateRange.latestMs)}`
  }

  return `Based on ${gameCount} ${gameWord}, ${formatTendencyDate(dateRange.earliestMs)} – ${formatTendencyDate(dateRange.latestMs)}`
}
