interface PreventableClickEvent {
  preventDefault(): void
}

export function runButtonClick(
  event: PreventableClickEvent,
  disabled: boolean,
  onClick?: () => void,
): boolean {
  if (disabled) {
    event.preventDefault()
    return false
  }

  onClick?.()
  return true
}