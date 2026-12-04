import { describe, expect, it } from 'vitest'
import { getConnectedSegmentClasses } from './connectedButtonGroupClasses'

describe('getConnectedSegmentClasses', () => {
  it('uses secondary-container and rounded-full for default selected segments', () => {
    const classes = getConnectedSegmentClasses({
      position: 'middle',
      selected: true,
    })

    expect(classes).toContain('bg-secondary-container')
    expect(classes).toContain('border-secondary-container')
    expect(classes).toContain('text-on-secondary-container')
    expect(classes).toContain('rounded-full')
    expect(classes).toContain('state-layer')
    expect(classes).toContain('peer-focus-visible:outline-secondary')
    expect(classes).toContain('h-10')
    expect(classes).toContain('text-label-large')
  })

  it('uses compact dimensions and Label Small typography for small segments', () => {
    const classes = getConnectedSegmentClasses({
      position: 'leading',
      selected: false,
      size: 'small',
    })

    expect(classes).toContain('h-8')
    expect(classes).toContain('px-3')
    expect(classes).toContain('text-label-small')
    expect(classes).not.toContain('h-10')
    expect(classes).not.toContain('text-label-large')
  })

  it('uses team1 and team2 container roles when accented and selected', () => {
    const team1Classes = getConnectedSegmentClasses({
      position: 'leading',
      selected: true,
      accent: 'team1',
    })
    const team2Classes = getConnectedSegmentClasses({
      position: 'trailing',
      selected: true,
      accent: 'team2',
    })

    expect(team1Classes).toContain('bg-team1-container')
    expect(team1Classes).toContain('border-team1-container')
    expect(team1Classes).toContain('text-on-team1-container')
    expect(team1Classes).not.toContain('bg-secondary-container')

    expect(team2Classes).toContain('bg-team2-container')
    expect(team2Classes).toContain('border-team2-container')
    expect(team2Classes).toContain('text-on-team2-container')
    expect(team2Classes).not.toContain('bg-secondary-container')
  })

  it('uses outline and position-specific corners for unselected segments', () => {
    const leading = getConnectedSegmentClasses({
      position: 'leading',
      selected: false,
      accent: 'team1',
    })
    const middle = getConnectedSegmentClasses({
      position: 'middle',
      selected: false,
    })
    const trailing = getConnectedSegmentClasses({
      position: 'trailing',
      selected: false,
      accent: 'team2',
    })

    for (const classes of [leading, middle, trailing]) {
      expect(classes).toContain('border-outline')
      expect(classes).toContain('bg-surface/0')
      expect(classes).toContain('text-on-surface-variant')
      expect(classes).not.toContain('bg-team1-container')
      expect(classes).not.toContain('bg-team2-container')
    }

    expect(leading).toContain('rounded-l-full')
    expect(leading).toContain('rounded-r-small')
    expect(middle).toContain('rounded-small')
    expect(trailing).toContain('rounded-l-small')
    expect(trailing).toContain('rounded-r-full')
  })

  it('uses M3 disabled opacities without state-layer when disabled', () => {
    const unselectedDisabled = getConnectedSegmentClasses({
      position: 'middle',
      selected: false,
      disabled: true,
    })
    const selectedDisabled = getConnectedSegmentClasses({
      position: 'leading',
      selected: true,
      accent: 'team1',
      disabled: true,
    })

    expect(unselectedDisabled).toContain('border-on-surface/12')
    expect(unselectedDisabled).toContain('bg-surface/0')
    expect(unselectedDisabled).toContain('text-on-surface/38')
    expect(unselectedDisabled).toContain('cursor-not-allowed')
    expect(unselectedDisabled).not.toContain('state-layer')

    expect(selectedDisabled).toContain('bg-on-surface/12')
    expect(selectedDisabled).toContain('border-on-surface/12')
    expect(selectedDisabled).toContain('text-on-surface/38')
    expect(selectedDisabled).not.toContain('state-layer')
    expect(selectedDisabled).not.toContain('bg-team1-container')
  })
})
