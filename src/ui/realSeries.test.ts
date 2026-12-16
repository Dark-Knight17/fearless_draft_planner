import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { ImportedSeries } from '../data/seriesImport'
import { RealSeriesDetail } from './RealSeriesDetail'
import { RealSeriesFileLoader } from './RealSeriesFileLoader'
import {
  filterImportedSeries,
  formatForkError,
  formatForkPointOptionLabel,
  formatLoadedFilesAnnouncement,
  formatLoadedFilesSummary,
  formatSeriesCountLine,
  formatSeriesSheetSubtitle,
  formatSeriesSheetTitle,
  getGameRowHeaderMeta,
  getSeriesRowKeys,
  getVisibleSeriesCount,
  isCompleteImportedSeries,
  listEvents,
  LOAD_AHEAD_VIEWPORT_MULTIPLIER,
  SERIES_PAGE_SIZE,
  shouldLoadMoreSeries,
} from './realSeries'

function makeSeries(overrides: Partial<ImportedSeries> = {}): ImportedSeries {
  return {
    id: 'series-1',
    event: 'Aurora Cup',
    stage: 'Semifinals',
    scheduledStart: '2026-06-12T18:00:00Z',
    teamsLabel: 'Emerald Wolves vs Amber Hawks',
    teams: [
      { id: 'team-ew', name: 'Emerald Wolves' },
      { id: 'team-ah', name: 'Amber Hawks' },
    ],
    games: [
      {
        gameNumber: 1,
        finished: true,
        winnerTeamId: 'team-ew',
        picksByTeamId: {
          'team-ew': ['c-1', 'c-2', 'c-3', 'c-4', 'c-5'],
          'team-ah': ['c-6', 'c-7', 'c-8', 'c-9', 'c-10'],
        },
      },
      {
        gameNumber: 2,
        finished: true,
        winnerTeamId: 'team-ah',
        picksByTeamId: {
          'team-ew': ['c-11', 'c-12', 'c-13', 'c-14', 'c-15'],
          'team-ah': ['c-16', 'c-17', 'c-18', 'c-19', 'c-20'],
        },
      },
    ],
    validGameCount: 2,
    ...overrides,
  }
}

describe('listEvents', () => {
  it('returns distinct non-empty event names sorted alphabetically', () => {
    const seriesList: ImportedSeries[] = [
      makeSeries({ id: 's-1', event: 'Zenith League' }),
      makeSeries({ id: 's-2', event: 'Aurora Cup' }),
      makeSeries({ id: 's-3', event: 'Zenith League' }),
      makeSeries({ id: 's-4', event: '' }),
      makeSeries({ id: 's-5', event: 'Beacon Invitational' }),
    ]

    expect(listEvents(seriesList)).toEqual([
      'Aurora Cup',
      'Beacon Invitational',
      'Zenith League',
    ])
  })
})

