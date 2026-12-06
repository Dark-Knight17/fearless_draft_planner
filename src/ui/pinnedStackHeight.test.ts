import { describe, expect, it } from 'vitest'
import {
  publishedPinnedHeights,
  publishedPinnedStackHeight,
} from './pinnedStackHeight'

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

describe('publishedPinnedHeights', () => {
  it('rounds both sticky heights up to the next whole pixel', () => {
    expect(
      publishedPinnedHeights(
        { position: 'sticky', height: 231.4 },
        { position: 'sticky', height: 80.2 },
      ),
    ).toEqual({ stackHeight: 232, toolbarHeight: 81 })
  })

  it('publishes zero for the toolbar when only the board stack is sticky', () => {
    expect(
      publishedPinnedHeights(
        { position: 'sticky', height: 232 },
        { position: 'static', height: 81 },
      ),
    ).toEqual({ stackHeight: 232, toolbarHeight: 0 })
  })

  it('publishes zero for both when neither element is sticky', () => {
    expect(
      publishedPinnedHeights(
        { position: 'static', height: 232 },
        { position: 'static', height: 81 },
      ),
    ).toEqual({ stackHeight: 0, toolbarHeight: 0 })
  })

  it('publishes zero when the toolbar is sticky with zero height or omitted', () => {
    expect(
      publishedPinnedHeights(
        { position: 'sticky', height: 232 },
        { position: 'sticky', height: 0 },
      ),
    ).toEqual({ stackHeight: 232, toolbarHeight: 0 })

    expect(
      publishedPinnedHeights({ position: 'sticky', height: 232 }),
    ).toEqual({ stackHeight: 232, toolbarHeight: 0 })
  })
})
