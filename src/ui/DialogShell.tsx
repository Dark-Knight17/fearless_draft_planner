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
        const customTarget = initialFocusTargetRef.current?.(dialog)
        const target =
          customTarget ??
          dialog.querySelector<HTMLElement>('[data-dialog-initial-focus]')
        target?.focus()
      }
    } else if (dialog.open) {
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
      onKeyDown={handleTabKeyDown}
      onClick={(event) => {
        if (closeOnBackdropClick && event.target === dialogRef.current) {
          event.stopPropagation()
          closeDialog()
        }
      }}
      onCancel={(event) => {
        if (event.target !== dialogRef.current) {
          return
        }
        event.preventDefault()
        event.stopPropagation()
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