describe('filterImportedSeries', () => {
  const completeSeries = makeSeries({
    id: 's-complete',
    event: 'Aurora Cup',
    teamsLabel: "St. O'Neil Owls vs Dr. Vale Vipers",
    teams: [
      { id: 't-1', name: "St. O'Neil Owls" },
      { id: 't-2', name: 'Dr. Vale Vipers' },
    ],
  })

  const partialSeries = makeSeries({
    id: 's-partial',
    event: 'Aurora Cup',
    teamsLabel: 'Solar Lynx vs Tidal Bears',
    teams: [
      { id: 't-3', name: 'Solar Lynx' },
      { id: 't-4', name: 'Tidal Bears' },
    ],
    validGameCount: 1,
  })

  const missingGamesSeries = makeSeries({
    id: 's-missing',
    event: '',
    scheduledStart: '',
    teamsLabel: 'Quartz Stags vs Cobalt Foxes',
    teams: null,
    games: [],
    validGameCount: 0,
  })

  const otherEventSeries = makeSeries({
    id: 's-other-event',
    event: 'Zenith League',
    teamsLabel: 'Solar Lynx vs Frost Herons',
    teams: [
      { id: 't-3', name: 'Solar Lynx' },
      { id: 't-5', name: 'Frost Herons' },
    ],
  })

  const allSeries = [
    completeSeries,
    partialSeries,
    missingGamesSeries,
    otherEventSeries,
  ]

  it('keeps all series including incomplete and missing-data entries when no filters are active', () => {
    const filtered = filterImportedSeries(allSeries, {
      event: null,
      query: '',
      completeOnly: false,
    })

    expect(filtered.map((entry) => entry.id)).toEqual([
      's-complete',
      's-partial',
      's-missing',
      's-other-event',
    ])
  })

  it('filters by exact event name when an event is selected', () => {
    const filtered = filterImportedSeries(allSeries, {
      event: 'Aurora Cup',
      query: '',
      completeOnly: false,
    })

    expect(filtered.map((entry) => entry.id)).toEqual([
      's-complete',
      's-partial',
    ])
  })

  it('matches team names using shared champion-name normalisation across apostrophes, periods, spaces, and missing teams', () => {
    expect(
      filterImportedSeries(allSeries, {
        event: null,
        query: 'stoneil',
        completeOnly: false,
      }).map((entry) => entry.id),
    ).toEqual(['s-complete'])

    expect(
      filterImportedSeries(allSeries, {
        event: null,
        query: 'drvale',
        completeOnly: false,
      }).map((entry) => entry.id),
    ).toEqual(['s-complete'])

    expect(
      filterImportedSeries(allSeries, {
        event: null,
        query: 'cobaltfoxes',
        completeOnly: false,
      }).map((entry) => entry.id),
    ).toEqual(['s-missing'])
  })

  it('keeps only series whose games are all valid when completeOnly is enabled', () => {
    expect(isCompleteImportedSeries(completeSeries)).toBe(true)
    expect(isCompleteImportedSeries(partialSeries)).toBe(false)
    expect(isCompleteImportedSeries(missingGamesSeries)).toBe(false)

    const filtered = filterImportedSeries(allSeries, {
      event: null,
      query: '',
      completeOnly: true,
    })

    expect(filtered.map((entry) => entry.id)).toEqual([
      's-complete',
      's-other-event',
    ])
  })
})

describe('formatForkError', () => {
  it('lists up to 5 unknown champion names without a remainder suffix', () => {
    expect(
      formatForkError({
        code: 'UnknownChampions',
        names: ['Ashpaw', 'Brineblade', 'Cinderwing', 'Dr. Quill', 'Emberhorn'],
      }),
    ).toBe(
      'Could not match champion names: Ashpaw, Brineblade, Cinderwing, Dr. Quill, Emberhorn.',
    )
  })

  it('lists at most 5 unknown champion names followed by "and N more"', () => {
    expect(
      formatForkError({
        code: 'UnknownChampions',
        names: [
          'Ashpaw',
          'Brineblade',
          'Cinderwing',
          'Dr. Quill',
          'Emberhorn',
          'Frostveil',
          'Gloomfang',
        ],
      }),
    ).toBe(
      'Could not match champion names: Ashpaw, Brineblade, Cinderwing, Dr. Quill, Emberhorn and 2 more.',
    )
  })

  it('formats InvalidForkPoint, SeriesAlreadyOver, and EngineRejected as single readable sentences', () => {
    expect(formatForkError({ code: 'InvalidForkPoint' })).toBe(
      'The selected game cannot be used as a fork point because earlier game data is incomplete.',
    )

    expect(formatForkError({ code: 'SeriesAlreadyOver' })).toBe(
      'The series has already ended after the selected game, so there is no next game to draft.',
    )

    expect(
      formatForkError({
        code: 'EngineRejected',
        engineError: { code: 'ChampionLocked', championId: 'champ-01' },
      }),
    ).toBe(
      'Cannot fork series because champ-01 was picked in more than one game.',
    )

    expect(
      formatForkError({
        code: 'EngineRejected',
        engineError: { code: 'DuplicateInGame', championId: 'champ-04' },
      }),
    ).toBe(
      'Cannot fork series because champ-04 appears more than once in the same game.',
    )
  })
})

