export type CardVariant = 'filled' | 'outlined'
export type CardPadding = 'default' | 'compact'
export type CardSurface = 'default' | 'low'

export interface CardClassOptions {
  padding?: CardPadding
  surface?: CardSurface
}

const PADDING_CLASSES: Record<CardPadding, string> = {
  default: 'p-4',
  compact: 'p-3',
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  filled: 'bg-surface-container-highest',
  outlined: 'bg-surface border border-outline-variant',
}

export function getCardClasses(
  variant: CardVariant = 'filled',
  options?: CardClassOptions,
): string {
  const paddingClass = PADDING_CLASSES[options?.padding ?? 'default']
  const surfaceClass =
    options?.surface === 'low'
      ? 'bg-surface-container-low'
      : VARIANT_CLASSES[variant]

  return `rounded-medium ${paddingClass} ${surfaceClass}`
}
