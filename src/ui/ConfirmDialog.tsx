import { Button } from './Button'
import { DialogShell } from './DialogShell'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  triggerElement?: HTMLElement | null
  onConfirm: () => void
  onCancel: () => void
  onMissingTriggerFocus?: () => void
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  triggerElement,
  onConfirm,
  onCancel,
  onMissingTriggerFocus,
}: ConfirmDialogProps) {
  return (
    <DialogShell
      open={open}
      title={title}
      body={body}
      triggerElement={triggerElement}
      onClose={onCancel}
      onMissingTriggerFocus={onMissingTriggerFocus}
    >
      <div className="mt-6 flex justify-end gap-2">
        <Button
          variant="text"
          data-dialog-initial-focus
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button variant="text" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </DialogShell>
  )
}
