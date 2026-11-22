import type { Champion } from './championParser'
import { parseChampions } from './championParser'

export type CatalogError =
  | { code: 'NetworkFailed' }
  | { code: 'InvalidResponse' }

export type CatalogResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: CatalogError }

export type FetchFn = (url: string) => Promise<{
  ok: boolean
  json(): Promise<unknown>
}>

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

interface CachedChampionCatalog {
  version: string
  champions: Champion[]
}

interface LoadedCachedCatalog extends CachedChampionCatalog {
  stale: boolean
}

type FetchOutcome =
  | { status: 'ok'; payload: unknown }
  | { status: 'network_failed' }
  | { status: 'invalid_response' }

const VERSIONS_URL = 'https://ddragon.leagueoflegends.com/api/versions.json'
const CACHE_KEY = 'fearless-draft-planner:champion-catalog'

export async function loadChampionCatalog(
  fetchFn: FetchFn = (url) => globalThis.fetch(url),
  storage: StorageLike | undefined = resolveDefaultStorage(),
): Promise<CatalogResult<Champion[]>> {
  const cached = readCachedCatalog(storage)
  const versionsOutcome = await fetchJson(fetchFn, VERSIONS_URL)

  if (versionsOutcome.status === 'network_failed') {
    return fallbackOrNetworkFailed(cached)
  }

  if (versionsOutcome.status === 'invalid_response') {
    return invalidResponseResult()
  }

  const latestVersion = parseLatestVersion(versionsOutcome.payload)
  if (latestVersion === null) {
    return invalidResponseResult()
  }

  if (cached !== null && !cached.stale && cached.version === latestVersion) {
    return { ok: true, value: cached.champions }
  }

  const championUrl = `https://ddragon.leagueoflegends.com/cdn/${latestVersion}/data/en_US/champion.json`
  const championOutcome = await fetchJson(fetchFn, championUrl)

  if (championOutcome.status === 'network_failed') {
    return fallbackOrNetworkFailed(cached)
  }

  if (championOutcome.status === 'invalid_response') {
    return invalidResponseResult()
  }

  const parsedChampions = parseChampions(championOutcome.payload, latestVersion)
  if (!parsedChampions.ok) {
    return parsedChampions
  }

  writeCachedCatalog(storage, {
    version: latestVersion,
    champions: parsedChampions.value,
  })

  return { ok: true, value: parsedChampions.value }
}

async function fetchJson(fetchFn: FetchFn, url: string): Promise<FetchOutcome> {
  let response: Awaited<ReturnType<FetchFn>>

  try {
    response = await fetchFn(url)
  } catch {
    return { status: 'network_failed' }
  }

  if (!response.ok) {
    return { status: 'network_failed' }
  }

  try {
    return { status: 'ok', payload: await response.json() }
  } catch {
    return { status: 'invalid_response' }
  }
}

function parseLatestVersion(raw: unknown): string | null {
  if (!Array.isArray(raw) || raw.length === 0 || !isNonEmptyString(raw[0])) {
    return null
  }

  return raw[0]
}

function readCachedCatalog(
  storage: StorageLike | undefined,
): LoadedCachedCatalog | null {
  if (!storage) return null

  let rawText: string | null
  try {
    rawText = storage.getItem(CACHE_KEY)
  } catch {
    return null
  }

  if (typeof rawText !== 'string') return null

  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    return null
  }

  if (
    !isRecord(parsed) ||
    !isNonEmptyString(parsed.version) ||
    !Array.isArray(parsed.champions) ||
    parsed.champions.length === 0
  ) {
    return null
  }

  const champions: Champion[] = []
  let stale = false
  for (const item of parsed.champions) {
    if (
      !isRecord(item) ||
      !isNonEmptyString(item.id) ||
      !isNonEmptyString(item.name) ||
      !isNonEmptyString(item.iconUrl)
    ) {
      return null
    }

    let tags: readonly string[]
    if (item.tags === undefined) {
      stale = true
      tags = []
    } else if (isValidTags(item.tags)) {
      tags = [...item.tags]
    } else {
      return null
    }

    champions.push({
      id: item.id,
      name: item.name,
      iconUrl: item.iconUrl,
      tags,
    })
  }

  return { version: parsed.version, champions, stale }
}

function writeCachedCatalog(
  storage: StorageLike | undefined,
  entry: CachedChampionCatalog,
): void {
  if (!storage) return

  try {
    storage.setItem(CACHE_KEY, JSON.stringify(entry))
  } catch {
    return
  }
}

function resolveDefaultStorage(): StorageLike | undefined {
  try {
    const candidate: unknown = globalThis.localStorage
    return isStorageLike(candidate) ? candidate : undefined
  } catch {
    return undefined
  }
}

function isStorageLike(value: unknown): value is StorageLike {
  return (
    isRecord(value) &&
    typeof value.getItem === 'function' &&
    typeof value.setItem === 'function'
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isValidTags(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isNonEmptyString)
}

function fallbackOrNetworkFailed(
  cached: CachedChampionCatalog | null,
): CatalogResult<Champion[]> {
  if (cached !== null) {
    return { ok: true, value: cached.champions }
  }

  return { ok: false, error: { code: 'NetworkFailed' } }
}

function invalidResponseResult(): CatalogResult<never> {
  return { ok: false, error: { code: 'InvalidResponse' } }
}
