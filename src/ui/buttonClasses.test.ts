import { describe, expect, it } from 'vitest'
import { getButtonClasses } from './buttonClasses'

describe('getButtonClasses', () => {
  it('applies M3 colour, shape, typography, state-layer, focus-ring, and 48px touch target for enabled filled', () => {
    const classes = getButtonClasses('filled', false)
    expect(classes).toContain('bg-primary')
    expect(classes).toContain('text-on-primary')
    expect(classes).toContain('h-10')
    expect(classes).toContain('rounded-full')
    expect(classes).toContain('text-label-large')
    expect(classes).toContain('state-layer')
    expect(classes).toContain('focus-ring')
    expect(classes).toContain('before:-inset-y-1')
    expect(classes).toContain('cursor-pointer')
  })

  it('applies M3 roles for enabled tonal, outlined, and text variants', () => {
    const tonal = getButtonClasses('tonal', false)
    expect(tonal).toContain('bg-secondary-container')
    expect(tonal).toContain('text-on-secondary-container')
    expect(tonal).toContain('state-layer')

    const outlined = getButtonClasses('outlined', false)
    expect(outlined).toContain('bg-surface/0')
    expect(outlined).toContain('border-outline')
    expect(outlined).toContain('text-primary')
    expect(outlined).toContain('state-layer')

    const text = getButtonClasses('text', false)
    expect(text).toContain('bg-surface/0')
    expect(text).toContain('text-primary')
    expect(text).toContain('state-layer')
  })

  it('uses the matching team container roles for accented tonal buttons', () => {
    const team1 = getButtonClasses('tonal', false, 'team1')
    expect(team1).toContain('bg-team1-container')
    expect(team1).toContain('text-on-team1-container')
    expect(team1).not.toContain('bg-secondary-container')

    const team2 = getButtonClasses('tonal', false, 'team2')
    expect(team2).toContain('bg-team2-container')
    expect(team2).toContain('text-on-team2-container')
    expect(team2).not.toContain('bg-secondary-container')
  })

  it('keeps team accents scoped to enabled tonal buttons', () => {
    const disabled = getButtonClasses('tonal', true, 'team1')
    expect(disabled).toContain('bg-on-surface/12')
    expect(disabled).toContain('text-on-surface/38')
    expect(disabled).not.toContain('bg-team1-container')

    const filled = getButtonClasses('filled', false, 'team1')
    expect(filled).toContain('bg-primary')
    expect(filled).not.toContain('bg-team1-container')
  })

  it('applies disabled M3 opacities, focus-ring, and cursor-not-allowed without state-layer', () => {
    const filled = getButtonClasses('filled', true)
    expect(filled).toContain('bg-on-surface/12')
    expect(filled).toContain('text-on-surface/38')
    expect(filled).toContain('cursor-not-allowed')
    expect(filled).toContain('focus-ring')
    expect(filled).not.toContain('state-layer')

    const tonal = getButtonClasses('tonal', true)
    expect(tonal).toContain('bg-on-surface/12')
    expect(tonal).toContain('text-on-surface/38')
    expect(tonal).not.toContain('state-layer')

    const outlined = getButtonClasses('outlined', true)
    expect(outlined).toContain('bg-surface/0')
    expect(outlined).toContain('border-on-surface/12')
    expect(outlined).toContain('text-on-surface/38')
    expect(outlined).not.toContain('state-layer')

    const text = getButtonClasses('text', true)
    expect(text).toContain('bg-surface/0')
    expect(text).toContain('text-on-surface/38')
    expect(text).not.toContain('state-layer')
    expect(text).not.toContain('bg-on-surface/12')
  })
})
