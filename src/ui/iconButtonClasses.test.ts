import { describe, expect, it } from 'vitest'
import { getIconButtonClasses } from './iconButtonClasses'

const RAW_PALETTE_OR_HEX_PATTERN =
  /\b(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-|#[0-9a-fA-F]{3,8}\b|\b(?:dark|light):/

describe('getIconButtonClasses', () => {
  it('applies 40x40 container, circular shape, 48x48 ::before target, state-layer, focus-ring, and standard enabled M3 colour roles', () => {
    const classes = getIconButtonClasses(false)

    expect(classes).toContain('relative')
    expect(classes).toContain('h-10')
    expect(classes).toContain('w-10')
    expect(classes).toContain('rounded-full')
    expect(classes).toContain('bg-transparent')
    expect(classes).toContain('text-on-surface-variant')
    expect(classes).toContain('state-layer')
    expect(classes).toContain('focus-ring')
    expect(classes).toContain('before:absolute')
    expect(classes).toContain('before:-inset-1')
    expect(classes).toContain('cursor-pointer')
    expect(classes).not.toMatch(RAW_PALETTE_OR_HEX_PATTERN)
  })

  it('applies disabled M3 icon opacity, preserves 48x48 target and focus-ring, and omits state-layer', () => {
    const classes = getIconButtonClasses(true)

    expect(classes).toContain('relative')
    expect(classes).toContain('h-10')
    expect(classes).toContain('w-10')
    expect(classes).toContain('rounded-full')
    expect(classes).toContain('bg-transparent')
    expect(classes).toContain('text-on-surface/38')
    expect(classes).toContain('cursor-not-allowed')
    expect(classes).toContain('focus-ring')
    expect(classes).toContain('before:absolute')
    expect(classes).toContain('before:-inset-1')
    expect(classes).not.toContain('state-layer')
    expect(classes).not.toContain('text-on-surface-variant')
    expect(classes).not.toContain('bg-on-surface/12')
    expect(classes).not.toMatch(RAW_PALETTE_OR_HEX_PATTERN)
  })

  it('supports compact 32x32 trailing-chip size without a protruding ::before target when enabled', () => {
    const classes = getIconButtonClasses(false, 'compact')

    expect(classes).toContain('relative')
    expect(classes).toContain('h-8')
    expect(classes).toContain('w-8')
    expect(classes).toContain('rounded-full')
    expect(classes).toContain('bg-transparent')
    expect(classes).toContain('text-on-surface-variant')
    expect(classes).toContain('state-layer')
    expect(classes).toContain('focus-ring')
    expect(classes).toContain('cursor-pointer')
    expect(classes).not.toContain('h-10')
    expect(classes).not.toContain('w-10')
    expect(classes).not.toContain('before:-inset-1')
    expect(classes).not.toMatch(RAW_PALETTE_OR_HEX_PATTERN)
  })

  it('supports compact 32x32 size with disabled M3 icon opacity and no state-layer when disabled', () => {
    const classes = getIconButtonClasses(true, 'compact')

    expect(classes).toContain('h-8')
    expect(classes).toContain('w-8')
    expect(classes).toContain('rounded-full')
    expect(classes).toContain('bg-transparent')
    expect(classes).toContain('text-on-surface/38')
    expect(classes).toContain('cursor-not-allowed')
    expect(classes).toContain('focus-ring')
    expect(classes).not.toContain('before:-inset-1')
    expect(classes).not.toContain('state-layer')
    expect(classes).not.toMatch(RAW_PALETTE_OR_HEX_PATTERN)
  })
})
