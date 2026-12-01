export type CardVariant = 'filled' | 'outlined'

const BASE_CARD_CLASSES = 'rounded-medium p-4'

const VARIANT_CLASSES: Record<CardVariant, string> = {
  filled: 'bg-surface-container-highest',
  outlined: 'bg-surface border border-outline-variant',
}

export function getCardClasses(variant: CardVariant = 'filled'): string {
  return `${BASE_CARD_CLASSES} ${VARIANT_CLASSES[variant]}`
}
