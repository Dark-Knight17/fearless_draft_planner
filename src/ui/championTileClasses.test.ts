import { describe, expect, it } from 'vitest'
import { getChampionTilePresentation } from './championTileClasses'

const FORBIDDEN_TOKEN_PATTERN =
  /\b(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-|#[0-9a-fA-F]{3,8}\b|\b(?:dark|light):|\brounded-(?:sm|md|lg|xl|2xl|3xl)\b|\btext-(?:xs|sm|base|lg|xl|2xl)\b|\b(?:sm|md|lg|xl|2xl):/

describe('getChampionTilePresentation', () => {
  it('renders available tiles with a selected slot as interactive with state-layer, focus-ring, full contrast, and hidden status label', () => {
    const presentation = getChampionTilePresentation({
      status: { kind: 'available' },
      selectedTeam: 'team1',
    })

    expect(presentation.markerTeam).toBeNull()
    expect(presentation.overlayIcon).toBeNull()
    expect(presentation.overlayClasses).toBeNull()
    expect(presentation.statusIcon).toBeNull()
    expect(presentation.statusLabel).toBeNull()
    expect(presentation.tileClasses).toContain('bg-surface-container-low')
    expect(presentation.tileClasses).toContain('rounded-medium')
    expect(presentation.tileClasses).toContain('focus-ring')
    expect(presentation.tileClasses).toContain('state-layer')
    expect(presentation.tileClasses).toContain('cursor-pointer')
    expect(presentation.tileClasses).toContain('duration-[var(--duration-short4)]')
    expect(presentation.tileClasses).toContain('ease-standard')
    expect(presentation.imageClasses).not.toContain('grayscale')
    expect(presentation.imageClasses).not.toContain('opacity-75')
    expect(presentation.nameClasses).toContain('text-label-medium')
    expect(presentation.nameClasses).toContain('text-on-surface')
    expect(presentation.statusLabelClasses).toContain('text-label-small')
  })

  it('makes available tiles look inactive and omits state-layer when no slot is selected', () => {
    const presentation = getChampionTilePresentation({
      status: { kind: 'available' },
      selectedTeam: null,
    })

    expect(presentation.statusLabel).toBeNull()
    expect(presentation.tileClasses).not.toContain('state-layer')
    expect(presentation.tileClasses).toContain('cursor-default')
    expect(presentation.tileClasses).toContain('focus-ring')
    expect(presentation.imageClasses).toContain('opacity-75')
    expect(presentation.nameClasses).toContain('text-on-surface-variant')
  })

  it('preserves the lock game hint on available tiles when rendered in PoolsView', () => {
    const presentation = getChampionTilePresentation({
      status: { kind: 'available' },
      selectedTeam: 'team2',
      lockedGameNumber: 2,
    })

    expect(presentation.statusLabel).toBe('Locked · Game 2')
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

  it('supports PoolsView added status with team ring, corner TeamMarker, check icon, and Added label', () => {
    const added = getChampionTilePresentation({
      status: { kind: 'added', team: 'team2' },
      selectedTeam: 'team2',
    })

    expect(added.markerTeam).toBe('team2')
    expect(added.statusIcon).toBe('check')
    expect(added.statusLabel).toBe('Added')
    expect(added.tileClasses).toContain('ring-3')
    expect(added.tileClasses).toContain('ring-team2')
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

  it('maps locked tiles to grayscale dimmed icon only, lock dark circle overlay, Locked · Game N label, normal text contrast, and no TeamMarker', () => {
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
    expect(lockedWithGame.statusIcon).toBeNull()
    expect(lockedWithGame.statusLabel).toBe('Locked · Game 3')
    expect(lockedWithGame.imageClasses).toContain('grayscale')
    expect(lockedWithGame.imageClasses).toContain('opacity-50')
    expect(lockedWithGame.nameClasses).toContain('text-on-surface')
    expect(lockedWithGame.nameClasses).not.toContain('text-on-surface-variant')
    expect(lockedWithGame.nameClasses).not.toContain('line-through')
    expect(lockedWithGame.statusLabelClasses).toContain('text-on-surface')
    expect(lockedWithGame.statusLabelClasses).not.toContain(
      'text-on-surface-variant',
    )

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
