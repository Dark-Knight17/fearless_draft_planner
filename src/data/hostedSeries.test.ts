import { describe, expect, it, vi } from 'vitest'
import {
  buildHostedCsvUrls,
  fetchHostedSeriesCsvFiles,
  formatHostedFetchError,
  isHostedSeriesEnabled,
  normalizeHostedDataBaseUrl,
} from './hostedSeries'

describe('hostedSeries pure helpers', () => {
  it('enables hosted loading only when base URL is non-empty after trimming', () => {
    expect(isHostedSeriesEnabled(undefined)).toBe(false)
    expect(isHostedSeriesEnabled('')).toBe(false)
    expect(isHostedSeriesEnabled('   \t\n  ')).toBe(false)

    expect(isHostedSeriesEnabled('https://data.example.test/meta')).toBe(true)
    expect(isHostedSeriesEnabled('  https://data.example.test/meta/  ')).toBe(
      true,
    )
    expect(isHostedSeriesEnabled('/hosted-meta')).toBe(true)
  })

  it('normalizes trailing slashes and builds series, games, and rosters URLs', () => {
    expect(normalizeHostedDataBaseUrl('https://data.example.test/meta///')).toBe(
      'https://data.example.test/meta',
    )
    expect(buildHostedCsvUrls('')).toBeNull()
    expect(buildHostedCsvUrls('   ')).toBeNull()

    expect(buildHostedCsvUrls('https://data.example.test/meta/')).toEqual([
      {
        table: 'series',
        fileName: 'series.csv',
        url: 'https://data.example.test/meta/series.csv',
      },
      {
        table: 'games',
        fileName: 'games.csv',
        url: 'https://data.example.test/meta/games.csv',
      },
      {
        table: 'rosters',
        fileName: 'rosters.csv',
        url: 'https://data.example.test/meta/rosters.csv',
      },
    ])

    expect(buildHostedCsvUrls('/')).toEqual([
      { table: 'series', fileName: 'series.csv', url: '/series.csv' },
      { table: 'games', fileName: 'games.csv', url: '/games.csv' },
      { table: 'rosters', fileName: 'rosters.csv', url: '/rosters.csv' },
    ])
  })
})

describe('fetchHostedSeriesCsvFiles', () => {
  it('fetches all three CSVs with cache no-store and returns SelectedCsvFile entries', async () => {
    const fetchMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input)
        expect(init?.cache).toBe('no-store')
        if (url.endsWith('/series.csv')) {
          return new Response('series_id,event,stage,scheduled_start,teams\n', {
            status: 200,
          })
        }
        if (url.endsWith('/games.csv')) {
          return new Response('title,series_id\n', { status: 200 })
        }
        if (url.endsWith('/rosters.csv')) {
          return new Response('title,series_id\n', { status: 200 })
        }
        return new Response('Not found', { status: 404 })
      },
    )

    const result = await fetchHostedSeriesCsvFiles(
      'https://data.example.test/hosted/',
      fetchMock as unknown as typeof fetch,
    )

    expect(fetchMock).toHaveBeenCalledTimes(4)
    expect(result).toEqual({
      ok: true,
      value: [
        {
          name: 'series.csv',
          text: 'series_id,event,stage,scheduled_start,teams\n',
        },
        { name: 'games.csv', text: 'title,series_id\n' },
        { name: 'rosters.csv', text: 'title,series_id\n' },
      ],
    })
  })

  it('includes optional draft_actions.csv when present and treats 404 as absent without error', async () => {
    const fetchWithDraft = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input)
        expect(init?.cache).toBe('no-store')
        if (url.endsWith('/draft_actions.csv')) {
          return new Response(
            'series_id,game_id,sequence,team_id,action,champion\n',
            { status: 200 },
          )
        }
        return new Response('header\n', { status: 200 })
      },
    )

    const resultWithDraft = await fetchHostedSeriesCsvFiles(
      'https://data.example.test/hosted/',
      fetchWithDraft as unknown as typeof fetch,
    )

    expect(resultWithDraft.ok).toBe(true)
    if (resultWithDraft.ok) {
      expect(resultWithDraft.value.map((f) => f.name)).toEqual([
        'series.csv',
        'games.csv',
        'rosters.csv',
        'draft_actions.csv',
      ])
    }
  })

  it('returns an HttpError without exposing the URL on non-200 responses', async () => {
    const baseUrl = 'https://secret-host.example.test/private-bucket'
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input)
      if (url.endsWith('/games.csv')) {
        return new Response('Missing', { status: 404 })
      }
      return new Response('ok', { status: 200 })
    })

    const result = await fetchHostedSeriesCsvFiles(
      baseUrl,
      fetchMock as unknown as typeof fetch,
    )

    expect(result).toEqual({
      ok: false,
      error: {
        code: 'HttpError',
        fileName: 'games.csv',
        status: 404,
      },
    })
    if (!result.ok) {
      const message = formatHostedFetchError(result.error)
      expect(message).toContain('404')
      expect(message).toContain('games.csv')
      expect(message).not.toContain('secret-host.example.test')
      expect(message).not.toContain('private-bucket')
    }
  })

  it('returns a NetworkError without exposing the URL when fetch rejects (network or CORS)', async () => {
    const baseUrl = 'https://secret-host.example.test/cors-blocked'
    const fetchMock = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })

    const result = await fetchHostedSeriesCsvFiles(
      baseUrl,
      fetchMock as unknown as typeof fetch,
    )

    expect(result).toEqual({
      ok: false,
      error: { code: 'NetworkError' },
    })
    if (!result.ok) {
      const message = formatHostedFetchError(result.error)
      expect(message).toMatch(/network or cross-origin/i)
      expect(message).not.toContain('secret-host.example.test')
      expect(message).not.toContain('cors-blocked')
    }
  })

  it('returns NotConfigured when base URL is blank', async () => {
    const fetchMock = vi.fn()
    const result = await fetchHostedSeriesCsvFiles(
      '   ',
      fetchMock as unknown as typeof fetch,
    )

    expect(fetchMock).not.toHaveBeenCalled()
    expect(result).toEqual({
      ok: false,
      error: { code: 'NotConfigured' },
    })
  })
})
