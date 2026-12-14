import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Champion } from '../data/championParser'
import { createChampionNameResolver } from '../data/championResolver'
import type { ImportedGame, ImportedSeries, ImportedTeam } from '../data/seriesImport'
import type { TeamTendenciesResult } from '../data/teamTendencies'
import {
  DEFAULT_VISIBLE_TENDENCY_ROWS,
  TeamTendenciesPanel,
  TeamTendencyCard,
} from './TeamTendenciesPanel'

const TEAM_1: ImportedTeam = { id: 'team-ch', name: 'Cinder Hawks' }
const TEAM_2: ImportedTeam = { id: 'team-gh', name: 'Glass Harbor' }

function makeInventedCatalog(count: number): Champion[] {
  const champions: Champion[] = []

  for (let index = 1; index <= count; index += 1) {
    const padded = String(index).padStart(2, '0')
    champions.push({
      id: `Hero${padded}`,
      name: `Hero ${padded}`,
      iconUrl: `https://example.test/img/Hero${padded}.png`,
      tags: ['Fighter'],
    })
  }

  return champions
}

function makeGame(
  gameNumber: number,
  winnerTeamId: string,
  team1Picks: readonly string[],
  team2Picks: readonly string[],
  patch?: string,
): ImportedGame {
  return {
    gameNumber,
    finished: true,
    winnerTeamId,
    picksByTeamId: {
      [TEAM_1.id]: team1Picks,
      [TEAM_2.id]: team2Picks,
    },
    ...(patch !== undefined ? { patch } : {}),
  }
}

function makeSeries(
  id: string,
  scheduledStart: string,
  games: readonly ImportedGame[],
): ImportedSeries {
  return {
    id,
    event: 'Lantern Cup',
    stage: 'Playoffs',
    scheduledStart,
    teamsLabel: `${TEAM_1.name} vs ${TEAM_2.name}`,
    teams: [TEAM_1, TEAM_2],
    games,
    validGameCount: games.length,
  }
}

