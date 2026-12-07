import { describe, expect, it } from 'vitest'
import {
  computePinThresholdPx,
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

describe('computePinThresholdPx', () => {
  it('derives the three per-layout pin thresholds from measured stacks', () => {
    // Wide: 49 + 130 + 81 = 260; 260 + 280 = 540, clamped to 600 short-viewport floor
    expect(computePinThresholdPx(260)).toBe(600)
    // Two-row (600-1099px): 49 + 232 + 81 = 362; 362 + 280 = 642 -> next 20px = 660
    expect(computePinThresholdPx(362)).toBe(660)
    // Phone (< 600px): 49 + 316 + 81 = 446; 446 + 280 = 726 -> next 20px = 740
    expect(computePinThresholdPx(446)).toBe(740)
  })

  it('rounds raw sums up to the next 20px multiple without clamping when floor is 0', () => {
    expect(computePinThresholdPx(260, 280, 0)).toBe(540)
    expect(computePinThresholdPx(261, 280, 0)).toBe(560)
    expect(computePinThresholdPx(360, 280, 0)).toBe(640)
    expect(computePinThresholdPx(361, 280, 0)).toBe(660)
  })
})
