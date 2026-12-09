import { useEffect, useReducer, useRef } from 'react'
import { Button } from './Button'
import { IconButton } from './IconButton'
import {
  getSnackbarDismissDelayMs,
  getSnackbarDurationMs,
  INITIAL_SNACKBAR_PAUSE_STATE,
  isSnackbarPaused,
  snackbarPauseReducer,
} from './snackbarDuration'
import type { SnackbarMessage } from './snackbarReducer'

export interface SnackbarHostProps {
  snackbar: SnackbarMessage | null
  enableViewTransition?: boolean
  onDismiss: (id: number) => void
}

function isElementFocusVisible(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  try {
    return target.matches(':focus-visible')
  } catch {
    return false
  }
}

interface SnackbarToastProps {
  snackbar: SnackbarMessage
  onDismiss: (id: number) => void
}

function SnackbarToast({ snackbar, onDismiss }: SnackbarToastProps) {
  const [pauseState, dispatchPause] = useReducer(
    snackbarPauseReducer,
    INITIAL_SNACKBAR_PAUSE_STATE,
  )
  const paused = isSnackbarPaused(pauseState)
  const hasAction = snackbar.action !== undefined

  const onDismissRef = useRef(onDismiss)
  const shownAtRef = useRef<number | null>(null)
  const activeSinceRef = useRef<number | null>(null)
  const remainingActiveMsRef = useRef(getSnackbarDurationMs(hasAction))

  useEffect(() => {
    onDismissRef.current = onDismiss
  }, [onDismiss])

  useEffect(() => {
    const now = Date.now()
    if (shownAtRef.current === null) {
      shownAtRef.current = now
    }

    if (paused) {
      if (activeSinceRef.current !== null) {
        remainingActiveMsRef.current = Math.max(
          0,
          remainingActiveMsRef.current - (now - activeSinceRef.current),
        )
        activeSinceRef.current = null
      }
    } else {
      activeSinceRef.current = now
    }

    const elapsedMs = now - shownAtRef.current
    const delayMs = getSnackbarDismissDelayMs({
      hasAction,
      isPaused: paused,
      elapsedMs,
      remainingActiveMs: remainingActiveMsRef.current,
    })

    const timer = window.setTimeout(() => {
      onDismissRef.current(snackbar.id)
    }, delayMs)

    return () => {
      window.clearTimeout(timer)
    }
  }, [snackbar.id, hasAction, paused])

  return (
    <div
      onPointerEnter={(event) =>
        dispatchPause({ type: 'pointerEnter', pointerType: event.pointerType })
      }
      onPointerLeave={(event) =>
        dispatchPause({ type: 'pointerLeave', pointerType: event.pointerType })
      }
      onFocus={(event) =>
        dispatchPause({
          type: 'focusIn',
          isFocusVisible: isElementFocusVisible(event.target),
        })
      }
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          dispatchPause({ type: 'focusOut' })
        }
      }}
      className="snackbar-content pointer-events-auto flex min-h-[48px] w-full items-center gap-2 rounded-extra-small bg-inverse-surface px-4 py-3 text-body-medium text-inverse-on-surface shadow-level-3 transition-opacity duration-short4 ease-emphasized-decelerate"
    >
      <p className="min-w-0 flex-1">{snackbar.message}</p>
      {snackbar.action !== undefined && (
        <Button
          variant="text"
          onClick={() => {
            snackbar.action?.onAction()
            onDismiss(snackbar.id)
          }}
          className="shrink-0 text-inverse-primary"
        >
          {snackbar.action.label}
        </Button>
      )}
      <IconButton
        label="Dismiss"
        icon="close"
        onClick={() => onDismiss(snackbar.id)}
        className="shrink-0 text-inverse-on-surface"
      />
    </div>
  )
}

export function SnackbarHost({
  snackbar,
  enableViewTransition = false,
  onDismiss,
}: SnackbarHostProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed right-4 bottom-[var(--snackbar-bottom-offset)] left-4 z-40 flex justify-center medium:right-auto medium:left-1/2 medium:w-full medium:max-w-[600px] medium:-translate-x-1/2"
      style={
        enableViewTransition ? { viewTransitionName: 'snackbar' } : undefined
      }
    >
      {snackbar !== null && (
        <SnackbarToast
          key={snackbar.id}
          snackbar={snackbar}
          onDismiss={onDismiss}
        />
      )}
    </div>
  )
}
