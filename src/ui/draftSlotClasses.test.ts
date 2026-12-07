import { describe, expect, it } from 'vitest'
import {
  COMPACT_DRAFT_SLOT_SIZE_PX,
  DRAFT_SLOT_GAP_PX,
  EXPANDED_DRAFT_SLOT_MAX_SIZE_PX,
  ONE_ROW_DRAFT_SLOT_MAX_SIZE_PX,
  ONE_ROW_DRAFT_SLOT_MIN_SIZE_PX,
  ONE_ROW_GROUP_DIVIDER_TOTAL_PX,
  WIDE_DRAFT_SLOT_MAX_SIZE_PX,
  WIDE_LAYOUT_MIN_BREAKPOINT_PX,
  computeWideBreakpointPx,
  getDraftSlotClasses,
  getDraftSlotPresentation,
  getDraftSlotSizePx,
  getOneRowDraftSlotSizePx,
} from './draftSlotClasses'

const FORBIDDEN_TOKEN_PATTERN =
  /\b(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-|#[0-9a-fA-F]{3,8}\b|\b(?:dark|light):|\brounded-(?:sm|md|lg|xl|2xl|3xl)\b|\btext-(?:xs|sm|base|lg|xl|2xl)\b|\b(?:sm|md|lg|xl|2xl):/

describe('getDraftSlotSizePx', () => {
  it('returns 44px below medium regardless of available width', () => {
    expect(getDraftSlotSizePx(140, false)).toBe(COMPACT_DRAFT_SLOT_SIZE_PX)
    expect(getDraftSlotSizePx(400, false, true)).toBe(
      COMPACT_DRAFT_SLOT_SIZE_PX,
    )
  })

  it('caps medium square slots at 56px and shrinks smoothly below 296px row width', () => {
    expect(getDraftSlotSizePx(256, true)).toBe(48)
    expect(getDraftSlotSizePx(296, true)).toBe(WIDE_DRAFT_SLOT_MAX_SIZE_PX)
    expect(getDraftSlotSizePx(500, true)).toBe(WIDE_DRAFT_SLOT_MAX_SIZE_PX)
  })

  it('caps expanded-up square slots at 64px and shrinks smoothly below 336px row width', () => {
    expect(getDraftSlotSizePx(296, true, true)).toBe(56)
    expect(getDraftSlotSizePx(336, true, true)).toBe(
      EXPANDED_DRAFT_SLOT_MAX_SIZE_PX,
    )
    expect(getDraftSlotSizePx(600, true, true)).toBe(
      EXPANDED_DRAFT_SLOT_MAX_SIZE_PX,
    )
  })
})

describe('getOneRowDraftSlotSizePx', () => {
  it('computes min(56, (available - gaps - divider) / 10) for one-row teams', () => {
    expect(getOneRowDraftSlotSizePx(489)).toBe(ONE_ROW_DRAFT_SLOT_MIN_SIZE_PX)
    expect(getOneRowDraftSlotSizePx(527)).toBeCloseTo(47.8, 5)
    expect(getOneRowDraftSlotSizePx(609)).toBe(ONE_ROW_DRAFT_SLOT_MAX_SIZE_PX)
    expect(getOneRowDraftSlotSizePx(800)).toBe(ONE_ROW_DRAFT_SLOT_MAX_SIZE_PX)
  })
})

describe('computeWideBreakpointPx', () => {
  it('derives 1100px for 44px slots at 48px pitch with divider, paddings, and desktop scrollbar allowance', () => {
    expect(
      computeWideBreakpointPx({
        minSlotSizePx: ONE_ROW_DRAFT_SLOT_MIN_SIZE_PX,
        slotGapPx: DRAFT_SLOT_GAP_PX,
        groupDividerTotalPx: ONE_ROW_GROUP_DIVIDER_TOTAL_PX,
        tighterHalfPaddingPx: 13,
        outerPaddingPx: 72,
        scrollbarAllowancePx: 16,
      }),
    ).toBe(1100)
  })

  it('clamps to at least 1024px when inputs fit in a narrower viewport', () => {
    expect(
      computeWideBreakpointPx({
        minSlotSizePx: 36,
        slotGapPx: 4,
        groupDividerTotalPx: 9,
        tighterHalfPaddingPx: 8,
        outerPaddingPx: 32,
        scrollbarAllowancePx: 0,
      }),
    ).toBe(WIDE_LAYOUT_MIN_BREAKPOINT_PX)
  })
})

describe('getDraftSlotClasses', () => {
  it('styles empty pick and ban slots as 44px squares with 48x48 ::before hit targets', () => {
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
    expect(emptyPick).toContain('w-11')
    expect(emptyPick).toContain('aspect-square')
    expect(emptyPick).toContain('before:top-1/2')
    expect(emptyPick).toContain('before:left-1/2')
    expect(emptyPick).toContain('before:h-12')
    expect(emptyPick).toContain('before:w-12')
    expect(emptyPick).toContain('before:-translate-x-1/2')
    expect(emptyPick).toContain('before:-translate-y-1/2')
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

  it('scales square slots up to 56px from medium, 64px from expanded, and caps at 56px on wide one-row boards', () => {
    const classes = getDraftSlotClasses({
      team: 'team1',
      kind: 'pick',
      isFilled: false,
      isSelected: false,
    })

    expect(classes).toContain('aspect-square')
    expect(classes).toContain('medium:h-auto')
    expect(classes).toContain('medium:w-full')
    expect(classes).toContain('medium:max-w-[3.5rem]')
    expect(classes).toContain('expanded:max-w-16')
    expect(classes).toContain('wide:max-w-[3.5rem]')
    expect(classes).not.toContain('medium:before:hidden')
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

describe('getDraftSlotPresentation', () => {
  it('subordinates filled ban slots with grayscale 70% opacity, centered block circle, and scrim number badge', () => {
    const filledBan = getDraftSlotPresentation({
      team: 'team1',
      kind: 'ban',
      isFilled: true,
      isSelected: false,
    })

    expect(filledBan.imageClasses).toContain('grayscale')
    expect(filledBan.imageClasses).toContain('opacity-70')
    expect(filledBan.showBanOverlay).toBe(true)
    expect(filledBan.banOverlayWrapperClasses).toContain('items-center')
    expect(filledBan.banOverlayWrapperClasses).toContain('justify-center')
    expect(filledBan.banOverlayCircleClasses).toContain('rounded-full')
    expect(filledBan.banOverlayCircleClasses).toContain('bg-scrim/75')
    expect(filledBan.banOverlayCircleClasses).toContain('text-on-surface')
    expect(filledBan.numberBadgeClasses).toContain('bg-scrim/75')
    expect(filledBan.numberBadgeClasses).toContain('text-on-surface')
    expect(filledBan.numberBadgeClasses).toContain('z-10')
    expect(filledBan.showEmptyBanIcon).toBe(false)
    expect(filledBan.emptyBanIconClasses).toBeNull()
  })

  it('keeps filled pick slots full-colour without ban overlay', () => {
    const filledPick = getDraftSlotPresentation({
      team: 'team2',
      kind: 'pick',
      isFilled: true,
      isSelected: false,
    })

    expect(filledPick.imageClasses).not.toContain('grayscale')
    expect(filledPick.imageClasses).not.toContain('opacity-70')
    expect(filledPick.showBanOverlay).toBe(false)
    expect(filledPick.banOverlayWrapperClasses).toBeNull()
    expect(filledPick.banOverlayCircleClasses).toBeNull()
    expect(filledPick.numberBadgeClasses).toContain('bg-scrim/75')
    expect(filledPick.showEmptyBanIcon).toBe(false)
  })

  it('keeps empty ban slots with dashed border and faint block icon, and empty pick slots plain', () => {
    const emptyBan = getDraftSlotPresentation({
      team: 'team1',
      kind: 'ban',
      isFilled: false,
      isSelected: false,
    })
    const emptyPick = getDraftSlotPresentation({
      team: 'team1',
      kind: 'pick',
      isFilled: false,
      isSelected: true,
    })

    expect(emptyBan.buttonClasses).toContain('border-dashed')
    expect(emptyBan.showBanOverlay).toBe(false)
    expect(emptyBan.showEmptyBanIcon).toBe(true)
    expect(emptyBan.emptyBanIconClasses).toContain('opacity-40')
    expect(emptyBan.numberBadgeClasses).toContain('text-on-surface-variant')

    expect(emptyPick.showBanOverlay).toBe(false)
    expect(emptyPick.showEmptyBanIcon).toBe(false)
    expect(emptyPick.numberBadgeClasses).not.toContain('text-on-surface-variant')
  })

  it('uses only M3 token classes across all presentation fields', () => {
    const presentations = [
      getDraftSlotPresentation({
        team: 'team1',
        kind: 'ban',
        isFilled: true,
        isSelected: false,
      }),
      getDraftSlotPresentation({
        team: 'team1',
        kind: 'ban',
        isFilled: true,
        isSelected: true,
      }),
      getDraftSlotPresentation({
        team: 'team2',
        kind: 'pick',
        isFilled: true,
        isSelected: false,
      }),
      getDraftSlotPresentation({
        team: 'team2',
        kind: 'ban',
        isFilled: false,
        isSelected: false,
      }),
    ]

    for (const p of presentations) {
      for (const value of [
        p.buttonClasses,
        p.numberBadgeClasses,
        p.imageClasses,
        p.banOverlayWrapperClasses,
        p.banOverlayCircleClasses,
        p.emptyBanIconClasses,
      ]) {
        if (value !== null) {
          expect(value).not.toMatch(FORBIDDEN_TOKEN_PATTERN)
        }
      }
    }
  })
})
