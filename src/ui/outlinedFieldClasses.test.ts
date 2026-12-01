import { describe, expect, it } from 'vitest'
import { getOutlinedFieldClasses } from './outlinedFieldClasses'

describe('getOutlinedFieldClasses', () => {
  it('uses resting outline, centered body-large label, and 16px horizontal padding by default', () => {
    const classes = getOutlinedFieldClasses({
      floated: false,
      focused: false,
      hasError: false,
      disabled: false,
      hasLeadingIcon: false,
      trailingControlCount: 0,
    })

    expect(classes.fieldset).toContain('rounded-extra-small')
    expect(classes.fieldset).toContain('border')
    expect(classes.fieldset).not.toContain('border-2')
    expect(classes.fieldset).toContain('border-outline')
    expect(classes.fieldset).toContain('group-hover:border-on-surface')
    expect(classes.fieldset).toContain('bg-surface/0')

    expect(classes.legend).toContain('max-w-0')
    expect(classes.legend).toContain('px-0')

    expect(classes.label).toContain('top-1/2')
    expect(classes.label).toContain('left-4')
    expect(classes.label).toContain('text-body-large')
    expect(classes.label).toContain('text-on-surface-variant')
    expect(classes.label).toContain('group-hover:text-on-surface')

    expect(classes.control).toContain('pl-4')
    expect(classes.control).toContain('pr-4')
    expect(classes.control).toContain('text-body-large')
    expect(classes.control).toContain('text-on-surface')
    expect(classes.control).toContain('caret-primary')
    expect(classes.control).toContain('bg-surface/0')
    expect(classes.control).toContain('placeholder:text-on-surface/0')

    expect(classes.supportingText).toContain('text-body-small')
    expect(classes.supportingText).toContain('text-on-surface-variant')
  })

  it('floats label to top-0 in body-small and opens 4px legend notch when populated unfocused', () => {
    const classes = getOutlinedFieldClasses({
      floated: true,
      focused: false,
      hasError: false,
      disabled: false,
      hasLeadingIcon: true,
      trailingControlCount: 1,
    })

    expect(classes.legend).toContain('max-w-full')
    expect(classes.legend).toContain('px-1')

    expect(classes.label).toContain('top-0')
    expect(classes.label).toContain('left-4')
    expect(classes.label).toContain('text-body-small')
    expect(classes.label).toContain('text-on-surface-variant')
  })

  it('uses 2px primary outline, primary floated label, and visible placeholder when focused', () => {
    const classes = getOutlinedFieldClasses({
      floated: true,
      focused: true,
      hasError: false,
      disabled: false,
      hasLeadingIcon: false,
      trailingControlCount: 0,
    })

    expect(classes.fieldset).toContain('border-2')
    expect(classes.fieldset).toContain('border-primary')
    expect(classes.fieldset).not.toContain('group-hover:border-on-surface')

    expect(classes.label).toContain('text-primary')
    expect(classes.label).not.toContain('group-hover:text-on-surface')
    expect(classes.control).toContain('placeholder:text-on-surface-variant')
  })

  it('applies error roles across resting hover and focused states', () => {
    const restingError = getOutlinedFieldClasses({
      floated: false,
      focused: false,
      hasError: true,
      disabled: false,
      hasLeadingIcon: false,
      trailingControlCount: 1,
    })
    const focusedError = getOutlinedFieldClasses({
      floated: true,
      focused: true,
      hasError: true,
      disabled: false,
      hasLeadingIcon: false,
      trailingControlCount: 1,
    })

    expect(restingError.fieldset).toContain('border')
    expect(restingError.fieldset).toContain('border-error')
    expect(restingError.fieldset).toContain(
      'group-hover:border-on-error-container',
    )
    expect(restingError.label).toContain('text-error')
    expect(restingError.label).toContain('group-hover:text-on-error-container')
    expect(restingError.errorIcon).toContain('text-error')
    expect(restingError.errorIcon).toContain(
      'group-hover:text-on-error-container',
    )
    expect(restingError.supportingText).toContain('text-error')
    expect(restingError.control).toContain('caret-error')

    expect(focusedError.fieldset).toContain('border-2')
    expect(focusedError.fieldset).toContain('border-error')
    expect(focusedError.fieldset).not.toContain(
      'group-hover:border-on-error-container',
    )
    expect(focusedError.label).toContain('text-error')
    expect(focusedError.errorIcon).toContain('text-error')
    expect(focusedError.errorIcon).not.toContain(
      'group-hover:text-on-error-container',
    )
  })

  it('adjusts resting label offset and control padding for leading icons and trailing controls', () => {
    const withOneTrailing = getOutlinedFieldClasses({
      floated: false,
      focused: false,
      hasError: false,
      disabled: false,
      hasLeadingIcon: true,
      trailingControlCount: 1,
    })
    const withTwoTrailing = getOutlinedFieldClasses({
      floated: true,
      focused: true,
      hasError: true,
      disabled: false,
      hasLeadingIcon: true,
      trailingControlCount: 2,
    })

    expect(withOneTrailing.label).toContain('left-[52px]')
    expect(withOneTrailing.control).toContain('pl-[52px]')
    expect(withOneTrailing.control).toContain('pr-[52px]')
    expect(withOneTrailing.leadingIcon).toContain('text-on-surface-variant')
    expect(withOneTrailing.trailingIcon).toContain('text-on-surface-variant')

    expect(withTwoTrailing.label).toContain('left-4')
    expect(withTwoTrailing.control).toContain('pl-[52px]')
    expect(withTwoTrailing.control).toContain('pr-[88px]')
  })

  it('uses M3 disabled opacities (12% outline, 38% content) without hover transitions when disabled', () => {
    const disabledClasses = getOutlinedFieldClasses({
      floated: true,
      focused: false,
      hasError: true,
      disabled: true,
      hasLeadingIcon: true,
      trailingControlCount: 1,
    })

    expect(disabledClasses.fieldset).toContain('border-on-surface/12')
    expect(disabledClasses.fieldset).not.toContain('group-hover:')
    expect(disabledClasses.label).toContain('text-on-surface/38')
    expect(disabledClasses.control).toContain('text-on-surface/38')
    expect(disabledClasses.control).toContain('cursor-not-allowed')
    expect(disabledClasses.leadingIcon).toContain('text-on-surface/38')
    expect(disabledClasses.trailingIcon).toContain('text-on-surface/38')
    expect(disabledClasses.errorIcon).toContain('text-on-surface/38')
    expect(disabledClasses.supportingText).toContain('text-on-surface/38')
  })

  it('never emits raw Tailwind palette, hex, or theme-variant classes', () => {
    const classes = getOutlinedFieldClasses({
      floated: true,
      focused: true,
      hasError: false,
      disabled: false,
      hasLeadingIcon: true,
      trailingControlCount: 2,
    })

    const combined = Object.values(classes).join(' ')
    expect(combined).not.toMatch(/\b(slate|emerald|amber|blue|red)-/)
    expect(combined).not.toContain('#')
    expect(combined).not.toContain('dark:')
    expect(combined).not.toContain('light:')
  })
})
