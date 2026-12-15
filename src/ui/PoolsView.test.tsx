import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Champion } from '../data/championParser'
import { createChampionNameResolver } from '../data/championResolver'
import type {
  ImportedGame,
  ImportedSeries,
  ImportedTeam,
} from '../data/seriesImport'
import { createSeries, recordGame } from '../engine/rules'
import { createInitialPoolState, poolBoardReducer } from './poolBoard'
import { PoolsView } from './PoolsView'
import {
  buildSeriesScoutingContext,
  DEFAULT_SCOUTING_FILTER,
} from './scoutingFilter'
import { getLockGameMap } from './vault'

const TEAM_1: ImportedTeam = { id: 'team-ch', name: 'Cinder Hawks' }
const TEAM_2: ImportedTeam = { id: 'team-gh', name: 'Glass Harbor' }

const CATALOG: readonly Champion[] = [
  { id: 'Rumble', name: 'Rumble', iconUrl: 'https://example.test/Rumble.png', tags: ['Fighter'] },
  { id: 'Ornn', name: 'Ornn', iconUrl: 'https://example.test/Ornn.png', tags: ['Tank'] },
  { id: 'Vi', name: 'Vi', iconUrl: 'https://example.test/Vi.png', tags: ['Fighter'] },
  { id: 'Ahri', name: 'Ahri', iconUrl: 'https://example.test/Ahri.png', tags: ['Mage'] },
  { id: 'Jinx', name: 'Jinx', iconUrl: 'https://example.test/Jinx.png', tags: ['Marksman'] },
  { id: 'Nautilus', name: 'Nautilus', iconUrl: 'https://example.test/Nautilus.png', tags: ['Tank'] },
  { id: 'Gnar', name: 'Gnar', iconUrl: 'https://example.test/Gnar.png', tags: ['Fighter'] },
  { id: 'Sejuani', name: 'Sejuani', iconUrl: 'https://example.test/Sejuani.png', tags: ['Tank'] },
  { id: 'Orianna', name: 'Orianna', iconUrl: 'https://example.test/Orianna.png', tags: ['Mage'] },
  { id: 'Varus', name: 'Varus', iconUrl: 'https://example.test/Varus.png', tags: ['Marksman'] },
  { id: 'Rakan', name: 'Rakan', iconUrl: 'https://example.test/Rakan.png', tags: ['Support'] },
]
const CHAMPIONS_BY_ID = new Map(CATALOG.map((c) => [c.id, c]))
const RESOLVER = createChampionNameResolver(CATALOG)

function makeGame(
  gameNumber: number,
  winnerTeamId: string,
  t1Top: string,
  patch: string,
): ImportedGame {
  return {
    gameNumber,
    finished: true,
    winnerTeamId,
    picksByTeamId: {
      [TEAM_1.id]: [t1Top, 'Vi', 'Ahri', 'Jinx', 'Nautilus'],
      [TEAM_2.id]: ['Gnar', 'Sejuani', 'Orianna', 'Varus', 'Rakan'],
    },
    playerPicksByTeamId: {
      [TEAM_1.id]: [
        { champion: t1Top, playerId: 'p-top' },
        { champion: 'Vi', playerId: 'p-jg' },
        { champion: 'Ahri', playerId: 'p-mid' },
        { champion: 'Jinx', playerId: 'p-bot' },
        { champion: 'Nautilus', playerId: 'p-sup' },
      ],
      [TEAM_2.id]: [
        { champion: 'Gnar', playerId: 'q-top' },
        { champion: 'Sejuani', playerId: 'q-jg' },
        { champion: 'Orianna', playerId: 'q-mid' },
        { champion: 'Varus', playerId: 'q-bot' },
        { champion: 'Rakan', playerId: 'q-sup' },
      ],
    },
    patch,
  }
}

