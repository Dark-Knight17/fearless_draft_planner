import { describe, expect, it } from 'vitest'
import {
  formatAddChampionsButtonLabel,
  formatPoolAddedAnnouncement,
  formatPoolAlreadyAddedAnnouncement,
  formatPoolCellAriaLabel,
  formatPoolCountText,
  formatPoolRemovedAnnouncement,
  formatPoolSheetTitle,
  getPoolSheetInitialFocus,
  getRoleTabAccessibleName,
} from './poolSheet'

describe('poolSheet pure helpers', () => {
  it('formats the sheet title with team, role, and priority separated by middle dots', () => {
    expect(formatPoolSheetTitle('Cinder Hawks', 'Jungle', 'High Prio')).toBe(
      'Cinder Hawks · Jungle · High Prio',
    )
    expect(
      formatPoolSheetTitle('Glass Harbor', 'Support', 'Fearless Prio'),
    ).toBe('Glass Harbor · Support · Fearless Prio')
  })

  it('formats remaining champion counts and returns null when empty', () => {
    expect(formatPoolCountText({ left: 2, total: 3 })).toBe('2 of 3 left')
    expect(formatPoolCountText({ left: 0, total: 1 })).toBe('0 of 1 left')
    expect(formatPoolCountText({ left: 0, total: 0 })).toBeNull()
  })

  it('targets title on coarse pointers and search on fine pointers', () => {
    expect(getPoolSheetInitialFocus(true)).toBe('title')
    expect(getPoolSheetInitialFocus(false)).toBe('search')
  })

  it('formats live-region announcements for add, remove, and already-added refusals', () => {
    expect(
      formatPoolAddedAnnouncement('Ahri', 'Cinder Hawks', 'Jungle', 'High Prio'),
    ).toBe('Added Ahri to Cinder Hawks Jungle High Prio')

    expect(
      formatPoolRemovedAnnouncement(
        'Ahri',
        'Cinder Hawks',
        'Jungle',
        'High Prio',
      ),
    ).toBe('Removed Ahri from Cinder Hawks Jungle High Prio')

    expect(
      formatPoolAlreadyAddedAnnouncement(
        'Ahri',
        'Cinder Hawks',
        'Jungle',
        'High Prio',
      ),
    ).toBe('Ahri is already added to Cinder Hawks, Jungle, High Prio')
  })

  it('formats role tab accessible names with or without the no-High-Prio warning', () => {
    expect(getRoleTabAccessibleName('Jungle', false)).toBe('Jungle')
    expect(getRoleTabAccessibleName('Jungle', true)).toBe(
      'Jungle, no High Prio left',
    )
  })

  it('formats Add champions button labels and matrix cell aria-labels', () => {
    expect(
      formatAddChampionsButtonLabel('Cinder Hawks', 'Jungle', 'High Prio'),
    ).toBe('Add champions to Cinder Hawks Jungle High Prio')

    expect(
      formatPoolCellAriaLabel('Cinder Hawks', 'Jungle', 'High Prio', {
        left: 2,
        total: 3,
      }),
    ).toBe('Cinder Hawks, Jungle, High Prio, 2 of 3 left')

    expect(
      formatPoolCellAriaLabel('Cinder Hawks', 'Jungle', 'High Prio', {
        left: 0,
        total: 0,
      }),
    ).toBe('Cinder Hawks, Jungle, High Prio')
  })
})
