const BASE_ICON_BUTTON_CLASSES =
  'relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-transparent focus-ring before:absolute before:-inset-1 before:content-[""]'

export function getIconButtonClasses(isDisabled: boolean): string {
  if (isDisabled) {
    return `${BASE_ICON_BUTTON_CLASSES} cursor-not-allowed text-on-surface/38`
  }

  return `${BASE_ICON_BUTTON_CLASSES} state-layer cursor-pointer text-on-surface-variant`
}
