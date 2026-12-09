export interface ScrollLockState {
  readonly count: number
  readonly savedScrollY: number | null
}

export const INITIAL_SCROLL_LOCK_STATE: ScrollLockState = {
  count: 0,
  savedScrollY: null,
}

export interface AcquireScrollLockResult {
  readonly state: ScrollLockState
  readonly shouldLock: boolean
}

export interface ReleaseScrollLockResult {
  readonly state: ScrollLockState
  readonly shouldUnlock: boolean
  readonly restoreScrollY: number | null
}

export function acquireScrollLock(
  state: ScrollLockState,
  currentScrollY: number,
): AcquireScrollLockResult {
  if (state.count === 0) {
    return {
      state: {
        count: 1,
        savedScrollY: currentScrollY,
      },
      shouldLock: true,
    }
  }

  return {
    state: {
      count: state.count + 1,
      savedScrollY: state.savedScrollY,
    },
    shouldLock: false,
  }
}

export function releaseScrollLock(
  state: ScrollLockState,
): ReleaseScrollLockResult {
  if (state.count <= 0) {
    return {
      state: INITIAL_SCROLL_LOCK_STATE,
      shouldUnlock: false,
      restoreScrollY: null,
    }
  }

  if (state.count === 1) {
    return {
      state: INITIAL_SCROLL_LOCK_STATE,
      shouldUnlock: true,
      restoreScrollY: state.savedScrollY,
    }
  }

  return {
    state: {
      count: state.count - 1,
      savedScrollY: state.savedScrollY,
    },
    shouldUnlock: false,
    restoreScrollY: null,
  }
}
