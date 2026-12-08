export const SNACKBAR_SHORT_DURATION_MS = 4000
export const SNACKBAR_ACTION_DURATION_MS = 6000
export const SNACKBAR_SAFETY_CAP_EXTRA_MS = 4000

export function getSnackbarDurationMs(hasAction: boolean): number {
  return hasAction ? SNACKBAR_ACTION_DURATION_MS : SNACKBAR_SHORT_DURATION_MS
}

export function getSnackbarMaxDurationMs(hasAction: boolean): number {
  return getSnackbarDurationMs(hasAction) + SNACKBAR_SAFETY_CAP_EXTRA_MS
}

export function shouldPauseSnackbarForPointer(pointerType: string): boolean {
  return pointerType === 'mouse'
}

export interface SnackbarPauseState {
  mouseHovered: boolean
  keyboardFocused: boolean
}

export const INITIAL_SNACKBAR_PAUSE_STATE: SnackbarPauseState = {
  mouseHovered: false,
  keyboardFocused: false,
}

export type SnackbarPauseEvent =
  | { type: 'pointerEnter'; pointerType: string }
  | { type: 'pointerLeave'; pointerType: string }
  | { type: 'focusIn'; isFocusVisible: boolean }
  | { type: 'focusOut' }
  | { type: 'reset' }

export function snackbarPauseReducer(
  state: SnackbarPauseState,
  event: SnackbarPauseEvent,
): SnackbarPauseState {
  switch (event.type) {
    case 'pointerEnter':
      if (!shouldPauseSnackbarForPointer(event.pointerType)) {
        return state
      }
      return state.mouseHovered ? state : { ...state, mouseHovered: true }
    case 'pointerLeave':
      if (!shouldPauseSnackbarForPointer(event.pointerType)) {
        return state
      }
      return state.mouseHovered ? { ...state, mouseHovered: false } : state
    case 'focusIn':
      if (!event.isFocusVisible) {
        return state
      }
      return state.keyboardFocused ? state : { ...state, keyboardFocused: true }
    case 'focusOut':
      return state.keyboardFocused
        ? { ...state, keyboardFocused: false }
        : state
    case 'reset':
      return INITIAL_SNACKBAR_PAUSE_STATE
  }
}

export function isSnackbarPaused(state: SnackbarPauseState): boolean {
  return state.mouseHovered || state.keyboardFocused
}

export interface SnackbarDismissDelayInput {
  hasAction: boolean
  isPaused: boolean
  elapsedMs: number
  remainingActiveMs: number
}

export function getSnackbarDismissDelayMs({
  hasAction,
  isPaused,
  elapsedMs,
  remainingActiveMs,
}: SnackbarDismissDelayInput): number {
  const remainingCapMs = Math.max(
    0,
    getSnackbarMaxDurationMs(hasAction) - elapsedMs,
  )
  if (isPaused) {
    return remainingCapMs
  }
  return Math.max(0, Math.min(remainingActiveMs, remainingCapMs))
}
