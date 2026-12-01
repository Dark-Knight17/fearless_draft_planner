import { useEffect, useId, useRef } from 'react'
import { Button } from './Button'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const bodyId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open) {
      if (!dialog.open) {
        triggerRef.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null
        dialog.showModal()
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open])

  function handleConfirm() {
    onConfirm()
    requestAnimationFrame(() => {
      const trigger = triggerRef.current
      if (trigger && !trigger.isConnected) {
        const mainHeading = document.querySelector('h1')
        if (mainHeading instanceof HTMLElement) {
          mainHeading.focus()
        }
      }
    })
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      className="m-auto w-[calc(100vw-2rem)] min-w-[280px] max-w-[560px] rounded-extra-large bg-surface-container-high p-6 text-on-surface shadow-level-3 backdrop:bg-scrim/32 open:animate-in open:fade-in open:duration-medium1 open:ease-emphasized-decelerate"
    >
      <h2 id={titleId} className="text-headline-small text-on-surface">
        {title}
      </h2>
      <p id={bodyId} className="mt-4 text-body-medium text-on-surface-variant">
        {body}
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="text" autoFocus onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="text" onClick={handleConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
