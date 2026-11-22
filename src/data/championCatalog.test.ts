import { describe, expect, it } from 'vitest'
import type { FetchFn, StorageLike } from './championCatalog'
import { loadChampionCatalog } from './championCatalog'

const CACHE_KEY = 'fearless-draft-planner:champion-catalog'

const makeChampionPayload = (version = '99.1.1') => ({
  type: 'champion',
  format: 'standAloneComplex',
  version,
  data: {
    Thornbark: {
      version,
      id: 'Thornbark',
      key: '901',
      name: 'Thornbark',
      tags: ['Tank', 'Support'],
    },
    StoneSimian: {
      version,
      id: 'StoneSimian',
      key: '902',
      name: 'Bramble',
      tags: ['Fighter', 'Assassin'],
    },
    Ashpaw: {
      version,
      id: 'Ashpaw',
      key: '903',
      name: 'Ashpaw',
      tags: ['Marksman'],
    },
    Coraline: {
      version,
      id: 'Coraline',
      key: '904',
      name: 'Coraline',
      tags: ['Mage', 'Support'],
    },
  },
})

const makeMemoryStorage = (
  initialEntries: Record<string, string> = {},
): StorageLike & { entries: Map<string, string> } => {
  const entries = new Map<string, string>(Object.entries(initialEntries))

  return {
    entries,
    getItem(key: string) {
      return entries.get(key) ?? null
    },
    setItem(key: string, value: string) {
      entries.set(key, value)
    },
  }
}

const jsonResponse = (payload: unknown, ok = true) => ({
  ok,
  async json() {
    return payload
  },
})

