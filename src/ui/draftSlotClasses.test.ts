import { describe, expect, it } from 'vitest'
import { getDraftSlotClasses } from './draftSlotClasses'

const FORBIDDEN_TOKEN_PATTERN =
  /\b(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-|#[0-9a-fA-F]{3,8}\b|\b(?:dark|light):|\brounded-(?:sm|md|lg|xl|2xl|3xl)\b|\btext-(?:xs|sm|base|lg|xl|2xl)\b|\b(?:sm|md|lg|xl|2xl):/

describe('getDraftSlotClasses', () => {
  it('styles empty pick and ban slots with compact target extension, state-layer, and focus-ring', () => {
    const emptyPick = getDraftSlotClasses({
      team: 'team1',
      kind: 'pick',
      isFilled: false,
      isSelected: false,
    })
    const emptyBan = getDraftSlotClasses({
      team: 'team2',
      kind: 'ban',
      isFilled: false,
      isSelected: false,
    })

    expect(emptyPick).toContain('h-11')
    expect(emptyPick).toContain('min-w-12')
    expect(emptyPick).toContain('w-full')
    expect(emptyPick).toContain('before:top-1/2')
    expect(emptyPick).toContain('before:h-12')
    expect(emptyPick).toContain('before:-translate-y-1/2')
    expect(emptyPick).toContain('medium:min-h-12')
    expect(emptyPick).toContain('medium:max-w-[4.5rem]')
    expect(emptyPick).toContain('medium:aspect-square')
    expect(emptyPick).toContain('rounded-small')
    expect(emptyPick).toContain('border')
    expect(emptyPick).toContain('border-outline')
    expect(emptyPick).toContain('bg-surface-container-lowest')
    expect(emptyPick).toContain('state-layer')
    expect(emptyPick).toContain('focus-ring')
    expect(emptyPick).not.toContain('border-dashed')

    expect(emptyBan).toContain('border-outline')
    expect(emptyBan).toContain('bg-surface-container-lowest')
    expect(emptyBan).toContain('border-dashed')
  })

  it('uses square icon-only slots capped at 72px from medium up with no expanded row layout overrides', () => {
    const classes = getDraftSlotClasses({
      team: 'team1',
      kind: 'pick',
      isFilled: false,
      isSelected: false,
    })

    expect(classes).toContain('w-full')
    expect(classes).toContain('min-w-12')
    expect(classes).toContain('medium:aspect-square')
    expect(classes).toContain('medium:max-w-[4.5rem]')
    expect(classes).not.toContain('expanded:aspect-auto')
    expect(classes).not.toContain('expanded:justify-start')
  })

  it('styles filled unselected slots with surface-container-high and zero padding', () => {
    const filledPick = getDraftSlotClasses({
      team: 'team1',
      kind: 'pick',
      isFilled: true,
      isSelected: false,
    })
    const filledBan = getDraftSlotClasses({
      team: 'team2',
      kind: 'ban',
      isFilled: true,
      isSelected: false,
    })

    expect(filledPick).toContain('border')
    expect(filledPick).toContain('border-outline-variant')
    expect(filledPick).toContain('bg-surface-container-high')
    expect(filledPick).toContain('p-0')
    expect(filledPick).not.toContain('expanded:pr-12')

    expect(filledBan).toContain('bg-surface-container-high')
  })

  it('styles selected slots for team1 and team2 with 3px team border and team-container colours', () => {
    const selectedTeam1Empty = getDraftSlotClasses({
      team: 'team1',
      kind: 'pick',
      isFilled: false,
      isSelected: true,
    })
    const selectedTeam2Filled = getDraftSlotClasses({
      team: 'team2',
      kind: 'ban',
      isFilled: true,
      isSelected: true,
    })

    expect(selectedTeam1Empty).toContain('border-3')
    expect(selectedTeam1Empty).toContain('border-team1')
    expect(selectedTeam1Empty).toContain('bg-team1-container')
    expect(selectedTeam1Empty).toContain('text-on-team1-container')
    expect(selectedTeam1Empty).not.toContain('border-dashed')

    expect(selectedTeam2Filled).toContain('border-3')
    expect(selectedTeam2Filled).toContain('border-team2')
    expect(selectedTeam2Filled).toContain('bg-team2-container')
    expect(selectedTeam2Filled).toContain('text-on-team2-container')
  })

  it('uses only M3 token classes with zero raw palette, hex, or non-M3 scale classes', () => {
    const combinations = [
      getDraftSlotClasses({
        team: 'team1',
        kind: 'pick',
        isFilled: false,
        isSelected: false,
      }),
      getDraftSlotClasses({
        team: 'team1',
        kind: 'ban',
        isFilled: false,
        isSelected: true,
      }),
      getDraftSlotClasses({
        team: 'team2',
        kind: 'pick',
        isFilled: true,
        isSelected: false,
      }),
      getDraftSlotClasses({
        team: 'team2',
        kind: 'ban',
        isFilled: true,
        isSelected: true,
      }),
    ]

    for (const classes of combinations) {
      expect(classes).not.toMatch(FORBIDDEN_TOKEN_PATTERN)
    }
  })
})
