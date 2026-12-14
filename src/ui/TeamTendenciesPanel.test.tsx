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

  it('shows availability heading, baseline record, sort and window chips, Record column, Low sample tag, In both pools tag, and labelled Last played dates', () => {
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
    expect(html).toContain(
      'Based on 5 games, 12 Mar – 4 Oct 2026 · Overall 3–2 · 60%',
    )
    expect(html).toContain(
      'Based on 5 games, 12 Mar – 4 Oct 2026 · Overall 2–3 · 40%',
    )
    expect(html).toContain('>Low sample<')

    // Patch window filter chips and sort chips with aria-pressed
    expect(html).toContain('>Same patch<')
    expect(html).toContain('>Last 3 patches<')
    expect(html).toContain('>All<')
    expect(html).toContain('>Most played<')
    expect(html).toContain('>Win rate<')
    expect(html).toContain('>Most recent<')
    expect(html).toContain('aria-pressed="true"')

    // 3 columns: Champion, Games, Record
    expect(html).toContain('>Champion<')
    expect(html).toContain('>Games<')
    expect(html).toContain('>Record<')
    expect(html).not.toContain('>Wins<')
    expect(html).not.toContain('>Last played<')

    // Record formatting and vs-team delta (±0 on 60% vs 60%; none under 5 games)
    expect(html).toContain('3–2 · 60%')
    expect(html).toContain('>±0<')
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

    // Without draft actions loaded, panel shows "Ban data not loaded" and nothing breaks
    expect(html).toContain('Ban data not loaded')
    expect(html).not.toContain('Their bans')
    expect(html).not.toContain('Banned against them')
  })

  it('places available rows first, counts top 10 on available only, and collapses locked champions into an expandable group with lock sources', () => {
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
    expect(collapsedHtml).toContain('aria-expanded="false"')
    expect(collapsedHtml).toContain('Locked in this series (3)')
    expect(collapsedHtml).not.toContain('data-lock-status="Locked"')
    const availableRows =
      collapsedHtml.match(/data-lock-status="Available"/g) ?? []
    expect(availableRows).toHaveLength(DEFAULT_VISIBLE_TENDENCY_ROWS + 4)
    expect(collapsedHtml).toContain('>Show all<')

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

  it('shows approximate roles with "(approx.)", Flex tags, role filter chips, available-only role counts, and vs-team deltas', () => {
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
    // Ornn: 4-1 (80% -> +40 vs team); Gragas: 0-5 (0% -> −40 vs team); Jinx: 4-6 (40% -> ±0)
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
    const histSeries = makeSeries('s-roles-hist', '2026-08-01T12:00:00Z', histGames)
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
    expect(htmlGame1).toContain('+40 vs team')
    expect(htmlGame1).toContain('−40 vs team')
    expect(htmlGame1).toContain('>±0<')

    const html = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={currentSeries}
        allSeries={[histSeries, currentSeries]}
        championsById={roleChampionsById}
        resolver={roleResolver}
        initialSelectedGame={2}
      />,
    )

    // Game 1 locked Ornn and Ahri; available for TEAM_1 are Gragas (Top · Jungle), Jinx (Bot), Nautilus (Support)
    expect(html).toContain(
      'Available (approx.): Top 1 · Jungle 1 · Mid 0 · Bot 1 · Support 1',
    )
    expect(html).toContain('Roles are approximate (typical champion role).')
    expect(html).toContain('Top · Jungle (approx.) · Last played 1 Aug 2026')
    expect(html).toContain('>Flex<')
    expect(html).toContain('−40 vs team')
    expect(html).toContain('>Top<')
    expect(html).toContain('>Jungle<')
    expect(html).toContain('>Mid<')
    expect(html).toContain('>Bot<')
    expect(html).toContain('>Support<')

    // Filtering TEAM_1 to Jungle shows only Gragas
    const filteredHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={currentSeries}
        allSeries={[histSeries, currentSeries]}
        championsById={roleChampionsById}
        resolver={roleResolver}
        initialSelectedGame={2}
        initialRoleByTeamId={{ [TEAM_1.id]: 'Jungle' }}
      />,
    )
    expect(filteredHtml).toContain('Gragas')
    expect(filteredHtml).not.toContain('Nautilus')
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
    expect(html19).toContain('Based on 19 games, 1 Aug 2026 · Overall 19–0 · 100%')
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

    expect(html20).toContain('Based on 20 games, 1 Aug 2026 · Overall 20–0 · 100%')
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
        canFilterCurrentRoster={false}
        currentRosterOnly={false}
        allAvailableRows={[]}
        availableRows={[]}
        lockedRows={[]}
        selectedRole="All"
        lockInfoByKey={new Map()}
        sharedAvailableTopKeys={new Set()}
        championsById={championsById}
        expanded={false}
        lockedExpanded={false}
        theirBansExpanded={false}
        bannedAgainstExpanded={false}
        onSelectRole={vi.fn()}
        onToggleCurrentRoster={vi.fn()}
        onToggleExpand={vi.fn()}
        onToggleLocked={vi.fn()}
        onToggleTheirBans={vi.fn()}
        onToggleBannedAgainst={vi.fn()}
      />,
    )

    expect(html).toContain('No earlier games for this team in the loaded data.')
    expect(html).not.toContain('<table')
    expect(html).not.toContain('Low sample')
  })

  it('shows Presence, pick phase, and collapsible Their bans / Banned against them sections when draft actions are loaded', () => {
    const g1: ImportedGame = {
      gameNumber: 1,
      finished: true,
      winnerTeamId: TEAM_1.id,
      picksByTeamId: {
        [TEAM_1.id]: ['Hero 01', 'Hero 02'],
        [TEAM_2.id]: ['Hero 03'],
      },
      draftActions: [
        { sequence: 1, teamId: TEAM_1.id, action: 'ban', champion: 'Hero 10' },
        { sequence: 2, teamId: TEAM_2.id, action: 'ban', champion: 'Hero 11' },
        { sequence: 7, teamId: TEAM_1.id, action: 'pick', champion: 'Hero 01' },
        { sequence: 18, teamId: TEAM_1.id, action: 'pick', champion: 'Hero 02' },
        { sequence: 8, teamId: TEAM_2.id, action: 'pick', champion: 'Hero 03' },
      ],
    }
    const g2: ImportedGame = {
      gameNumber: 2,
      finished: true,
      winnerTeamId: TEAM_2.id,
      picksByTeamId: {
        [TEAM_1.id]: ['Hero 01'],
        [TEAM_2.id]: ['Hero 03'],
      },
      draftActions: [
        { sequence: 1, teamId: TEAM_1.id, action: 'ban', champion: 'Hero 10' },
        { sequence: 2, teamId: TEAM_2.id, action: 'ban', champion: 'Hero 11' },
        { sequence: 10, teamId: TEAM_1.id, action: 'pick', champion: 'Hero 01' },
        { sequence: 17, teamId: TEAM_2.id, action: 'pick', champion: 'Hero 03' },
      ],
    }
    const draftHist = makeSeries('s-draft-ui-hist', '2026-09-01T12:00:00Z', [
      g1,
      g2,
    ])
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
    // Presence & pick phase text on pick rows
    expect(html).toContain('Presence 100% · 1st phase')
    expect(html).toContain('Presence 50% · 2nd phase')
    expect(html).toContain('Presence 100% · Both')

    // Collapsible ban sections with aria-expanded and counts
    expect(html).toContain('Their bans (1)')
    expect(html).toContain('Banned against them (1)')
    expect(html).toContain('Banned in 2 of 2')

    // Hero 10 was banned by TEAM_1 twice (never picked earlier) and picked in Game 1 of current series -> Locked in Their bans, NOT in pick rows
    expect(html).toContain('Locked · G1 · picked by Cinder Hawks')
    const pickRows =
      html.match(/<tr[^>]*data-tendency-row=""[^>]*>[\s\S]*?<\/tr>/g) ?? []
    expect(pickRows.some((row) => row.includes('Hero 10'))).toBe(false)
  })

  it('shows inferred player roles, approx. fallback rows, Flex across player roles, and Current roster only toggle without ever rendering player IDs', () => {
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

    // 5 earlier games with starting players p-top, p-jg, p-mid, p-bot, p-sup (establishes >=5 games & 100% roles)
    // Game 5 swaps Ahri onto p-top and Ornn onto p-mid -> Ahri is Top · Mid (inferred) + Flex.
    // Game 6 has only 2 of the 5 starters + sub p-sub (1 game -> approx. fallback on Kennen) and loses.
    const histGames: ImportedGame[] = [
      makeRosterGame(
        1,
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
      makeRosterGame(
        2,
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
      makeRosterGame(
        3,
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
      makeRosterGame(
        4,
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
      // Only 2 of 5 starting players + sub p-sub (1 game -> approx. fallback on Kennen)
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
          { champion: 'Sion', playerId: 'secret-opp-1' },
          { champion: 'Vi', playerId: 'secret-opp-2' },
          { champion: 'Ahri', playerId: 'secret-opp-3' },
          { champion: 'Jinx', playerId: 'secret-opp-4' },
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
        initialSelectedGame={1}
        initialExpandedBanSectionKeys={[`${TEAM_1.id}:their`]}
      />,
    )

    // Toggle and exact helper text visible; no per-role "New player" line; zero player IDs leaked
    expect(allOffHtml).toContain('>Current roster only<')
    expect(allOffHtml).toContain(
      'Games with at least 3 of this series&#x27; starting players',
    )
    expect(allOffHtml).not.toContain('New player')
    expect(allOffHtml).not.toContain('secret-pid-')
    expect(allOffHtml).not.toContain('secret-opp-')

    // All 6 games counted when toggle is off (5-1 -> 83%)
    expect(allOffHtml).toContain(
      'Based on 6 games, 1 Sept 2026 · Overall 5–1 · 83%',
    )
    // Inferred role labels, Flex across Top+Mid players, and approx. fallback for sub (<5 games)
    expect(allOffHtml).toContain('Available (inferred):')
    expect(allOffHtml).toContain('Top · Mid (inferred) · Last played 1 Sept 2026')
    expect(allOffHtml).toContain('>Flex<')
    expect(allOffHtml).toContain('Top (approx.) · Last played 1 Sept 2026')
    expect(allOffHtml).toContain('Banned in 5 of 6')

    // With Current roster only ON for TEAM_1: game 6 (2/5 starters + Kennen) is excluded
    const rosterOnHtml = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={currentSeries}
        allSeries={[histSeries, currentSeries]}
        hasDraftActions
        championsById={roleChampionsById}
        resolver={roleResolver}
        initialSelectedGame={1}
        initialCurrentRosterTeamIds={[TEAM_1.id]}
        initialExpandedBanSectionKeys={[`${TEAM_1.id}:their`]}
      />,
    )

    expect(rosterOnHtml).toContain(
      'Based on 5 games, 1 Sept 2026 · Overall 5–0 · 100%',
    )
    expect(rosterOnHtml).toContain('Banned in 5 of 5')
    expect(rosterOnHtml).not.toContain('Kennen')
    expect(rosterOnHtml).not.toContain('secret-pid-')
  })
})
