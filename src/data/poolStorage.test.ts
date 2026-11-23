import { describe, expect, it } from 'vitest'
import {
  POOL_PRIO_LEVELS,
  POOL_ROLES,
  POOL_STORAGE_KEY,
  clearPoolBoard,
  loadPoolBoard,
  savePoolBoard,
} from './poolStorage'
import type { PoolStorageLike, StoredPoolsByTeam } from './poolStorage'

function createFakeStorage(
  initial: Record<string, string> = {},
): PoolStorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>(Object.entries(initial))

  return {
    store,
    getItem(key: string) {
      return store.get(key) ?? null
    },
    setItem(key: string, value: string) {
      store.set(key, value)
    },
    removeItem(key: string) {
      store.delete(key)
    },
  }
}

function createEmptyPools(): StoredPoolsByTeam {
  return {
    team1: {
      Top: { 'High Prio': [], 'Semi Prio': [], 'Fearless Prio': [] },
      Jungle: { 'High Prio': [], 'Semi Prio': [], 'Fearless Prio': [] },
      Mid: { 'High Prio': [], 'Semi Prio': [], 'Fearless Prio': [] },
      Bot: { 'High Prio': [], 'Semi Prio': [], 'Fearless Prio': [] },
      Support: { 'High Prio': [], 'Semi Prio': [], 'Fearless Prio': [] },
    },
    team2: {
      Top: { 'High Prio': [], 'Semi Prio': [], 'Fearless Prio': [] },
      Jungle: { 'High Prio': [], 'Semi Prio': [], 'Fearless Prio': [] },
      Mid: { 'High Prio': [], 'Semi Prio': [], 'Fearless Prio': [] },
      Bot: { 'High Prio': [], 'Semi Prio': [], 'Fearless Prio': [] },
      Support: { 'High Prio': [], 'Semi Prio': [], 'Fearless Prio': [] },
    },
  }
}

function createSamplePools(): StoredPoolsByTeam {
  const pools = createEmptyPools()
  pools.team1.Top['High Prio'] = ['champ-01', 'champ-02']
  pools.team1.Top['Semi Prio'] = ['champ-03']
  pools.team1.Mid['High Prio'] = ['champ-01']
  pools.team2.Jungle['Fearless Prio'] = ['champ-04', 'champ-05']
  pools.team2.Support['Semi Prio'] = ['champ-06']
  return pools
}

