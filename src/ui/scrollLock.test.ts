import { describe, expect, it } from 'vitest'
import {
  acquireScrollLock,
  INITIAL_SCROLL_LOCK_STATE,
  releaseScrollLock,
} from './scrollLock'

describe('scrollLock', () => {
  it('locks and captures scrollY on the first acquire, then unlocks and restores on release', () => {
    const acquired = acquireScrollLock(INITIAL_SCROLL_LOCK_STATE, 420)
    expect(acquired.shouldLock).toBe(true)
    expect(acquired.state).toEqual({ count: 1, savedScrollY: 420 })

    const released = releaseScrollLock(acquired.state)
    expect(released.shouldUnlock).toBe(true)
    expect(released.restoreScrollY).toBe(420)
    expect(released.state).toEqual(INITIAL_SCROLL_LOCK_STATE)
  })

  it('keeps the original scrollY and stays locked across stacked dialogs', () => {
    const first = acquireScrollLock(INITIAL_SCROLL_LOCK_STATE, 680)
    const second = acquireScrollLock(first.state, 0)
    expect(second.shouldLock).toBe(false)
    expect(second.state).toEqual({ count: 2, savedScrollY: 680 })

    const releaseSecond = releaseScrollLock(second.state)
    expect(releaseSecond.shouldUnlock).toBe(false)
    expect(releaseSecond.restoreScrollY).toBeNull()
    expect(releaseSecond.state).toEqual({ count: 1, savedScrollY: 680 })

    const releaseFirst = releaseScrollLock(releaseSecond.state)
    expect(releaseFirst.shouldUnlock).toBe(true)
    expect(releaseFirst.restoreScrollY).toBe(680)
    expect(releaseFirst.state).toEqual(INITIAL_SCROLL_LOCK_STATE)
  })

  it('clamps extra releases cleanly at zero without unlocking', () => {
    const released = releaseScrollLock(INITIAL_SCROLL_LOCK_STATE)
    expect(released.shouldUnlock).toBe(false)
    expect(released.restoreScrollY).toBeNull()
    expect(released.state).toEqual(INITIAL_SCROLL_LOCK_STATE)
  })

  it('supports repeated open-close cycles with different scroll positions', () => {
    const open1 = acquireScrollLock(INITIAL_SCROLL_LOCK_STATE, 0)
    const close1 = releaseScrollLock(open1.state)
    expect(close1.restoreScrollY).toBe(0)

    const open2 = acquireScrollLock(close1.state, 1250)
    expect(open2.shouldLock).toBe(true)
    const close2 = releaseScrollLock(open2.state)
    expect(close2.shouldUnlock).toBe(true)
    expect(close2.restoreScrollY).toBe(1250)
  })
})
