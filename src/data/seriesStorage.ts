import { getLockedChampions, isSeriesOver } from '../engine/rules'
import { deserializeSeries, serializeSeries } from '../engine/serialization'
import type { Series, Team } from '../engine/types'

export const SERIES_STORAGE_KEY = 'fearless-draft-planner:v1'
const STORAGE_VERSION = 1

export type SavedDraftSlots = readonly [
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
]

export interface SavedDraft {
  picks: Record<Team, SavedDraftSlots>
  bans: Record<Team, SavedDraftSlots>
  firstPick?: Team
}

export interface LinkedTeamIds {
  team1?: string
  team2?: string
}

export interface SavedSeriesState {
  series: Series
  draft: SavedDraft
  linkedTeamIds?: LinkedTeamIds
}

export type LoadSeriesError =
  | { code: 'CorruptedData' }
  | { code: 'WrongVersion' }
  | { code: 'StorageFailed' }

export type SaveSeriesError = { code: 'StorageFailed' }

export type SeriesStorageResult<T, E = LoadSeriesError> =
  | { ok: true; value: T }
  | { ok: false; error: E }

export interface SeriesStorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

interface StoredSeriesEnvelope {
  version: number
  series: string
  draft: SavedDraft
  linkedTeamIds?: LinkedTeamIds
}

export function normalizeLinkedTeamIds(
  raw: LinkedTeamIds | null | undefined,
): LinkedTeamIds {
  if (raw === null || raw === undefined) {
    return {}
  }

  const normalized: LinkedTeamIds = {}
  if (typeof raw.team1 === 'string' && raw.team1.trim().length > 0) {
    normalized.team1 = raw.team1.trim()
  }
  if (typeof raw.team2 === 'string' && raw.team2.trim().length > 0) {
    normalized.team2 = raw.team2.trim()
  }
  return normalized
}

export function hasAnyLinkedTeam(
  linkedTeamIds: LinkedTeamIds | null | undefined,
): boolean {
  const normalized = normalizeLinkedTeamIds(linkedTeamIds)
  return normalized.team1 !== undefined || normalized.team2 !== undefined
}

export function createEmptySavedDraft(): SavedDraft {
  return {
    picks: {
      team1: [null, null, null, null, null],
      team2: [null, null, null, null, null],
    },
    bans: {
      team1: [null, null, null, null, null],
      team2: [null, null, null, null, null],
    },
  }
}

export function saveSeriesProgress(
  storage: SeriesStorageLike | undefined,
  series: Series,
  draft: SavedDraft,
  linkedTeamIds?: LinkedTeamIds,
): SeriesStorageResult<void, SaveSeriesError> {
  if (!storage) {
    return storageFailedResult()
  }

  const normalizedLinks = normalizeLinkedTeamIds(linkedTeamIds)
  const envelope: StoredSeriesEnvelope = {
    version: STORAGE_VERSION,
    series: serializeSeries(series),
    draft: cloneSavedDraft(draft),
    ...(hasAnyLinkedTeam(normalizedLinks)
      ? { linkedTeamIds: normalizedLinks }
      : {}),
  }

  try {
    storage.setItem(SERIES_STORAGE_KEY, JSON.stringify(envelope))
    return { ok: true, value: undefined }
  } catch {
    return storageFailedResult()
  }
}

