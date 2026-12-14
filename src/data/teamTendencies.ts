import { getLockedChampions } from '../engine/rules'
import type { Game, Series } from '../engine/types'
import { normalizeChampionName } from './championName'
import type { Champion } from './championParser'
import type { ChampionNameResolver } from './championResolver'
import type { ImportedSeries } from './seriesImport'

export const MIN_GAMES_FOR_WIN_RATE = 5
export const LOW_SAMPLE_GAME_THRESHOLD = 20
export const DEFAULT_TENDENCY_TOP_LIMIT = 10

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

export interface ChampionLockInfo {
  gameNumber: number
  pickedByTeamId: string
  pickedByTeamName: string
}

export interface TeamTendencySplit {
  available: readonly TeamTendencyRow[]
  locked: readonly TeamTendencyRow[]
}

export type TendencyWindowMode = 'patch' | 'date'

export type TendencyTimeWindow =
  | 'all'
  | 'same-patch'
  | 'last-3-patches'
  | 'last-3-months'
  | 'last-6-months'

export interface AggregateTeamTendenciesOptions {
  resolver?: ChampionNameResolver | null
  championsById?: ReadonlyMap<string, Champion>
  window?: TendencyTimeWindow
  selectedPatch?: string | null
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

const MONTH_YEAR_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  year: 'numeric',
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

export function parsePatchVersion(
  raw: string | undefined | null,
): readonly number[] | null {
  if (raw === undefined || raw === null) {
    return null
  }

  const trimmed = raw.trim()
  if (trimmed.length === 0) {
    return null
  }

  const parts = trimmed.split('.')
  const numbers: number[] = []
  for (const part of parts) {
    if (!/^\d+$/.test(part)) {
      return null
    }
    numbers.push(Number(part))
  }

  return numbers
}

function normalizePatchKey(raw: string | undefined | null): string | null {
  const parsed = parsePatchVersion(raw)
  return parsed === null ? null : parsed.join('.')
}

export function comparePatchVersions(left: string, right: string): number {
  const leftParts = parsePatchVersion(left)
  const rightParts = parsePatchVersion(right)

  if (leftParts === null || rightParts === null) {
    return left.localeCompare(right, 'en')
  }

  const maxLength = Math.max(leftParts.length, rightParts.length)
  for (let index = 0; index < maxLength; index += 1) {
    const a = leftParts[index] ?? 0
    const b = rightParts[index] ?? 0
    if (a !== b) {
      return a - b
    }
  }

  return 0
}

export function getSelectedSeriesPatch(series: ImportedSeries): string | null {
  const game1 = series.games.find((game) => game.gameNumber === 1)
  const firstGame = game1 ?? series.games[0]
  return normalizePatchKey(firstGame?.patch)
}

export function getTendencyWindowMode(
  series: ImportedSeries,
): TendencyWindowMode {
  return getSelectedSeriesPatch(series) !== null ? 'patch' : 'date'
}

export function subtractUtcMonths(cutoffMs: number, months: number): number {
  const base = new Date(cutoffMs)
  const totalMonths = base.getUTCFullYear() * 12 + base.getUTCMonth() - months
  const targetYear = Math.floor(totalMonths / 12)
  const targetMonth = ((totalMonths % 12) + 12) % 12
  const maxDayInTargetMonth = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate()
  const targetDay = Math.min(base.getUTCDate(), maxDayInTargetMonth)

  return Date.UTC(
    targetYear,
    targetMonth,
    targetDay,
    base.getUTCHours(),
    base.getUTCMinutes(),
    base.getUTCSeconds(),
    base.getUTCMilliseconds(),
  )
}

export function getAllowedPatchesForWindow(
  allSeries: readonly ImportedSeries[],
  cutoffMs: number,
  selectedPatch: string,
  window: 'same-patch' | 'last-3-patches',
): Set<string> {
  const normalizedSelected = normalizePatchKey(selectedPatch)
  if (normalizedSelected === null) {
    return new Set()
  }

  if (window === 'same-patch') {
    return new Set([normalizedSelected])
  }

  const preCutoffPatches = new Set<string>()
  for (const series of allSeries) {
    const seriesMs = getSeriesCutoffMs(series)
    if (seriesMs === null || seriesMs >= cutoffMs) {
      continue
    }

    for (const game of series.games) {
      if (!game.finished) {
        continue
      }
      const patchKey = normalizePatchKey(game.patch)
      if (
        patchKey !== null &&
        comparePatchVersions(patchKey, normalizedSelected) <= 0
      ) {
        preCutoffPatches.add(patchKey)
      }
    }
  }

  const sortedDescending = [...preCutoffPatches].sort((left, right) =>
    comparePatchVersions(right, left),
  )

  return new Set(sortedDescending.slice(0, 3))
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
  const window: TendencyTimeWindow = options.window ?? 'all'

  if (normalizedTeamId.length === 0 || cutoffMs === null) {
    return {
      teamId: normalizedTeamId,
      rows: [],
      gameCount: 0,
      dateRange: null,
    }
  }

  let minSeriesMs: number | null = null
  if (window === 'last-3-months') {
    minSeriesMs = subtractUtcMonths(cutoffMs, 3)
  } else if (window === 'last-6-months') {
    minSeriesMs = subtractUtcMonths(cutoffMs, 6)
  }

  let allowedPatches: Set<string> | null = null
  if (window === 'same-patch' || window === 'last-3-patches') {
    const normalizedPatch = normalizePatchKey(options.selectedPatch)
    if (normalizedPatch === null) {
      return {
        teamId: normalizedTeamId,
        rows: [],
        gameCount: 0,
        dateRange: null,
      }
    }
    allowedPatches = getAllowedPatchesForWindow(
      allSeries,
      cutoffMs,
      normalizedPatch,
      window,
    )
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
    if (minSeriesMs !== null && seriesMs < minSeriesMs) {
      continue
    }

    const seriesIso = new Date(seriesMs).toISOString()

    for (const game of series.games) {
      if (!game.finished) {
        continue
      }

      if (allowedPatches !== null) {
        const gamePatchKey = normalizePatchKey(game.patch)
        if (gamePatchKey === null || !allowedPatches.has(gamePatchKey)) {
          continue
        }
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

export function getLockInfoByChampionForImportedSeries(
  importedSeries: ImportedSeries,
  selectedGameNumber: number,
  resolver: ChampionNameResolver | null = null,
): Map<string, ChampionLockInfo> {
  const lockedKeys = getLockedChampionsForImportedSeries(
    importedSeries,
    selectedGameNumber,
    resolver,
  )
  const infoByKey = new Map<string, ChampionLockInfo>()

  if (lockedKeys.size === 0) {
    return infoByKey
  }

  const orderedGames = [...importedSeries.games].sort(
    (left, right) => left.gameNumber - right.gameNumber,
  )

  const teamEntries: readonly { id: string; name: string }[] =
    importedSeries.teams !== null
      ? [importedSeries.teams[0], importedSeries.teams[1]]
      : []

  for (const game of orderedGames) {
    if (game.gameNumber >= selectedGameNumber) {
      continue
    }

    if (teamEntries.length > 0) {
      for (const team of teamEntries) {
        const picks = game.picksByTeamId[team.id] ?? []
        for (const rawName of picks) {
          const trimmed = rawName.trim()
          if (trimmed.length === 0) continue
          const { key } = toChampionKey(trimmed, resolver)
          if (lockedKeys.has(key) && !infoByKey.has(key)) {
            infoByKey.set(key, {
              gameNumber: game.gameNumber,
              pickedByTeamId: team.id,
              pickedByTeamName: team.name,
            })
          }
        }
      }
    } else {
      for (const [teamId, picks] of Object.entries(game.picksByTeamId)) {
        for (const rawName of picks) {
          const trimmed = rawName.trim()
          if (trimmed.length === 0) continue
          const { key } = toChampionKey(trimmed, resolver)
          if (lockedKeys.has(key) && !infoByKey.has(key)) {
            infoByKey.set(key, {
              gameNumber: game.gameNumber,
              pickedByTeamId: teamId,
              pickedByTeamName: teamId,
            })
          }
        }
      }
    }
  }

  return infoByKey
}

export function formatChampionLockLabel(info: ChampionLockInfo): string {
  return `Locked · G${info.gameNumber} · picked by ${info.pickedByTeamName}`
}

export function getChampionLockStatus(
  championKey: string,
  lockedChampions: ReadonlySet<string>,
): ChampionLockStatus {
  return lockedChampions.has(championKey) ? 'Locked' : 'Available'
}

export function splitTendencyRowsByLock(
  rows: readonly TeamTendencyRow[],
  lockedKeys: ReadonlyMap<string, ChampionLockInfo> | ReadonlySet<string>,
): TeamTendencySplit {
  const available: TeamTendencyRow[] = []
  const locked: TeamTendencyRow[] = []

  for (const row of rows) {
    if (lockedKeys.has(row.championKey)) {
      locked.push(row)
    } else {
      available.push(row)
    }
  }

  return { available, locked }
}

export function getSharedAvailableTopChampions(
  team1AvailableRows: readonly TeamTendencyRow[],
  team2AvailableRows: readonly TeamTendencyRow[],
  topLimit = DEFAULT_TENDENCY_TOP_LIMIT,
): Set<string> {
  const safeLimit = Math.max(0, topLimit)
  const team1TopKeys = new Set(
    team1AvailableRows.slice(0, safeLimit).map((row) => row.championKey),
  )
  const shared = new Set<string>()

  for (const row of team2AvailableRows.slice(0, safeLimit)) {
    if (team1TopKeys.has(row.championKey)) {
      shared.add(row.championKey)
    }
  }

  return shared
}

export function formatTendencyRecord(games: number, wins: number): string {
  const safeGames = Math.max(0, games)
  const safeWins = Math.min(safeGames, Math.max(0, wins))
  const losses = safeGames - safeWins

  if (safeGames < MIN_GAMES_FOR_WIN_RATE) {
    return `${safeWins}–${losses}`
  }

  const winRatePct = Math.round((safeWins / safeGames) * 100)
  return `${safeWins}–${losses} · ${winRatePct}%`
}

export function isLowSample(gameCount: number): boolean {
  return gameCount > 0 && gameCount < LOW_SAMPLE_GAME_THRESHOLD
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
  const sameMonth = sameYear && earliest.getUTCMonth() === latest.getUTCMonth()
  const sameDay = sameMonth && earliest.getUTCDate() === latest.getUTCDate()

  if (sameDay) {
    return `Based on ${gameCount} ${gameWord}, ${formatTendencyDate(dateRange.latestMs)}`
  }

  if (sameMonth) {
    return `Based on ${gameCount} ${gameWord}, ${earliest.getUTCDate()}–${latest.getUTCDate()} ${MONTH_YEAR_FORMATTER.format(latest)}`
  }

  if (sameYear) {
    return `Based on ${gameCount} ${gameWord}, ${DAY_MONTH_FORMATTER.format(earliest)} – ${formatTendencyDate(dateRange.latestMs)}`
  }

  return `Based on ${gameCount} ${gameWord}, ${formatTendencyDate(dateRange.earliestMs)} – ${formatTendencyDate(dateRange.latestMs)}`
}
