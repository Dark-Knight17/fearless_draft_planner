export const SNACKBAR_SHORT_DURATION_MS = 4000
export const SNACKBAR_ACTION_DURATION_MS = 6000

export function getSnackbarDurationMs(hasAction: boolean): number {
  return hasAction ? SNACKBAR_ACTION_DURATION_MS : SNACKBAR_SHORT_DURATION_MS
}
