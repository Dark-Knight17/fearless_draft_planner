import { describe, expect, it } from 'vitest'
import {
  getSnackbarDurationMs,
  SNACKBAR_ACTION_DURATION_MS,
  SNACKBAR_SHORT_DURATION_MS,
} from './snackbarDuration'

describe('getSnackbarDurationMs', () => {
  it('returns a shorter duration within 4–10s when there is no action', () => {
    const duration = getSnackbarDurationMs(false)
    expect(duration).toBe(SNACKBAR_SHORT_DURATION_MS)
    expect(duration).toBeGreaterThanOrEqual(4000)
    expect(duration).toBeLessThanOrEqual(10000)
  })

  it('returns a longer duration within 4–10s when there is an action', () => {
    const duration = getSnackbarDurationMs(true)
    expect(duration).toBe(SNACKBAR_ACTION_DURATION_MS)
    expect(duration).toBeGreaterThan(SNACKBAR_SHORT_DURATION_MS)
    expect(duration).toBeGreaterThanOrEqual(4000)
    expect(duration).toBeLessThanOrEqual(10000)
  })
})
