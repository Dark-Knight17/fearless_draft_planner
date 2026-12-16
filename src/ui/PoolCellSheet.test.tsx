import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Champion } from '../data/championParser'
import { createChampionNameResolver } from '../data/championResolver'
import type {
  ImportedGame,
  ImportedSeries,
  ImportedTeam,
} from '../data/seriesImport'
import { PoolCellSheet } from './PoolCellSheet'
import {
  buildLinkedScoutingContext,
  buildSeriesScoutingContext,
  DEFAULT_SCOUTING_FILTER,
  scoutingFilterReducer,
} from './scoutingFilter'
import { TeamTendenciesPanel } from './TeamTendenciesPanel'

const TEAM_1: ImportedTeam = { id: 'team-ch', name: 'Cinder Hawks' }
const TEAM_2: ImportedTeam = { id: 'team-gh', name: 'Glass Harbor' }

const CATALOG: readonly Champion[] = [
  { id: 'Rumble', name: 'Rumble', iconUrl: 'https://example.test/Rumble.png', tags: ['Fighter'] },
  { id: 'Ornn', name: 'Ornn', iconUrl: 'https://example.test/Ornn.png', tags: ['Tank'] },
  { id: 'Vi', name: 'Vi', iconUrl: 'https://example.test/Vi.png', tags: ['Fighter'] },
  { id: 'Ahri', name: 'Ahri', iconUrl: 'https://example.test/Ahri.png', tags: ['Mage'] },
  { id: 'Jinx', name: 'Jinx', iconUrl: 'https://example.test/Jinx.png', tags: ['Marksman'] },
  { id: 'Nautilus', name: 'Nautilus', iconUrl: 'https://example.test/Nautilus.png', tags: ['Tank'] },
  { id: 'Zed', name: 'Zed', iconUrl: 'https://example.test/Zed.png', tags: ['Assassin'] },
]
const CHAMPIONS_BY_ID = new Map(CATALOG.map((c) => [c.id, c]))
const RESOLVER = createChampionNameResolver(CATALOG)
const TEAM_NAMES = { team1: TEAM_1.name, team2: TEAM_2.name } as const

