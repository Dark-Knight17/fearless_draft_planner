import { useId, useRef, useState } from 'react'
import type { FocusEvent, InputHTMLAttributes, RefObject } from 'react'
import { Icon } from './Icon'
import type { IconName } from './iconPaths'
import { getOutlinedFieldClasses } from './outlinedFieldClasses'

export interface TextFieldProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    'value' | 'onChange' | 'children'
  > {
  label: string
  value: string
  onChange: (value: string) => void
  leadingIcon?: IconName
  supportingText?: string
  errorText?: string
  clearable?: boolean
  inputRef?: RefObject<HTMLInputElement | null>
}

export function TextField({
  label,
  value,
  onChange,
  leadingIcon,
  supportingText,
  errorText,
  clearable = false,
  inputRef: externalInputRef,
  id,
  type = 'text',
  disabled = false,
  className,
  onFocus,
  onBlur,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  ...restInputProps
}: TextFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const supportingId = `${inputId}-supporting`
  const fallbackInputRef = useRef<HTMLInputElement | null>(null)
  const inputRef = externalInputRef ?? fallbackInputRef
  const [isFocused, setIsFocused] = useState(false)

  const hasError = errorText !== undefined && errorText.length > 0
  const showClearButton = clearable && value.length > 0 && !disabled
  const floated = isFocused || value.length > 0
  const trailingControlCount = ((showClearButton ? 1 : 0) +
    (hasError ? 1 : 0)) as 0 | 1 | 2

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

  function handleFocus(event: FocusEvent<HTMLInputElement>) {
    setIsFocused(true)
    onFocus?.(event)
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    setIsFocused(false)
    onBlur?.(event)
  }

  function handleClear() {
    if (disabled) {
      return
    }
    onChange('')
    inputRef.current?.focus()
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

        <input
          {...restInputProps}
          ref={inputRef}
          id={inputId}
          type={type}
          value={value}
          disabled={disabled}
          aria-invalid={hasError ? true : ariaInvalid}
          aria-describedby={mergedDescribedBy}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onChange={(event) => onChange(event.target.value)}
          className={`${classes.control} [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none`}
        />

        <label htmlFor={inputId} className={classes.label}>
          {label}
        </label>

        {(showClearButton || hasError) && (
          <div className="absolute right-3 flex items-center gap-1">
            {showClearButton && (
              <button
                type="button"
                aria-label={`Clear ${label}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={handleClear}
                className={`state-layer focus-ring relative inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full ${classes.trailingIcon} before:absolute before:-inset-1 before:content-[""] ${
                  hasError ? '' : '-mr-2'
                }`}
              >
                <Icon name="close" size={24} />
              </button>
            )}

            {hasError && (
              <span
                className={`pointer-events-none inline-flex shrink-0 items-center justify-center ${classes.errorIcon}`}
              >
                <Icon name="warning" size={24} />
              </span>
            )}
          </div>
        )}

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
