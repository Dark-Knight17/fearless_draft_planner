export interface OutlinedFieldClassOptions {
  floated: boolean
  focused: boolean
  hasError: boolean
  disabled: boolean
  hasLeadingIcon: boolean
  trailingControlCount: 0 | 1 | 2
}

export interface OutlinedFieldClasses {
  fieldset: string
  legend: string
  label: string
  control: string
  leadingIcon: string
  trailingIcon: string
  errorIcon: string
  supportingText: string
}

const BASE_FIELDSET_CLASSES =
  'pointer-events-none absolute -top-1.5 right-0 bottom-0 left-0 m-0 min-w-0 rounded-extra-small bg-transparent transition-colors duration-[var(--duration-short3)] ease-standard'

const BASE_LEGEND_CLASSES =
  'invisible block h-3 leading-3 whitespace-nowrap text-body-small transition-[max-width,padding] duration-[var(--duration-short3)] ease-standard'

const BASE_LABEL_CLASSES =
  'pointer-events-none absolute truncate transition-[top,left,font-size,line-height,letter-spacing,color,transform] duration-[var(--duration-short3)] ease-standard'

const BASE_CONTROL_CLASSES =
  'h-full w-full rounded-extra-small bg-transparent text-body-large focus:outline-none'

function getFieldsetStateClasses(
  focused: boolean,
  hasError: boolean,
  disabled: boolean,
): string {
  if (disabled) {
    return 'border border-on-surface/12 px-[11px]'
  }
  if (hasError) {
    if (focused) {
      return 'border-2 border-error px-[10px]'
    }
    return 'border border-error group-hover:border-on-error-container px-[11px]'
  }
  if (focused) {
    return 'border-2 border-primary px-[10px]'
  }
  return 'border border-outline group-hover:border-on-surface px-[11px]'
}

function getLabelPositionAndTypeClasses(
  floated: boolean,
  hasLeadingIcon: boolean,
  trailingControlCount: 0 | 1 | 2,
): string {
  if (floated) {
    return 'top-0 left-4 max-w-[calc(100%-2rem)] -translate-y-1/2 text-body-small'
  }

  const leftOffset = hasLeadingIcon ? 'left-[52px]' : 'left-4'
  let maxWidth = 'max-w-[calc(100%-2rem)]'
  if (hasLeadingIcon && trailingControlCount === 2) {
    maxWidth = 'max-w-[calc(100%-8.75rem)]'
  } else if (hasLeadingIcon && trailingControlCount === 1) {
    maxWidth = 'max-w-[calc(100%-6.5rem)]'
  } else if (hasLeadingIcon) {
    maxWidth = 'max-w-[calc(100%-4.25rem)]'
  } else if (trailingControlCount === 2) {
    maxWidth = 'max-w-[calc(100%-6.5rem)]'
  } else if (trailingControlCount === 1) {
    maxWidth = 'max-w-[calc(100%-4.25rem)]'
  }

  return `top-1/2 ${leftOffset} ${maxWidth} -translate-y-1/2 text-body-large`
}

function getLabelColourClasses(
  focused: boolean,
  hasError: boolean,
  disabled: boolean,
): string {
  if (disabled) {
    return 'text-on-surface/38'
  }
  if (hasError) {
    if (focused) {
      return 'text-error'
    }
    return 'text-error group-hover:text-on-error-container'
  }
  if (focused) {
    return 'text-primary'
  }
  return 'text-on-surface-variant group-hover:text-on-surface'
}

function getControlPaddingClasses(
  hasLeadingIcon: boolean,
  trailingControlCount: 0 | 1 | 2,
): string {
  const leftPadding = hasLeadingIcon ? 'pl-[52px]' : 'pl-4'
  let rightPadding = 'pr-4'
  if (trailingControlCount === 1) {
    rightPadding = 'pr-[52px]'
  } else if (trailingControlCount === 2) {
    rightPadding = 'pr-[88px]'
  }
  return `${leftPadding} ${rightPadding}`
}

function getControlStateClasses(
  focused: boolean,
  hasError: boolean,
  disabled: boolean,
): string {
  if (disabled) {
    return 'cursor-not-allowed text-on-surface/38 placeholder:text-transparent'
  }

  const caretClass = hasError ? 'caret-error' : 'caret-primary'
  const placeholderClass = focused
    ? 'placeholder:text-on-surface-variant'
    : 'placeholder:text-transparent'

  return `text-on-surface ${caretClass} ${placeholderClass}`
}

export function getOutlinedFieldClasses({
  floated,
  focused,
  hasError,
  disabled,
  hasLeadingIcon,
  trailingControlCount,
}: OutlinedFieldClassOptions): OutlinedFieldClasses {
  const fieldset = `${BASE_FIELDSET_CLASSES} ${getFieldsetStateClasses(focused, hasError, disabled)}`
  const legend = `${BASE_LEGEND_CLASSES} ${
    floated ? 'max-w-full overflow-hidden px-1' : 'max-w-0 overflow-hidden px-0'
  }`
  const label = `${BASE_LABEL_CLASSES} ${getLabelPositionAndTypeClasses(floated, hasLeadingIcon, trailingControlCount)} ${getLabelColourClasses(focused, hasError, disabled)}`
  const control = `${BASE_CONTROL_CLASSES} ${getControlPaddingClasses(hasLeadingIcon, trailingControlCount)} ${getControlStateClasses(focused, hasError, disabled)}`

  const leadingIcon = disabled
    ? 'text-on-surface/38'
    : 'text-on-surface-variant'
  const trailingIcon = disabled
    ? 'text-on-surface/38'
    : 'text-on-surface-variant'

  let errorIcon = 'text-error group-hover:text-on-error-container'
  if (disabled) {
    errorIcon = 'text-on-surface/38'
  } else if (focused) {
    errorIcon = 'text-error'
  }

  let supportingColour = 'text-on-surface-variant'
  if (disabled) {
    supportingColour = 'text-on-surface/38'
  } else if (hasError) {
    supportingColour = 'text-error'
  }

  return {
    fieldset,
    legend,
    label,
    control,
    leadingIcon,
    trailingIcon,
    errorIcon,
    supportingText: `px-4 pt-1 text-body-small ${supportingColour}`,
  }
}
