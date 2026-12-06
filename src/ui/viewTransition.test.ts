import { describe, expect, it } from 'vitest'
import {
  PINNED_DRAFT_STACK_TRANSITION_CLASS,
  PINNED_DRAFT_TOOLBAR_TRANSITION_CLASS,
  getChampionViewTransitionName,
  MAX_NAMED_CHAMPION_TILES,
  isViewTransitionCancellation,
  shouldAnimate,
} from './viewTransition'

describe('shouldAnimate', () => {
  it('runs for picker changes when the API is available and motion is allowed', () => {
    expect(shouldAnimate('filter', true, false)).toBe(true)
    expect(shouldAnimate('champion', true, false)).toBe(true)
  })

  it('skips when the API is unavailable', () => {
    expect(shouldAnimate('filter', false, false)).toBe(false)
  })

  it('skips when reduced motion is requested', () => {
    expect(shouldAnimate('champion', true, true)).toBe(false)
  })

  it('skips search, record and undo updates', () => {
    expect(shouldAnimate('search', true, false)).toBe(false)
    expect(shouldAnimate('record', true, false)).toBe(false)
    expect(shouldAnimate('undo', true, false)).toBe(false)
  })
})

describe('isViewTransitionCancellation', () => {
  it('recognizes an aborted transition', () => {
    expect(isViewTransitionCancellation({ name: 'AbortError' })).toBe(true)
  })

  it('recognizes the browser snapshot-capture failure as a canceled transition', () => {
    expect(
      isViewTransitionCancellation({
        name: 'InvalidStateError',
        message:
          'Transition was aborted because of invalid state. Snapshot capture failed',
      }),
    ).toBe(true)
  })

  it('does not classify other failures as cancellations', () => {
    expect(isViewTransitionCancellation(new Error('Update failed'))).toBe(
      false,
    )
    expect(
      isViewTransitionCancellation({
        name: 'InvalidStateError',
        message: 'Unexpected application state',
      }),
    ).toBe(false)
  })
})

describe('champion view transition names', () => {
  it('creates stable, valid, distinct CSS identifiers from champion ids', () => {
    const firstName = getChampionViewTransitionName('draft', 'Aatrox')

    expect(firstName).toBe('draft-champion-41-61-74-72-6f-78')
    expect(getChampionViewTransitionName('draft', 'Aatrox')).toBe(firstName)
    expect(getChampionViewTransitionName('draft', 'Ahri')).not.toBe(firstName)
    expect(getChampionViewTransitionName('pools', 'Aatrox')).not.toBe(firstName)
    expect(firstName).toMatch(/^(draft|pools)-champion-[a-z0-9-]+$/)
  })

  it('sets the named tile cap to 48', () => {
    expect(MAX_NAMED_CHAMPION_TILES).toBe(48)
  })
})

describe('pinned draft stack view transition styles', () => {
  it('uses the class name scoped to the pinned draft stack transition selector', () => {
    expect(PINNED_DRAFT_STACK_TRANSITION_CLASS).toBe('pinned-draft-stack')
  })

  it('uses the class name scoped to the pinned draft toolbar transition selector', () => {
    expect(PINNED_DRAFT_TOOLBAR_TRANSITION_CLASS).toBe('pinned-draft-toolbar')
  })
})