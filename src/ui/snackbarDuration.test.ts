import { describe, expect, it } from 'vitest'
import {
  getSnackbarDismissDelayMs,
  getSnackbarDurationMs,
  getSnackbarMaxDurationMs,
  INITIAL_SNACKBAR_PAUSE_STATE,
  isSnackbarPaused,
  shouldPauseSnackbarForPointer,
  SNACKBAR_ACTION_DURATION_MS,
  SNACKBAR_SAFETY_CAP_EXTRA_MS,
  SNACKBAR_SHORT_DURATION_MS,
  snackbarPauseReducer,
} from './snackbarDuration'

describe('getSnackbarDurationMs', () => {
  it('returns four seconds when there is no action', () => {
    const duration = getSnackbarDurationMs(false)
    expect(duration).toBe(SNACKBAR_SHORT_DURATION_MS)
    expect(duration).toBe(4000)
  })

  it('returns six seconds when there is an action', () => {
    const duration = getSnackbarDurationMs(true)
    expect(duration).toBe(SNACKBAR_ACTION_DURATION_MS)
    expect(duration).toBeGreaterThan(SNACKBAR_SHORT_DURATION_MS)
    expect(duration).toBe(6000)
  })
})

describe('snackbar pause decisions', () => {
  it('never pauses for touch or pen pointers', () => {
    expect(shouldPauseSnackbarForPointer('touch')).toBe(false)
    expect(shouldPauseSnackbarForPointer('pen')).toBe(false)

    const afterTouchEnter = snackbarPauseReducer(INITIAL_SNACKBAR_PAUSE_STATE, {
      type: 'pointerEnter',
      pointerType: 'touch',
    })
    expect(afterTouchEnter).toBe(INITIAL_SNACKBAR_PAUSE_STATE)
    expect(isSnackbarPaused(afterTouchEnter)).toBe(false)
  })

  it('pauses on mouse hover and resumes when the mouse leaves', () => {
    expect(shouldPauseSnackbarForPointer('mouse')).toBe(true)

    const hovered = snackbarPauseReducer(INITIAL_SNACKBAR_PAUSE_STATE, {
      type: 'pointerEnter',
      pointerType: 'mouse',
    })
    expect(isSnackbarPaused(hovered)).toBe(true)

    const afterTouchLeave = snackbarPauseReducer(hovered, {
      type: 'pointerLeave',
      pointerType: 'touch',
    })
    expect(isSnackbarPaused(afterTouchLeave)).toBe(true)

    const unhovered = snackbarPauseReducer(hovered, {
      type: 'pointerLeave',
      pointerType: 'mouse',
    })
    expect(isSnackbarPaused(unhovered)).toBe(false)
  })

  it('pauses only for keyboard focus-visible and resumes on focusout', () => {
    const nonKeyboardFocus = snackbarPauseReducer(
      INITIAL_SNACKBAR_PAUSE_STATE,
      { type: 'focusIn', isFocusVisible: false },
    )
    expect(isSnackbarPaused(nonKeyboardFocus)).toBe(false)

    const keyboardFocused = snackbarPauseReducer(
      INITIAL_SNACKBAR_PAUSE_STATE,
      { type: 'focusIn', isFocusVisible: true },
    )
    expect(isSnackbarPaused(keyboardFocused)).toBe(true)

    const blurred = snackbarPauseReducer(keyboardFocused, { type: 'focusOut' })
    expect(isSnackbarPaused(blurred)).toBe(false)
  })

  it('stays paused while either mouse hover or keyboard focus remains active', () => {
    const both = snackbarPauseReducer(
      snackbarPauseReducer(INITIAL_SNACKBAR_PAUSE_STATE, {
        type: 'pointerEnter',
        pointerType: 'mouse',
      }),
      { type: 'focusIn', isFocusVisible: true },
    )
    const afterLeave = snackbarPauseReducer(both, {
      type: 'pointerLeave',
      pointerType: 'mouse',
    })
    expect(isSnackbarPaused(afterLeave)).toBe(true)

    const afterBlur = snackbarPauseReducer(afterLeave, { type: 'focusOut' })
    expect(isSnackbarPaused(afterBlur)).toBe(false)
  })
})

describe('snackbar safety cap', () => {
  it('adds four seconds to the base duration as the maximum lifetime', () => {
    expect(SNACKBAR_SAFETY_CAP_EXTRA_MS).toBe(4000)
    expect(getSnackbarMaxDurationMs(false)).toBe(8000)
    expect(getSnackbarMaxDurationMs(true)).toBe(10000)
  })

  it('still schedules dismissal at the safety cap when paused indefinitely', () => {
    expect(
      getSnackbarDismissDelayMs({
        hasAction: true,
        isPaused: true,
        elapsedMs: 2000,
        remainingActiveMs: 4000,
      }),
    ).toBe(8000)

    expect(
      getSnackbarDismissDelayMs({
        hasAction: false,
        isPaused: true,
        elapsedMs: 8000,
        remainingActiveMs: 3000,
      }),
    ).toBe(0)
  })

  it('resumes with remaining active time clamped to the safety cap', () => {
    expect(
      getSnackbarDismissDelayMs({
        hasAction: true,
        isPaused: false,
        elapsedMs: 5000,
        remainingActiveMs: 4000,
      }),
    ).toBe(4000)

    expect(
      getSnackbarDismissDelayMs({
        hasAction: true,
        isPaused: false,
        elapsedMs: 8500,
        remainingActiveMs: 4000,
      }),
    ).toBe(1500)
  })
})
