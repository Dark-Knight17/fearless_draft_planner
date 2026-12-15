import { describe, expect, it } from 'vitest'
import { createSeries, recordGame } from '../engine/rules'
import { serializeSeries } from '../engine/serialization'
import type { Series } from '../engine/types'
import {
  SERIES_STORAGE_KEY,
  clearSeriesProgress,
  createEmptySavedDraft,
  loadSeriesProgress,
  saveSeriesProgress,
} from './seriesStorage'
import type { SavedDraft, SeriesStorageLike } from './seriesStorage'

function makeMemoryStorage(
  initialEntries: Record<string, string> = {},
): SeriesStorageLike & { entries: Map<string, string> } {
  const entries = new Map<string, string>(Object.entries(initialEntries))

  return {
    entries,
    getItem(key: string) {
      return entries.get(key) ?? null
    },
    setItem(key: string, value: string) {
      entries.set(key, value)
    },
    removeItem(key: string) {
      entries.delete(key)
    },
  }
}

function makeSeriesWithOneGame(): Series {
  const initial = createSeries(3, 'Alpha Squad', 'Beta Five')
  const recorded = recordGame(initial, {
    gameNumber: 1,
    picks: {
      team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
      team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
    },
    bans: {
      team1: ['champ-11', 'champ-12'],
      team2: ['champ-13'],
    },
    winner: 'team1',
  })

  if (!recorded.ok) {
    throw new Error('Expected test series setup to succeed')
  }

  return recorded.value
}