export function loadSeriesProgress(
  storage: SeriesStorageLike | undefined,
): SeriesStorageResult<SavedSeriesState | null, LoadSeriesError> {
  if (!storage) {
    return storageFailedResult()
  }

  let rawText: string | null
  try {
    rawText = storage.getItem(SERIES_STORAGE_KEY)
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

  if (typeof parsed.series !== 'string') {
    return corruptedDataResult()
  }

  const seriesResult = deserializeSeries(parsed.series)
  if (!seriesResult.ok) {
    return corruptedDataResult()
  }

  const draft = parseSavedDraft(parsed.draft)
  if (draft === null) {
    return corruptedDataResult()
  }

  if (!isDraftCompatibleWithSeries(draft, seriesResult.value)) {
    return corruptedDataResult()
  }

  const linkedTeamIds = parseLinkedTeamIds(parsed.linkedTeamIds)

  return {
    ok: true,
    value: {
      series: seriesResult.value,
      draft,
      ...(linkedTeamIds !== undefined ? { linkedTeamIds } : {}),
    },
  }
}

export function clearSeriesProgress(
  storage: SeriesStorageLike | undefined,
): SeriesStorageResult<void, SaveSeriesError> {
  if (!storage) {
    return storageFailedResult()
  }

  try {
    storage.removeItem(SERIES_STORAGE_KEY)
    return { ok: true, value: undefined }
  } catch {
    return storageFailedResult()
  }
}

function cloneSavedDraft(draft: SavedDraft): SavedDraft {
  return {
    picks: {
      team1: cloneFiveSlots(draft.picks.team1),
      team2: cloneFiveSlots(draft.picks.team2),
    },
    bans: {
      team1: cloneFiveSlots(draft.bans.team1),
      team2: cloneFiveSlots(draft.bans.team2),
    },
    ...(isTeam(draft.firstPick) ? { firstPick: draft.firstPick } : {}),
  }
}

function cloneFiveSlots(slots: SavedDraftSlots): SavedDraftSlots {
  return [slots[0], slots[1], slots[2], slots[3], slots[4]]
}

function parseSavedDraft(raw: unknown): SavedDraft | null {
  if (!isRecord(raw)) return null
  if (!isRecord(raw.picks) || !isRecord(raw.bans)) return null

  const team1Picks = parseFiveSlots(raw.picks.team1)
  const team2Picks = parseFiveSlots(raw.picks.team2)
  const team1Bans = parseFiveSlots(raw.bans.team1)
  const team2Bans = parseFiveSlots(raw.bans.team2)

  if (
    team1Picks === null ||
    team2Picks === null ||
    team1Bans === null ||
    team2Bans === null
  ) {
    return null
  }

  return {
    picks: {
      team1: team1Picks,
      team2: team2Picks,
    },
    bans: {
      team1: team1Bans,
      team2: team2Bans,
    },
    ...(isTeam(raw.firstPick) ? { firstPick: raw.firstPick } : {}),
  }
}

function parseFiveSlots(raw: unknown): SavedDraftSlots | null {
  if (!Array.isArray(raw) || raw.length !== 5) {
    return null
  }

  const parsed: (string | null)[] = []
  for (const item of raw) {
    if (item !== null && !isNonEmptyString(item)) {
      return null
    }
    parsed.push(item)
  }

  return [
    parsed[0] ?? null,
    parsed[1] ?? null,
    parsed[2] ?? null,
    parsed[3] ?? null,
    parsed[4] ?? null,
  ]
}

function isDraftCompatibleWithSeries(
  draft: SavedDraft,
  series: Series,
): boolean {
  const lockedIds = getLockedChampions(series)
  const seen = new Set<string>()

  for (const group of [
    draft.picks.team1,
    draft.picks.team2,
    draft.bans.team1,
    draft.bans.team2,
  ]) {
    for (const championId of group) {
      if (championId === null) continue
      if (seen.has(championId) || lockedIds.has(championId)) {
        return false
      }
      seen.add(championId)
    }
  }

  if (isSeriesOver(series) && seen.size > 0) {
    return false
  }

  return true
}

function parseLinkedTeamIds(raw: unknown): LinkedTeamIds | undefined {
  if (!isRecord(raw)) {
    return undefined
  }

  const normalized = normalizeLinkedTeamIds({
    team1: typeof raw.team1 === 'string' ? raw.team1 : undefined,
    team2: typeof raw.team2 === 'string' ? raw.team2 : undefined,
  })
  return hasAnyLinkedTeam(normalized) ? normalized : undefined
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isTeam(value: unknown): value is Team {
  return value === 'team1' || value === 'team2'
}

function corruptedDataResult(): SeriesStorageResult<never, LoadSeriesError> {
  return { ok: false, error: { code: 'CorruptedData' } }
}

function storageFailedResult(): SeriesStorageResult<never, SaveSeriesError> {
  return { ok: false, error: { code: 'StorageFailed' } }
}
