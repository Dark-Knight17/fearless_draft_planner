import { getLockedChampions } from '../engine/rules'
import type { Game, Series } from '../engine/types'
import { normalizeChampionName } from './championName'
import type { Champion } from './championParser'
import type { ChampionNameResolver } from './championResolver'
import {
  CHAMPION_ROLES,
  getApproximateChampionRoles,
  type ChampionRole,
} from './championRoles'
import type { ImportedGame, ImportedSeries } from './seriesImport'

export const MIN_GAMES_FOR_WIN_RATE = 5
export const LOW_SAMPLE_GAME_THRESHOLD = 20
export const DEFAULT_TENDENCY_TOP_LIMIT = 10
export const MIN_GAMES_FOR_PLAYER_ROLE = 5
export const MIN_SHARED_STARTING_PLAYERS = 3

export type RoleSource = 'inferred' | 'approx'
export type InferredPlayerRoles = ReadonlyMap<string, ChampionRole>

export interface TendencyDateRange {
  earliestIso: string
  latestIso: string
  earliestMs: number
  latestMs: number
}

export type PickPhaseLabel = '1st phase' | '2nd phase' | 'Both'

export interface TeamBanRow {
  championKey: string
  championId: string | null
  championName: string
  banCount: number
  roles: readonly ChampionRole[]
}

export interface TeamTendencyRow {
  championKey: string
  championId: string | null
  championName: string
  games: number
  wins: number
  lastPlayedIso: string
  lastPlayedMs: number
  roles: readonly ChampionRole[]
  roleSource: RoleSource
  presencePct: number | null
  pickPhase: PickPhaseLabel | null
}

export interface TeamTendenciesResult {
  teamId: string
  rows: readonly TeamTendencyRow[]
  gameCount: number
  teamWins: number
  dateRange: TendencyDateRange | null
  draftGameCount: number
  theirBans: readonly TeamBanRow[]
  bannedAgainstThem: readonly TeamBanRow[]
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

export type TendencySortMode = 'most-played' | 'win-rate' | 'most-recent'

export type TendencyRoleFilter = 'All' | ChampionRole

export interface InferPlayerRolesOptions {
  resolver?: ChampionNameResolver | null
  championsById?: ReadonlyMap<string, Champion>
  roleResolver?: (
    championId: string | null,
    championName: string,
  ) => readonly ChampionRole[]
}

export interface AggregateTeamTendenciesOptions {
  resolver?: ChampionNameResolver | null
  championsById?: ReadonlyMap<string, Champion>
  window?: TendencyTimeWindow
  selectedPatch?: string | null
  roleResolver?: (
    championId: string | null,
    championName: string,
  ) => readonly ChampionRole[]
  playerRoles?: InferredPlayerRoles
  pickRole?: ChampionRole
  currentRosterOnly?: boolean
  startingPlayerIds?: readonly string[]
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

export function getLatestPatchInDataset(
  allSeries: readonly ImportedSeries[],
): string | null {
  let latestPatch: string | null = null

  for (const series of allSeries) {
    for (const game of series.games) {
      if (!game.finished) {
        continue
      }
      const patchKey = normalizePatchKey(game.patch)
      if (patchKey === null) {
        continue
      }
      if (
        latestPatch === null ||
        comparePatchVersions(patchKey, latestPatch) > 0
      ) {
        latestPatch = patchKey
      }
    }
  }

  return latestPatch
}

export function getLatestDateMsInDataset(
  allSeries: readonly ImportedSeries[],
): number | null {
  let latestMs: number | null = null

  for (const series of allSeries) {
    if (!series.games.some((game) => game.finished)) {
      continue
    }
    const seriesMs = getSeriesCutoffMs(series)
    if (seriesMs === null) {
      continue
    }
    if (latestMs === null || seriesMs > latestMs) {
      latestMs = seriesMs
    }
  }

  return latestMs
}

export function getAllowedPatchesForWindow(
  allSeries: readonly ImportedSeries[],
  cutoffMs: number | null,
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

  const eligiblePatches = new Set<string>()
  for (const series of allSeries) {
    const seriesMs = getSeriesCutoffMs(series)
    if (seriesMs === null || (cutoffMs !== null && seriesMs >= cutoffMs)) {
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
        eligiblePatches.add(patchKey)
      }
    }
  }