describe('formatSeriesSheetTitle', () => {
  it('joins the two team names when teams are available', () => {
    expect(formatSeriesSheetTitle(makeSeries())).toBe(
      'Emerald Wolves vs Amber Hawks',
    )
  })

  it('falls back to teamsLabel when teams are missing, and Teams unavailable when empty', () => {
    expect(
      formatSeriesSheetTitle(
        makeSeries({ teams: null, teamsLabel: '  Quartz Stags vs Cobalt Foxes  ' }),
      ),
    ).toBe('Quartz Stags vs Cobalt Foxes')

    expect(
      formatSeriesSheetTitle(makeSeries({ teams: null, teamsLabel: '   ' })),
    ).toBe('Teams unavailable')
  })
})

describe('formatSeriesSheetSubtitle', () => {
  it('joins event and stage with a middle dot', () => {
    expect(formatSeriesSheetSubtitle(makeSeries())).toBe(
      'Aurora Cup · Semifinals',
    )
  })

  it('uses fallback labels when event or stage is blank', () => {
    expect(
      formatSeriesSheetSubtitle(makeSeries({ event: '  ', stage: '' })),
    ).toBe('Unknown event · Stage unavailable')
  })
})

describe('formatLoadedFilesSummary and formatLoadedFilesAnnouncement', () => {
  it('counts 4 CSV files with series count when draft actions are loaded, and 3 CSV files with bans not loaded otherwise', () => {
    expect(formatLoadedFilesSummary(745, true)).toBe(
      '4 CSV files loaded · 745 series',
    )
    expect(formatLoadedFilesAnnouncement(745, true)).toBe(
      '4 CSV files loaded. 745 series.',
    )
    expect(formatLoadedFilesSummary(0, true)).toBe(
      '4 CSV files loaded · 0 series',
    )
    expect(formatLoadedFilesSummary(745, false)).toBe(
      '3 CSV files loaded · bans not loaded',
    )
    expect(formatLoadedFilesAnnouncement(745, false)).toBe(
      '3 CSV files loaded. Bans not loaded.',
    )
    expect(formatLoadedFilesSummary(4)).toBe(
      '3 CSV files loaded · bans not loaded',
    )

    const allRequired = new Set(['series', 'games', 'rosters'] as const)
    const withBansHtml = renderToStaticMarkup(
      createElement(RealSeriesFileLoader, {
        foundTables: allRequired,
        hasDraftActions: true,
        fileCount: 4,
        seriesCount: 745,
        isLoading: false,
        errorMessage: null,
        onAddFiles: vi.fn(async () => undefined),
        onClear: vi.fn(),
      }),
    )
    expect(withBansHtml).toContain('4 CSV files loaded · 745 series')
    expect(withBansHtml).toContain('4 CSV files loaded. 745 series.')

    const withoutBansHtml = renderToStaticMarkup(
      createElement(RealSeriesFileLoader, {
        foundTables: allRequired,
        hasDraftActions: false,
        fileCount: 3,
        seriesCount: 745,
        isLoading: false,
        errorMessage: null,
        onAddFiles: vi.fn(async () => undefined),
        onClear: vi.fn(),
      }),
    )
    expect(withoutBansHtml).toContain('3 CSV files loaded · bans not loaded')
    expect(withoutBansHtml).toContain('3 CSV files loaded. Bans not loaded.')
  })
})

