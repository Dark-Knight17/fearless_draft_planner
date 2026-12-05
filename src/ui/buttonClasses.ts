export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text'
export type ButtonAccent = 'team1' | 'team2'

const BASE_BUTTON_CLASSES =
  'relative inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-label-large whitespace-nowrap focus-ring before:absolute before:-inset-y-1 before:inset-x-0 before:content-[""]'

const ENABLED_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  filled: 'bg-primary text-on-primary',
  tonal: 'bg-secondary-container text-on-secondary-container',
  outlined: 'border border-outline bg-surface/0 text-primary',
  text: 'bg-surface/0 text-primary',
}

const TEAM_TONAL_CLASSES: Record<ButtonAccent, string> = {
  team1: 'bg-team1-container text-on-team1-container',
  team2: 'bg-team2-container text-on-team2-container',
}

const DISABLED_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  filled: 'bg-on-surface/12 text-on-surface/38',
  tonal: 'bg-on-surface/12 text-on-surface/38',
  outlined: 'border border-on-surface/12 bg-surface/0 text-on-surface/38',
  text: 'bg-surface/0 text-on-surface/38',
}

export function getButtonClasses(
  variant: ButtonVariant,
  isDisabled: boolean,
  accent?: ButtonAccent,
): string {
  if (isDisabled) {
    return `${BASE_BUTTON_CLASSES} cursor-not-allowed ${DISABLED_VARIANT_CLASSES[variant]}`
  }

  const variantClasses =
    variant === 'tonal' && accent !== undefined
      ? TEAM_TONAL_CLASSES[accent]
      : ENABLED_VARIANT_CLASSES[variant]

  return `${BASE_BUTTON_CLASSES} state-layer cursor-pointer ${variantClasses}`
}
