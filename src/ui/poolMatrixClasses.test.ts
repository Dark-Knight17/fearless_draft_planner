import { describe, expect, it } from 'vitest'
import { getPoolCellPresentation, getPrioRowMeta } from './poolMatrixClasses'

const FORBIDDEN_TOKEN_PATTERN =
  /\b(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-|#[0-9a-fA-F]{3,8}\b|\b(?:dark|light):|\brounded-(?:sm|md|lg|xl|2xl|3xl)\b|\btext-(?:xs|sm|base|lg|xl|2xl)\b|\b(?:sm|md|lg|xl|2xl):/

describe('getPrioRowMeta', () => {
  it('maps High Prio to filled star icon, high-prio circle role, and Primary picks caption', () => {
    const meta = getPrioRowMeta('High Prio')

    expect(meta.icon).toBe('star_filled')
    expect(meta.circleClasses).toContain('rounded-full')
    expect(meta.circleClasses).toContain('bg-high-prio')
    expect(meta.circleClasses).toContain('text-on-high-prio')
    expect(meta.caption).toBe('Primary picks')
    expect(meta.circleClasses).not.toMatch(FORBIDDEN_TOKEN_PATTERN)
  })

  it('maps Semi Prio to half star icon, semi-prio circle role, and Situational options caption', () => {
    const meta = getPrioRowMeta('Semi Prio')

    expect(meta.icon).toBe('star_half')
    expect(meta.circleClasses).toContain('rounded-full')
    expect(meta.circleClasses).toContain('bg-semi-prio')
    expect(meta.circleClasses).toContain('text-on-semi-prio')
    expect(meta.caption).toBe('Situational options')
    expect(meta.circleClasses).not.toMatch(FORBIDDEN_TOKEN_PATTERN)
  })

  it('maps Fearless Prio to outlined star icon, fearless-prio circle role, and Deep series reserves caption', () => {
    const meta = getPrioRowMeta('Fearless Prio')

    expect(meta.icon).toBe('star')
    expect(meta.circleClasses).toContain('rounded-full')
    expect(meta.circleClasses).toContain('bg-fearless-prio')
    expect(meta.circleClasses).toContain('text-on-fearless-prio')
    expect(meta.caption).toBe('Deep series reserves')
    expect(meta.circleClasses).not.toMatch(FORBIDDEN_TOKEN_PATTERN)
  })
})

describe('getPoolCellPresentation', () => {
  it('renders cells with surface-container-low, rounded-medium, 1px outline-variant border, p-3, state-layer, focus-ring, and M3 motion tokens', () => {
    const cell = getPoolCellPresentation()

    expect(cell.buttonClasses).toContain('rounded-medium')
    expect(cell.buttonClasses).toContain('bg-surface-container-low')
    expect(cell.buttonClasses).toContain('border')
    expect(cell.buttonClasses).toContain('border-outline-variant')
    expect(cell.buttonClasses).toContain('p-3')
    expect(cell.buttonClasses).toContain('state-layer')
    expect(cell.buttonClasses).toContain('focus-ring')
    expect(cell.buttonClasses).toContain('duration-[var(--duration-short4)]')
    expect(cell.buttonClasses).toContain('ease-standard')
    expect(cell.buttonClasses).not.toContain('border-3')
    expect(cell.contentClasses).toContain('pointer-events-none')
    expect(cell.contentClasses).toContain('p-3')
    expect(cell.countClasses).toContain('text-label-small')
    expect(cell.countClasses).toContain('text-on-surface-variant')
    expect(cell.addCueClasses).toContain('opacity-0')
    expect(cell.addCueClasses).toContain('group-hover:opacity-100')
    expect(cell.addCueClasses).toContain('group-has-[>button:focus-visible]:opacity-100')
    expect(cell.addCueClasses).toContain('pointer-coarse:opacity-100')
    expect(cell.emptyHintClasses).toContain('text-label-medium')
    expect(cell.emptyHintClasses).toContain('text-on-surface-variant')
  })

  it('uses only M3 token classes with zero raw palette, hex, or raw Tailwind scale classes', () => {
    const item = getPoolCellPresentation()
    const joined = [
      item.buttonClasses,
      item.contentClasses,
      item.countClasses,
      item.addCueClasses,
      item.emptyHintClasses,
    ].join(' ')
    expect(joined).not.toMatch(FORBIDDEN_TOKEN_PATTERN)
  })
})