describe('getGameRowHeaderMeta', () => {
  it('returns team1 and team2 winner metadata with long invented team names', () => {
    const series = makeSeries({
      teams: [
        { id: 't-north', name: 'Northbridge Collegiate Academy' },
        { id: 't-west', name: 'Westbrook Institute Esports' },
      ],
      games: [
        {
          gameNumber: 1,
          finished: true,
          winnerTeamId: 't-north',
          picksByTeamId: {},
        },
        {
          gameNumber: 2,
          finished: true,
          winnerTeamId: 't-west',
          picksByTeamId: {},
        },
      ],
    })

    expect(getGameRowHeaderMeta(series, series.games[0]!)).toEqual({
      kind: 'team1',
      gamePrefix: 'Game 1 ·',
      winnerName: 'Northbridge Collegiate Academy',
      suffix: 'won',
    })
    expect(getGameRowHeaderMeta(series, series.games[1]!)).toEqual({
      kind: 'team2',
      gamePrefix: 'Game 2 ·',
      winnerName: 'Westbrook Institute Esports',
      suffix: 'won',
    })
  })

  it('returns warning metadata for unfinished games and missing winners', () => {
    const series = makeSeries()

    expect(
      getGameRowHeaderMeta(series, {
        gameNumber: 3,
        finished: false,
        winnerTeamId: null,
        picksByTeamId: {},
      }),
    ).toEqual({
      kind: 'warning',
      gamePrefix: 'Game 3 ·',
      statusText: 'Unfinished',
    })

    expect(
      getGameRowHeaderMeta(series, {
        gameNumber: 4,
        finished: true,
        winnerTeamId: null,
        picksByTeamId: {},
      }),
    ).toEqual({
      kind: 'warning',
      gamePrefix: 'Game 4 ·',
      statusText: 'Winner missing',
    })
  })
})

describe('getVisibleSeriesCount', () => {
  it('pages in batches of 50 and caps at the filtered total', () => {
    expect(SERIES_PAGE_SIZE).toBe(50)
    expect(getVisibleSeriesCount(745, 1)).toBe(50)
    expect(getVisibleSeriesCount(745, 3)).toBe(150)
    expect(getVisibleSeriesCount(120, 3)).toBe(120)
    expect(getVisibleSeriesCount(35, 1)).toBe(35)
  })

  it('handles zero total and clamps non-positive batch counts to at least one batch', () => {
    expect(getVisibleSeriesCount(0, 1)).toBe(0)
    expect(getVisibleSeriesCount(0, 4)).toBe(0)
    expect(getVisibleSeriesCount(120, 0)).toBe(50)
    expect(getVisibleSeriesCount(120, -2)).toBe(50)
    expect(getVisibleSeriesCount(120, 2.9)).toBe(100)
  })
})

describe('formatSeriesCountLine', () => {
  it('formats partial and complete series counts', () => {
    expect(formatSeriesCountLine(50, 745)).toBe('Showing 50 of 745 series')
    expect(formatSeriesCountLine(150, 745)).toBe('Showing 150 of 745 series')
    expect(formatSeriesCountLine(745, 745)).toBe('All 745 series shown')
    expect(formatSeriesCountLine(12, 12)).toBe('All 12 series shown')
  })
})

describe('getSeriesRowKeys', () => {
  it('uses bare series.id for unique non-empty IDs', () => {
    const rows = [
      makeSeries({ id: 'series-101' }),
      makeSeries({ id: 'series-102' }),
      makeSeries({ id: 'series-103' }),
    ]

    expect(getSeriesRowKeys(rows)).toEqual([
      'series-101',
      'series-102',
      'series-103',
    ])
  })

  it('falls back safely when IDs are blank or duplicated without changing the first occurrence', () => {
    const rows = [
      makeSeries({ id: 'series-101' }),
      makeSeries({ id: '  ' }),
      makeSeries({ id: 'series-101' }),
      makeSeries({ id: 'series-101' }),
      makeSeries({ id: '' }),
    ]

    expect(getSeriesRowKeys(rows)).toEqual([
      'series-101',
      'missing-id-1',
      'series-101-dup-1',
      'series-101-dup-2',
      'missing-id-4',
    ])
  })
})