  const sortedDescending = [...eligiblePatches].sort((left, right) =>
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
  roleSet: Set<ChampionRole>
  usedInferredRole: boolean
  usedApproxFallback: boolean
  draftPickedGames: number
  firstPhasePicks: number
  secondPhasePicks: number
  phasedPicks: number
}

interface BanAccumulator {
  championKey: string
  championId: string | null
  championName: string
  banCount: number
  roles: readonly ChampionRole[]
}

export function hasImportedDraftActions(
  allSeries: readonly ImportedSeries[],
): boolean {
  return allSeries.some((series) =>
    series.games.some((game) => (game.draftActions?.length ?? 0) > 0),
  )
}

export function computePresencePct(
  pickedGames: number,
  bannedGames: number,
  totalGames: number,
): number | null {
  if (totalGames <= 0) {
    return null
  }
  const safePicked = Math.max(0, pickedGames)
  const safeBanned = Math.max(0, bannedGames)
  return Math.round(((safePicked + safeBanned) / totalGames) * 100)
}

export function formatPresenceLabel(presencePct: number): string {
  return `Presence ${presencePct}%`
}

export function classifyPickPhase(
  firstPhasePicks: number,
  secondPhasePicks: number,
  totalPhasedPicks: number,
): PickPhaseLabel | null {
  if (totalPhasedPicks <= 0) {
    return null
  }
  if (firstPhasePicks * 3 >= totalPhasedPicks * 2) {
    return '1st phase'
  }
  if (secondPhasePicks * 3 >= totalPhasedPicks * 2) {
    return '2nd phase'
  }
  return 'Both'
}

export function formatBanCountLabel(
  banCount: number,
  totalGames: number,
): string {
  return `Banned in ${banCount} of ${totalGames}`
}

export function inferPlayerRoles(
  allSeries: readonly ImportedSeries[],
  options: InferPlayerRolesOptions = {},
): Map<string, ChampionRole> {
  const resolver = options.resolver ?? null
  const championsById = options.championsById
  const roleResolver = options.roleResolver ?? getApproximateChampionRoles

  const statsByPlayerId = new Map<
    string,
    { games: number; roleCounts: Record<ChampionRole, number> }
  >()

  for (const series of allSeries) {
    for (const game of series.games) {
      if (!game.finished || game.playerPicksByTeamId === undefined) {
        continue
      }

      const seenPlayerInGame = new Set<string>()
      for (const teamEntries of Object.values(game.playerPicksByTeamId)) {
        for (const entry of teamEntries) {
          const playerId = entry.playerId.trim()
          const rawChampion = entry.champion.trim()
          if (
            playerId.length === 0 ||
            rawChampion.length === 0 ||
            seenPlayerInGame.has(playerId)
          ) {
            continue
          }
          seenPlayerInGame.add(playerId)

          const { championId } = toChampionKey(rawChampion, resolver)
          const championName =
            (championId !== null
              ? championsById?.get(championId)?.name
              : undefined) ?? rawChampion
          const usualRoles = roleResolver(championId, championName)

          let playerStats = statsByPlayerId.get(playerId)
          if (playerStats === undefined) {
            playerStats = {
              games: 0,
              roleCounts: {
                Top: 0,
                Jungle: 0,
                Mid: 0,
                Bot: 0,
                Support: 0,
              },
            }
            statsByPlayerId.set(playerId, playerStats)
          }

          playerStats.games += 1
          for (const role of usualRoles) {
            playerStats.roleCounts[role] += 1
          }
        }
      }
    }
  }

  const inferred = new Map<string, ChampionRole>()
  for (const [playerId, stats] of statsByPlayerId.entries()) {
    if (stats.games < MIN_GAMES_FOR_PLAYER_ROLE) {
      continue
    }

    let topRole: ChampionRole | null = null
    let topCount = 0
    let tieCount = 0

    for (const role of CHAMPION_ROLES) {
      const count = stats.roleCounts[role]
      if (count > topCount) {
        topCount = count
        topRole = role
        tieCount = 1
      } else if (count === topCount && count > 0) {
        tieCount += 1
      }
    }

    // Require unique majority role reaching at least 60% (topCount * 5 >= games * 3)
    if (
      topRole !== null &&
      tieCount === 1 &&
      topCount * 5 >= stats.games * 3
    ) {
      inferred.set(playerId, topRole)
    }
  }

  return inferred
}

export function getStartingPlayerIdsForTeam(
  selectedSeries: ImportedSeries,
  teamId: string,
): string[] {
  const normalizedTeamId = teamId.trim()
  if (normalizedTeamId.length === 0) {
    return []
  }

  const game1 =
    selectedSeries.games.find((game) => game.gameNumber === 1) ??
    selectedSeries.games[0]
  const entries = game1?.playerPicksByTeamId?.[normalizedTeamId]
  if (entries === undefined || entries.length === 0) {
    return []
  }

  const seen = new Set<string>()
  const ids: string[] = []
  for (const entry of entries) {
    const id = entry.playerId.trim()
    if (id.length > 0 && !seen.has(id)) {
      seen.add(id)
      ids.push(id)
    }
  }

  return ids
}

export function getMostRecentRosterForTeam(
  allSeries: readonly ImportedSeries[],
  teamId: string,
): string[] {
  const normalizedTeamId = teamId.trim()
  if (normalizedTeamId.length === 0) {
    return []
  }

  let bestSeriesMs = -Infinity
  let bestGameNumber = -Infinity
  let bestEntries: readonly { champion: string; playerId: string }[] | null =
    null

  for (const series of allSeries) {
    const seriesMs = getSeriesCutoffMs(series)
    if (seriesMs === null) {
      continue
    }

    for (const game of series.games) {
      if (!game.finished) {
        continue
      }
      const entries = game.playerPicksByTeamId?.[normalizedTeamId]
      if (entries === undefined || entries.length === 0) {
        continue
      }
      if (
        seriesMs > bestSeriesMs ||
        (seriesMs === bestSeriesMs && game.gameNumber > bestGameNumber)
      ) {
        bestSeriesMs = seriesMs
        bestGameNumber = game.gameNumber
        bestEntries = entries
      }
    }
  }

  if (bestEntries === null) {
    return []
  }

  const seen = new Set<string>()
  const ids: string[] = []
  for (const entry of bestEntries) {
    const id = entry.playerId.trim()
    if (id.length > 0 && !seen.has(id)) {
      seen.add(id)
      ids.push(id)
    }
  }

  return ids
}

export function matchesCurrentRoster(
  game: ImportedGame,
  teamId: string,
  startingPlayerIds: readonly string[],
  minShared = MIN_SHARED_STARTING_PLAYERS,
): boolean {
  if (startingPlayerIds.length < minShared) {
    return false
  }

  const entries = game.playerPicksByTeamId?.[teamId]
  if (entries === undefined || entries.length === 0) {
    return false
  }

  const startingSet = new Set(startingPlayerIds)
  const matched = new Set<string>()
  for (const entry of entries) {
    const id = entry.playerId.trim()
    if (startingSet.has(id)) {
      matched.add(id)
      if (matched.size >= minShared) {
        return true
      }
    }
  }

  return false
}

export function aggregateTeamTendencies(
  allSeries: readonly ImportedSeries[],
  teamId: string,
  cutoffDate: Date | string | number | null,
  options: AggregateTeamTendenciesOptions = {},
): TeamTendenciesResult {
  const normalizedTeamId = teamId.trim()
  const cutoffMs = cutoffDate === null ? null : parseDateToMs(cutoffDate)
  const resolver = options.resolver ?? null
  const championsById = options.championsById
  const window: TendencyTimeWindow = options.window ?? 'all'
  const roleResolver = options.roleResolver ?? getApproximateChampionRoles
  const pickRole = options.pickRole
  const currentRosterOnly = options.currentRosterOnly ?? false
  const startingPlayerIds = options.startingPlayerIds ?? []
  const effectivePlayerRoles: InferredPlayerRoles =
    options.playerRoles ??
    inferPlayerRoles(allSeries, { resolver, championsById, roleResolver })

  const emptyResult: TeamTendenciesResult = {
    teamId: normalizedTeamId,
    rows: [],
    gameCount: 0,
    teamWins: 0,
    dateRange: null,
    draftGameCount: 0,
    theirBans: [],
    bannedAgainstThem: [],
  }

  if (
    normalizedTeamId.length === 0 ||
    (cutoffDate !== null && cutoffMs === null)
  ) {
    return emptyResult
  }

  let minSeriesMs: number | null = null
  if (window === 'last-3-months' || window === 'last-6-months') {
    const anchorMs = cutoffMs ?? getLatestDateMsInDataset(allSeries)
    if (anchorMs === null) {
      return emptyResult
    }
    minSeriesMs = subtractUtcMonths(
      anchorMs,
      window === 'last-3-months' ? 3 : 6,
    )
  }

  let allowedPatches: Set<string> | null = null
  if (window === 'same-patch' || window === 'last-3-patches') {
    const normalizedPatch = normalizePatchKey(options.selectedPatch)
    if (normalizedPatch === null) {
      return emptyResult
    }
    allowedPatches = getAllowedPatchesForWindow(
      allSeries,
      cutoffMs,
      normalizedPatch,
      window,
    )
  }

  const byChampionKey = new Map<string, ChampionAccumulator>()
  const theirBansMap = new Map<string, BanAccumulator>()
  const bannedAgainstMap = new Map<string, BanAccumulator>()
  let gameCount = 0
  let teamWins = 0
  let draftGameCount = 0
  let earliestMs: number | null = null
  let latestMs: number | null = null

  for (const series of allSeries) {
    const seriesMs = getSeriesCutoffMs(series)
    if (seriesMs === null || (cutoffMs !== null && seriesMs >= cutoffMs)) {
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

      if (
        currentRosterOnly &&
        !matchesCurrentRoster(game, normalizedTeamId, startingPlayerIds)
      ) {
        continue
      }

      const rawPicks = game.picksByTeamId[normalizedTeamId]
      if (rawPicks === undefined || rawPicks.length === 0) {
        continue
      }

      const playerIdByChampionKey = new Map<string, string>()
      const teamPlayerPicks = game.playerPicksByTeamId?.[normalizedTeamId]
      if (teamPlayerPicks !== undefined) {
        for (const entry of teamPlayerPicks) {
          const trimmedChamp = entry.champion.trim()
          const trimmedPid = entry.playerId.trim()
          if (trimmedChamp.length === 0 || trimmedPid.length === 0) continue
          const { key } = toChampionKey(trimmedChamp, resolver)
          if (!playerIdByChampionKey.has(key)) {
            playerIdByChampionKey.set(key, trimmedPid)
          }
        }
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
      if (teamWon) {
        teamWins += 1
      }

      for (const pick of uniquePicks) {
        const pickingPlayerId = playerIdByChampionKey.get(pick.key)
        const inferredRole =
          pickingPlayerId !== undefined
            ? effectivePlayerRoles.get(pickingPlayerId)
            : undefined
        const fallbackRoles =
          inferredRole === undefined
            ? roleResolver(pick.championId, pick.championName)
            : []

        if (pickRole !== undefined) {
          const matchesPickRole =
            inferredRole !== undefined
              ? inferredRole === pickRole
              : fallbackRoles.includes(pickRole)
          if (!matchesPickRole) {
            continue
          }
        }

        const existing = byChampionKey.get(pick.key)
        if (existing === undefined) {
          const roleSet = new Set<ChampionRole>()
          if (inferredRole !== undefined) {
            roleSet.add(inferredRole)
          } else {
            for (const role of fallbackRoles) {
              roleSet.add(role)
            }
          }

          byChampionKey.set(pick.key, {
            championKey: pick.key,
            championId: pick.championId,
            championName: pick.championName,
            games: 1,
            wins: teamWon ? 1 : 0,
            lastPlayedMs: seriesMs,
            lastPlayedIso: seriesIso,
            roleSet,
            usedInferredRole: inferredRole !== undefined,
            usedApproxFallback: inferredRole === undefined,
            draftPickedGames: 0,
            firstPhasePicks: 0,
            secondPhasePicks: 0,
            phasedPicks: 0,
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
          if (inferredRole !== undefined) {
            existing.roleSet.add(inferredRole)
            existing.usedInferredRole = true
          } else {
            for (const role of fallbackRoles) {
              existing.roleSet.add(role)
            }
            existing.usedApproxFallback = true
          }
        }
      }

      if (game.draftActions !== undefined && game.draftActions.length > 0) {
        draftGameCount += 1
        const seenTeamBans = new Set<string>()
        const seenOppBans = new Set<string>()
        const seenDraftPicks = new Set<string>()

        for (const draftAction of game.draftActions) {
          const trimmedName = draftAction.champion.trim()
          if (trimmedName.length === 0) continue
          const { key, championId } = toChampionKey(trimmedName, resolver)
          const catalogName =
            championId !== null
              ? championsById?.get(championId)?.name
              : undefined
          const championName = catalogName ?? trimmedName

          if (draftAction.action === 'ban') {
            if (draftAction.teamId === normalizedTeamId) {
              if (!seenTeamBans.has(key)) {
                seenTeamBans.add(key)
                const existingBan = theirBansMap.get(key)
                if (existingBan === undefined) {
                  theirBansMap.set(key, {
                    championKey: key,
                    championId,
                    championName,
                    banCount: 1,
                    roles: roleResolver(championId, championName),
                  })
                } else {
                  existingBan.banCount += 1
                }
              }
            } else if (!seenOppBans.has(key)) {
              seenOppBans.add(key)
              const existingBan = bannedAgainstMap.get(key)
              if (existingBan === undefined) {
                bannedAgainstMap.set(key, {
                  championKey: key,
                  championId,
                  championName,
                  banCount: 1,
                  roles: roleResolver(championId, championName),
                })
              } else {
                existingBan.banCount += 1
              }
            }
          } else if (
            draftAction.action === 'pick' &&
            draftAction.teamId === normalizedTeamId &&
            !seenDraftPicks.has(key)
          ) {
            seenDraftPicks.add(key)
            const pickAcc = byChampionKey.get(key)
            if (pickAcc !== undefined) {
              pickAcc.draftPickedGames += 1
              pickAcc.phasedPicks += 1
              if (draftAction.sequence >= 7 && draftAction.sequence <= 12) {
                pickAcc.firstPhasePicks += 1
              } else if (
                draftAction.sequence >= 17 &&
                draftAction.sequence <= 20
              ) {
                pickAcc.secondPhasePicks += 1
              }
            }
          }
        }
      }
    }
  }

  const unsortedRows: TeamTendencyRow[] = [...byChampionKey.values()].map(
    (acc) => {
      const teamBannedGames = theirBansMap.get(acc.championKey)?.banCount ?? 0
      const presencePct =
        draftGameCount > 0
          ? computePresencePct(
              acc.draftPickedGames,
              teamBannedGames,
              draftGameCount,
            )
          : null
      const pickPhase = classifyPickPhase(
        acc.firstPhasePicks,
        acc.secondPhasePicks,
        acc.phasedPicks,
      )

      const roles = CHAMPION_ROLES.filter((role) => acc.roleSet.has(role))
      const roleSource: RoleSource =
        acc.usedInferredRole && !acc.usedApproxFallback ? 'inferred' : 'approx'

      return {
        championKey: acc.championKey,
        championId: acc.championId,
        championName: acc.championName,
        games: acc.games,
        wins: acc.wins,
        lastPlayedIso: acc.lastPlayedIso,
        lastPlayedMs: acc.lastPlayedMs,
        roles,
        roleSource,
        presencePct,
        pickPhase,
      }
    },
  )

  const rows: TeamTendencyRow[] = sortTendencyRows(unsortedRows, 'most-played')

  const sortBans = (entries: Iterable<BanAccumulator>): TeamBanRow[] =>
    [...entries].sort((left, right) => {
      if (right.banCount !== left.banCount) {
        return right.banCount - left.banCount
      }
      return left.championName.localeCompare(right.championName, 'en')
    })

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
    teamWins,
    dateRange,
    draftGameCount,
    theirBans: sortBans(theirBansMap.values()),
    bannedAgainstThem: sortBans(bannedAgainstMap.values()),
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

export function getLockInfoByChampionForSeries(
  series: Series,
): Map<string, ChampionLockInfo> {
  const lockedIds = getLockedChampions(series)
  const infoByKey = new Map<string, ChampionLockInfo>()
  if (lockedIds.size === 0) {
    return infoByKey
  }

  const orderedGames = [...series.games].sort(
    (left, right) => left.gameNumber - right.gameNumber,
  )

  for (const game of orderedGames) {
    const sides: readonly {
      teamId: 'team1' | 'team2'
      teamName: string
      picks: readonly string[]
    }[] = [
      {
        teamId: 'team1',
        teamName: series.team1Name,
        picks: game.picks.team1,
      },
      {
        teamId: 'team2',
        teamName: series.team2Name,
        picks: game.picks.team2,
      },
    ]

    for (const side of sides) {
      for (const championId of side.picks) {
        if (lockedIds.has(championId) && !infoByKey.has(championId)) {
          infoByKey.set(championId, {
            gameNumber: game.gameNumber,
            pickedByTeamId: side.teamId,
            pickedByTeamName: side.teamName,
          })
        }
      }
    }
  }

  return infoByKey
}

export function formatChampionLockLabel(info: ChampionLockInfo): string {
  return `Locked · G${info.gameNumber} · picked by ${info.pickedByTeamName}`
}

export function formatBanLockTag(info: ChampionLockInfo): string {
  return `Locked · G${info.gameNumber}`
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

export function formatTeamBaseline(
  gameCount: number,
  teamWins: number,
): string | null {
  if (gameCount <= 0) {
    return null
  }

  const safeWins = Math.min(gameCount, Math.max(0, teamWins))
  const losses = gameCount - safeWins
  const winRatePct = Math.round((safeWins / gameCount) * 100)
  return `Overall ${safeWins}–${losses} · ${winRatePct}%`
}

export type VsTeamDeltaKind = 'positive' | 'negative' | 'neutral'

export interface VsTeamDelta {
  kind: VsTeamDeltaKind
  points: number
  display: string
  srText: string
}

export function getVsTeamDelta(
  champGames: number,
  champWins: number,
  teamGames: number,
  teamWins: number,
): VsTeamDelta | null {
  if (champGames < MIN_GAMES_FOR_WIN_RATE || teamGames <= 0) {
    return null
  }

  const champPct = (champWins / champGames) * 100
  const teamPct = (teamWins / teamGames) * 100
  const diff = champPct - teamPct

  if (Math.abs(diff) < 1) {
    return {
      kind: 'neutral',
      points: 0,
      display: '±0',
      srText: 'Within 1 point of team average',
    }
  }

  const rounded = Math.round(diff)
  if (rounded > 0) {
    const unit = rounded === 1 ? 'point' : 'points'
    return {
      kind: 'positive',
      points: rounded,
      display: `+${rounded}`,
      srText: `${rounded} ${unit} above team average`,
    }
  }

  const magnitude = Math.abs(rounded)
  const unit = magnitude === 1 ? 'point' : 'points'
  return {
    kind: 'negative',
    points: rounded,
    display: `−${magnitude}`,
    srText: `${magnitude} ${unit} below team average`,
  }
}

export function formatVsTeamDelta(
  champGames: number,
  champWins: number,
  teamGames: number,
  teamWins: number,
): string | null {
  return (
    getVsTeamDelta(champGames, champWins, teamGames, teamWins)?.display ?? null
  )
}

export function hasAnyVsTeamDelta(
  rows: readonly TeamTendencyRow[],
  teamGames: number,
  teamWins: number,
): boolean {
  if (teamGames <= 0) {
    return false
  }
  return rows.some(
    (row) => getVsTeamDelta(row.games, row.wins, teamGames, teamWins) !== null,
  )
}

export function sortTendencyRows(
  rows: readonly TeamTendencyRow[],
  sortMode: TendencySortMode,
): TeamTendencyRow[] {
  return [...rows].sort((left, right) => {
    if (sortMode === 'win-rate') {
      const leftQualified = left.games >= MIN_GAMES_FOR_WIN_RATE
      const rightQualified = right.games >= MIN_GAMES_FOR_WIN_RATE
      if (leftQualified !== rightQualified) {
        return leftQualified ? -1 : 1
      }
      if (leftQualified && rightQualified) {
        const rateDiff = right.wins * left.games - left.wins * right.games
        if (rateDiff !== 0) {
          return rateDiff
        }
      }
      if (right.games !== left.games) {
        return right.games - left.games
      }
      if (right.wins !== left.wins) {
        return right.wins - left.wins
      }
      return left.championName.localeCompare(right.championName, 'en')
    }

    if (sortMode === 'most-recent') {
      if (right.lastPlayedMs !== left.lastPlayedMs) {
        return right.lastPlayedMs - left.lastPlayedMs
      }
      if (right.games !== left.games) {
        return right.games - left.games
      }
      return left.championName.localeCompare(right.championName, 'en')
    }

    if (right.games !== left.games) {
      return right.games - left.games
    }
    if (right.wins !== left.wins) {
      return right.wins - left.wins
    }
    return left.championName.localeCompare(right.championName, 'en')
  })
}

export function filterTendencyRowsByRole(
  rows: readonly TeamTendencyRow[],
  roleFilter: TendencyRoleFilter,
): TeamTendencyRow[] {
  if (roleFilter === 'All') {
    return [...rows]
  }

  return rows.filter((row) => row.roles.includes(roleFilter))
}

export function countAvailableChampionsByRole(
  availableRows: readonly TeamTendencyRow[],
): Record<ChampionRole, number> {
  const counts: Record<ChampionRole, number> = {
    Top: 0,
    Jungle: 0,
    Mid: 0,
    Bot: 0,
    Support: 0,
  }

  for (const row of availableRows) {
    for (const role of row.roles) {
      counts[role] += 1
    }
  }

  return counts
}

export function formatRowRolesLabel(
  roles: readonly ChampionRole[],
  roleSource: RoleSource,
): string {
  if (roles.length === 0) {
    return ''
  }

  return roleSource === 'inferred'
    ? roles.join(' · ')
    : `${roles.join(' · ')} (approx.)`
}

export function formatAvailableRoleCountsLine(
  counts: Readonly<Record<ChampionRole, number>>,
  roleSource: RoleSource = 'approx',
): string {
  const parts = CHAMPION_ROLES.map((role) => `${role} ${counts[role]}`)
  const tag = roleSource === 'inferred' ? 'inferred' : 'approx.'
  return `Available (${tag}): ${parts.join(' · ')}`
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
