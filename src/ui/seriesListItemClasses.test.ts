import { describe, expect, it } from 'vitest'
import { getSeriesListItemClasses } from './seriesListItemClasses'

describe('getSeriesListItemClasses', () => {
  it('returns unselected list item classes', () => {
    const classes = getSeriesListItemClasses(false)
    expect(classes).toContain('min-w-0')
    expect(classes).toContain('min-h-[88px]')
    expect(classes).toContain('px-4')
    expect(classes).toContain('py-3')
    expect(classes).toContain('state-layer')
    expect(classes).toContain('focus-ring')
    expect(classes).toContain('bg-surface')
    expect(classes).toContain('text-on-surface')
    expect(classes).not.toContain('bg-secondary-container')
  })

  it('returns selected list item classes', () => {
    const classes = getSeriesListItemClasses(true)
    expect(classes).toContain('min-w-0')
    expect(classes).toContain('min-h-[88px]')
    expect(classes).toContain('px-4')
    expect(classes).toContain('py-3')
    expect(classes).toContain('state-layer')
    expect(classes).toContain('focus-ring')
    expect(classes).toContain('bg-secondary-container')
    expect(classes).toContain('text-on-secondary-container')
    expect(classes).not.toContain('bg-surface ')
  })
})
