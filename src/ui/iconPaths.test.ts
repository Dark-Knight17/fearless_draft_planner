import { describe, expect, it } from 'vitest'
import { ICON_PATHS } from './iconPaths'
import type { IconName } from './iconPaths'

const EXPECTED_ICON_NAMES: readonly IconName[] = [
  'add',
  'lock',
  'block',
  'check',
  'close',
  'star',
  'star_filled',
  'star_half',
  'warning',
  'search',
  'undo',
  'restart_alt',
  'expand_more',
  'info',
  'fork_right',
  'upload_file',
  'arrow_upward',
  'tune',
]

describe('ICON_PATHS', () => {
  it('registers every expected icon name uniquely', () => {
    const keys = Object.keys(ICON_PATHS)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys.toSorted()).toEqual([...EXPECTED_ICON_NAMES].toSorted())
  })

  it('provides a non-empty viewBox and SVG path for every icon', () => {
    for (const name of EXPECTED_ICON_NAMES) {
      const def = ICON_PATHS[name]
      expect(def.viewBox.trim().length).toBeGreaterThan(0)
      expect(def.path.trim().length).toBeGreaterThan(0)
    }
  })
})
