import type { Team } from '../engine/types'

export const POOL_STORAGE_KEY = 'fearless-draft-planner:pools:v1'
const STORAGE_VERSION = 1

export const POOL_ROLES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support'] as const
export type PoolRole = (typeof POOL_ROLES)[number]

export const POOL_PRIO_LEVELS = [
  'High Prio',
  'Semi Prio',
  'Fearless Prio',
] as const
export type PoolPrioLevel = (typeof POOL_PRIO_LEVELS)[number]

export type StoredRolePool = Record<PoolPrioLevel, readonly string[]>
export type StoredTeamPool = Record<PoolRole, StoredRolePool>
export type StoredPoolsByTeam = Record<Team, StoredTeamPool>

export type LoadPoolError =
  | { code: 'CorruptedData' }
  | { code: 'WrongVersion' }
  | { code: 'StorageFailed' }

export type SavePoolError = { code: 'StorageFailed' }

export type PoolStorageResult<T, E = LoadPoolError> =
  | { ok: true; value: T }
  | { ok: false; error: E }

export interface PoolStorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

interface StoredPoolEnvelope {
  version: number
  pools: StoredPoolsByTeam
}

export function savePoolBoard(
  storage: PoolStorageLike | undefined,
  pools: StoredPoolsByTeam,
): PoolStorageResult<void, SavePoolError> {
  if (!storage) {
    return storageFailedResult()
  }

  const envelope: StoredPoolEnvelope = {
    version: STORAGE_VERSION,
    pools: clonePoolsByTeam(pools),
  }

  try {
    storage.setItem(POOL_STORAGE_KEY, JSON.stringify(envelope))
    return { ok: true, value: undefined }
  } catch {
    return storageFailedResult()
  }
}

export function loadPoolBoard(
  storage: PoolStorageLike | undefined,
): PoolStorageResult<StoredPoolsByTeam | null, LoadPoolError> {
  if (!storage) {
    return storageFailedResult()
  }

  let rawText: string | null
  try {
    rawText = storage.getItem(POOL_STORAGE_KEY)
  } catch {
    return storageFailedResult()
  }

  if (rawText === null) {
    return { ok: true, value: null }
  }

  if (typeof rawText !== 'string') {
    return corruptedDataResult()
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    return corruptedDataResult()
  }

  if (!isRecord(parsed)) {
    return corruptedDataResult()
  }

  if (
    typeof parsed.version !== 'number' &&
    typeof parsed.version !== 'string'
  ) {
    return corruptedDataResult()
  }

  if (parsed.version !== STORAGE_VERSION) {
    return { ok: false, error: { code: 'WrongVersion' } }
  }

  const pools = parsePoolsByTeam(parsed.pools)
  if (pools === null) {
    return corruptedDataResult()
  }

  return { ok: true, value: pools }
}

export function clearPoolBoard(
  storage: PoolStorageLike | undefined,
): PoolStorageResult<void, SavePoolError> {
  if (!storage) {
    return storageFailedResult()
  }

  try {
    storage.removeItem(POOL_STORAGE_KEY)
    return { ok: true, value: undefined }
  } catch {
    return storageFailedResult()
  }
}

function clonePoolsByTeam(pools: StoredPoolsByTeam): StoredPoolsByTeam {
  return {
    team1: cloneTeamPool(pools.team1),
    team2: cloneTeamPool(pools.team2),
  }
}

function cloneTeamPool(teamPool: StoredTeamPool): StoredTeamPool {
  return {
    Top: cloneRolePool(teamPool.Top),
    Jungle: cloneRolePool(teamPool.Jungle),
    Mid: cloneRolePool(teamPool.Mid),
    Bot: cloneRolePool(teamPool.Bot),
    Support: cloneRolePool(teamPool.Support),
  }
}

function cloneRolePool(rolePool: StoredRolePool): StoredRolePool {
  return {
    'High Prio': [...rolePool['High Prio']],
    'Semi Prio': [...rolePool['Semi Prio']],
    'Fearless Prio': [...rolePool['Fearless Prio']],
  }
}

function parsePoolsByTeam(raw: unknown): StoredPoolsByTeam | null {
  if (!isRecord(raw)) {
    return null
  }

  const team1 = parseTeamPool(raw.team1)
  const team2 = parseTeamPool(raw.team2)
  if (team1 === null || team2 === null) {
    return null
  }

  return { team1, team2 }
}

function parseTeamPool(raw: unknown): StoredTeamPool | null {
  if (!isRecord(raw)) {
    return null
  }

  const parsedRoles: Partial<Record<PoolRole, StoredRolePool>> = {}
  for (const role of POOL_ROLES) {
    const rolePool = parseRolePool(raw[role])
    if (rolePool === null) {
      return null
    }
    parsedRoles[role] = rolePool
  }

  return parsedRoles as StoredTeamPool
}

function parseRolePool(raw: unknown): StoredRolePool | null {
  if (!isRecord(raw)) {
    return null
  }

  const seenInRole = new Set<string>()
  const parsedPrios: Partial<Record<PoolPrioLevel, readonly string[]>> = {}

  for (const prio of POOL_PRIO_LEVELS) {
    const rawList = raw[prio]
    if (!Array.isArray(rawList)) {
      return null
    }

    const list: string[] = []
    for (const item of rawList) {
      if (typeof item !== 'string' || item.trim().length === 0) {
        return null
      }

      if (seenInRole.has(item)) {
        return null
      }

      seenInRole.add(item)
      list.push(item)
    }

    parsedPrios[prio] = list
  }

  return parsedPrios as StoredRolePool
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function corruptedDataResult<T>(): PoolStorageResult<T, LoadPoolError> {
  return { ok: false, error: { code: 'CorruptedData' } }
}

function storageFailedResult<T>(): PoolStorageResult<T, SavePoolError> {
  return { ok: false, error: { code: 'StorageFailed' } }
}
