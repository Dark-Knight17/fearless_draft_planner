import { describe, expect, it } from 'vitest'
import { getSeriesListItemClasses } from './seriesListItemClasses'

describe('getSeriesListItemClasses', () => {
  it('returns dialog-trigger list item classes without selected highlight', () => {
    const classes = getSeriesListItemClasses()
    expect(classes).toContain('min-w-0')
    expect(classes).toContain('min-h-[88px]')
    expect(classes).toContain('px-4')
    expect(classes).toContain('py-3')
    expect(classes).toContain('state-layer')
    expect(classes).toContain('focus-ring')
    expect(classes).toContain('bg-surface-container-low')
    expect(classes).toContain('border-outline-variant')
    expect(classes).toContain('text-on-surface')
    expect(classes).not.toContain('bg-secondary-container')
  })
})