describe('poolStorage', () => {
  it('saves and loads populated team1 and team2 pool boards', () => {
    const storage = createFakeStorage()
    const pools = createSamplePools()

    const saveResult = savePoolBoard(storage, pools)
    expect(saveResult).toEqual({ ok: true, value: undefined })
    expect(storage.store.has(POOL_STORAGE_KEY)).toBe(true)

    const loadResult = loadPoolBoard(storage)
    expect(loadResult).toEqual({ ok: true, value: pools })
  })

  it('returns null when no saved pools exist', () => {
    const storage = createFakeStorage()

    expect(loadPoolBoard(storage)).toEqual({ ok: true, value: null })
  })

  it('rejects corrupted JSON', () => {
    const storage = createFakeStorage({
      [POOL_STORAGE_KEY]: '{not valid json',
    })

    expect(loadPoolBoard(storage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })
  })

  it('rejects wrong version payloads', () => {
    const storage = createFakeStorage({
      [POOL_STORAGE_KEY]: JSON.stringify({
        version: 2,
        pools: createEmptyPools(),
      }),
    })

    expect(loadPoolBoard(storage)).toEqual({
      ok: false,
      error: { code: 'WrongVersion' },
    })
  })

  it('rejects wrong shape payloads and non-string champion ids', () => {
    const missingTeam = createFakeStorage({
      [POOL_STORAGE_KEY]: JSON.stringify({
        version: 1,
        pools: { team1: createEmptyPools().team1 },
      }),
    })
    expect(loadPoolBoard(missingTeam)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })

    const badIdPools = createEmptyPools()
    badIdPools.team1.Mid['High Prio'] = [123 as unknown as string]
    const nonStringId = createFakeStorage({
      [POOL_STORAGE_KEY]: JSON.stringify({
        version: 1,
        pools: badIdPools,
      }),
    })
    expect(loadPoolBoard(nonStringId)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })

    const blankIdPools = createEmptyPools()
    blankIdPools.team2.Bot['Semi Prio'] = ['   ']
    const blankId = createFakeStorage({
      [POOL_STORAGE_KEY]: JSON.stringify({
        version: 1,
        pools: blankIdPools,
      }),
    })
    expect(loadPoolBoard(blankId)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })
  })

  it('rejects missing known role or prio structures', () => {
    const poolsWithMissingRole = createEmptyPools()
    delete (poolsWithMissingRole.team1 as Record<string, unknown>).Support

    const missingRoleStorage = createFakeStorage({
      [POOL_STORAGE_KEY]: JSON.stringify({
        version: 1,
        pools: poolsWithMissingRole,
      }),
    })
    expect(loadPoolBoard(missingRoleStorage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })

    const poolsWithMissingPrio = createEmptyPools()
    delete (poolsWithMissingPrio.team2.Jungle as Record<string, unknown>)[
      'Fearless Prio'
    ]

    const missingPrioStorage = createFakeStorage({
      [POOL_STORAGE_KEY]: JSON.stringify({
        version: 1,
        pools: poolsWithMissingPrio,
      }),
    })
    expect(loadPoolBoard(missingPrioStorage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })
  })

  it('rejects duplicate champion ids within a single cell', () => {
    const pools = createEmptyPools()
    pools.team1.Jungle['High Prio'] = ['champ-01', 'champ-01']

    const storage = createFakeStorage({
      [POOL_STORAGE_KEY]: JSON.stringify({
        version: 1,
        pools,
      }),
    })

    expect(loadPoolBoard(storage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })
  })

  it('rejects the same champion appearing in two prio levels of the same team and role', () => {
    const pools = createEmptyPools()
    pools.team2.Mid['High Prio'] = ['champ-07']
    pools.team2.Mid['Fearless Prio'] = ['champ-07']

    const storage = createFakeStorage({
      [POOL_STORAGE_KEY]: JSON.stringify({
        version: 1,
        pools,
      }),
    })

    expect(loadPoolBoard(storage)).toEqual({
      ok: false,
      error: { code: 'CorruptedData' },
    })
  })

  it('ignores unknown extra fields when all known roles and prio levels are valid', () => {
    const pools = createSamplePools()
    const payload = {
      version: 1,
      extraEnvelopeField: 'ignored',
      pools: {
        extraTeam: { ignored: true },
        team1: {
          ...pools.team1,
          CoachNotes: ['ignored'],
          Top: {
            ...pools.team1.Top,
            LegacyPrio: ['champ-99'],
          },
        },
        team2: pools.team2,
      },
    }

    const storage = createFakeStorage({
      [POOL_STORAGE_KEY]: JSON.stringify(payload),
    })

    const result = loadPoolBoard(storage)
    expect(result).toEqual({ ok: true, value: pools })
    if (result.ok && result.value !== null) {
      expect(Object.keys(result.value)).toEqual(['team1', 'team2'])
      expect(Object.keys(result.value.team1)).toEqual([...POOL_ROLES])
      expect(Object.keys(result.value.team1.Top)).toEqual([...POOL_PRIO_LEVELS])
    }
  })

  it('clears saved pools', () => {
    const storage = createFakeStorage()
    savePoolBoard(storage, createSamplePools())

    const clearResult = clearPoolBoard(storage)
    expect(clearResult).toEqual({ ok: true, value: undefined })
    expect(loadPoolBoard(storage)).toEqual({ ok: true, value: null })
  })

  it('returns StorageFailed without throwing when storage methods throw or storage is missing', () => {
    const throwingStorage: PoolStorageLike = {
      getItem() {
        throw new Error('read blocked')
      },
      setItem() {
        throw new Error('quota exceeded')
      },
      removeItem() {
        throw new Error('remove blocked')
      },
    }

    expect(savePoolBoard(throwingStorage, createEmptyPools())).toEqual({
      ok: false,
      error: { code: 'StorageFailed' },
    })
    expect(loadPoolBoard(throwingStorage)).toEqual({
      ok: false,
      error: { code: 'StorageFailed' },
    })
    expect(clearPoolBoard(throwingStorage)).toEqual({
      ok: false,
      error: { code: 'StorageFailed' },
    })

    expect(savePoolBoard(undefined, createEmptyPools())).toEqual({
      ok: false,
      error: { code: 'StorageFailed' },
    })
    expect(loadPoolBoard(undefined)).toEqual({
      ok: false,
      error: { code: 'StorageFailed' },
    })
    expect(clearPoolBoard(undefined)).toEqual({
      ok: false,
      error: { code: 'StorageFailed' },
    })
  })
})
