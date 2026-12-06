import { describe, expect, it } from 'vitest'
import { publishedPinnedStackHeight } from './pinnedStackHeight'

describe('publishedPinnedStackHeight', () => {
  it('rounds a positive sticky height up to the next whole pixel', () => {
    expect(publishedPinnedStackHeight('sticky', 298.2)).toBe(299)
  })

  it('publishes zero when the stack is not sticky', () => {
    expect(publishedPinnedStackHeight('static', 298.2)).toBe(0)
  })

  it('publishes zero when the stack has no visible height', () => {
    expect(publishedPinnedStackHeight('sticky', 0)).toBe(0)
  })
})
