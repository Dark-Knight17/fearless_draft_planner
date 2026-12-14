import { describe, expect, it } from 'vitest'
import {
  collapseTendencyRows,
  DEFAULT_VISIBLE_TENDENCY_ROWS,
  formatRoleChipAriaLabel,
  formatRoleChipLabel,
  formatShowMoreLabel,
  getTendencyListSlice,
  reduceInfoToggletip,
  shouldShowHorizontalFade,
  showMoreTendencyRows,
  TENDENCY_PAGE_STEP,
} from './teamTendenciesUi'

describe('teamTendenciesUi pagination', () => {
  it('starts at 10, adds 20 per step, and collapses back to 10', () => {
    expect(DEFAULT_VISIBLE_TENDENCY_ROWS).toBe(10)
    expect(TENDENCY_PAGE_STEP).toBe(20)

    const initial = getTendencyListSlice(55, DEFAULT_VISIBLE_TENDENCY_ROWS)
    expect(initial).toEqual({
      visibleCount: 10,
      remainingCount: 45,
      canShowMore: true,
      canCollapse: false,
    })

    const afterFirstMore = showMoreTendencyRows(initial.visibleCount, 55)
    expect(afterFirstMore).toBe(30)
    expect(getTendencyListSlice(55, afterFirstMore)).toEqual({
      visibleCount: 30,
      remainingCount: 25,
      canShowMore: true,
      canCollapse: true,
    })

    const afterSecondMore = showMoreTendencyRows(afterFirstMore, 55)
    expect(afterSecondMore).toBe(50)
    expect(getTendencyListSlice(55, afterSecondMore)).toEqual({
      visibleCount: 50,
      remainingCount: 5,
      canShowMore: true,
      canCollapse: true,
    })

    const afterThirdMore = showMoreTendencyRows(afterSecondMore, 55)
    expect(afterThirdMore).toBe(55)
    expect(getTendencyListSlice(55, afterThirdMore)).toEqual({
      visibleCount: 55,
      remainingCount: 0,
      canShowMore: false,
      canCollapse: true,
    })

    const collapsed = collapseTendencyRows()
    expect(collapsed).toBe(10)
    expect(getTendencyListSlice(55, collapsed)).toEqual({
      visibleCount: 10,
      remainingCount: 45,
      canShowMore: true,
      canCollapse: false,
    })
  })

  it('hides both controls when the list has 10 or fewer rows', () => {
    expect(getTendencyListSlice(10, 10)).toEqual({
      visibleCount: 10,
      remainingCount: 0,
      canShowMore: false,
      canCollapse: false,
    })
    expect(getTendencyListSlice(4, 30)).toEqual({
      visibleCount: 4,
      remainingCount: 0,
      canShowMore: false,
      canCollapse: false,
    })
  })
  it('formats exact remainder counts for Show more labels', () => {
    expect(formatShowMoreLabel(45)).toBe('Show 20 more')
    expect(formatShowMoreLabel(20)).toBe('Show 20 more')
    expect(formatShowMoreLabel(19)).toBe('Show 19 more')
    expect(formatShowMoreLabel(4)).toBe('Show 4 more')
    expect(formatShowMoreLabel(1)).toBe('Show 1 more')
  })

  it('shows horizontal fade only when more content exists past the right edge', () => {
    // Fits completely -> no fade
    expect(shouldShowHorizontalFade(0, 431, 410)).toBe(false)
    expect(shouldShowHorizontalFade(0, 431, 431)).toBe(false)
    // Overflows and not at end -> show fade
    expect(shouldShowHorizontalFade(0, 328, 460)).toBe(true)
    expect(shouldShowHorizontalFade(50, 328, 460)).toBe(true)
    // Scrolled to end -> hide fade so last chip text is never covered
    expect(shouldShowHorizontalFade(132, 328, 460)).toBe(false)
    expect(shouldShowHorizontalFade(131.5, 328, 460)).toBe(false)
  })
})

describe('reduceInfoToggletip', () => {
  it('opens and closes with click, Enter, Escape, and outside pointer', () => {
    expect(reduceInfoToggletip(false, { type: 'toggle' })).toEqual({
      open: true,
      shouldRestoreFocus: false,
    })
    expect(reduceInfoToggletip(true, { type: 'toggle' })).toEqual({
      open: false,
      shouldRestoreFocus: false,
    })
    expect(
      reduceInfoToggletip(false, { type: 'keyDown', key: 'Enter' }),
    ).toEqual({
      open: true,
      shouldRestoreFocus: false,
    })
    expect(
      reduceInfoToggletip(true, { type: 'keyDown', key: 'Escape' }),
    ).toEqual({
      open: false,
      shouldRestoreFocus: true,
    })
    expect(
      reduceInfoToggletip(false, { type: 'keyDown', key: 'Escape' }),
    ).toEqual({
      open: false,
      shouldRestoreFocus: false,
    })
    expect(reduceInfoToggletip(true, { type: 'outsidePointer' })).toEqual({
      open: false,
      shouldRestoreFocus: false,
    })
  })
})

describe('role chip labels and accessible names', () => {
  it('embeds counts into role chips and includes visible text in aria-label', () => {
    const counts = { Top: 21, Jungle: 16, Mid: 12, Bot: 8, Support: 0 }

    expect(formatRoleChipLabel('All', counts)).toBe('All roles')
    expect(formatRoleChipAriaLabel('All', counts)).toBeUndefined()

    expect(formatRoleChipLabel('Top', counts)).toBe('Top 21')
    expect(formatRoleChipAriaLabel('Top', counts)).toBe('Top 21 available')

    expect(formatRoleChipLabel('Jungle', counts)).toBe('Jungle 16')
    expect(formatRoleChipAriaLabel('Jungle', counts)).toBe('Jungle 16 available')

    expect(formatRoleChipLabel('Support', counts)).toBe('Support 0')
    expect(formatRoleChipAriaLabel('Support', counts)).toBe(
      'Support 0 available',
    )
  })
})