function makeGame(
  gameNumber: number,
  winnerTeamId: string,
  t1Picks: readonly { champion: string; playerId: string }[],
  t2Picks: readonly { champion: string; playerId: string }[],
  patch: string,
): ImportedGame {
  return {
    gameNumber,
    finished: true,
    winnerTeamId,
    picksByTeamId: {
      [TEAM_1.id]: t1Picks.map((p) => p.champion),
      [TEAM_2.id]: t2Picks.map((p) => p.champion),
    },
    playerPicksByTeamId: {
      [TEAM_1.id]: t1Picks,
      [TEAM_2.id]: t2Picks,
    },
    patch,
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

describe('PoolCellSheet scouting stats', () => {
  // 5 games on 14.9: TEAM_1 p-top plays Rumble (4-1 = 80%), TEAM_1 overall across 8 games is 6-2 (75%)
  // 3 games on 14.10: TEAM_1 p-top plays Ornn (2-1, <5 games); p-mid plays Ahri in all 8 games
  const s14_9 = makeSeries(
    's-14-9',
    '2026-08-01T12:00:00Z',
    Array.from({ length: 5 }, (_, i) =>
      makeGame(
        i + 1,
        i < 4 ? TEAM_1.id : TEAM_2.id,
        [
          { champion: 'Rumble', playerId: 'p-top' },
          { champion: 'Ahri', playerId: 'p-mid' },
          { champion: 'Jinx', playerId: 'p-bot' },
          { champion: 'Nautilus', playerId: 'p-sup' },
          { champion: 'Vi', playerId: 'p-jg' },
        ],
        [
          { champion: 'Ornn', playerId: 'q-top' },
          { champion: 'Ahri', playerId: 'q-mid' },
          { champion: 'Jinx', playerId: 'q-bot' },
          { champion: 'Nautilus', playerId: 'q-sup' },
          { champion: 'Vi', playerId: 'q-jg' },
        ],
        '14.9',
      ),
    ),
  )

  const s14_10 = makeSeries(
    's-14-10',
    '2026-09-15T12:00:00Z',
    Array.from({ length: 3 }, (_, i) =>
      makeGame(
        i + 1,
        i < 2 ? TEAM_1.id : TEAM_2.id,
        [
          { champion: 'Ornn', playerId: 'p-top' },
          { champion: 'Ahri', playerId: 'p-mid' },
          { champion: 'Jinx', playerId: 'p-bot' },
          { champion: 'Nautilus', playerId: 'p-sup' },
          { champion: 'Vi', playerId: 'p-jg' },
        ],
        [
          { champion: 'Rumble', playerId: 'q-top' },
          { champion: 'Ahri', playerId: 'q-mid' },
          { champion: 'Jinx', playerId: 'q-bot' },
          { champion: 'Nautilus', playerId: 'q-sup' },
          { champion: 'Vi', playerId: 'q-jg' },
        ],
        '14.10',
      ),
    ),
  )

  const forked = makeSeries('s-fork', '2026-10-10T12:00:00Z', [
    makeGame(
      1,
      TEAM_1.id,
      [
        { champion: 'Rumble', playerId: 'p-top' },
        { champion: 'Ahri', playerId: 'p-mid' },
        { champion: 'Jinx', playerId: 'p-bot' },
        { champion: 'Nautilus', playerId: 'p-sup' },
        { champion: 'Vi', playerId: 'p-jg' },
      ],
      [
        { champion: 'Ornn', playerId: 'q-top' },
        { champion: 'Ahri', playerId: 'q-mid' },
        { champion: 'Jinx', playerId: 'q-bot' },
        { champion: 'Nautilus', playerId: 'q-sup' },
        { champion: 'Vi', playerId: 'q-jg' },
      ],
      '14.10',
    ),
  ])

  const allSeries = [s14_9, s14_10, forked]
  const scoutingContext = buildLinkedScoutingContext(allSeries, forked, {
    resolver: RESOLVER,
    championsById: CHAMPIONS_BY_ID,
  })!

  it('keeps the picker completely unchanged when the team is not linked', () => {
    const html = renderToStaticMarkup(
      <PoolCellSheet
        cell={{ team: 'team1', role: 'Top', prio: 'High Prio' }}
        teamNames={TEAM_NAMES}
        championIds={[]}
        count={{ total: 0, left: 0 }}
        champions={CATALOG}
        championsById={CHAMPIONS_BY_ID}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        scoutingContext={null}
        onClose={vi.fn()}
        onAddChampion={vi.fn(() => true)}
        onRemoveChampion={vi.fn()}
      />,
    )

    expect(html).not.toContain('Stats:')
    expect(html).not.toContain('>Change<')
    expect(html).not.toContain('>This role<')
    expect(html).not.toContain('data-picker-stat-row')
  })

  it('shows role-scoped stats, widens with All roles, respects lock tags, and emits sr-only speech text', () => {
    const htmlTop = renderToStaticMarkup(
      <PoolCellSheet
        cell={{ team: 'team1', role: 'Top', prio: 'High Prio' }}
        teamNames={TEAM_NAMES}
        championIds={['Ornn']}
        count={{ total: 1, left: 1 }}
        champions={CATALOG}
        championsById={CHAMPIONS_BY_ID}
        lockedIds={new Set(['Rumble'])}
        lockGameMap={new Map([['Rumble', 1]])}
        scoutingContext={scoutingContext}
        scoutingFilter={DEFAULT_SCOUTING_FILTER}
        onClose={vi.fn()}
        onAddChampion={vi.fn(() => true)}
        onRemoveChampion={vi.fn()}
      />,
    )

    // Summary line (no "Stats:" prefix), Change button pinned right, Sort chips visible, all inside scroller
    expect(htmlTop).not.toContain('Stats:')
    expect(htmlTop).toContain('<span>All patches</span><span> · Top</span>')
    expect(htmlTop).toContain('data-picker-summary-row="" class="flex flex-nowrap')
    expect(htmlTop).toContain('max-h-[92dvh]')
    expect(htmlTop).toContain('aria-expanded="false"')
    expect(htmlTop).toContain('>Change<')
    expect(htmlTop).not.toContain('>This role<')
    expect(htmlTop).not.toContain('>All roles<')
    expect(htmlTop).toContain('>Most played<')
    expect(htmlTop).toContain('>Win rate<')
    expect(htmlTop).toContain('>Name<')

    // Controls (summary, Change, Sort, Class) live inside the scrolling area, while the header stays outside
    const scrollerIndex = htmlTop.indexOf('data-sheet-grid-scroller=""')
    expect(scrollerIndex).toBeGreaterThan(-1)
    expect(htmlTop.indexOf('data-sheet-drag-zone=""')).toBeLessThan(
      scrollerIndex,
    )
    expect(htmlTop.indexOf('data-class-filter-row=""')).toBeGreaterThan(
      scrollerIndex,
    )
    expect(htmlTop.indexOf('data-picker-summary-row=""')).toBeGreaterThan(
      scrollerIndex,
    )
    expect(htmlTop.indexOf('data-picker-group="played"')).toBeGreaterThan(
      scrollerIndex,
    )

    // Two separate lists with their own headings
    expect(htmlTop).toContain('data-picker-group="played"')
    expect(htmlTop).toContain('Recorded games in Top')
    expect(htmlTop).toContain('data-picker-group="unplayed"')
    expect(htmlTop).toContain('No recorded games in Top')

    // Rumble (5 games, 4-1 -> 80% vs 75% team -> +5 pts) is first, Ornn (3 games, 2-1) second, zero-game champs in unplayed group
    const rows =
      htmlTop.match(/<li[^>]*data-picker-stat-row=""[^>]*>[\s\S]*?<\/li>/g) ??
      []
    expect(rows).toHaveLength(CATALOG.length)
    expect(rows[0]).toContain('Rumble')
    expect(rows[0]).toContain('Locked · G1')
    expect(rows[0]).toContain('5 games')
    expect(rows[0]).toContain('4–1 · 80%')
    expect(rows[0]).toContain('>+5 pts<')
    expect(rows[0]).toContain(
      ', 5 games, 4 wins 1 loss, 5 points above team average',
    )

    expect(rows[1]).toContain('Ornn')
    expect(rows[1]).toContain('Added')
    expect(rows[1]).toContain('3 games')
    expect(rows[1]).toContain('2–1')

    // Zero-game champion (Ahri in Top cell) appears in unplayed list with NO stats
    const ahriTopRow = rows.find((row) => row.includes('Ahri'))!
    expect(ahriTopRow).not.toContain('games')
    expect(ahriTopRow).not.toContain('wins')

    // Summary line info toggletip explains "pts" when opened
    const htmlInfoOpen = renderToStaticMarkup(
      <PoolCellSheet
        cell={{ team: 'team1', role: 'Top', prio: 'High Prio' }}
        teamNames={TEAM_NAMES}
        championIds={[]}
        count={{ total: 0, left: 0 }}
        champions={CATALOG}
        championsById={CHAMPIONS_BY_ID}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        scoutingContext={scoutingContext}
        scoutingFilter={DEFAULT_SCOUTING_FILTER}
        initialStatsInfoOpen
        onClose={vi.fn()}
        onAddChampion={vi.fn(() => true)}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(htmlInfoOpen).toContain(
      'pts: win rate points compared with this team&#x27;s overall win rate.',
    )

    // Opening Change reveals This role / All roles; All roles updates summary line and unplayed heading
    const htmlAllRoles = renderToStaticMarkup(
      <PoolCellSheet
        cell={{ team: 'team1', role: 'Top', prio: 'High Prio' }}
        teamNames={TEAM_NAMES}
        championIds={[]}
        count={{ total: 0, left: 0 }}
        champions={CATALOG}
        championsById={CHAMPIONS_BY_ID}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        scoutingContext={scoutingContext}
        scoutingFilter={DEFAULT_SCOUTING_FILTER}
        initialRoleScope="all-roles"
        initialChangeOpen
        onClose={vi.fn()}
        onAddChampion={vi.fn(() => true)}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(htmlAllRoles).toContain('>This role<')
    expect(htmlAllRoles).toContain('>All roles<')
    expect(htmlAllRoles).not.toContain('Stats:')
    expect(htmlAllRoles).toContain(
      '<span>All patches</span><span> · All roles</span>',
    )
    expect(htmlAllRoles).toContain('Recorded games in this window')
    expect(htmlAllRoles).toContain('No recorded games in this window')
    const allRolesRows =
      htmlAllRoles.match(
        /<li[^>]*data-picker-stat-row=""[^>]*>[\s\S]*?<\/li>/g,
      ) ?? []
    const ahriAllRow = allRolesRows.find((row) => row.includes('Ahri'))!
    expect(ahriAllRow).toContain('8 games')
    expect(ahriAllRow).toContain('>±0<')

    // Empty-group hiding:
    // 1. Only unplayed champions -> played section & heading are hidden
    const onlyUnplayedHtml = renderToStaticMarkup(
      <PoolCellSheet
        cell={{ team: 'team1', role: 'Top', prio: 'High Prio' }}
        teamNames={TEAM_NAMES}
        championIds={[]}
        count={{ total: 0, left: 0 }}
        champions={CATALOG.filter((c) => c.id === 'Zed')}
        championsById={CHAMPIONS_BY_ID}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        scoutingContext={scoutingContext}
        scoutingFilter={DEFAULT_SCOUTING_FILTER}
        initialSortMode="name"
        onClose={vi.fn()}
        onAddChampion={vi.fn(() => true)}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(onlyUnplayedHtml).not.toContain('data-picker-group="played"')
    expect(onlyUnplayedHtml).not.toContain('Recorded games in Top')
    expect(onlyUnplayedHtml).toContain('data-picker-group="unplayed"')
    expect(onlyUnplayedHtml).toContain('No recorded games in Top')

    // 2. Only played champions -> unplayed section & heading are hidden
    const onlyPlayedHtml = renderToStaticMarkup(
      <PoolCellSheet
        cell={{ team: 'team1', role: 'Top', prio: 'High Prio' }}
        teamNames={TEAM_NAMES}
        championIds={[]}
        count={{ total: 0, left: 0 }}
        champions={CATALOG.filter((c) => c.id === 'Rumble' || c.id === 'Ornn')}
        championsById={CHAMPIONS_BY_ID}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        scoutingContext={scoutingContext}
        scoutingFilter={DEFAULT_SCOUTING_FILTER}
        initialSortMode="name"
        onClose={vi.fn()}
        onAddChampion={vi.fn(() => true)}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(onlyPlayedHtml).toContain('data-picker-group="played"')
    expect(onlyPlayedHtml).toContain('Recorded games in Top')
    expect(onlyPlayedHtml).not.toContain('data-picker-group="unplayed"')
    expect(onlyPlayedHtml).not.toContain('No recorded games in Top')
  })

  it('syncs shared window and roster filter both ways between TeamTendenciesPanel and PoolCellSheet', () => {
    // Start with default shared filter ("all"), update window to "same-patch" as if changed in the panel
    let sharedFilter = DEFAULT_SCOUTING_FILTER
    sharedFilter = scoutingFilterReducer(sharedFilter, {
      type: 'setWindow',
      window: 'same-patch',
    })

    const panelSamePatch = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={forked}
        allSeries={allSeries}
        championsById={CHAMPIONS_BY_ID}
        resolver={RESOLVER}
        selectedWindow={sharedFilter.window}
        onWindowChange={vi.fn()}
        currentRosterOnly={sharedFilter.currentRosterOnly}
        onCurrentRosterOnlyChange={vi.fn()}
      />,
    )
    const pickerSamePatch = renderToStaticMarkup(
      <PoolCellSheet
        cell={{ team: 'team1', role: 'Top', prio: 'High Prio' }}
        teamNames={TEAM_NAMES}
        championIds={[]}
        count={{ total: 0, left: 0 }}
        champions={CATALOG}
        championsById={CHAMPIONS_BY_ID}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        scoutingContext={scoutingContext}
        scoutingFilter={sharedFilter}
        initialChangeOpen
        onClose={vi.fn()}
        onAddChampion={vi.fn(() => true)}
        onRemoveChampion={vi.fn()}
      />,
    )

    // Both reflect Same patch (14.10 = 3 games; in Top only Ornn was played 3 times, Rumble 0 times)
    expect(panelSamePatch).toContain('Based on 3 games, 15 Sept 2026')
    expect(pickerSamePatch).not.toContain('Stats:')
    expect(pickerSamePatch).toContain(
      '<span>Same patch</span><span> · Top</span>',
    )
    expect(pickerSamePatch).toContain('aria-expanded="true"')
    expect(pickerSamePatch).toContain('aria-label="Last 3 patches"')
    const samePatchRows =
      pickerSamePatch.match(
        /<li[^>]*data-picker-stat-row=""[^>]*>[\s\S]*?<\/li>/g,
      ) ?? []
    expect(samePatchRows[0]).toContain('Ornn')
    expect(samePatchRows[0]).toContain('3 games')
    const rumbleSamePatchRow = samePatchRows.find((r) => r.includes('Rumble'))!
    expect(rumbleSamePatchRow).not.toContain('games')

    // Last 3 patches renders visible "Last 3" with accessible "Last 3 patches" and keeps "Current roster"
    const last3Filter = scoutingFilterReducer(
      scoutingFilterReducer(sharedFilter, {
        type: 'setWindow',
        window: 'last-3-patches',
      }),
      { type: 'setCurrentRosterOnly', currentRosterOnly: true },
    )
    const pickerLast3 = renderToStaticMarkup(
      <PoolCellSheet
        cell={{ team: 'team1', role: 'Top', prio: 'High Prio' }}
        teamNames={TEAM_NAMES}
        championIds={[]}
        count={{ total: 0, left: 0 }}
        champions={CATALOG}
        championsById={CHAMPIONS_BY_ID}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        scoutingContext={scoutingContext}
        scoutingFilter={last3Filter}
        onClose={vi.fn()}
        onAddChampion={vi.fn(() => true)}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(pickerLast3).not.toContain('Stats:')
    expect(pickerLast3).toContain(
      '<span aria-hidden="true">Last 3</span><span class="sr-only">Last 3 patches</span>',
    )
    expect(pickerLast3).toContain('<span> · Current roster</span>')
    expect(pickerLast3).toContain('<span> · Top</span>')

    // Change back via the shared reducer (as if changed in the picker's Change drawer) -> panel reflects All patches (8 games)
    sharedFilter = scoutingFilterReducer(sharedFilter, {
      type: 'setWindow',
      window: 'all',
    })
    const panelAll = renderToStaticMarkup(
      <TeamTendenciesPanel
        series={forked}
        allSeries={allSeries}
        championsById={CHAMPIONS_BY_ID}
        resolver={RESOLVER}
        selectedWindow={sharedFilter.window}
        onWindowChange={vi.fn()}
        currentRosterOnly={sharedFilter.currentRosterOnly}
        onCurrentRosterOnlyChange={vi.fn()}
      />,
    )
    expect(panelAll).toContain('Based on 8 games, 1 Aug – 15 Sept 2026')
  })

  it('shows Load data to see scouting or Linked team not found in the picker when a linked team has no data or a missing ID', () => {
    const noDataCtx = buildSeriesScoutingContext({
      allSeries: [],
      linkedTeamIds: { team1: TEAM_1.id },
      forkedImportedSeries: null,
      resolver: RESOLVER,
      championsById: CHAMPIONS_BY_ID,
    })
    const noDataHtml = renderToStaticMarkup(
      <PoolCellSheet
        cell={{ team: 'team1', role: 'Top', prio: 'High Prio' }}
        teamNames={TEAM_NAMES}
        championIds={[]}
        count={{ total: 0, left: 0 }}
        champions={CATALOG}
        championsById={CHAMPIONS_BY_ID}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        scoutingContext={noDataCtx}
        dataLoadProps={{
          isLoading: false,
          errorMessage: null,
          onAddFiles: vi.fn(async () => undefined),
          onLoadHostedData: vi.fn(async () => undefined),
        }}
        onClose={vi.fn()}
        onAddChampion={vi.fn(() => true)}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(noDataHtml).toContain('Load data to see scouting')
    expect(noDataHtml).toContain('Load hosted series data')
    expect(noDataHtml).not.toContain('data-picker-stat-row')

    const notFoundCtx = buildSeriesScoutingContext({
      allSeries,
      linkedTeamIds: { team1: 'team-unknown' },
      forkedImportedSeries: null,
      resolver: RESOLVER,
      championsById: CHAMPIONS_BY_ID,
    })
    const notFoundHtml = renderToStaticMarkup(
      <PoolCellSheet
        cell={{ team: 'team1', role: 'Top', prio: 'High Prio' }}
        teamNames={TEAM_NAMES}
        championIds={[]}
        count={{ total: 0, left: 0 }}
        champions={CATALOG}
        championsById={CHAMPIONS_BY_ID}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        scoutingContext={notFoundCtx}
        onClose={vi.fn()}
        onAddChampion={vi.fn(() => true)}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(notFoundHtml).toContain('Linked team not found in the loaded data')
    expect(notFoundHtml).not.toContain('data-picker-stat-row')
  })

  it('hides "0 of 0 left" in the picker header when the cell is empty and shows the count once populated', () => {
    const emptyHtml = renderToStaticMarkup(
      <PoolCellSheet
        cell={{ team: 'team1', role: 'Top', prio: 'High Prio' }}
        teamNames={TEAM_NAMES}
        championIds={[]}
        count={{ total: 0, left: 0 }}
        champions={CATALOG}
        championsById={CHAMPIONS_BY_ID}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        onClose={vi.fn()}
        onAddChampion={vi.fn(() => true)}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(emptyHtml).not.toContain('0 of 0 left')

    const populatedHtml = renderToStaticMarkup(
      <PoolCellSheet
        cell={{ team: 'team1', role: 'Top', prio: 'High Prio' }}
        teamNames={TEAM_NAMES}
        championIds={['Aatrox', 'Gnar']}
        count={{ total: 2, left: 1 }}
        champions={CATALOG}
        championsById={CHAMPIONS_BY_ID}
        lockedIds={new Set(['Aatrox'])}
        lockGameMap={new Map([['Aatrox', 1]])}
        onClose={vi.fn()}
        onAddChampion={vi.fn(() => true)}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(populatedHtml).toContain('1 of 2 left')
  })
})
