export type IconButtonSize = 'default' | 'compact'

const DEFAULT_SIZE_CLASSES =
  'relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-transparent focus-ring before:absolute before:-inset-1 before:content-[""]'

const COMPACT_SIZE_CLASSES =
  'relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-transparent focus-ring'

export function getIconButtonClasses(
  isDisabled: boolean,
  size: IconButtonSize = 'default',
): string {
  const sizeClasses =
    size === 'compact' ? COMPACT_SIZE_CLASSES : DEFAULT_SIZE_CLASSES

  if (isDisabled) {
    return `${sizeClasses} cursor-not-allowed text-on-surface/38`
  }

  return `${sizeClasses} state-layer cursor-pointer text-on-surface-variant`
}
