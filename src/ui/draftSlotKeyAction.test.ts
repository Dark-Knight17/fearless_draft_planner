import { describe, expect, it } from 'vitest'
import { getDraftSlotKeyAction } from './draftSlotKeyAction'

describe('getDraftSlotKeyAction', () => {
  it('maps Delete and Backspace on a filled slot to clear', () => {
    expect(getDraftSlotKeyAction('Delete', true)).toBe('clear')
    expect(getDraftSlotKeyAction('Backspace', true)).toBe('clear')
  })

  it('returns null for Delete and Backspace on an empty slot', () => {
    expect(getDraftSlotKeyAction('Delete', false)).toBeNull()
    expect(getDraftSlotKeyAction('Backspace', false)).toBeNull()
  })

  it('returns null for unrelated keys even when the slot is filled', () => {
    for (const key of ['Enter', ' ', 'Escape', 'Tab', 'ArrowRight', 'a']) {
      expect(getDraftSlotKeyAction(key, true)).toBeNull()
    }
  })
})
