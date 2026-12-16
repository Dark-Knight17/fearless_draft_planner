import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Champion } from '../data/championParser'
import { createChampionNameResolver } from '../data/championResolver'
import type {
  ImportedGame,
  ImportedSeries,
  ImportedTeam,
} from '../data/seriesImport'
import type { TeamTendenciesResult } from '../data/teamTendencies'
import poolMatrixSource from './PoolMatrix.tsx?raw'
import teamTendenciesPanelSource from './TeamTendenciesPanel.tsx?raw'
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

function expectLabelledGroup(html: string, labelText: string) {
  const labelPattern = new RegExp(
    `<span id="([^"]+)"[^>]*>${labelText}</span>`,
  )
  const match = html.match(labelPattern)
  expect(match, `Expected visible label "${labelText}"`).not.toBeNull()
  const labelId = match![1]
  expect(html).toContain(`role="group" aria-labelledby="${labelId}"`)
}

describe('TeamTendenciesPanel', () => {
  const catalog = makeInventedCatalog(40)
  const championsById = new Map(
    catalog.map((champion) => [champion.id, champion]),
  )
  const resolver = createChampionNameResolver(catalog)

  // TEAM_1 gets 14 distinct champions; Hero 01 is played 5 times (3-2 -> 60%, team is 3-2 -> 60% -> ±0)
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

  it('reuses the Pools ConnectedButtonGroup team switcher in the header and links every filter group to its visible label', () => {
    // Both PoolMatrix and TeamTendenciesPanel import and render the exact same ConnectedButtonGroup component
    expect(poolMatrixSource).toContain(
      "import { ConnectedButtonGroup } from './ConnectedButtonGroup'",
    )
    expect(teamTendenciesPanelSource).toContain(
      "import { ConnectedButtonGroup } from './ConnectedButtonGroup'",
    )
    expect(teamTendenciesPanelSource).toContain('<ConnectedButtonGroup')

    const html = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={selectedSeries}
        allSeries={allSeries}
        championsById={championsById}
        resolver={resolver}
        initialActiveTeam="team1"
        initialSelectedGame={1}
      />,
    )

    // Team switcher sits in the header before the Game chips (not full-width)
    const tablistIndex = html.indexOf('role="tablist"')
    const infoBtnIndex = html.indexOf('aria-label="About Team tendencies"')
    const gameLabelIndex = html.indexOf('>Game<')
    expect(tablistIndex).toBeGreaterThan(-1)
    expect(infoBtnIndex).toBeGreaterThan(tablistIndex)
    expect(gameLabelIndex).toBeGreaterThan(infoBtnIndex)

    // Each filter row has a visible label linked via aria-labelledby
    expectLabelledGroup(html, 'Game')
    expectLabelledGroup(html, 'Window')
    expectLabelledGroup(html, 'Sort')
    expectLabelledGroup(html, 'Role')

    // Renamed window & role chips with accessible names starting with visible text
    expect(html).toContain('>Same patch<')
    expect(html).toContain('aria-label="Last 3 patches"')
    expect(html).toContain('>Last 3<')
    expect(html).toContain('>All patches<')
    expect(html).toContain('>All roles<')
    expect(html).not.toContain('>All<')
  })

  it('renders single-column ARIA team tabs, vs team (pts) column, compact Last: date with sr-only Last played, and info toggletip', () => {
    const team1Html = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={selectedSeries}
        allSeries={allSeries}
        championsById={championsById}
        resolver={resolver}
        initialActiveTeam="team1"
        initialSelectedGame={1}
      />,
    )

    expect(team1Html).toContain('Team tendencies')
    expect(team1Html).toContain('Availability for Game 1 of this series')
    expect(team1Html).toContain('role="tablist"')
    expect(team1Html).toContain('role="tab"')
    expect(team1Html).toContain('role="tabpanel"')
    expect(team1Html).toContain(TEAM_1.name)
    expect(team1Html).toContain(TEAM_2.name)

    // Single column: only one table rendered for the active team
    const tableTags = team1Html.match(/<table[^>]*>/g) ?? []
    expect(tableTags).toHaveLength(1)
    expect(tableTags[0]).toContain('aria-labelledby="')
    expect(tableTags[0]).toContain('aria-describedby="')

    expect(team1Html).toContain(
      'Based on 5 games, 12 Mar – 4 Oct 2026 · Overall 3–2 · 60%',
    )
    expect(team1Html).toContain('>Low sample<')

    // 4 columns: Champion, Games, Record, vs team (pts)
    expect(team1Html).toContain('>Champion<')
    expect(team1Html).toContain('>Games<')
    expect(team1Html).toContain('>Record<')
    expect(team1Html).toContain('>vs team (pts)<')
    expect(team1Html).not.toContain('>Wins<')

    // Record formatting, neutral ±0 delta on Hero 01 (5 games), and "—" + "fewer than 5 games" on mixed rows (< 5 games)
    expect(team1Html).toContain('3–2 · 60%')
    expect(team1Html).toContain('>±0<')
    expect(team1Html).toContain('Within 1 point of team average')
    expect(team1Html).toContain(
      '<span aria-hidden="true">—</span><span class="sr-only">fewer than 5 games</span>',
    )
    expect(team1Html).toContain('2–1')
    expect(team1Html).not.toContain('2–1 ·')

    // When filtering to a window where no champion has >= 5 games, hide vs team (pts) column completely
    const under5OnlyHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={selectedSeries}
        allSeries={allSeries}
        championsById={championsById}
        resolver={resolver}
        initialActiveTeam="team1"
        initialSelectedGame={1}
        initialWindow="same-patch"
      />,
    )
    expect(under5OnlyHtml).not.toContain('>vs team (pts)<')
    expect(under5OnlyHtml).not.toContain('fewer than 5 games')
    const under5Rows =
      under5OnlyHtml.match(/<tr[^>]*data-tendency-row=""[^>]*>[\s\S]*?<\/tr>/g) ??
      []
    expect(under5Rows.length).toBeGreaterThan(0)
    for (const rowHtml of under5Rows) {
      expect(rowHtml.match(/<td\b/g) ?? []).toHaveLength(3)
    }

    // Compact "Last: 4 Oct 2026" visible once with sr-only " played" so screen readers hear "Last played 4 Oct 2026" once
    expect(team1Html).toContain(
      'Last<span aria-hidden="true">:</span><span class="sr-only"> played</span> 4 Oct 2026',
    )
    expect(team1Html).toContain(
      'Last<span aria-hidden="true">:</span><span class="sr-only"> played</span> 12 Mar 2026',
    )
    // Wrapped details use clipped leading dots (overflow-hidden + -ml-3) so no wrapped line starts with a stray " · "
    expect(team1Html).toContain('data-tendency-details-list=""')
    expect(team1Html).toContain('-ml-3 flex flex-wrap')
    expect(team1Html).toContain('>In both pools<')
    expect(team1Html).not.toContain(' · In both pools')

    // Accessible text of a rendered row reads "Last played ..." once with no "Last:" or stray leading dot
    const firstRowMatch = team1Html.match(
      /<tr[^>]*data-tendency-row=""[^>]*>[\s\S]*?<\/tr>/,
    )
    expect(firstRowMatch).not.toBeNull()
    const stripAriaHidden = (fragment: string) =>
      fragment
        .replace(/<img\b[^>]*>/g, '')
        .replace(/<span\b[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/span>/g, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    const accessibleRowText = stripAriaHidden(firstRowMatch![0])
    expect(accessibleRowText).toContain('Last played 4 Oct 2026')
    expect(accessibleRowText.match(/Last played 4 Oct 2026/g) ?? []).toHaveLength(1)
    expect(accessibleRowText).not.toContain('Last:')

    const detailsMatch = firstRowMatch![0].match(
      /<div[^>]*data-tendency-details=""[^>]*>[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/,
    )
    expect(detailsMatch).not.toBeNull()
    const accessibleDetailsText = stripAriaHidden(detailsMatch![0])
    expect(accessibleDetailsText).toBe('Last played 4 Oct 2026')
    expect(accessibleDetailsText).not.toMatch(/^\s*·/)

    const sharedRowMatch = team1Html
      .match(/<tr[^>]*data-tendency-row=""[^>]*>[\s\S]*?<\/tr>/g)
      ?.find((rowHtml) => rowHtml.includes('In both pools'))
    expect(sharedRowMatch).toBeDefined()
    const sharedDetailsMatch = sharedRowMatch!.match(
      /<div[^>]*data-tendency-details=""[^>]*>[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/,
    )
    expect(sharedDetailsMatch).not.toBeNull()
    const accessibleSharedDetails = stripAriaHidden(sharedDetailsMatch![0])
    expect(accessibleSharedDetails).toMatch(/^Last played .+ In both pools$/)
    expect(accessibleSharedDetails).not.toContain('Last:')
    expect(accessibleSharedDetails).not.toContain('·')

    // Info toggletip closed by default, notes hidden until opened
    expect(team1Html).toContain('aria-label="About Team tendencies"')
    expect(team1Html).toContain('aria-expanded="false"')
    expect(team1Html).not.toContain(
      'Shown when a team has fewer than 20 games in the current window.',
    )

    // Info toggletip open state shows all explanatory notes
    const infoOpenHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={selectedSeries}
        allSeries={allSeries}
        championsById={championsById}
        resolver={resolver}
        initialInfoOpen
      />,
    )
    expect(infoOpenHtml).toContain('aria-expanded="true"')
    expect(infoOpenHtml).toContain(
      'Games with at least 3 of this series&#x27; starting players.',
    )
    expect(infoOpenHtml).toContain(
      'Inferred from each player&#x27;s picks across the loaded data.',
    )
    expect(infoOpenHtml).toContain('Falls back to typical champion roles')
    expect(infoOpenHtml).toContain(
      'Shown when a team has fewer than 20 games in the current window.',
    )

    // Switching to team2 tab keeps global window/sort filters and shows team2 data
    const team2Html = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={selectedSeries}
        allSeries={allSeries}
        championsById={championsById}
        resolver={resolver}
        initialActiveTeam="team2"
        initialWindow="same-patch"
        initialSort="win-rate"
      />,
    )
    expect(team2Html).toContain(
      'Based on 2 games, 4 Oct 2026 · Overall 1–1 · 50%',
    )
    expect(team2Html).toContain('aria-pressed="true"')
    expect(team2Html).toContain('Ban data not loaded')
  })

  it('shows exact Show N more remainders (Show 20 more, Show 3 more, Show top 10) and collapses locked champions', () => {
    // 35 champs -> 2 locked -> 33 available: 10 shown (23 left -> Show 20 more), 30 shown (3 left -> Show 3 more), 33 shown (Show top 10 only)
    const manyGames: ImportedGame[] = Array.from({ length: 7 }, (_, index) => {
      const start = index * 5 + 1
      const picks = [
        `Hero ${String(start).padStart(2, '0')}`,
        `Hero ${String(start + 1).padStart(2, '0')}`,
        `Hero ${String(start + 2).padStart(2, '0')}`,
        `Hero ${String(start + 3).padStart(2, '0')}`,
        `Hero ${String(start + 4).padStart(2, '0')}`,
      ]
      return makeGame(index + 1, TEAM_1.id, picks, ['Hero 36'])
    })
    const bigHist = makeSeries('s-big-hist', '2026-08-01T12:00:00Z', manyGames)
    const bigCur = makeSeries('s-big-cur', '2026-10-10T12:00:00Z', [
      makeGame(1, TEAM_1.id, ['Hero 01'], ['Hero 02']),
      makeGame(2, TEAM_2.id, ['Hero 03'], ['Hero 04']),
    ])

    // Initial: 10 visible, 23 remaining -> "Show 20 more"
    const page1Html = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={bigCur}
        allSeries={[bigHist, bigCur]}
        championsById={championsById}
        resolver={resolver}
        initialSelectedGame={2}
      />,
    )
    expect(page1Html).toContain('Locked in this series (2)')
    expect(page1Html.match(/data-lock-status="Available"/g) ?? []).toHaveLength(
      DEFAULT_VISIBLE_TENDENCY_ROWS,
    )
    expect(page1Html).toContain('>Show 20 more<')
    expect(page1Html).not.toContain('>Show top 10<')

    // After first step: 30 visible, 3 remaining -> exact "Show 3 more" + "Show top 10"
    const page2Html = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={bigCur}
        allSeries={[bigHist, bigCur]}
        championsById={championsById}
        resolver={resolver}
        initialSelectedGame={2}
        initialVisiblePickCount={30}
      />,
    )
    expect(page2Html.match(/data-lock-status="Available"/g) ?? []).toHaveLength(
      30,
    )
    expect(page2Html).toContain('>Show 3 more<')
    expect(page2Html).toContain(
      'aria-label="Show 3 more available champions for Cinder Hawks"',
    )
    expect(page2Html).toContain('>Show top 10<')

    // Fully expanded: 33 visible -> only "Show top 10"
    const page3Html = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={bigCur}
        allSeries={[bigHist, bigCur]}
        championsById={championsById}
        resolver={resolver}
        initialSelectedGame={2}
        initialVisiblePickCount={50}
      />,
    )
    expect(page3Html.match(/data-lock-status="Available"/g) ?? []).toHaveLength(
      33,
    )
    expect(page3Html).not.toContain('more<')
    expect(page3Html).toContain('>Show top 10<')

    // Expanded locked group keeps full lock sources
    const expandedLockedHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={bigCur}
        allSeries={[bigHist, bigCur]}
        championsById={championsById}
        resolver={resolver}
        initialSelectedGame={2}
        initialExpandedLockedTeamIds={[TEAM_1.id]}
      />,
    )
    expect(expandedLockedHtml).toContain('Locked · G1 · picked by Cinder Hawks')
    expect(expandedLockedHtml).toContain('Locked · G1 · picked by Glass Harbor')
  })

  it('embeds counts in compact role chips with accessible names, wraps on wider widths, and colours vs-team deltas with sr-only text', () => {
    const roleCatalog: Champion[] = [
      { id: 'Ornn', name: 'Ornn', iconUrl: 'https://example.test/Ornn.png', tags: ['Tank'] },
      { id: 'Gragas', name: 'Gragas', iconUrl: 'https://example.test/Gragas.png', tags: ['Fighter'] },
      { id: 'Ahri', name: 'Ahri', iconUrl: 'https://example.test/Ahri.png', tags: ['Mage'] },
      { id: 'Jinx', name: 'Jinx', iconUrl: 'https://example.test/Jinx.png', tags: ['Marksman'] },
      { id: 'Nautilus', name: 'Nautilus', iconUrl: 'https://example.test/Nautilus.png', tags: ['Tank'] },
    ]
    const roleChampionsById = new Map(roleCatalog.map((c) => [c.id, c]))
    const roleResolver = createChampionNameResolver(roleCatalog)

    // 10 earlier games: TEAM_1 wins 4 (40% baseline)
    // Ornn: 4-1 (80% -> +40); Gragas: 0-5 (0% -> −40); Jinx: 4-6 (40% -> ±0)
    const histGames = Array.from({ length: 10 }, (_, index) =>
      makeGame(
        index + 1,
        index < 4 ? TEAM_1.id : TEAM_2.id,
        index < 5
          ? ['Ornn', 'Ahri', 'Jinx', 'Nautilus']
          : ['Gragas', 'Ahri', 'Jinx', 'Nautilus'],
        ['Ahri'],
      ),
    )
    const histSeries = makeSeries(
      's-roles-hist',
      '2026-08-01T12:00:00Z',
      histGames,
    )
    const currentSeries = makeSeries('s-roles-cur', '2026-10-10T12:00:00Z', [
      makeGame(1, TEAM_1.id, ['Ornn'], ['Ahri']),
      makeGame(2, TEAM_2.id, ['Gragas'], ['Jinx']),
    ])

    const htmlGame1 = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={currentSeries}
        allSeries={[histSeries, currentSeries]}
        championsById={roleChampionsById}
        resolver={roleResolver}
        initialSelectedGame={1}
      />,
    )

    // Coloured positive/negative deltas and uncoloured ±0 with sr-only text
    expect(htmlGame1).toContain('text-semi-prio')
    expect(htmlGame1).toContain('>+40<')
    expect(htmlGame1).toContain('40 points above team average')
    expect(htmlGame1).toContain('text-error')
    expect(htmlGame1).toContain('>−40<')
    expect(htmlGame1).toContain('40 points below team average')
    expect(htmlGame1).toContain('>±0<')
    expect(htmlGame1).toContain('Within 1 point of team average')

    // Game 2 locks Ornn and Ahri; available for TEAM_1: Gragas (Top · Jungle), Jinx (Bot), Nautilus (Support)
    const htmlGame2 = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={currentSeries}
        allSeries={[histSeries, currentSeries]}
        championsById={roleChampionsById}
        resolver={roleResolver}
        initialSelectedGame={2}
      />,
    )

    // Separate "Available:" line removed; counts embedded into role chips with accessible names
    expect(htmlGame2).not.toContain('Available (approx.):')
    expect(htmlGame2).not.toContain('Available (inferred):')
    expect(htmlGame2).toContain('overflow-x-auto')
    expect(htmlGame2).toContain('medium:flex-wrap')
    expect(htmlGame2).toContain('>All roles<')
    expect(htmlGame2).toContain('aria-label="Top 1 available"')
    expect(htmlGame2).toContain('>Top 1<')
    expect(htmlGame2).toContain('aria-label="Jungle 1 available"')
    expect(htmlGame2).toContain('>Jungle 1<')
    expect(htmlGame2).toContain('aria-label="Mid 0 available"')
    expect(htmlGame2).toContain('>Mid 0<')
    expect(htmlGame2).toContain('aria-label="Bot 1 available"')
    expect(htmlGame2).toContain('>Bot 1<')
    expect(htmlGame2).toContain('aria-label="Support 1 available"')
    expect(htmlGame2).toContain('>Support 1<')

    // Compact details combine roles, Flex, and Last: date in clipped-dot flex items
    expect(htmlGame2).toContain('>Top · Jungle (approx.)<')
    expect(htmlGame2).toContain('>Flex<')
    expect(htmlGame2).toContain(
      'Last<span aria-hidden="true">:</span><span class="sr-only"> played</span> 1 Aug 2026',
    )

    // Role filter stays applied across team tabs
    const filteredHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={currentSeries}
        allSeries={[histSeries, currentSeries]}
        championsById={roleChampionsById}
        resolver={roleResolver}
        initialSelectedGame={2}
        initialRole="Jungle"
      />,
    )
    expect(filteredHtml).toContain('Gragas')
    expect(filteredHtml).not.toContain('Nautilus')
  })

  it('shows date window chips when no patch data exists and toggles Low sample at 19 vs 20 games', () => {
    const games19 = Array.from({ length: 19 }, (_, index) =>
      makeGame(index + 1, TEAM_1.id, ['Hero 01'], ['Hero 02']),
    )
    const history19 = makeSeries('series-19', '2026-08-01T12:00:00Z', games19)
    const unpatchedSelected = makeSeries(
      'series-unpatched',
      '2026-10-10T12:00:00Z',
      [makeGame(1, TEAM_1.id, ['Hero 03'], ['Hero 04'])],
    )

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
    expect(html19).toContain('>All dates<')
    expect(html19).not.toContain('>Same patch<')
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
    expect(html20).not.toContain('>Low sample<')
  })

  it('shows the empty-state message when a team has no earlier games in the loaded data', () => {
    const emptyResult: TeamTendenciesResult = {
      teamId: TEAM_1.id,
      rows: [],
      gameCount: 0,
      teamWins: 0,
      dateRange: null,
      draftGameCount: 0,
      theirBans: [],
      bannedAgainstThem: [],
    }

    const html = renderToStaticMarkup(
      <TeamTendencyCard
        team={TEAM_1}
        accent="team1"
        result={emptyResult}
        hasDraftData={false}
        availableRows={[]}
        lockedRows={[]}
        selectedRole="All"
        lockInfoByKey={new Map()}
        sharedAvailableTopKeys={new Set()}
        championsById={championsById}
        visiblePickLimit={DEFAULT_VISIBLE_TENDENCY_ROWS}
        theirBansVisibleLimit={DEFAULT_VISIBLE_TENDENCY_ROWS}
        bannedAgainstVisibleLimit={DEFAULT_VISIBLE_TENDENCY_ROWS}
        lockedExpanded={false}
        theirBansExpanded={false}
        bannedAgainstExpanded={false}
        onShowMorePicks={vi.fn()}
        onCollapsePicks={vi.fn()}
        onToggleLocked={vi.fn()}
        onToggleTheirBans={vi.fn()}
        onShowMoreTheirBans={vi.fn()}
        onCollapseTheirBans={vi.fn()}
        onToggleBannedAgainst={vi.fn()}
        onShowMoreBannedAgainst={vi.fn()}
        onCollapseBannedAgainst={vi.fn()}
      />,
    )

    expect(html).toContain('No earlier games for this team in the loaded data.')
    expect(html).not.toContain('<table')
    expect(html).not.toContain('Low sample')
  })

  it('shows ban tags only when locked ("Locked · G1") and shows exact remainder ("Show 4 more") on ban lists', () => {
    // 14 banned champions -> 10 shown initially, 4 left -> "Show 4 more"
    const banGames: ImportedGame[] = Array.from({ length: 14 }, (_, index) => {
      const banChamp = `Hero ${String(index + 10).padStart(2, '0')}`
      return {
        gameNumber: index + 1,
        finished: true,
        winnerTeamId: TEAM_1.id,
        picksByTeamId: {
          [TEAM_1.id]: ['Hero 01'],
          [TEAM_2.id]: ['Hero 03'],
        },
        draftActions: [
          { sequence: 1, teamId: TEAM_1.id, action: 'ban', champion: banChamp },
          { sequence: 2, teamId: TEAM_2.id, action: 'ban', champion: 'Hero 35' },
          { sequence: 7, teamId: TEAM_1.id, action: 'pick', champion: 'Hero 01' },
          { sequence: 8, teamId: TEAM_2.id, action: 'pick', champion: 'Hero 03' },
        ],
      }
    })
    const draftHist = makeSeries('s-draft-ui-hist', '2026-09-01T12:00:00Z', banGames)
    const draftCurrent = makeSeries('s-draft-ui-cur', '2026-10-10T12:00:00Z', [
      makeGame(1, TEAM_1.id, ['Hero 10'], ['Hero 04']),
      makeGame(2, TEAM_2.id, ['Hero 05'], ['Hero 06']),
    ])

    const html = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={draftCurrent}
        allSeries={[draftHist, draftCurrent]}
        hasDraftActions
        championsById={championsById}
        resolver={resolver}
        initialSelectedGame={2}
        initialExpandedBanSectionKeys={[
          `${TEAM_1.id}:their`,
          `${TEAM_1.id}:against`,
        ]}
      />,
    )

    expect(html).not.toContain('Ban data not loaded')
    expect(html).toContain('Their bans (14)')
    expect(html).toContain('Banned against them (1)')

    // Ban rows show "Locked · G1" for locked Hero 10 and NOTHING for unlocked bans
    const banRowMatches =
      html.match(/<tr[^>]*data-ban-row=""[^>]*>[\s\S]*?<\/tr>/g) ?? []
    expect(banRowMatches).toHaveLength(11)
    const lockedBanRow = banRowMatches.find((row) => row.includes('Hero 10'))
    expect(lockedBanRow).toBeDefined()
    expect(lockedBanRow).toContain('Locked · G1')
    expect(lockedBanRow).not.toContain('picked by')

    const unlockedBanRows = banRowMatches.filter(
      (row) => !row.includes('Hero 10'),
    )
    expect(unlockedBanRows.length).toBeGreaterThan(0)
    for (const row of unlockedBanRows) {
      expect(row).not.toContain('>Available<')
      expect(row).not.toContain('Locked ·')
    }

    // Exact remainder: 4 left -> "Show 4 more" (not "Show 20 more")
    expect(html).toContain('>Show 4 more<')
    expect(html).toContain(
      'aria-label="Show 4 more their bans for Cinder Hawks"',
    )
    expect(html).not.toContain('>Show 20 more<')
    expect(html).not.toContain('>Show top 10<')

    const expandedBansHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={draftCurrent}
        allSeries={[draftHist, draftCurrent]}
        hasDraftActions
        championsById={championsById}
        resolver={resolver}
        initialSelectedGame={2}
        initialExpandedBanSectionKeys={[`${TEAM_1.id}:their`]}
        initialVisibleBanCountBySectionKey={{ [`${TEAM_1.id}:their`]: 30 }}
      />,
    )
    expect(
      expandedBansHtml.match(/<tr[^>]*data-ban-row=""[^>]*>/g) ?? [],
    ).toHaveLength(14)
    expect(expandedBansHtml).not.toContain('more<')
    expect(expandedBansHtml).toContain('>Show top 10<')
  })

  it('shows inferred roles without "(inferred)", keeps "(approx.)" on fallback rows, labels the Roster group, and never renders player IDs', () => {
    const roleCatalog: Champion[] = [
      { id: 'Ornn', name: 'Ornn', iconUrl: 'https://example.test/Ornn.png', tags: ['Tank'] },
      { id: 'Sion', name: 'Sion', iconUrl: 'https://example.test/Sion.png', tags: ['Tank'] },
      { id: 'Vi', name: 'Vi', iconUrl: 'https://example.test/Vi.png', tags: ['Fighter'] },
      { id: 'Ahri', name: 'Ahri', iconUrl: 'https://example.test/Ahri.png', tags: ['Mage'] },
      { id: 'Orianna', name: 'Orianna', iconUrl: 'https://example.test/Orianna.png', tags: ['Mage'] },
      { id: 'Jinx', name: 'Jinx', iconUrl: 'https://example.test/Jinx.png', tags: ['Marksman'] },
      { id: 'Nautilus', name: 'Nautilus', iconUrl: 'https://example.test/Nautilus.png', tags: ['Tank'] },
      { id: 'Kennen', name: 'Kennen', iconUrl: 'https://example.test/Kennen.png', tags: ['Mage'] },
    ]
    const roleChampionsById = new Map(roleCatalog.map((c) => [c.id, c]))
    const roleResolver = createChampionNameResolver(roleCatalog)

    const makeRosterGame = (
      gameNumber: number,
      winnerTeamId: string,
      team1Picks: readonly { champion: string; playerId: string }[],
      team2Picks: readonly { champion: string; playerId: string }[],
      team1Ban: string,
    ): ImportedGame => ({
      gameNumber,
      finished: true,
      winnerTeamId,
      picksByTeamId: {
        [TEAM_1.id]: team1Picks.map((p) => p.champion),
        [TEAM_2.id]: team2Picks.map((p) => p.champion),
      },
      playerPicksByTeamId: {
        [TEAM_1.id]: team1Picks,
        [TEAM_2.id]: team2Picks,
      },
      draftActions: [
        { sequence: 1, teamId: TEAM_1.id, action: 'ban', champion: team1Ban },
        { sequence: 2, teamId: TEAM_2.id, action: 'ban', champion: 'Sion' },
        {
          sequence: 7,
          teamId: TEAM_1.id,
          action: 'pick',
          champion: team1Picks[0]?.champion ?? 'Ornn',
        },
      ],
    })

    const histGames: ImportedGame[] = [
      ...Array.from({ length: 4 }, (_, index) =>
        makeRosterGame(
          index + 1,
          TEAM_1.id,
          [
            { champion: 'Ornn', playerId: 'secret-pid-top' },
            { champion: 'Vi', playerId: 'secret-pid-jg' },
            { champion: 'Ahri', playerId: 'secret-pid-mid' },
            { champion: 'Jinx', playerId: 'secret-pid-bot' },
            { champion: 'Nautilus', playerId: 'secret-pid-sup' },
          ],
          [
            { champion: 'Sion', playerId: 'secret-opp-1' },
            { champion: 'Vi', playerId: 'secret-opp-2' },
            { champion: 'Orianna', playerId: 'secret-opp-3' },
            { champion: 'Jinx', playerId: 'secret-opp-4' },
            { champion: 'Nautilus', playerId: 'secret-opp-5' },
          ],
          'Orianna',
        ),
      ),
      makeRosterGame(
        5,
        TEAM_1.id,
        [
          { champion: 'Ahri', playerId: 'secret-pid-top' },
          { champion: 'Vi', playerId: 'secret-pid-jg' },
          { champion: 'Orianna', playerId: 'secret-pid-mid' },
          { champion: 'Jinx', playerId: 'secret-pid-bot' },
          { champion: 'Nautilus', playerId: 'secret-pid-sup' },
        ],
        [
          { champion: 'Sion', playerId: 'secret-opp-1' },
          { champion: 'Vi', playerId: 'secret-opp-2' },
          { champion: 'Ahri', playerId: 'secret-opp-3' },
          { champion: 'Jinx', playerId: 'secret-opp-4' },
          { champion: 'Nautilus', playerId: 'secret-opp-5' },
        ],
        'Orianna',
      ),
      makeRosterGame(
        6,
        TEAM_2.id,
        [
          { champion: 'Kennen', playerId: 'secret-pid-sub' },
          { champion: 'Vi', playerId: 'secret-pid-jg' },
          { champion: 'Orianna', playerId: 'secret-pid-old-mid' },
          { champion: 'Jinx', playerId: 'secret-pid-old-bot' },
          { champion: 'Nautilus', playerId: 'secret-pid-sup' },
        ],
        [
          { champion: 'Sion', playerId: 'secret-opp-old-1' },
          { champion: 'Vi', playerId: 'secret-opp-2' },
          { champion: 'Ahri', playerId: 'secret-opp-old-3' },
          { champion: 'Jinx', playerId: 'secret-opp-old-4' },
          { champion: 'Nautilus', playerId: 'secret-opp-5' },
        ],
        'Kennen',
      ),
    ]

    const histSeries = makeSeries('s-p3-hist', '2026-09-01T12:00:00Z', histGames)
    const currentSeries = makeSeries('s-p3-cur', '2026-10-10T12:00:00Z', [
      makeRosterGame(
        1,
        TEAM_1.id,
        [
          { champion: 'Sion', playerId: 'secret-pid-top' },
          { champion: 'Vi', playerId: 'secret-pid-jg' },
          { champion: 'Orianna', playerId: 'secret-pid-mid' },
          { champion: 'Jinx', playerId: 'secret-pid-bot' },
          { champion: 'Nautilus', playerId: 'secret-pid-sup' },
        ],
        [
          { champion: 'Ornn', playerId: 'secret-opp-1' },
          { champion: 'Vi', playerId: 'secret-opp-2' },
          { champion: 'Ahri', playerId: 'secret-opp-3' },
          { champion: 'Jinx', playerId: 'secret-opp-4' },
          { champion: 'Nautilus', playerId: 'secret-opp-5' },
        ],
        'Kennen',
      ),
    ])

    const allOffHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={currentSeries}
        allSeries={[histSeries, currentSeries]}
        hasDraftActions
        championsById={roleChampionsById}
        resolver={roleResolver}
        initialActiveTeam="team1"
        initialSelectedGame={1}
        initialExpandedBanSectionKeys={[`${TEAM_1.id}:their`]}
      />,
    )

    expectLabelledGroup(allOffHtml, 'Roster')
    expect(allOffHtml).toContain('>Current roster only<')
    expect(allOffHtml).not.toContain('secret-pid-')
    expect(allOffHtml).not.toContain('secret-opp-')

    // Inferred roles omit "(inferred)"; fallback rows keep "(approx.)"
    expect(allOffHtml).not.toContain('(inferred)')
    expect(allOffHtml).toContain('>Top · Mid<')
    expect(allOffHtml).toContain('>Flex<')
    expect(allOffHtml).toContain('>Top (approx.)<')
    expect(allOffHtml).toContain(
      'Last<span aria-hidden="true">:</span><span class="sr-only"> played</span> 1 Sept 2026',
    )

    // Shared Current roster only filters both team1 and team2 when switching tabs
    const team1RosterOnHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={currentSeries}
        allSeries={[histSeries, currentSeries]}
        hasDraftActions
        championsById={roleChampionsById}
        resolver={roleResolver}
        initialActiveTeam="team1"
        initialSelectedGame={1}
        initialCurrentRosterOnly
        initialExpandedBanSectionKeys={[`${TEAM_1.id}:their`]}
      />,
    )
    expect(team1RosterOnHtml).toContain(
      'Based on 5 games, 1 Sept 2026 · Overall 5–0 · 100%',
    )
    expect(team1RosterOnHtml).toContain('Banned in 5 of 5')
    expect(team1RosterOnHtml).not.toContain('Kennen')

    const team2RosterOnHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={currentSeries}
        allSeries={[histSeries, currentSeries]}
        hasDraftActions
        championsById={roleChampionsById}
        resolver={roleResolver}
        initialActiveTeam="team2"
        initialSelectedGame={1}
        initialCurrentRosterOnly
      />,
    )
    expect(team2RosterOnHtml).toContain(
      'Based on 5 games, 1 Sept 2026 · Overall 0–5 · 0%',
    )
    expect(team2RosterOnHtml).not.toContain('secret-opp-')

    // Controlled app-level window and currentRosterOnly props override internal defaults
    const controlledHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={selectedSeries}
        allSeries={allSeries}
        championsById={championsById}
        resolver={resolver}
        selectedWindow="same-patch"
        onWindowChange={vi.fn()}
        currentRosterOnly={false}
        onCurrentRosterOnlyChange={vi.fn()}
      />,
    )
    expect(controlledHtml).toContain(
      'Based on 2 games, 4 Oct 2026 · Overall 1–1 · 50%',
    )
  })
})
