export type DraftSlotKeyAction = 'clear' | null

export function getDraftSlotKeyAction(
  key: string,
  isFilled: boolean,
): DraftSlotKeyAction {
  if (!isFilled) {
    return null
  }

  if (key === 'Delete' || key === 'Backspace') {
    return 'clear'
  }

  return null
}