describe('loadChampionCatalog', () => {
  it('fetches the latest version and champion list, sorts by name, and caches under one key', async () => {
    const requestedUrls: string[] = []
    const storage = makeMemoryStorage()
    const fetchFn: FetchFn = async (url) => {
      requestedUrls.push(url)
      if (url === 'https://ddragon.leagueoflegends.com/api/versions.json') {
        return jsonResponse(['99.1.1', '99.1.0'])
      }
      if (
        url ===
        'https://ddragon.leagueoflegends.com/cdn/99.1.1/data/en_US/champion.json'
      ) {
        return jsonResponse(makeChampionPayload('99.1.1'))
      }
      throw new Error(`Unexpected URL: ${url}`)
    }

    const result = await loadChampionCatalog(fetchFn, storage)

    expect(requestedUrls).toEqual([
      'https://ddragon.leagueoflegends.com/api/versions.json',
      'https://ddragon.leagueoflegends.com/cdn/99.1.1/data/en_US/champion.json',
    ])
    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error('Expected catalog load to succeed')
    expect(result.value.map((champion) => champion.name)).toEqual([
      'Ashpaw',
      'Bramble',
      'Coraline',
      'Thornbark',
    ])
    expect([...storage.entries.keys()]).toEqual([CACHE_KEY])
    expect(JSON.parse(storage.entries.get(CACHE_KEY) ?? '')).toEqual({
      version: '99.1.1',
      champions: result.value,
    })
  })

  it('reuses cached champions without downloading champion.json when the version matches', async () => {
    const storage = makeMemoryStorage()
    const initialFetch: FetchFn = async (url) => {
      if (url.endsWith('/versions.json')) {
        return jsonResponse(['99.1.1'])
      }
      return jsonResponse(makeChampionPayload('99.1.1'))
    }
    const seeded = await loadChampionCatalog(initialFetch, storage)
    if (!seeded.ok) throw new Error('Expected initial seed to succeed')

    const secondUrls: string[] = []
    const cachedFetch: FetchFn = async (url) => {
      secondUrls.push(url)
      if (url.endsWith('/versions.json')) {
        return jsonResponse(['99.1.1', '99.1.0'])
      }
      throw new Error('champion.json should not be fetched on matching version')
    }

    const secondResult = await loadChampionCatalog(cachedFetch, storage)

    expect(secondUrls).toEqual([
      'https://ddragon.leagueoflegends.com/api/versions.json',
    ])
    expect(secondResult).toEqual({ ok: true, value: seeded.value })
  })

  it('fetches updated champions and refreshes the cache when versions.json reports a newer patch', async () => {
    const storage = makeMemoryStorage()
    await loadChampionCatalog(
      async (url) =>
        url.endsWith('/versions.json')
          ? jsonResponse(['99.1.1'])
          : jsonResponse(makeChampionPayload('99.1.1')),
      storage,
    )

    const requestedUrls: string[] = []
    const refreshResult = await loadChampionCatalog(async (url) => {
      requestedUrls.push(url)
      if (url.endsWith('/versions.json')) {
        return jsonResponse(['99.2.1', '99.1.1'])
      }
      return jsonResponse(makeChampionPayload('99.2.1'))
    }, storage)

    expect(requestedUrls).toEqual([
      'https://ddragon.leagueoflegends.com/api/versions.json',
      'https://ddragon.leagueoflegends.com/cdn/99.2.1/data/en_US/champion.json',
    ])
    expect(refreshResult.ok).toBe(true)
    if (!refreshResult.ok) throw new Error('Expected patch refresh to succeed')
    expect(refreshResult.value[0]?.iconUrl).toBe(
      'https://ddragon.leagueoflegends.com/cdn/99.2.1/img/champion/Ashpaw.png',
    )
    expect(JSON.parse(storage.entries.get(CACHE_KEY) ?? '')).toEqual({
      version: '99.2.1',
      champions: refreshResult.value,
    })
  })

  it('falls back to cached champions when versions.json or champion.json fails over the network', async () => {
    const storage = makeMemoryStorage()
    const seeded = await loadChampionCatalog(
      async (url) =>
        url.endsWith('/versions.json')
          ? jsonResponse(['99.1.1'])
          : jsonResponse(makeChampionPayload('99.1.1')),
      storage,
    )
    if (!seeded.ok) throw new Error('Expected initial seed to succeed')

    const onRejectedVersions = await loadChampionCatalog(async () => {
      throw new Error('offline')
    }, storage)
    const onBadStatusVersions = await loadChampionCatalog(
      async () => jsonResponse(null, false),
      storage,
    )
    const onFailedChampionFetch = await loadChampionCatalog(
      async (url) =>
        url.endsWith('/versions.json')
          ? jsonResponse(['99.2.1'])
          : jsonResponse(null, false),
      storage,
    )

    expect(onRejectedVersions).toEqual({ ok: true, value: seeded.value })
    expect(onBadStatusVersions).toEqual({ ok: true, value: seeded.value })
    expect(onFailedChampionFetch).toEqual({ ok: true, value: seeded.value })
  })

  it('treats a cached catalog saved without tags as stale when online and refetches even if the version matches', async () => {
    const legacyCacheJson = JSON.stringify({
      version: '99.1.1',
      champions: [
        {
          id: 'Ashpaw',
          name: 'Ashpaw',
          iconUrl:
            'https://ddragon.leagueoflegends.com/cdn/99.1.1/img/champion/Ashpaw.png',
        },
      ],
    })
    const storage = makeMemoryStorage({ [CACHE_KEY]: legacyCacheJson })
    const requestedUrls: string[] = []

    const result = await loadChampionCatalog(async (url) => {
      requestedUrls.push(url)
      if (url.endsWith('/versions.json')) {
        return jsonResponse(['99.1.1'])
      }
      return jsonResponse(makeChampionPayload('99.1.1'))
    }, storage)

    expect(requestedUrls).toEqual([
      'https://ddragon.leagueoflegends.com/api/versions.json',
      'https://ddragon.leagueoflegends.com/cdn/99.1.1/data/en_US/champion.json',
    ])
    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error('Expected stale cache refresh to succeed')
    expect(result.value[0]?.tags).toEqual(['Marksman'])
    expect(JSON.parse(storage.entries.get(CACHE_KEY) ?? '')).toEqual({
      version: '99.1.1',
      champions: result.value,
    })
  })

  it('uses a cached catalog saved without tags with empty tags when offline', async () => {
    const legacyCacheJson = JSON.stringify({
      version: '99.1.1',
      champions: [
        {
          id: 'Ashpaw',
          name: 'Ashpaw',
          iconUrl:
            'https://ddragon.leagueoflegends.com/cdn/99.1.1/img/champion/Ashpaw.png',
        },
        {
          id: 'Thornbark',
          name: 'Thornbark',
          iconUrl:
            'https://ddragon.leagueoflegends.com/cdn/99.1.1/img/champion/Thornbark.png',
        },
      ],
    })
    const storage = makeMemoryStorage({ [CACHE_KEY]: legacyCacheJson })

    const onVersionsFailure = await loadChampionCatalog(async () => {
      throw new Error('offline')
    }, storage)

    const onChampionJsonFailure = await loadChampionCatalog(
      async (url) =>
        url.endsWith('/versions.json')
          ? jsonResponse(['99.1.1'])
          : jsonResponse(null, false),
      storage,
    )

    const expectedFallback = {
      ok: true,
      value: [
        {
          id: 'Ashpaw',
          name: 'Ashpaw',
          iconUrl:
            'https://ddragon.leagueoflegends.com/cdn/99.1.1/img/champion/Ashpaw.png',
          tags: [],
        },
        {
          id: 'Thornbark',
          name: 'Thornbark',
          iconUrl:
            'https://ddragon.leagueoflegends.com/cdn/99.1.1/img/champion/Thornbark.png',
          tags: [],
        },
      ],
    }

    expect(onVersionsFailure).toEqual(expectedFallback)
    expect(onChampionJsonFailure).toEqual(expectedFallback)
    expect(storage.entries.get(CACHE_KEY)).toBe(legacyCacheJson)
  })

  it('returns NetworkFailed when the network fails and no valid cache exists', async () => {
    const emptyStorage = makeMemoryStorage()

    const rejectedResult = await loadChampionCatalog(async () => {
      throw new Error('network down')
    }, emptyStorage)
    const nonOkResult = await loadChampionCatalog(
      async () => jsonResponse(null, false),
      emptyStorage,
    )

    expect(rejectedResult).toEqual({
      ok: false,
      error: { code: 'NetworkFailed' },
    })
    expect(nonOkResult).toEqual({
      ok: false,
      error: { code: 'NetworkFailed' },
    })
  })

  it('returns InvalidResponse for malformed versions.json or champion.json payloads', async () => {
    const storage = makeMemoryStorage()
    const invalidError = { ok: false, error: { code: 'InvalidResponse' } }

    expect(
      await loadChampionCatalog(async () => jsonResponse([]), storage),
    ).toEqual(invalidError)

    expect(
      await loadChampionCatalog(async () => jsonResponse([42]), storage),
    ).toEqual(invalidError)

    expect(
      await loadChampionCatalog(
        async () => ({
          ok: true,
          async json() {
            throw new SyntaxError('Unexpected token')
          },
        }),
        storage,
      ),
    ).toEqual(invalidError)

    expect(
      await loadChampionCatalog(
        async (url) =>
          url.endsWith('/versions.json')
            ? jsonResponse(['99.1.1'])
            : jsonResponse({ data: {} }),
        storage,
      ),
    ).toEqual(invalidError)
  })

  it('recovers cleanly from corrupted cache entries, storage errors, and missing default localStorage methods', async () => {
    const corruptedStorage = makeMemoryStorage({
      [CACHE_KEY]: '{not-valid-json',
    })

    const offlineWithCorruptedCache = await loadChampionCatalog(async () => {
      throw new Error('offline')
    }, corruptedStorage)
    expect(offlineWithCorruptedCache).toEqual({
      ok: false,
      error: { code: 'NetworkFailed' },
    })

    const malformedTagsStorage = makeMemoryStorage({
      [CACHE_KEY]: JSON.stringify({
        version: '99.1.1',
        champions: [
          {
            id: 'Ashpaw',
            name: 'Ashpaw',
            iconUrl: 'https://example.test/Ashpaw.png',
            tags: [123],
          },
        ],
      }),
    })
    const offlineWithMalformedTags = await loadChampionCatalog(async () => {
      throw new Error('offline')
    }, malformedTagsStorage)
    expect(offlineWithMalformedTags).toEqual({
      ok: false,
      error: { code: 'NetworkFailed' },
    })

    const wrongShapeStorage = makeMemoryStorage({
      [CACHE_KEY]: JSON.stringify({ version: '99.1.1', champions: [] }),
    })
    const onlineRecovery = await loadChampionCatalog(
      async (url) =>
        url.endsWith('/versions.json')
          ? jsonResponse(['99.1.1'])
          : jsonResponse(makeChampionPayload('99.1.1')),
      wrongShapeStorage,
    )
    expect(onlineRecovery.ok).toBe(true)

    const throwingStorage: StorageLike = {
      getItem() {
        throw new Error('storage read blocked')
      },
      setItem() {
        throw new Error('quota exceeded')
      },
    }
    const withThrowingStorage = await loadChampionCatalog(
      async (url) =>
        url.endsWith('/versions.json')
          ? jsonResponse(['99.1.1'])
          : jsonResponse(makeChampionPayload('99.1.1')),
      throwingStorage,
    )
    expect(withThrowingStorage.ok).toBe(true)

    const withoutExplicitStorage = await loadChampionCatalog(async (url) =>
      url.endsWith('/versions.json')
        ? jsonResponse(['99.1.1'])
        : jsonResponse(makeChampionPayload('99.1.1')),
    )
    expect(withoutExplicitStorage.ok).toBe(true)
  })
})
