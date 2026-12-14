import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Champion } from '../data/championParser'
import { createChampionNameResolver } from '../data/championResolver'
import type { ImportedGame, ImportedSeries, ImportedTeam } from '../data/seriesImport'
import {
  DEFAULT_VISIBLE_TENDENCY_ROWS,
  TeamTendenciesPanel,
  TeamTendencyCard,
} from './TeamTendenciesPanel'
import type { TeamTendenciesResult } from '../data/teamTendencies'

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
): ImportedGame {
  return {
    gameNumber,
    finished: true,
    winnerTeamId,
    picksByTeamId: {
      [TEAM_1.id]: team1Picks,
      [TEAM_2.id]: team2Picks,
    },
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
  const catalog = makeInventedCatalog(20)
  const championsById = new Map(catalog.map((champion) => [champion.id, champion]))
  const resolver = createChampionNameResolver(catalog)

  // Earlier series giving TEAM_1 12 distinct champions and TEAM_2 2 champions
  const earlierSeries1 = makeSeries('series-hist-1', '2026-03-12T17:00:00Z', [
    makeGame(
      1,
      TEAM_1.id,
      ['Hero 01', 'Hero 02', 'Hero 03', 'Hero 04', 'Hero 05'],
      ['Hero 13', 'Hero 14'],
    ),
    makeGame(
      2,
      TEAM_1.id,
      ['Hero 01', 'Hero 06', 'Hero 07', 'Hero 08', 'Hero 09'],
      ['Hero 13', 'Hero 14'],
    ),
  ])

  const earlierSeries2 = makeSeries('series-hist-2', '2026-10-04T17:00:00Z', [
    makeGame(
      1,
      TEAM_2.id,
      ['Hero 01', 'Hero 10', 'Hero 11', 'Hero 12'],
      ['Hero 13'],
    ),
  ])

  const selectedSeries = makeSeries('series-selected', '2026-10-10T17:00:00Z', [
    makeGame(
      1,
      TEAM_1.id,
      ['Hero 01', 'Hero 15', 'Hero 16', 'Hero 17', 'Hero 18'],
      ['Hero 13', 'Hero 19', 'Hero 20', 'Hero 02', 'Hero 03'],
    ),
    makeGame(
      2,
      TEAM_2.id,
      ['Hero 04', 'Hero 05', 'Hero 06', 'Hero 07', 'Hero 08'],
      ['Hero 09', 'Hero 10', 'Hero 11', 'Hero 12', 'Hero 14'],
    ),
  ])

  const allSeries = [earlierSeries1, earlierSeries2, selectedSeries]

  it('renders both team lists with headings, linked sample lines, four column headers, and labelled Last played dates under champion names', () => {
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
    expect(html).toContain(TEAM_1.name)
    expect(html).toContain(TEAM_2.name)
    expect(html).toContain('Based on 3 games, 12 Mar – 4 Oct 2026')

    // Four column headers (Last played stays under the champion name, not a separate column)
    expect(html).toContain('>Champion<')
    expect(html).toContain('>Games<')
    expect(html).toContain('>Wins<')
    expect(html).toContain('>Status<')
    expect(html).not.toContain('>Last played<')

    // Labelled Last played dates render beneath champion names
    expect(html).toContain('Last played 4 Oct 2026')
    expect(html).toContain('Last played 12 Mar 2026')

    // Tables link to their team heading and sample line via aria-labelledby and aria-describedby
    const tableTagMatches = html.match(/<table[^>]*>/g) ?? []
    expect(tableTagMatches).toHaveLength(2)
    for (const tableTag of tableTagMatches) {
      expect(tableTag).toContain('aria-labelledby="')
      expect(tableTag).toContain('aria-describedby="')
    }

    // At Game 1, nothing is locked yet
    expect(html).not.toContain('data-lock-status="Locked"')
    expect(html).toContain('Available')
  })

  it('shows the word "Locked" and a lock icon on rows locked by Game 1 when Game 2 is selected', () => {
    const html = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={selectedSeries}
        allSeries={allSeries}
        championsById={championsById}
        resolver={resolver}
        initialSelectedGame={2}
      />,
    )

    // Hero 01, Hero 02, Hero 03, and Hero 13 were picked in Game 1 -> Locked for Game 2
    const lockedRows = html.match(/<tr[^>]*data-lock-status="Locked"[^>]*>[\s\S]*?<\/tr>/g) ?? []
    expect(lockedRows.length).toBeGreaterThanOrEqual(4)

    for (const lockedRow of lockedRows) {
      expect(lockedRow).toContain('>Locked<')
      expect(lockedRow).toContain('<svg')
      expect(lockedRow).toContain('opacity-65')
    }

    // Hero 14 was not picked in Game 1 -> still Available for Game 2
    const availableRows =
      html.match(/<tr[^>]*data-lock-status="Available"[^>]*>[\s\S]*?<\/tr>/g) ?? []
    expect(availableRows.length).toBeGreaterThan(0)
    expect(availableRows.some((row) => row.includes('Hero 14'))).toBe(true)
  })

  it('caps each list to 10 rows with a "Show all" button and expands past 10 rows when expanded', () => {
    const collapsedHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={selectedSeries}
        allSeries={allSeries}
        championsById={championsById}
        resolver={resolver}
        initialSelectedGame={1}
      />,
    )

    // TEAM_1 has 12 champions -> 10 shown initially; TEAM_2 has 2 -> 2 shown = 12 rows total
    const collapsedRowCount = (collapsedHtml.match(/data-tendency-row=""/g) ?? [])
      .length
    expect(collapsedRowCount).toBe(DEFAULT_VISIBLE_TENDENCY_ROWS + 2)
    expect(collapsedHtml).toContain('>Show all<')
    expect(collapsedHtml).toContain(
      `aria-label="Show all champions for ${TEAM_1.name}"`,
    )
    expect(collapsedHtml).not.toContain('Hero 11')
    expect(collapsedHtml).not.toContain('Hero 12')

    const expandedHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={selectedSeries}
        allSeries={allSeries}
        championsById={championsById}
        resolver={resolver}
        initialSelectedGame={1}
        initialExpandedTeamIds={[TEAM_1.id]}
      />,
    )

    // Expanded TEAM_1 shows all 12 champions + TEAM_2's 2 = 14 rows total
    const expandedRowCount = (expandedHtml.match(/data-tendency-row=""/g) ?? [])
      .length
    expect(expandedRowCount).toBe(14)
    expect(expandedHtml).toContain('Hero 11')
    expect(expandedHtml).toContain('Hero 12')
    expect(expandedHtml).toContain(`>Show top ${DEFAULT_VISIBLE_TENDENCY_ROWS}<`)
  })

  it('shows the empty-state message when a team has no earlier games in the loaded data', () => {
    const emptyResult: TeamTendenciesResult = {
      teamId: TEAM_1.id,
      rows: [],
      gameCount: 0,
      dateRange: null,
    }

    const html = renderToStaticMarkup(
      <TeamTendencyCard
        team={TEAM_1}
        accent="team1"
        result={emptyResult}
        lockedChampions={new Set()}
        championsById={championsById}
        expanded={false}
        onToggleExpand={vi.fn()}
      />,
    )

    expect(html).toContain('No earlier games for this team in the loaded data.')
    expect(html).not.toContain('<table')
  })
})
