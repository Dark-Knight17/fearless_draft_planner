import { describe, expect, it } from 'vitest'
import {
  clampSheetDragOffset,
  computeSwipeVelocityPxPerMs,
  decideSheetRelease,
  SHEET_DISMISS_DISTANCE_RATIO,
  SHEET_DISMISS_VELOCITY_PX_PER_MS,
  SHEET_DRAG_START_THRESHOLD_PX,
  shouldStartSheetDrag,
} from './sheetSwipe'

describe('sheetSwipe', () => {
  it('starts a drag only after moving strictly more than 8px downward', () => {
    expect(shouldStartSheetDrag(-20)).toBe(false)
    expect(shouldStartSheetDrag(0)).toBe(false)
    expect(shouldStartSheetDrag(SHEET_DRAG_START_THRESHOLD_PX)).toBe(false)
    expect(shouldStartSheetDrag(SHEET_DRAG_START_THRESHOLD_PX + 0.5)).toBe(true)
  })

  it('clamps drag offset so the sheet never moves above its resting position', () => {
    expect(clampSheetDragOffset(-45)).toBe(0)
    expect(clampSheetDragOffset(0)).toBe(0)
    expect(clampSheetDragOffset(120)).toBe(120)
  })

  it('snaps back on exact boundary values (30% height and 0.5px/ms velocity)', () => {
    const height = 500
    expect(
      decideSheetRelease({
        distancePx: height * SHEET_DISMISS_DISTANCE_RATIO,
        velocityPxPerMs: SHEET_DISMISS_VELOCITY_PX_PER_MS,
        sheetHeightPx: height,
      }),
    ).toBe('snap-back')
  })

  it('dismisses when dragged more than 30% of sheet height even slowly', () => {
    expect(
      decideSheetRelease({
        distancePx: 151,
        velocityPxPerMs: 0.05,
        sheetHeightPx: 500,
      }),
    ).toBe('dismiss')
  })

  it('dismisses when released with downward velocity above 0.5px/ms even below 30% height', () => {
    expect(
      decideSheetRelease({
        distancePx: 40,
        velocityPxPerMs: 0.51,
        sheetHeightPx: 500,
      }),
    ).toBe('dismiss')
  })

  it('snaps back on upward drags or zero distance regardless of velocity', () => {
    expect(
      decideSheetRelease({
        distancePx: -30,
        velocityPxPerMs: 1.2,
        sheetHeightPx: 500,
      }),
    ).toBe('snap-back')
    expect(
      decideSheetRelease({
        distancePx: 0,
        velocityPxPerMs: 1.2,
        sheetHeightPx: 500,
      }),
    ).toBe('snap-back')
    expect(
      decideSheetRelease({
        distancePx: 60,
        velocityPxPerMs: -0.9,
        sheetHeightPx: 500,
      }),
    ).toBe('snap-back')
  })

  it('snaps back when sheet height is non-positive', () => {
    expect(
      decideSheetRelease({
        distancePx: 200,
        velocityPxPerMs: 1,
        sheetHeightPx: 0,
      }),
    ).toBe('snap-back')
  })

  it('computes velocity in px/ms from pointer samples', () => {
    expect(computeSwipeVelocityPxPerMs([])).toBe(0)
    expect(computeSwipeVelocityPxPerMs([{ y: 100, timeMs: 10 }])).toBe(0)
    expect(
      computeSwipeVelocityPxPerMs([
        { y: 100, timeMs: 100 },
        { y: 160, timeMs: 200 },
      ]),
    ).toBeCloseTo(0.6)
    expect(
      computeSwipeVelocityPxPerMs([
        { y: 160, timeMs: 100 },
        { y: 100, timeMs: 200 },
      ]),
    ).toBeCloseTo(-0.6)
  })
})
