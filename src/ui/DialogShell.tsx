import { useCallback, useEffect, useId, useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

export type DialogCloseRef = { current: (() => void) | null }

export interface DialogShellProps {
  open: boolean
  title: string
  body: string
  onClose: () => void
  onMissingTriggerFocus?: () => void
  closeDialogRef?: DialogCloseRef
  children: ReactNode
}

export function DialogShell({
  open,
  title,
  body,
  onClose,
  onMissingTriggerFocus,
  closeDialogRef,
  children,
}: DialogShellProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const missingTriggerFocusRef = useRef(onMissingTriggerFocus)
  const titleId = useId()
  const bodyId = useId()

  useEffect(() => {
    missingTriggerFocusRef.current = onMissingTriggerFocus
  }, [onMissingTriggerFocus])

  const restoreFocus = useCallback(() => {
    requestAnimationFrame(() => {
      const trigger = triggerRef.current
      if (trigger && trigger.isConnected) {
        trigger.focus()
        return
      }

      if (missingTriggerFocusRef.current !== undefined) {
        missingTriggerFocusRef.current()
        return
      }

      const mainHeading = document.querySelector('h1')
      if (mainHeading instanceof HTMLElement) {
        mainHeading.focus()
      }
    })
  }, [])

  const closeDialog = useCallback(() => {
    const dialog = dialogRef.current
    if (dialog?.open) {
      dialog.close()
    }
    onClose()
    restoreFocus()
  }, [onClose, restoreFocus])

  function handleTabKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab') return

    const dialog = dialogRef.current
    if (!dialog) return

    const focusableElements = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter(
      (element) => element.tabIndex >= 0 && element.getClientRects().length > 0,
    )
    const firstFocusable = focusableElements[0]
    const lastFocusable = focusableElements[focusableElements.length - 1]
    const activeElement = document.activeElement
    const focusOutsideDialog = !dialog.contains(activeElement)

    if (
      firstFocusable !== undefined &&
      lastFocusable !== undefined &&
      ((event.shiftKey &&
        (activeElement === firstFocusable || focusOutsideDialog)) ||
        (!event.shiftKey &&
          (activeElement === lastFocusable || focusOutsideDialog)))
    ) {
      event.preventDefault()
      if (event.shiftKey) {
        lastFocusable.focus()
      } else {
        firstFocusable.focus()
      }
    }
  }

  useEffect(() => {
    if (!closeDialogRef) return

    closeDialogRef.current = closeDialog
    return () => {
      closeDialogRef.current = null
    }
  }, [closeDialogRef, closeDialog])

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
        dialog
          .querySelector<HTMLElement>('[data-dialog-initial-focus]')
          ?.focus()
      }
    } else if (dialog.open) {
      dialog.close()
      restoreFocus()
    }
  }, [open, restoreFocus])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onKeyDown={handleTabKeyDown}
      onCancel={(event) => {
        event.preventDefault()
        closeDialog()
      }}
      className="dialog-shell m-auto w-[calc(100vw-2rem)] min-w-[280px] max-w-[560px] rounded-extra-large bg-surface-container-high p-6 text-on-surface shadow-level-3 backdrop:bg-scrim/32 open:animate-in open:fade-in open:duration-medium1 open:ease-emphasized-decelerate"
    >
      <h2 id={titleId} className="text-headline-small text-on-surface">
        {title}
      </h2>
      <p id={bodyId} className="mt-4 text-body-medium text-on-surface-variant">
        {body}
      </p>
      {children}
    </dialog>
  )
}