import { useEffect, useState } from 'react'
import { Button } from './Button'
import { IconButton } from './IconButton'
import { getSnackbarDurationMs } from './snackbarDuration'
import type { SnackbarMessage } from './snackbarReducer'

export interface SnackbarHostProps {
  snackbar: SnackbarMessage | null
  onDismiss: (id: number) => void
}

export function SnackbarHost({ snackbar, onDismiss }: SnackbarHostProps) {
  const [isPaused, setIsPaused] = useState(false)

  useEffect(() => {
    if (snackbar === null || isPaused) return

    const durationMs = getSnackbarDurationMs(snackbar.action !== undefined)
    const timer = window.setTimeout(() => {
      onDismiss(snackbar.id)
    }, durationMs)

    return () => {
      window.clearTimeout(timer)
    }
  }, [snackbar, isPaused, onDismiss])

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed right-4 bottom-[var(--snackbar-bottom-offset)] left-4 z-40 flex justify-center medium:right-auto medium:left-1/2 medium:w-full medium:max-w-[600px] medium:-translate-x-1/2"
      style={{ viewTransitionName: 'snackbar' }}
    >
      {snackbar !== null && (
        <div
          key={snackbar.id}
          onPointerEnter={() => setIsPaused(true)}
          onPointerLeave={() => setIsPaused(false)}
          onFocus={() => setIsPaused(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setIsPaused(false)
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
      )}
    </div>
  )
}