describe('seriesStorage', () => {
  it('round-trips an active series and in-progress draft without storing selectedSlot', () => {
    const storage = makeMemoryStorage()
    const series = makeSeriesWithOneGame()
    const draftWithExtraField = {
      picks: {
        team1: ['champ-11', 'champ-14', null, null, null],
        team2: ['champ-15', null, 'champ-16', null, null],
      },
      bans: {
        team1: ['champ-17', null, null, null, null],
        team2: [null, 'champ-18', null, null, null],
      },
      firstPick: 'team2',
      selectedSlot: { team: 'team1', kind: 'pick', index: 2 },
    } as SavedDraft & { firstPick: unknown; selectedSlot: unknown }

    const saveResult = saveSeriesProgress(storage, series, draftWithExtraField)
    expect(saveResult).toEqual({ ok: true, value: undefined })
    expect([...storage.entries.keys()]).toEqual([SERIES_STORAGE_KEY])

    const rawStored = JSON.parse(
      storage.entries.get(SERIES_STORAGE_KEY) ?? '',
    ) as Record<string, unknown>
    expect(rawStored.version).toBe(1)
    expect(typeof rawStored.series).toBe('string')
    expect(rawStored.draft).not.toHaveProperty('selectedSlot')
    expect(rawStored.draft).toHaveProperty('firstPick', 'team2')

    const loadResult = loadSeriesProgress(storage)
    expect(loadResult).toEqual({
      ok: true,
      value: {
        series,
        draft: {
          picks: {
            team1: ['champ-11', 'champ-14', null, null, null],
            team2: ['champ-15', null, 'champ-16', null, null],
          },
          bans: {
            team1: ['champ-17', null, null, null, null],
            team2: [null, 'champ-18', null, null, null],
          },
          firstPick: 'team2',
        },
      },
    })
  })

  it('ignores a missing or invalid optional firstPick without discarding the draft', () => {
    const series = createSeries(3, 'Alpha Squad', 'Beta Five')
    const draft = {
      picks: {
        team1: ['invented-pick-1', null, null, null, null],
        team2: [null, 'invented-pick-2', null, null, null],
      },
      bans: {
        team1: ['invented-ban-1', null, null, null, null],
        team2: [null, 'invented-ban-2', null, null, null],
      },
    }

    for (const firstPick of [undefined, 'not-a-team']) {
      const savedDraft = {
        ...draft,
        ...(firstPick === undefined ? {} : { firstPick }),
      }
      const storage = makeMemoryStorage({
        [SERIES_STORAGE_KEY]: JSON.stringify({
          version: 1,
          series: serializeSeries(series),
          draft: savedDraft,
        }),
      })

      const result = loadSeriesProgress(storage)
      expect(result.ok).toBe(true)
      if (!result.ok || result.value === null) {
        throw new Error('Expected the saved draft to load')
      }

      expect(result.value.series).toEqual(series)
      expect(result.value.draft.picks).toEqual(draft.picks)
      expect(result.value.draft.bans).toEqual(draft.bans)
      expect(result.value.draft).not.toHaveProperty('firstPick')
    }
  })

  it('omits an invalid firstPick value when saving an otherwise valid draft', () => {
    const storage = makeMemoryStorage()
    const series = createSeries(3, 'Alpha Squad', 'Beta Five')
    const invalidDraft = {
      ...createEmptySavedDraft(),
      firstPick: 'not-a-team',
    } as unknown as SavedDraft

    expect(saveSeriesProgress(storage, series, invalidDraft)).toEqual({
      ok: true,
      value: undefined,
    })

    const savedEnvelope = JSON.parse(
      storage.entries.get(SERIES_STORAGE_KEY) ?? '',
    ) as { version: number; draft: Record<string, unknown> }
    expect(savedEnvelope.version).toBe(1)
    expect(savedEnvelope.draft).not.toHaveProperty('firstPick')
  })

  it('round-trips a finished series when the saved draft is empty', () => {
    const storage = makeMemoryStorage()
    const bo1 = createSeries(1, 'Alpha Squad', 'Beta Five')
    const finished = recordGame(bo1, {
      gameNumber: 1,
      picks: {
        team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
        team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
      },
      winner: 'team2',
    })
    if (!finished.ok) throw new Error('Expected Bo1 setup to succeed')

    expect(
      saveSeriesProgress(storage, finished.value, createEmptySavedDraft()),
    ).toEqual({ ok: true, value: undefined })
    expect(loadSeriesProgress(storage)).toEqual({
      ok: true,
      value: {
        series: finished.value,
        draft: createEmptySavedDraft(),
      },
    })
  })

  it('returns null when no saved data exists and clears saved data cleanly', () => {
    const storage = makeMemoryStorage()
    expect(loadSeriesProgress(storage)).toEqual({ ok: true, value: null })

    saveSeriesProgress(
      storage,
      createSeries(3, 'Team 1', 'Team 2'),
      createEmptySavedDraft(),
    )
    expect(storage.entries.has(SERIES_STORAGE_KEY)).toBe(true)

    expect(clearSeriesProgress(storage)).toEqual({
      ok: true,
      value: undefined,
    })
    expect(loadSeriesProgress(storage)).toEqual({ ok: true, value: null })
  })

  it('returns CorruptedData when JSON or serialized series is corrupted', () => {
    const invalidJsonStorage = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: '{broken-json',
    })
    expect(loadSeriesProgress(invalidJsonStorage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })

    const nonObjectStorage = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: JSON.stringify(['not', 'an', 'object']),
    })
    expect(loadSeriesProgress(nonObjectStorage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })

    const missingVersionStorage = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: JSON.stringify({
        series: serializeSeries(createSeries(3, 'Team 1', 'Team 2')),
        draft: createEmptySavedDraft(),
      }),
    })
    expect(loadSeriesProgress(missingVersionStorage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })

    const badSeriesStorage = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: JSON.stringify({
        version: 1,
        series: JSON.stringify({ bestOf: 7, team1Name: 'A', team2Name: 'B' }),
        draft: createEmptySavedDraft(),
      }),
    })
    expect(loadSeriesProgress(badSeriesStorage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })
  })

  it('returns WrongVersion when the stored payload comes from another version', () => {
    const seriesJson = serializeSeries(createSeries(3, 'Team 1', 'Team 2'))

    const newerVersionStorage = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: JSON.stringify({
        version: 2,
        series: seriesJson,
        draft: createEmptySavedDraft(),
      }),
    })
    expect(loadSeriesProgress(newerVersionStorage)).toEqual({
      ok: false,
      error: { code: 'WrongVersion' },
    })

    const stringVersionStorage = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: JSON.stringify({
        version: 'v0',
        series: seriesJson,
        draft: createEmptySavedDraft(),
      }),
    })
    expect(loadSeriesProgress(stringVersionStorage)).toEqual({
      ok: false,
      error: { code: 'WrongVersion' },
    })
  })

  it('returns CorruptedData when the saved draft has an invalid shape', () => {
    const seriesJson = serializeSeries(createSeries(3, 'Team 1', 'Team 2'))

    const wrongSlotCountStorage = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: JSON.stringify({
        version: 1,
        series: seriesJson,
        draft: {
          picks: {
            team1: ['champ-01', null, null, null],
            team2: [null, null, null, null, null],
          },
          bans: {
            team1: [null, null, null, null, null],
            team2: [null, null, null, null, null],
          },
        },
      }),
    })
    expect(loadSeriesProgress(wrongSlotCountStorage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })

    const nonStringSlotStorage = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: JSON.stringify({
        version: 1,
        series: seriesJson,
        draft: {
          picks: {
            team1: [123, null, null, null, null],
            team2: [null, null, null, null, null],
          },
          bans: {
            team1: [null, null, null, null, null],
            team2: [null, null, null, null, null],
          },
        },
      }),
    })
    expect(loadSeriesProgress(nonStringSlotStorage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })

    const blankStringSlotStorage = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: JSON.stringify({
        version: 1,
        series: seriesJson,
        draft: {
          picks: {
            team1: ['   ', null, null, null, null],
            team2: [null, null, null, null, null],
          },
          bans: {
            team1: [null, null, null, null, null],
            team2: [null, null, null, null, null],
          },
        },
      }),
    })
    expect(loadSeriesProgress(blankStringSlotStorage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })
  })

  it('rejects saved drafts with duplicate champions, locked champions, or slots on a finished series', () => {
    const series = makeSeriesWithOneGame()
    const seriesJson = serializeSeries(series)

    const lockedPickInDraftStorage = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: JSON.stringify({
        version: 1,
        series: seriesJson,
        draft: {
          picks: {
            team1: ['champ-03', null, null, null, null],
            team2: [null, null, null, null, null],
          },
          bans: {
            team1: [null, null, null, null, null],
            team2: [null, null, null, null, null],
          },
        },
      }),
    })
    expect(loadSeriesProgress(lockedPickInDraftStorage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })

    const lockedBanInDraftStorage = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: JSON.stringify({
        version: 1,
        series: seriesJson,
        draft: {
          picks: {
            team1: [null, null, null, null, null],
            team2: [null, null, null, null, null],
          },
          bans: {
            team1: [null, null, null, null, null],
            team2: ['champ-08', null, null, null, null],
          },
        },
      }),
    })
    expect(loadSeriesProgress(lockedBanInDraftStorage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })

    const duplicateInDraftStorage = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: JSON.stringify({
        version: 1,
        series: seriesJson,
        draft: {
          picks: {
            team1: ['champ-20', null, null, null, null],
            team2: [null, null, null, null, null],
          },
          bans: {
            team1: [null, null, null, null, null],
            team2: ['champ-20', null, null, null, null],
          },
        },
      }),
    })
    expect(loadSeriesProgress(duplicateInDraftStorage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })

    const bo1 = createSeries(1, 'Alpha Squad', 'Beta Five')
    const finished = recordGame(bo1, {
      gameNumber: 1,
      picks: {
        team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
        team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
      },
      winner: 'team1',
    })
    if (!finished.ok) throw new Error('Expected Bo1 setup to succeed')

    const nonEmptyDraftOnFinishedSeries = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: JSON.stringify({
        version: 1,
        series: serializeSeries(finished.value),
        draft: {
          picks: {
            team1: ['champ-21', null, null, null, null],
            team2: [null, null, null, null, null],
          },
          bans: {
            team1: [null, null, null, null, null],
            team2: [null, null, null, null, null],
          },
        },
      }),
    })
    expect(loadSeriesProgress(nonEmptyDraftOnFinishedSeries)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })
  })

  it('returns StorageFailed without throwing when storage is unavailable or throws', () => {
    const throwingStorage: SeriesStorageLike = {
      getItem() {
        throw new Error('SecurityError')
      },
      setItem() {
        throw new Error('QuotaExceededError')
      },
      removeItem() {
        throw new Error('SecurityError')
      },
    }

    const series = createSeries(3, 'Team 1', 'Team 2')
    const draft = createEmptySavedDraft()

    expect(loadSeriesProgress(throwingStorage)).toEqual({
      ok: false,
      error: { code: 'StorageFailed' },
    })
    expect(saveSeriesProgress(throwingStorage, series, draft)).toEqual({
      ok: false,
      error: { code: 'StorageFailed' },
    })
    expect(clearSeriesProgress(throwingStorage)).toEqual({
      ok: false,
      error: { code: 'StorageFailed' },
    })

    expect(loadSeriesProgress(undefined)).toEqual({
      ok: false,
      error: { code: 'StorageFailed' },
    })
    expect(saveSeriesProgress(undefined, series, draft)).toEqual({
      ok: false,
      error: { code: 'StorageFailed' },
    })
    expect(clearSeriesProgress(undefined)).toEqual({
      ok: false,
      error: { code: 'StorageFailed' },
    })
  })

  it('saves and loads optional linked team IDs only, and loads old saved series without linkedTeamIds', () => {
    const series = createSeries(3, 'My Custom Hawks', 'My Custom Harbor')
    const draft = createEmptySavedDraft()

    // Old saved series payload from before linkedTeamIds existed
    const legacyStorage = makeMemoryStorage({
      [SERIES_STORAGE_KEY]: JSON.stringify({
        version: 1,
        series: serializeSeries(series),
        draft,
      }),
    })
    const legacyLoaded = loadSeriesProgress(legacyStorage)
    expect(legacyLoaded).toEqual({
      ok: true,
      value: {
        series,
        draft,
      },
    })

    // Save with linkedTeamIds (plus extra properties that must never be stored)
    const storage = makeMemoryStorage()
    const saveRes = saveSeriesProgress(storage, series, draft, {
      team1: '  team-ch-01  ',
      team2: '',
      extraDatasetField: 'should-not-persist',
    } as { team1: string; team2: string; extraDatasetField: string })
    expect(saveRes).toEqual({ ok: true, value: undefined })

    const rawStored = JSON.parse(
      storage.entries.get(SERIES_STORAGE_KEY) ?? '',
    ) as Record<string, unknown>
    expect(rawStored.linkedTeamIds).toEqual({ team1: 'team-ch-01' })
    expect(rawStored.linkedTeamIds).not.toHaveProperty('team2')
    expect(rawStored.linkedTeamIds).not.toHaveProperty('extraDatasetField')

    const loaded = loadSeriesProgress(storage)
    expect(loaded).toEqual({
      ok: true,
      value: {
        series,
        draft,
        linkedTeamIds: { team1: 'team-ch-01' },
      },
    })
  })
})