describe('TeamTendenciesPanel', () => {
  const catalog = makeInventedCatalog(25)
  const championsById = new Map(catalog.map((champion) => [champion.id, champion]))
  const resolver = createChampionNameResolver(catalog)

  // TEAM_1 gets 14 distinct champions; Hero 01 is played 5 times (3-2 -> 60%), Hero 02..14 played 1-2 times (<5 -> no %)
  // Hero 05 is shared in both teams' available top 10.
  const earlierSeries1 = makeSeries('series-hist-1', '2026-03-12T17:00:00Z', [
    makeGame(
      1,
      TEAM_1.id,
      ['Hero 01', 'Hero 02', 'Hero 03', 'Hero 04', 'Hero 05'],
      ['Hero 05', 'Hero 15', 'Hero 16', 'Hero 17', 'Hero 18'],
      '14.9',
    ),
    makeGame(
      2,
      TEAM_1.id,
      ['Hero 01', 'Hero 06', 'Hero 07', 'Hero 08', 'Hero 09'],
      ['Hero 05', 'Hero 15', 'Hero 16', 'Hero 17', 'Hero 18'],
      '14.9',
    ),
    makeGame(
      3,
      TEAM_2.id,
      ['Hero 01', 'Hero 10', 'Hero 11', 'Hero 12', 'Hero 13'],
      ['Hero 05', 'Hero 15', 'Hero 16', 'Hero 17', 'Hero 18'],
      '14.9',
    ),
  ])

  const earlierSeries2 = makeSeries('series-hist-2', '2026-10-04T17:00:00Z', [
    makeGame(
      1,
      TEAM_1.id,
      ['Hero 01', 'Hero 02', 'Hero 05', 'Hero 14', 'Hero 19'],
      ['Hero 05', 'Hero 15', 'Hero 20', 'Hero 21', 'Hero 22'],
      '14.10',
    ),
    makeGame(
      2,
      TEAM_2.id,
      ['Hero 01', 'Hero 02', 'Hero 03', 'Hero 04', 'Hero 05'],
      ['Hero 05', 'Hero 15', 'Hero 20', 'Hero 21', 'Hero 22'],
      '14.10',
    ),
  ])

  const selectedSeries = makeSeries('series-selected', '2026-10-10T17:00:00Z', [
    makeGame(
      1,
      TEAM_1.id,
      ['Hero 01', 'Hero 23', 'Hero 24', 'Hero 25', 'Hero 19'],
      ['Hero 15', 'Hero 02', 'Hero 20', 'Hero 21', 'Hero 22'],
      '14.10',
    ),
    makeGame(
      2,
      TEAM_2.id,
      ['Hero 03', 'Hero 04', 'Hero 05', 'Hero 06', 'Hero 07'],
      ['Hero 08', 'Hero 09', 'Hero 10', 'Hero 11', 'Hero 12'],
      '14.10',
    ),
  ])

  const allSeries = [earlierSeries1, earlierSeries2, selectedSeries]

  it('shows availability heading, patch window chips, Record column, Low sample tag, In both pools tag, and labelled Last played dates', () => {
    const html = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={selectedSeries}
        allSeries={allSeries}
        championsById={championsById}
        resolver={resolver}
        initialSelectedGame={1}
      />,
    )

    expect(html).toContain('Team tendencies')
    expect(html).toContain('Availability for Game 1 of this series')
    expect(html).toContain(TEAM_1.name)
    expect(html).toContain(TEAM_2.name)
    expect(html).toContain('Based on 5 games, 12 Mar – 4 Oct 2026')
    expect(html).toContain('>Low sample<')

    // Patch window filter chips with aria-pressed (All selected by default)
    expect(html).toContain('>Same patch<')
    expect(html).toContain('>Last 3 patches<')
    expect(html).toContain('>All<')
    expect(html).toContain('aria-pressed="true"')

    // 3 columns: Champion, Games, Record (no Wins or separate Last played column)
    expect(html).toContain('>Champion<')
    expect(html).toContain('>Games<')
    expect(html).toContain('>Record<')
    expect(html).not.toContain('>Wins<')
    expect(html).not.toContain('>Last played<')

    // Record formatting: 5 games shows %, <5 games omits %
    expect(html).toContain('3–2 · 60%')
    expect(html).toContain('2–1')
    expect(html).not.toContain('2–1 ·')

    // Labelled Last played dates beneath champion names
    expect(html).toContain('Last played 4 Oct 2026')
    expect(html).toContain('Last played 12 Mar 2026')

    // Hero 05 appears in both teams' available top 10 -> tagged In both pools
    expect(html).toContain('>In both pools<')

    // Tables link to headings and sample lines
    const tableTags = html.match(/<table[^>]*>/g) ?? []
    expect(tableTags).toHaveLength(2)
    for (const tag of tableTags) {
      expect(tag).toContain('aria-labelledby="')
      expect(tag).toContain('aria-describedby="')
    }
  })

  it('places available rows first, counts top 10 on available only, and collapses locked champions into an expandable group with lock sources', () => {
    // At Game 2, TEAM_1 had Hero 01, Hero 02, Hero 19 locked by Game 1 -> 3 locked, 12 available (Hero 03..14)
    const collapsedHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={selectedSeries}
        allSeries={allSeries}
        championsById={championsById}
        resolver={resolver}
        initialSelectedGame={2}
      />,
    )

    expect(collapsedHtml).toContain('Availability for Game 2 of this series')
    // Collapsed Locked group toggle uses aria-expanded="false" and shows exact locked count
    expect(collapsedHtml).toContain('aria-expanded="false"')
    expect(collapsedHtml).toContain('Locked in this series (3)')
    // Locked rows are hidden while collapsed
    expect(collapsedHtml).not.toContain('data-lock-status="Locked"')
    // Top 10 counts available rows only: TEAM_1 has 12 available -> 10 shown + Show all button; TEAM_2 has 4 available
    const availableRows =
      collapsedHtml.match(/data-lock-status="Available"/g) ?? []
    expect(availableRows).toHaveLength(DEFAULT_VISIBLE_TENDENCY_ROWS + 4)
    expect(collapsedHtml).toContain('>Show all<')

    // Expanding the Locked group reveals lock sources for both own pick and opponent pick
    const expandedLockedHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={selectedSeries}
        allSeries={allSeries}
        championsById={championsById}
        resolver={resolver}
        initialSelectedGame={2}
        initialExpandedLockedTeamIds={[TEAM_1.id]}
      />,
    )

    expect(expandedLockedHtml).toContain('aria-expanded="true"')
    expect(expandedLockedHtml).toContain('data-lock-status="Locked"')
    expect(expandedLockedHtml).toContain('Locked · G1 · picked by Cinder Hawks')
    expect(expandedLockedHtml).toContain('Locked · G1 · picked by Glass Harbor')

    // Expanding available rows via Show all expands past 10 available rows
    const expandedAvailableHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={selectedSeries}
        allSeries={allSeries}
        championsById={championsById}
        resolver={resolver}
        initialSelectedGame={2}
        initialExpandedTeamIds={[TEAM_1.id]}
      />,
    )

    const allAvailableRows =
      expandedAvailableHtml.match(/data-lock-status="Available"/g) ?? []
    expect(allAvailableRows).toHaveLength(12 + 4)
    expect(expandedAvailableHtml).toContain(
      `>Show top ${DEFAULT_VISIBLE_TENDENCY_ROWS}<`,
    )
  })

  it('shows date window chips when the selected series has no patch data, shows Low sample at 19 games, and hides Low sample at 20 games', () => {
    const games19 = Array.from({ length: 19 }, (_, index) =>
      makeGame(index + 1, TEAM_1.id, ['Hero 01'], ['Hero 02']),
    )
    const history19 = makeSeries('series-19', '2026-08-01T12:00:00Z', games19)
    const unpatchedSelected = makeSeries('series-unpatched', '2026-10-10T12:00:00Z', [
      makeGame(1, TEAM_1.id, ['Hero 03'], ['Hero 04']),
    ])

    const html19 = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={unpatchedSelected}
        allSeries={[history19, unpatchedSelected]}
        championsById={championsById}
        resolver={resolver}
      />,
    )

    expect(html19).toContain('>Last 3 months<')
    expect(html19).toContain('>Last 6 months<')
    expect(html19).toContain('>All<')
    expect(html19).not.toContain('>Same patch<')
    expect(html19).toContain('Based on 19 games, 1 Aug 2026')
    expect(html19).toContain('>Low sample<')

    const games20 = Array.from({ length: 20 }, (_, index) =>
      makeGame(index + 1, TEAM_1.id, ['Hero 01'], ['Hero 02']),
    )
    const history20 = makeSeries('series-20', '2026-08-01T12:00:00Z', games20)

    const html20 = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={unpatchedSelected}
        allSeries={[history20, unpatchedSelected]}
        championsById={championsById}
        resolver={resolver}
      />,
    )

    expect(html20).toContain('Based on 20 games, 1 Aug 2026')
    expect(html20).not.toContain('>Low sample<')
  })

  it('shows the empty-state message when a team has no earlier games in the loaded data', () => {
    const emptyResult: TeamTendenciesResult = {
      teamId: TEAM_1.id,
      rows: [],
      gameCount: 0,
      teamWins: 0,
      dateRange: null,
    }

    const html = renderToStaticMarkup(
      <TeamTendencyCard
        team={TEAM_1}
        accent="team1"
        result={emptyResult}
        availableRows={[]}
        lockedRows={[]}
        lockInfoByKey={new Map()}
        sharedAvailableTopKeys={new Set()}
        championsById={championsById}
        expanded={false}
        lockedExpanded={false}
        onToggleExpand={vi.fn()}
        onToggleLocked={vi.fn()}
      />,
    )

    expect(html).toContain('No earlier games for this team in the loaded data.')
    expect(html).not.toContain('<table')
    expect(html).not.toContain('Low sample')
  })
})