describe('shouldLoadMoreSeries', () => {
  it('loads when more filtered rows remain and the sentinel is within two viewport heights', () => {
    expect(LOAD_AHEAD_VIEWPORT_MULTIPLIER).toBe(2)

    expect(
      shouldLoadMoreSeries({
        renderedCount: 50,
        filteredCount: 350,
        sentinelDistance: 1600,
        viewportHeight: 800,
      }),
    ).toBe(true)

    expect(
      shouldLoadMoreSeries({
        renderedCount: 50,
        filteredCount: 350,
        sentinelDistance: 1601,
        viewportHeight: 800,
      }),
    ).toBe(false)

    expect(
      shouldLoadMoreSeries({
        renderedCount: 100,
        filteredCount: 350,
        sentinelDistance: -200,
        viewportHeight: 1020,
      }),
    ).toBe(true)

    expect(
      shouldLoadMoreSeries({
        renderedCount: 100,
        filteredCount: 350,
        sentinelDistance: 2040,
        viewportHeight: 1020,
      }),
    ).toBe(true)

    expect(
      shouldLoadMoreSeries({
        renderedCount: 100,
        filteredCount: 350,
        sentinelDistance: 2041,
        viewportHeight: 1020,
      }),
    ).toBe(false)
  })

  it('returns false when all rows are already rendered, filtered list is empty, or inputs are non-finite', () => {
    expect(
      shouldLoadMoreSeries({
        renderedCount: 350,
        filteredCount: 350,
        sentinelDistance: 0,
        viewportHeight: 800,
      }),
    ).toBe(false)

    expect(
      shouldLoadMoreSeries({
        renderedCount: 0,
        filteredCount: 0,
        sentinelDistance: 0,
        viewportHeight: 800,
      }),
    ).toBe(false)

    expect(
      shouldLoadMoreSeries({
        renderedCount: 50,
        filteredCount: 350,
        sentinelDistance: Number.NaN,
        viewportHeight: 800,
      }),
    ).toBe(false)

    expect(
      shouldLoadMoreSeries({
        renderedCount: 50,
        filteredCount: 350,
        sentinelDistance: 50,
        viewportHeight: 0,
      }),
    ).toBe(false)

    expect(
      shouldLoadMoreSeries({
        renderedCount: 50,
        filteredCount: 350,
        sentinelDistance: 0,
        viewportHeight: 0,
      }),
    ).toBe(true)
  })
})

describe('formatForkPointOptionLabel and RealSeriesDetail Fork point select', () => {
  it('formats Fork point options as "After game N" and renders them in RealSeriesDetail without repeating "Fork"', () => {
    expect(formatForkPointOptionLabel(1)).toBe('After game 1')
    expect(formatForkPointOptionLabel(2)).toBe('After game 2')
    expect(formatForkPointOptionLabel(4)).toBe('After game 4')

    const bo3Series = makeSeries({
      games: [
        {
          gameNumber: 1,
          finished: true,
          winnerTeamId: 'team-ew',
          picksByTeamId: {
            'team-ew': ['Aatrox', 'Lee Sin', 'Ahri', 'Jinx', 'Thresh'],
            'team-ah': ['Gnar', 'Vi', 'Orianna', 'Ezreal', 'Rakan'],
          },
        },
        {
          gameNumber: 2,
          finished: true,
          winnerTeamId: 'team-ah',
          picksByTeamId: {
            'team-ew': ['Renekton', 'Viego', 'Syndra', 'Varus', 'Nautilus'],
            'team-ah': ['Ornn', 'Sejuani', 'Viktor', 'Caitlyn', 'Braum'],
          },
        },
        {
          gameNumber: 3,
          finished: true,
          winnerTeamId: 'team-ew',
          picksByTeamId: {
            'team-ew': ['Rumble', 'Nocturne', 'Sylas', 'Xayah', 'Alistar'],
            'team-ah': ['Jax', 'Xin Zhao', 'Azir', 'Aphelios', 'Leona'],
          },
        },
      ],
      validGameCount: 3,
    })

    const html = renderToStaticMarkup(
      createElement(RealSeriesDetail, {
        series: bo3Series,
        allSeries: [bo3Series],
        catalogState: { status: 'loading' },
        championsById: new Map(),
        resolver: null,
        hasActiveSeries: false,
        onForkSeries: vi.fn(() => ({ ok: true as const })),
      }),
    )

    expect(html).toContain('Fork point')
    expect(html).toContain('>After game 1</option>')
    expect(html).toContain('>After game 2</option>')
    expect(html).not.toContain('Fork after game')
  })
})