function makeImportedSeries(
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

const DATA_LOAD_PROPS = {
  isLoading: false,
  errorMessage: null,
  onAddFiles: vi.fn(async () => undefined),
  onLoadHostedData: vi.fn(async () => undefined),
}

describe('PoolsView scouting integration', () => {
  const s1 = makeImportedSeries('s-1', '2026-08-10T12:00:00Z', [
    makeGame(1, TEAM_1.id, 'Rumble', '14.9'),
    makeGame(2, TEAM_1.id, 'Rumble', '14.9'),
    makeGame(3, TEAM_2.id, 'Rumble', '14.9'),
  ])
  const s2 = makeImportedSeries('s-2', '2026-10-01T12:00:00Z', [
    makeGame(1, TEAM_1.id, 'Ornn', '14.10'),
  ])
  const allSeries = [s1, s2]

  it('shows neither-linked prompt with no tendencies panel when neither team is linked', () => {
    const freshSeries = createSeries(3, 'My Hawks', 'My Harbor')
    const ctx = buildSeriesScoutingContext({
      allSeries,
      linkedTeamIds: {},
      forkedImportedSeries: null,
      resolver: RESOLVER,
      championsById: CHAMPIONS_BY_ID,
    })

    const html = renderToStaticMarkup(
      <PoolsView
        series={freshSeries}
        champions={CATALOG}
        lockGameMap={getLockGameMap(freshSeries)}
        poolState={createInitialPoolState()}
        scoutingContext={ctx}
        scoutingFilter={DEFAULT_SCOUTING_FILTER}
        dataLoadProps={DATA_LOAD_PROPS}
        onOpenSeriesSettings={vi.fn()}
        onPoolAction={vi.fn()}
      />,
    )

    expect(html).toContain(
      'Link teams in series settings to see scouting data',
    )
    expect(html).toContain('>Series settings<')
    expect(html).not.toContain('Team tendencies')
  })

  it('shows fresh-series tendencies below the matrix with a synced switcher, uses planner locks, and handles partial links', () => {
    let freshSeries = createSeries(3, 'Custom Hawks', 'Custom Harbor')
    const recorded = recordGame(freshSeries, {
      gameNumber: 1,
      picks: {
        team1: ['Rumble', 'Vi', 'Ahri', 'Jinx', 'Nautilus'],
        team2: ['Gnar', 'Sejuani', 'Orianna', 'Varus', 'Rakan'],
      },
      winner: 'team1',
    })
    if (!recorded.ok) throw new Error('Expected game 1 to record')
    freshSeries = recorded.value

    // Add Rumble to team2's pool so we verify Opp tag appears in team2's matrix when only team1 is linked
    let poolState = createInitialPoolState()
    poolState = poolBoardReducer(poolState, {
      type: 'selectCell',
      cell: { team: 'team2', role: 'Top', prio: 'High Prio' },
    })
    poolState = poolBoardReducer(poolState, {
      type: 'addChampion',
      championId: 'Rumble',
    })

    // Only team1 linked
    const partialCtx = buildSeriesScoutingContext({
      allSeries,
      linkedTeamIds: { team1: TEAM_1.id },
      forkedImportedSeries: null,
      resolver: RESOLVER,
      championsById: CHAMPIONS_BY_ID,
    })

    // Active team = team1 (linked) -> shows tendencies panel WITH synced team switcher, all 4 games (no cutoff), Game 2 availability, Rumble locked from Game 1
    const team1Html = renderToStaticMarkup(
      <PoolsView
        series={freshSeries}
        champions={CATALOG}
        lockGameMap={getLockGameMap(freshSeries)}
        poolState={poolState}
        scoutingContext={partialCtx}
        scoutingFilter={DEFAULT_SCOUTING_FILTER}
        initialActiveTeam="team1"
        dataLoadProps={DATA_LOAD_PROPS}
        onOpenSeriesSettings={vi.fn()}
        onPoolAction={vi.fn()}
      />,
    )
    expect(team1Html).toContain('Team tendencies')
    expect(team1Html).toContain('aria-label="Select team pool"')
    expect(team1Html).toContain('aria-label="Select team tendencies"')
    const team1CheckedRadios = (
      team1Html.match(/<input[^>]*type="radio"[^>]*>/g) ?? []
    ).filter((tag) => tag.includes('checked'))
    expect(team1CheckedRadios).toHaveLength(2)
    expect(team1CheckedRadios.every((tag) => tag.includes('value="team1"'))).toBe(
      true,
    )
    expect(team1Html).toContain('Availability for Game 2 of this series')
    expect(team1Html).toContain('Based on 4 games')
    expect(team1Html).toContain('Locked in this series')

    // Active team = team2 (unlinked) -> both switchers stay synced on team2, shows unlinked message + Link team button, AND Opp 3 tag for team1's Rumble in team2's matrix!
    const team2Html = renderToStaticMarkup(
      <PoolsView
        series={freshSeries}
        champions={CATALOG}
        lockGameMap={getLockGameMap(freshSeries)}
        poolState={poolState}
        scoutingContext={partialCtx}
        scoutingFilter={DEFAULT_SCOUTING_FILTER}
        initialActiveTeam="team2"
        dataLoadProps={DATA_LOAD_PROPS}
        onOpenSeriesSettings={vi.fn()}
        onPoolAction={vi.fn()}
      />,
    )
    expect(team2Html).toContain('aria-label="Select team pool"')
    expect(team2Html).toContain('aria-label="Select team tendencies"')
    const team2CheckedRadios = (
      team2Html.match(/<input[^>]*type="radio"[^>]*>/g) ?? []
    ).filter((tag) => tag.includes('checked'))
    expect(team2CheckedRadios).toHaveLength(2)
    expect(team2CheckedRadios.every((tag) => tag.includes('value="team2"'))).toBe(
      true,
    )
    expect(team2Html).toContain(
      'This team isn&#x27;t linked to the loaded data',
    )
    expect(team2Html).toContain('>Link team<')
    expect(team2Html).toContain('>Opp 3<')
  })

  it('shows Load data to see scouting when linked without loaded data, and not-found message when stored ID is missing', () => {
    const freshSeries = createSeries(3, 'Custom Hawks', 'Custom Harbor')

    const noDataCtx = buildSeriesScoutingContext({
      allSeries: [],
      linkedTeamIds: { team1: TEAM_1.id },
      forkedImportedSeries: null,
      resolver: RESOLVER,
      championsById: CHAMPIONS_BY_ID,
    })
    const noDataHtml = renderToStaticMarkup(
      <PoolsView
        series={freshSeries}
        champions={CATALOG}
        lockGameMap={getLockGameMap(freshSeries)}
        poolState={createInitialPoolState()}
        scoutingContext={noDataCtx}
        scoutingFilter={DEFAULT_SCOUTING_FILTER}
        dataLoadProps={DATA_LOAD_PROPS}
        onOpenSeriesSettings={vi.fn()}
        onPoolAction={vi.fn()}
      />,
    )
    expect(noDataHtml).toContain('Load data to see scouting')
    expect(noDataHtml).toContain('Load hosted series data')
    expect(noDataHtml).toContain('Add files')

    const missingIdCtx = buildSeriesScoutingContext({
      allSeries,
      linkedTeamIds: { team1: 'team-missing-id' },
      forkedImportedSeries: null,
      resolver: RESOLVER,
      championsById: CHAMPIONS_BY_ID,
    })
    const missingIdHtml = renderToStaticMarkup(
      <PoolsView
        series={freshSeries}
        champions={CATALOG}
        lockGameMap={getLockGameMap(freshSeries)}
        poolState={createInitialPoolState()}
        scoutingContext={missingIdCtx}
        scoutingFilter={DEFAULT_SCOUTING_FILTER}
        dataLoadProps={DATA_LOAD_PROPS}
        onOpenSeriesSettings={vi.fn()}
        onPoolAction={vi.fn()}
      />,
    )
    expect(missingIdHtml).toContain('Linked team not found in the loaded data')
  })
})
