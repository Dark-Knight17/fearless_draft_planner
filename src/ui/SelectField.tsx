import { useId, useState } from 'react'
import type { FocusEvent, SelectHTMLAttributes } from 'react'
import { Icon } from './Icon'
import type { IconName } from './iconPaths'
import { getOutlinedFieldClasses } from './outlinedFieldClasses'

export interface SelectFieldOption {
  value: string
  label: string
}

export interface SelectFieldProps
  extends Omit<
    SelectHTMLAttributes<HTMLSelectElement>,
    'value' | 'onChange' | 'children'
  > {
  label: string
  value: string
  onChange: (value: string) => void
  options: readonly SelectFieldOption[]
  leadingIcon?: IconName
  supportingText?: string
  errorText?: string
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  leadingIcon,
  supportingText,
  errorText,
  id,
  disabled = false,
  className,
  onFocus,
  onBlur,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  ...restSelectProps
}: SelectFieldProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const supportingId = `${selectId}-supporting`
  const [isFocused, setIsFocused] = useState(false)

  const selectedOption =
    options.find((option) => option.value === value) ?? options[0]
  const hasDisplayedOption =
    selectedOption !== undefined && selectedOption.label.length > 0
  const hasError = errorText !== undefined && errorText.length > 0
  const floated = isFocused || hasDisplayedOption
  const trailingControlCount = (hasError ? 2 : 1) as 0 | 1 | 2

  const classes = getOutlinedFieldClasses({
    floated,
    focused: isFocused,
    hasError,
    disabled,
    hasLeadingIcon: leadingIcon !== undefined,
    trailingControlCount,
  })

  const messageText = hasError ? errorText : supportingText
  const hasMessage = messageText !== undefined && messageText.length > 0
  const mergedDescribedBy =
    [ariaDescribedBy, hasMessage ? supportingId : undefined]
      .filter(Boolean)
      .join(' ') || undefined

  function handleFocus(event: FocusEvent<HTMLSelectElement>) {
    setIsFocused(true)
    onFocus?.(event)
  }

  function handleBlur(event: FocusEvent<HTMLSelectElement>) {
    setIsFocused(false)
    onBlur?.(event)
  }

  const rootClasses = className ?? 'w-full'

  return (
    <div className={rootClasses}>
      <div className="group relative flex h-14 w-full items-center">
        {leadingIcon !== undefined && (
          <span
            className={`pointer-events-none absolute left-3 inline-flex items-center justify-center ${classes.leadingIcon}`}
          >
            <Icon name={leadingIcon} size={24} />
          </span>
        )}

        <select
          {...restSelectProps}
          id={selectId}
          value={value}
          disabled={disabled}
          aria-invalid={hasError ? true : ariaInvalid}
          aria-describedby={mergedDescribedBy}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onChange={(event) => onChange(event.target.value)}
          className={`${classes.control} appearance-none ${
            disabled ? '' : 'cursor-pointer'
          }`}
        >
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              className="bg-surface-container-high text-on-surface"
            >
              {option.label}
            </option>
          ))}
        </select>

        <label htmlFor={selectId} className={classes.label}>
          {label}
        </label>

        <div className="pointer-events-none absolute right-3 flex items-center gap-3">
          {hasError && (
            <span
              className={`inline-flex shrink-0 items-center justify-center ${classes.errorIcon}`}
            >
              <Icon name="warning" size={24} />
            </span>
          )}

          <span
            className={`inline-flex shrink-0 items-center justify-center ${classes.trailingIcon}`}
          >
            <Icon name="expand_more" size={24} />
          </span>
        </div>

        <fieldset aria-hidden="true" className={classes.fieldset}>
          <legend className={classes.legend}>
            <span>{label}</span>
          </legend>
        </fieldset>
      </div>

      {hasMessage && (
        <p id={supportingId} className={classes.supportingText}>
          {messageText}
        </p>
      )}
    </div>
  )
}
