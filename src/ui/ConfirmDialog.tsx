import { Button } from './Button'
import { DialogShell } from './DialogShell'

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
  return (
    <DialogShell open={open} title={title} body={body} onClose={onCancel}>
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
