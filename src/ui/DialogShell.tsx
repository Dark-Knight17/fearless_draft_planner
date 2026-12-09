import { useCallback, useEffect, useId, useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

export type DialogCloseRef = { current: (() => void) | null }

export interface DialogShellProps {
  open: boolean
  title?: string
  body?: string
  ariaLabelledBy?: string
  ariaDescribedBy?: string
  className?: string
  closeOnBackdropClick?: boolean
  triggerElement?: HTMLElement | null
  getInitialFocusTarget?: (dialog: HTMLDialogElement) => HTMLElement | null
  onClose: () => void
  onMissingTriggerFocus?: () => void
  closeDialogRef?: DialogCloseRef
  children: ReactNode
}

const DEFAULT_DIALOG_CLASS =
  'dialog-shell m-auto w-[calc(100vw-2rem)] min-w-[280px] max-w-[560px] rounded-extra-large bg-surface-container-high p-6 text-on-surface shadow-level-3 backdrop:bg-scrim/32'

const openDialogStack: HTMLDialogElement[] = []
let cancelHandledInCurrentTurn = false

function registerOpenDialog(dialog: HTMLDialogElement) {
  const existingIndex = openDialogStack.indexOf(dialog)
  if (existingIndex !== -1) {
    openDialogStack.splice(existingIndex, 1)
  }
  openDialogStack.push(dialog)
}

function unregisterOpenDialog(dialog: HTMLDialogElement) {
  const existingIndex = openDialogStack.indexOf(dialog)
  if (existingIndex !== -1) {
    openDialogStack.splice(existingIndex, 1)
  }
}

function isTopmostOpenDialog(dialog: HTMLDialogElement): boolean {
  const topmost = openDialogStack[openDialogStack.length - 1]
  return topmost === undefined || topmost === dialog
}

export function DialogShell({
  open,
  title,
  body,
  ariaLabelledBy,
  ariaDescribedBy,
  className,
  closeOnBackdropClick = false,
  triggerElement,
  getInitialFocusTarget,
  onClose,
  onMissingTriggerFocus,
  closeDialogRef,
  children,
}: DialogShellProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const missingTriggerFocusRef = useRef(onMissingTriggerFocus)
  const initialFocusTargetRef = useRef(getInitialFocusTarget)
  const titleId = useId()
  const bodyId = useId()

  useEffect(() => {
    missingTriggerFocusRef.current = onMissingTriggerFocus
  }, [onMissingTriggerFocus])

  useEffect(() => {
    initialFocusTargetRef.current = getInitialFocusTarget
  }, [getInitialFocusTarget])

  useEffect(() => {
    const dialog = dialogRef.current
    return () => {
      if (dialog) {
        unregisterOpenDialog(dialog)
      }
    }
  }, [])

  const restoreFocus = useCallback(() => {
    requestAnimationFrame(() => {
      const trigger = triggerRef.current
      if (
        trigger &&
        trigger.isConnected &&
        trigger.getClientRects().length > 0
      ) {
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
    if (dialog) {
      unregisterOpenDialog(dialog)
      if (dialog.open) {
        dialog.close()
      }
    }
    onClose()
    restoreFocus()
  }, [onClose, restoreFocus])

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    const dialog = dialogRef.current
    if (!dialog) return

    if (event.key === 'Escape') {
      if (!isTopmostOpenDialog(dialog)) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      closeDialog()
      return
    }

    if (event.key !== 'Tab') return

    if (
      event.target instanceof HTMLElement &&
      event.target.closest('dialog') !== dialog
    ) {
      return
    }

    const focusableElements = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter(
      (element) =>
        element.tabIndex >= 0 &&
        element.getClientRects().length > 0 &&
        element.closest('dialog') === dialog,
    )
    const firstFocusable = focusableElements[0]
    const lastFocusable = focusableElements[focusableElements.length - 1]
    const activeElement = document.activeElement
    const focusOutsideDialog = !dialog.contains(activeElement)
    const focusOnNonTabbableElement =
      activeElement instanceof HTMLElement &&
      !focusableElements.includes(activeElement)

    if (
      firstFocusable !== undefined &&
      lastFocusable !== undefined &&
      ((event.shiftKey &&
        (activeElement === firstFocusable ||
          focusOutsideDialog ||
          focusOnNonTabbableElement)) ||
        (!event.shiftKey &&
          (activeElement === lastFocusable || focusOutsideDialog)))
    ) {
      event.preventDefault()
      event.stopPropagation()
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
          triggerElement ??
          (document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null)
        dialog.showModal()
        registerOpenDialog(dialog)
        const customTarget = initialFocusTargetRef.current?.(dialog)
        const target =
          customTarget ??
          dialog.querySelector<HTMLElement>('[data-dialog-initial-focus]')
        target?.focus()
      }
    } else if (dialog.open) {
      unregisterOpenDialog(dialog)
      dialog.close()
      restoreFocus()
    }
  }, [open, restoreFocus, triggerElement])

  const resolvedLabelledBy =
    ariaLabelledBy ?? (title !== undefined ? titleId : undefined)
  const resolvedDescribedBy =
    ariaDescribedBy ?? (body !== undefined ? bodyId : undefined)

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={resolvedLabelledBy}
      aria-describedby={resolvedDescribedBy}
      onKeyDown={handleKeyDown}
      onClick={(event) => {
        if (closeOnBackdropClick && event.target === dialogRef.current) {
          event.stopPropagation()
          closeDialog()
        }
      }}
      onCancel={(event) => {
        const dialog = dialogRef.current
        if (event.target !== dialog || !dialog) {
          return
        }
        event.preventDefault()
        event.stopPropagation()
        if (cancelHandledInCurrentTurn || !isTopmostOpenDialog(dialog)) {
          return
        }
        cancelHandledInCurrentTurn = true
        queueMicrotask(() => {
          cancelHandledInCurrentTurn = false
        })
        closeDialog()
      }}
      className={className ?? DEFAULT_DIALOG_CLASS}
    >
      {title !== undefined && (
        <h2 id={titleId} className="text-headline-small text-on-surface">
          {title}
        </h2>
      )}
      {body !== undefined && (
        <p id={bodyId} className="mt-4 text-body-medium text-on-surface-variant">
          {body}
        </p>
      )}
      {children}
    </dialog>
  )
}