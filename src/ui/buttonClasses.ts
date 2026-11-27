export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text'

const BASE_BUTTON_CLASSES =
  'relative inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-label-large whitespace-nowrap focus-ring before:absolute before:-inset-y-1 before:inset-x-0 before:content-[""]'

const ENABLED_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  filled: 'bg-primary text-on-primary',
  tonal: 'bg-secondary-container text-on-secondary-container',
  outlined: 'border border-outline bg-transparent text-primary',
  text: 'bg-transparent text-primary',
}

const DISABLED_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  filled: 'bg-on-surface/12 text-on-surface/38',
  tonal: 'bg-on-surface/12 text-on-surface/38',
  outlined: 'border border-on-surface/12 bg-transparent text-on-surface/38',
  text: 'bg-transparent text-on-surface/38',
}

export function getButtonClasses(
  variant: ButtonVariant,
  isDisabled: boolean,
): string {
  if (isDisabled) {
    return `${BASE_BUTTON_CLASSES} cursor-not-allowed ${DISABLED_VARIANT_CLASSES[variant]}`
  }

  return `${BASE_BUTTON_CLASSES} state-layer cursor-pointer ${ENABLED_VARIANT_CLASSES[variant]}`
}
