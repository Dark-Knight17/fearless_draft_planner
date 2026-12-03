import { describe, expect, it } from 'vitest'
import { getFilterDropdownChipLabel } from './filterDropdownChipLabel'

describe('getFilterDropdownChipLabel', () => {
  it('uses the filter name while the All option is selected', () => {
    expect(getFilterDropdownChipLabel('Class', null)).toBe('Class')
    expect(getFilterDropdownChipLabel('Status', null)).toBe('Status')
  })

  it('shows only the chosen value', () => {
    expect(getFilterDropdownChipLabel('Class', 'Assassin')).toBe('Assassin')
    expect(getFilterDropdownChipLabel('Status', 'Locked')).toBe('Locked')
  })
})