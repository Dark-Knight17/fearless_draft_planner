import { describe, expect, it } from 'vitest'
import {
  getSnackbarDurationMs,
  SNACKBAR_ACTION_DURATION_MS,
  SNACKBAR_SHORT_DURATION_MS,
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
