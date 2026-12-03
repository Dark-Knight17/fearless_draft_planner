import { describe, expect, it } from 'vitest'
import {
  getChampionViewTransitionName,
  MAX_NAMED_CHAMPION_TILES,
  isViewTransitionCancellation,
  shouldRunViewTransition,
} from './viewTransition'

describe('shouldRunViewTransition', () => {
  it('runs when the API is available and reduced motion is not requested', () => {
    expect(shouldRunViewTransition(true, false)).toBe(true)
  })

  it('skips when the API is unavailable', () => {
    expect(shouldRunViewTransition(false, false)).toBe(false)
  })

  it('skips when reduced motion is requested', () => {
    expect(shouldRunViewTransition(true, true)).toBe(false)
  })
})

describe('isViewTransitionCancellation', () => {
  it('recognizes an aborted transition', () => {
    expect(isViewTransitionCancellation({ name: 'AbortError' })).toBe(true)
  })

  it('does not classify other failures as cancellations', () => {
    expect(isViewTransitionCancellation(new Error('Update failed'))).toBe(
      false,
    )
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