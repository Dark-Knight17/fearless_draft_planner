import { describe, expect, it } from 'vitest'
import {
  CHAMPION_GRID_LIST_CLASSES,
  getChampionGridColumnCount,
  getChampionTileAccessibleDescription,
  getChampionTileAriaLabel,
  getChampionTilePresentation,
  shouldRenderTileStatusLine,
} from './championTileClasses'
import type { ChampionTileStatus } from './championTileClasses'

const FORBIDDEN_TOKEN_PATTERN =
  /\b(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-|#[0-9a-fA-F]{3,8}\b|\b(?:dark|light):|\brounded-(?:sm|md|lg|xl|2xl|3xl)\b|\btext-(?:xs|sm|base|lg|xl|2xl)\b|\b(?:sm|md|lg|xl|2xl):/

describe('champion grid and tile layout helpers', () => {
  it('uses auto-fill minmax with the shared --champion-tile-min-width variable and 8px gap', () => {
    expect(CHAMPION_GRID_LIST_CLASSES).toContain('--champion-tile-min-width')
    expect(CHAMPION_GRID_LIST_CLASSES).toContain('auto-fill')
    expect(CHAMPION_GRID_LIST_CLASSES).toContain('gap-2')
  })

  it('computes expected column counts for compact and medium-up container widths', () => {
    expect(getChampionGridColumnCount(264, false)).toBe(3)
    expect(getChampionGridColumnCount(304, false)).toBe(4)
    expect(getChampionGridColumnCount(356, false)).toBe(5)
    expect(getChampionGridColumnCount(528, true)).toBe(6)
    expect(getChampionGridColumnCount(768, true)).toBe(9)
    expect(getChampionGridColumnCount(1080, true)).toBe(13)
  })

  it('renders a status line only when a status label is present', () => {
    expect(shouldRenderTileStatusLine(null)).toBe(false)
    expect(shouldRenderTileStatusLine('Picked')).toBe(true)
    expect(shouldRenderTileStatusLine('Banned')).toBe(true)
    expect(shouldRenderTileStatusLine('G1')).toBe(true)
  })
})

describe('getChampionTilePresentation', () => {
  it('renders available tiles with a selected slot as interactive with compact surface-container styling and no empty status line', () => {
    const presentation = getChampionTilePresentation({
      status: { kind: 'available' },
      selectedTeam: 'team1',
    })

    expect(presentation.markerTeam).toBeNull()
    expect(presentation.overlayIcon).toBeNull()
    expect(presentation.overlayClasses).toBeNull()
    expect(presentation.statusIcon).toBeNull()
    expect(presentation.statusLabel).toBeNull()
    expect(presentation.showStatusLine).toBe(false)
    expect(presentation.tileClasses).toContain('bg-surface-container')
    expect(presentation.tileClasses).toContain('rounded-small')
    expect(presentation.tileClasses).toContain('p-1.5')
    expect(presentation.tileClasses).toContain('isolate')
    expect(presentation.tileClasses).toContain('focus-ring')
    expect(presentation.tileClasses).toContain('state-layer')
    expect(presentation.tileClasses).toContain('cursor-pointer')
    expect(presentation.tileClasses).toContain('duration-[var(--duration-short4)]')
    expect(presentation.tileClasses).toContain('ease-standard')
    expect(presentation.imageClasses).not.toContain('grayscale')
    expect(presentation.imageClasses).not.toContain('opacity-75')
    expect(presentation.nameClasses).toContain('text-label-small')
    expect(presentation.nameClasses).toContain('truncate')
    expect(presentation.nameClasses).toContain('text-on-surface')
    expect(presentation.statusLabelClasses).toContain('text-label-small')
    expect(presentation.statusLabelClasses).toContain('whitespace-nowrap')
  })

  it('makes available tiles look inactive and omits state-layer when no slot is selected', () => {
    const presentation = getChampionTilePresentation({
      status: { kind: 'available' },
      selectedTeam: null,
    })

    expect(presentation.statusLabel).toBeNull()
    expect(presentation.showStatusLine).toBe(false)
    expect(presentation.tileClasses).not.toContain('state-layer')
    expect(presentation.tileClasses).toContain('cursor-default')
    expect(presentation.tileClasses).toContain('focus-ring')
    expect(presentation.imageClasses).toContain('opacity-75')
    expect(presentation.nameClasses).toContain('text-on-surface-variant')
  })

  it('renders a compact lock icon and GN label on available tiles that are series-locked in Pools', () => {
    const presentation = getChampionTilePresentation({
      status: { kind: 'available' },
      selectedTeam: 'team2',
      lockedGameNumber: 2,
    })

    expect(presentation.statusIcon).toBe('lock')
    expect(presentation.statusLabel).toBe('G2')
    expect(presentation.showStatusLine).toBe(true)
    expect(presentation.tileClasses).toContain('state-layer')
  })

  it('maps picked tiles for team1 and team2 to 3px team rings, corner TeamMarker, check icon, Picked label, and full-colour icon', () => {
    const team1Picked = getChampionTilePresentation({
      status: { kind: 'picked', team: 'team1' },
      selectedTeam: 'team1',
    })
    const team2Picked = getChampionTilePresentation({
      status: { kind: 'picked', team: 'team2' },
      selectedTeam: 'team1',
    })

    expect(team1Picked.markerTeam).toBe('team1')
    expect(team1Picked.statusIcon).toBe('check')
    expect(team1Picked.statusLabel).toBe('Picked')
    expect(team1Picked.overlayIcon).toBeNull()
    expect(team1Picked.tileClasses).toContain('ring-3')
    expect(team1Picked.tileClasses).toContain('ring-team1')
    expect(team1Picked.tileClasses).not.toContain('state-layer')
    expect(team1Picked.imageClasses).not.toContain('grayscale')
    expect(team1Picked.imageClasses).not.toContain('opacity-50')

    expect(team2Picked.markerTeam).toBe('team2')
    expect(team2Picked.statusIcon).toBe('check')
    expect(team2Picked.statusLabel).toBe('Picked')
    expect(team2Picked.tileClasses).toContain('ring-3')
    expect(team2Picked.tileClasses).toContain('ring-team2')
  })

  it('supports PoolsView added status with team ring, check icon, Added label, and no TeamMarker', () => {
    const team1Added = getChampionTilePresentation({
      status: { kind: 'added', team: 'team1' },
      selectedTeam: 'team1',
    })
    const team2Added = getChampionTilePresentation({
      status: { kind: 'added', team: 'team2' },
      selectedTeam: 'team2',
    })

    expect(team1Added.markerTeam).toBeNull()
    expect(team1Added.statusIcon).toBe('check')
    expect(team1Added.statusLabel).toBe('Added')
    expect(team1Added.tileClasses).toContain('ring-3')
    expect(team1Added.tileClasses).toContain('ring-team1')

    expect(team2Added.markerTeam).toBeNull()
    expect(team2Added.statusIcon).toBe('check')
    expect(team2Added.statusLabel).toBe('Added')
    expect(team2Added.tileClasses).toContain('ring-3')
    expect(team2Added.tileClasses).toContain('ring-team2')
  })

  it('maps banned tiles to grayscale icon, block circle overlay, struck-through name, Banned label, and banning TeamMarker', () => {
    const banned = getChampionTilePresentation({
      status: { kind: 'banned', team: 'team1' },
      selectedTeam: 'team2',
    })

    expect(banned.markerTeam).toBe('team1')
    expect(banned.overlayIcon).toBe('block')
    expect(banned.overlayClasses).toContain('rounded-full')
    expect(banned.statusIcon).toBeNull()
    expect(banned.statusLabel).toBe('Banned')
    expect(banned.tileClasses).not.toContain('state-layer')
    expect(banned.imageClasses).toContain('grayscale')
    expect(banned.nameClasses).toContain('line-through')
  })

  it('maps locked tiles to grayscale dimmed icon, lock overlay, lock status icon + GN label, normal text contrast, and no TeamMarker', () => {
    const lockedWithGame = getChampionTilePresentation({
      status: { kind: 'locked' },
      selectedTeam: 'team1',
      lockedGameNumber: 3,
    })
    const lockedWithoutGame = getChampionTilePresentation({
      status: { kind: 'locked' },
      selectedTeam: null,
    })

    expect(lockedWithGame.markerTeam).toBeNull()
    expect(lockedWithGame.overlayIcon).toBe('lock')
    expect(lockedWithGame.overlayClasses).toContain('rounded-full')
    expect(lockedWithGame.overlayClasses).toContain('bg-scrim/')
    expect(lockedWithGame.statusIcon).toBe('lock')
    expect(lockedWithGame.statusLabel).toBe('G3')
    expect(lockedWithGame.imageClasses).toContain('grayscale')
    expect(lockedWithGame.imageClasses).toContain('opacity-50')
    expect(lockedWithGame.nameClasses).toContain('text-on-surface')
    expect(lockedWithGame.nameClasses).not.toContain('text-on-surface-variant')
    expect(lockedWithGame.nameClasses).not.toContain('line-through')
    expect(lockedWithGame.statusLabelClasses).toContain('text-on-surface')
    expect(lockedWithGame.statusLabelClasses).not.toContain(
      'text-on-surface-variant',
    )

    expect(lockedWithoutGame.statusIcon).toBe('lock')
    expect(lockedWithoutGame.statusLabel).toBe('Locked')
  })

  it('uses only M3 token classes across all statuses with zero raw palette, hex, or raw Tailwind scale classes', () => {
    const cases = [
      getChampionTilePresentation({
        status: { kind: 'available' },
        selectedTeam: null,
      }),
      getChampionTilePresentation({
        status: { kind: 'available' },
        selectedTeam: 'team1',
      }),
      getChampionTilePresentation({
        status: { kind: 'picked', team: 'team1' },
        selectedTeam: 'team1',
      }),
      getChampionTilePresentation({
        status: { kind: 'added', team: 'team2' },
        selectedTeam: 'team2',
      }),
      getChampionTilePresentation({
        status: { kind: 'banned', team: 'team2' },
        selectedTeam: 'team1',
      }),
      getChampionTilePresentation({
        status: { kind: 'locked' },
        selectedTeam: 'team1',
        lockedGameNumber: 1,
      }),
    ]

    for (const item of cases) {
      const joined = [
        item.tileClasses,
        item.imageClasses,
        item.overlayClasses ?? '',
        item.nameClasses,
        item.statusLabelClasses,
      ].join(' ')
      expect(joined).not.toMatch(FORBIDDEN_TOKEN_PATTERN)
    }
  })
})

describe('getChampionTileAriaLabel', () => {
  function getLabel(
    status: ChampionTileStatus,
    lockedGameNumber?: number,
  ): string {
    const presentation = getChampionTilePresentation({
      status,
      selectedTeam: 'team1',
      lockedGameNumber,
    })
    return getChampionTileAriaLabel(
      'Ahri',
      presentation.statusLabel,
      lockedGameNumber,
    )
  }

  it('includes the visible GN label and full lock game phrase for a locked champion', () => {
    expect(getLabel({ kind: 'locked' }, 1)).toBe('Ahri, G1, locked in Game 1')
    expect(getLabel({ kind: 'locked' })).toBe('Ahri, Locked')
  })

  it('uses the exact visible label for a picked champion', () => {
    expect(getLabel({ kind: 'picked', team: 'team2' })).toBe('Ahri, Picked')
  })

  it('uses the exact visible label for a banned champion', () => {
    expect(getLabel({ kind: 'banned', team: 'team1' })).toBe('Ahri, Banned')
  })

  it('uses the exact visible label for a champion added to a pool even when series-locked', () => {
    expect(getLabel({ kind: 'added', team: 'team2' })).toBe('Ahri, Added')
    expect(getLabel({ kind: 'added', team: 'team2' }, 1)).toBe('Ahri, Added')
  })

  it('includes the visible GN label and lock game phrase when an available tile is series-locked', () => {
    expect(getLabel({ kind: 'available' }, 2)).toBe(
      'Ahri, G2, locked in Game 2',
    )
  })

  it('names an available champion when no status label is visible', () => {
    expect(getLabel({ kind: 'available' })).toBe('Ahri, Available')
  })
})

describe('getChampionTileAccessibleDescription', () => {
  const teamNames = { team1: 'Cinder Hawks', team2: 'Glass Harbor' }

  function getDescription(
    status: ChampionTileStatus,
    options: { lockedGameNumber?: number; selectedTeam?: 'team1' | 'team2' | null } = {},
  ): string | null {
    return getChampionTileAccessibleDescription({
      status,
      teamNames,
      selectedTeam:
        options.selectedTeam === undefined ? 'team1' : options.selectedTeam,
      lockedGameNumber: options.lockedGameNumber,
      unselectedTargetLabel: 'cell',
    })
  }

  it('describes the owning team for picked champions', () => {
    expect(getDescription({ kind: 'picked', team: 'team2' })).toBe(
      'Picked by Glass Harbor this game.',
    )
  })

  it('describes the owning team for banned champions', () => {
    expect(getDescription({ kind: 'banned', team: 'team1' })).toBe(
      'Banned by Cinder Hawks this game.',
    )
  })

  it('describes the series lock and game number', () => {
    expect(getDescription({ kind: 'locked' }, { lockedGameNumber: 1 })).toBe(
      'Locked for the rest of the series (picked in Game 1).',
    )
  })

  it('describes an added champion', () => {
    expect(getDescription({ kind: 'added', team: 'team1' })).toBe(
      'Already added to this cell.',
    )
  })

  it('includes lock details and target guidance for an unselected pool cell', () => {
    expect(
      getDescription(
        { kind: 'available' },
        { lockedGameNumber: 2, selectedTeam: null },
      ),
    ).toBe(
      'Locked for the rest of the series (picked in Game 2). Select a cell to add.',
    )
  })

  it('describes the target when an available champion has no selected cell', () => {
    expect(
      getDescription({ kind: 'available' }, { selectedTeam: null }),
    ).toBe('Select a cell to add.')
  })

  it('returns no description for a regular available tile', () => {
    expect(getDescription({ kind: 'available' })).toBeNull()
  })
})
