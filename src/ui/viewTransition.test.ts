import { describe, expect, it } from 'vitest'
import {
  getChampionViewTransitionName,
  MAX_NAMED_CHAMPION_TILES,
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

describe('champion view transition names', () => {
  it('creates stable, valid, distinct CSS identifiers from champion ids', () => {
    const firstName = getChampionViewTransitionName('Aatrox')

    expect(firstName).toBe('champion-41-61-74-72-6f-78')
    expect(getChampionViewTransitionName('Aatrox')).toBe(firstName)
    expect(getChampionViewTransitionName('Ahri')).not.toBe(firstName)
    expect(firstName).toMatch(/^champion-[a-z0-9-]+$/)
  })

  it('sets the named tile cap to 48', () => {
    expect(MAX_NAMED_CHAMPION_TILES).toBe(48)
  })
})