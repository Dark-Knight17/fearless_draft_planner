import { describe, expect, it } from 'vitest'
import { getFilterDropdownChipLabel } from './filterDropdownChipLabel'

describe('getFilterDropdownChipLabel', () => {
  it('uses the filter name while the All option is selected', () => {
    expect(getFilterDropdownChipLabel('Class', null)).toBe('Class')
    expect(getFilterDropdownChipLabel('Status', null)).toBe('Status')
  })

  it('includes the chosen value after the filter name', () => {
    expect(getFilterDropdownChipLabel('Class', 'Mage')).toBe('Class: Mage')
    expect(getFilterDropdownChipLabel('Status', 'Locked')).toBe('Status: Locked')
  })
})