import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Champion } from '../data/championParser'
import {
  createInitialPoolState,
  getPoolSummary,
  poolBoardReducer,
} from './poolBoard'
import { PoolMatrix } from './PoolMatrix'
import { PoolRoleTabs } from './PoolRoleTabs'

const CATALOG: readonly Champion[] = [
  {
    id: 'Hero01',
    name: 'Hero 01',
    iconUrl: 'https://example.test/Hero01.png',
    tags: ['Fighter'],
  },
  {
    id: 'Hero02',
    name: 'Hero 02',
    iconUrl: 'https://example.test/Hero02.png',
    tags: ['Tank'],
  },
  {
    id: 'Hero03',
    name: 'Hero 03',
    iconUrl: 'https://example.test/Hero03.png',
    tags: ['Mage'],
  },
]
const CHAMPIONS_BY_ID = new Map(CATALOG.map((c) => [c.id, c]))
const KNOWN_IDS = new Set(CATALOG.map((c) => c.id))
const TEAM_NAMES = { team1: 'Cinder Hawks', team2: 'Glass Harbor' } as const

describe('PoolMatrix and PoolRoleTabs High Prio status', () => {
  it('shows neutral "Not set yet" with no red warning or dot when every High Prio cell is empty', () => {
    const emptyState = createInitialPoolState()
    const html = renderToStaticMarkup(
      <PoolMatrix
        activeTeam="team1"
        teamNames={TEAM_NAMES}
        poolState={emptyState}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        knownChampionIds={KNOWN_IDS}
        championsById={CHAMPIONS_BY_ID}
        onSelectTeam={vi.fn()}
        onOpenCell={vi.fn()}
        onRemoveChampion={vi.fn()}
      />,
    )

    expect(html).toContain('Not set yet')
    expect(html).not.toContain('No High Prio left')
    expect(html).not.toContain('bg-error-container')
    expect(html).not.toContain('data-role-warning-dot')
    expect(html).not.toContain('no High Prio left')
    expect(html).not.toContain('0 of 0 left')
  })

  it('shows red "No High Prio left" only when filled and all locked, and shows neither when one is available', () => {
    let state = createInitialPoolState()
    // Top: empty -> Not set yet
    // Jungle: Hero01 (locked) -> No High Prio left
    state = poolBoardReducer(state, {
      type: 'selectCell',
      cell: { team: 'team1', role: 'Jungle', prio: 'High Prio' },
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'Hero01',
    })
    // Mid: Hero02 (locked) + Hero03 (available) -> neither
    state = poolBoardReducer(state, {
      type: 'selectCell',
      cell: { team: 'team1', role: 'Mid', prio: 'High Prio' },
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'Hero02',
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'Hero03',
    })

    const lockedIds = new Set(['Hero01', 'Hero02'])
    const lockGameMap = new Map([
      ['Hero01', 1],
      ['Hero02', 1],
    ])
    const summary = getPoolSummary(state.pools, 'team1', lockedIds, KNOWN_IDS)

    // Desktop matrix table headers
    const matrixHtml = renderToStaticMarkup(
      <PoolMatrix
        activeTeam="team1"
        teamNames={TEAM_NAMES}
        poolState={state}
        lockedIds={lockedIds}
        lockGameMap={lockGameMap}
        knownChampionIds={KNOWN_IDS}
        championsById={CHAMPIONS_BY_ID}
        onSelectTeam={vi.fn()}
        onOpenCell={vi.fn()}
        onRemoveChampion={vi.fn()}
      />,
    )
    const desktopHeaderMatch = matrixHtml.match(/<thead>[\s\S]*?<\/thead>/)
    expect(desktopHeaderMatch).not.toBeNull()
    const thead = desktopHeaderMatch![0]
    // 3 empty roles (Top, Bot, Support) -> 3 "Not set yet", 1 depleted (Jungle) -> 1 "No High Prio left", 1 available (Mid) -> neither
    expect(thead.match(/Not set yet/g) ?? []).toHaveLength(3)
    expect(thead.match(/No High Prio left/g) ?? []).toHaveLength(1)
    expect(matrixHtml).not.toContain('0 of 0 left')
    expect(matrixHtml).toContain('0 of 1 left')
    expect(matrixHtml).toContain('1 of 2 left')

    // Mobile role tabs: only Jungle gets warning dot and accessible warning name
    const topTabHtml = renderToStaticMarkup(
      <PoolRoleTabs
        activeTeam="team1"
        activeTeamName={TEAM_NAMES.team1}
        pools={state.pools}
        summary={summary}
        lockedIds={lockedIds}
        lockGameMap={lockGameMap}
        championsById={CHAMPIONS_BY_ID}
        initialActiveRole="Top"
        onOpenCell={vi.fn()}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(topTabHtml.match(/data-role-warning-dot=""/g) ?? []).toHaveLength(1)
    expect(topTabHtml).toContain('aria-label="Jungle, no High Prio left"')
    expect(topTabHtml).toContain('aria-label="Top"')
    expect(topTabHtml).toContain('aria-label="Mid"')
    expect(topTabHtml).toContain('Not set yet')
    expect(topTabHtml).not.toContain('No High Prio left')
    expect(topTabHtml).not.toContain('0 of 0 left')

    const jungleTabHtml = renderToStaticMarkup(
      <PoolRoleTabs
        activeTeam="team1"
        activeTeamName={TEAM_NAMES.team1}
        pools={state.pools}
        summary={summary}
        lockedIds={lockedIds}
        lockGameMap={lockGameMap}
        championsById={CHAMPIONS_BY_ID}
        initialActiveRole="Jungle"
        onOpenCell={vi.fn()}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(jungleTabHtml).toContain('No High Prio left')
    expect(jungleTabHtml).not.toContain('Not set yet')

    const midTabHtml = renderToStaticMarkup(
      <PoolRoleTabs
        activeTeam="team1"
        activeTeamName={TEAM_NAMES.team1}
        pools={state.pools}
        summary={summary}
        lockedIds={lockedIds}
        lockGameMap={lockGameMap}
        championsById={CHAMPIONS_BY_ID}
        initialActiveRole="Mid"
        onOpenCell={vi.fn()}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(midTabHtml).not.toContain('No High Prio left')
    expect(midTabHtml).not.toContain('Not set yet')
    expect(midTabHtml).not.toContain('0 of 0 left')
    expect(midTabHtml).toContain('1 of 2 left')
  })

  it('shows Opponent tags only when the other team is linked and picked a champion in >= 3 games, with an info toggletip explaining the rule', () => {
    let state = createInitialPoolState()
    state = poolBoardReducer(state, {
      type: 'selectCell',
      cell: { team: 'team1', role: 'Top', prio: 'High Prio' },
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'Hero01',
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'Hero02',
    })

    // Unlinked -> no tags and no opponent info button
    const unlinkedHtml = renderToStaticMarkup(
      <PoolMatrix
        activeTeam="team1"
        teamNames={TEAM_NAMES}
        poolState={state}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        knownChampionIds={KNOWN_IDS}
        championsById={CHAMPIONS_BY_ID}
        hasLinkedOpponent={false}
        onSelectTeam={vi.fn()}
        onOpenCell={vi.fn()}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(unlinkedHtml).not.toContain('data-opponent-tag')
    expect(unlinkedHtml).not.toContain('About opponent tags')

    // Linked: Hero01 has 3 opponent games (tagged), Hero02 has 2 (not tagged)
    const linkedClosedHtml = renderToStaticMarkup(
      <PoolMatrix
        activeTeam="team1"
        teamNames={TEAM_NAMES}
        poolState={state}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        knownChampionIds={KNOWN_IDS}
        championsById={CHAMPIONS_BY_ID}
        hasLinkedOpponent
        opponentGamesByChampionId={
          new Map([
            ['Hero01', 3],
            ['Hero02', 2],
          ])
        }
        onSelectTeam={vi.fn()}
        onOpenCell={vi.fn()}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(linkedClosedHtml).toContain(
      '<span aria-hidden="true">Opp 3</span><span class="sr-only">Opponent picked in 3 games</span>',
    )
    expect(linkedClosedHtml).not.toContain('Opp 2')
    expect(linkedClosedHtml).toContain('aria-label="About opponent tags"')
    expect(linkedClosedHtml).toContain('aria-expanded="false"')
    expect(linkedClosedHtml).not.toContain(
      'Opp X: the other team picked this champion in X games, in any role, in the current window.',
    )

    // Info toggletip expanded shows the exact rule text
    const linkedOpenHtml = renderToStaticMarkup(
      <PoolMatrix
        activeTeam="team1"
        teamNames={TEAM_NAMES}
        poolState={state}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        knownChampionIds={KNOWN_IDS}
        championsById={CHAMPIONS_BY_ID}
        hasLinkedOpponent
        opponentGamesByChampionId={new Map([['Hero01', 12]])}
        initialOpponentInfoOpen
        onSelectTeam={vi.fn()}
        onOpenCell={vi.fn()}
        onRemoveChampion={vi.fn()}
      />,
    )
    expect(linkedOpenHtml).toContain(
      '<span aria-hidden="true">Opp 12</span><span class="sr-only">Opponent picked in 12 games</span>',
    )
    expect(linkedOpenHtml).toContain('aria-expanded="true"')
    expect(linkedOpenHtml).toContain(
      'Opp X: the other team picked this champion in X games, in any role, in the current window.',
    )
  })

  it('renders tagged chips as two lines with Opp on line 2, untagged chips as one line, top-aligned in cells, and preserves ellipsis and full accessible names', () => {
    const longCatalog: readonly Champion[] = [
      {
        id: 'LongChampion',
        name: 'Celestial Starforger',
        iconUrl: 'https://example.test/LongChampion.png',
        tags: ['Mage'],
      },
      {
        id: 'ShortChampion',
        name: 'Koi',
        iconUrl: 'https://example.test/ShortChampion.png',
        tags: ['Tank'],
      },
    ]
    const longById = new Map(longCatalog.map((c) => [c.id, c]))
    const longKnownIds = new Set(longCatalog.map((c) => c.id))
    let state = createInitialPoolState()
    state = poolBoardReducer(state, {
      type: 'selectCell',
      cell: { team: 'team1', role: 'Mid', prio: 'High Prio' },
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'LongChampion',
    })
    state = poolBoardReducer(state, {
      type: 'addChampion',
      championId: 'ShortChampion',
    })

    const html = renderToStaticMarkup(
      <PoolMatrix
        activeTeam="team1"
        teamNames={TEAM_NAMES}
        poolState={state}
        lockedIds={new Set()}
        lockGameMap={new Map()}
        knownChampionIds={longKnownIds}
        championsById={longById}
        hasLinkedOpponent
        opponentGamesByChampionId={new Map([['LongChampion', 12]])}
        onSelectTeam={vi.fn()}
        onOpenCell={vi.fn()}
        onRemoveChampion={vi.fn()}
      />,
    )

    // Cells align chips of differing heights to the top
    expect(html).toContain('flex flex-wrap items-start gap-1.5')

    const chipItems =
      html.match(/<li title="[^"]*" class="[^"]*">[\s\S]*?<\/li>/g) ?? []
    expect(chipItems.length).toBeGreaterThanOrEqual(2)

    const taggedChip = chipItems.find((chip) =>
      chip.includes('Celestial Starforger'),
    )!
    const untaggedChip = chipItems.find((chip) => chip.includes('>Koi<'))!

    // Tagged chip: two-line flex-col layout with primary row (portrait, name, ×) and Opp 12 on line 2
    expect(taggedChip).toContain('flex-col')
    expect(taggedChip).not.toContain('data-chip-trailing')
    const primaryRowIndex = taggedChip.indexOf('data-chip-primary-row=""')
    const nameIndex = taggedChip.indexOf('data-chip-name=""')
    const closeIndex = taggedChip.indexOf(
      'aria-label="Remove Celestial Starforger from Cinder Hawks Mid High Prio"',
    )
    const oppTagIndex = taggedChip.indexOf('data-opponent-tag=""')
    expect(primaryRowIndex).toBeGreaterThan(-1)
    expect(nameIndex).toBeGreaterThan(primaryRowIndex)
    expect(closeIndex).toBeGreaterThan(nameIndex)
    expect(oppTagIndex).toBeGreaterThan(closeIndex)
    expect(taggedChip).toContain('https://example.test/LongChampion.png')
    expect(taggedChip).toContain('min-w-0 flex-1 truncate')
    expect(taggedChip).toContain('>Celestial Starforger<')
    expect(taggedChip).toContain(
      '<span aria-hidden="true">Opp 12</span><span class="sr-only">Opponent picked in 12 games</span>',
    )
    expect(taggedChip).not.toContain('Opp: 12')

    // Untagged chip: single-line h-8 layout with no second line and same ellipsis + full accessible name
    expect(untaggedChip).toContain('h-8')
    expect(untaggedChip).not.toContain('flex-col')
    expect(untaggedChip).not.toContain('data-chip-primary-row')
    expect(untaggedChip).not.toContain('data-opponent-tag')
    expect(untaggedChip).toContain('min-w-0 flex-1 truncate')
    expect(untaggedChip).toContain(
      'aria-label="Remove Koi from Cinder Hawks Mid High Prio"',
    )
  })
})
