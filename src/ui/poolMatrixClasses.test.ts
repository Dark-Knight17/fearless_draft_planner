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
    expect(meta.shortLabel).toBe('High')
    expect(meta.circleClasses).not.toMatch(FORBIDDEN_TOKEN_PATTERN)
  })

  it('maps Semi Prio to half star icon, semi-prio circle role, and Situational options caption', () => {
    const meta = getPrioRowMeta('Semi Prio')

    expect(meta.icon).toBe('star_half')
    expect(meta.circleClasses).toContain('rounded-full')
    expect(meta.circleClasses).toContain('bg-semi-prio')
    expect(meta.circleClasses).toContain('text-on-semi-prio')
    expect(meta.caption).toBe('Situational options')
    expect(meta.shortLabel).toBe('Semi')
    expect(meta.circleClasses).not.toMatch(FORBIDDEN_TOKEN_PATTERN)
  })

  it('maps Fearless Prio to outlined star icon, fearless-prio circle role, and Deep series reserves caption', () => {
    const meta = getPrioRowMeta('Fearless Prio')

    expect(meta.icon).toBe('star')
    expect(meta.circleClasses).toContain('rounded-full')
    expect(meta.circleClasses).toContain('bg-fearless-prio')
    expect(meta.circleClasses).toContain('text-on-fearless-prio')
    expect(meta.caption).toBe('Deep series reserves')
    expect(meta.shortLabel).toBe('Fearless')
    expect(meta.circleClasses).not.toMatch(FORBIDDEN_TOKEN_PATTERN)
  })
})

describe('getPoolCellPresentation', () => {
  it('renders unselected cells with surface-container-low, rounded-medium, 1px outline-variant border, p-3, state-layer, focus-ring, and M3 motion tokens', () => {
    const unselected = getPoolCellPresentation('High Prio', false)

    expect(unselected.buttonClasses).toContain('rounded-medium')
    expect(unselected.buttonClasses).toContain('bg-surface-container-low')
    expect(unselected.buttonClasses).toContain('border')
    expect(unselected.buttonClasses).toContain('border-outline-variant')
    expect(unselected.buttonClasses).toContain('p-3')
    expect(unselected.buttonClasses).toContain('state-layer')
    expect(unselected.buttonClasses).toContain('focus-ring')
    expect(unselected.buttonClasses).toContain(
      'duration-[var(--duration-short4)]',
    )
    expect(unselected.buttonClasses).toContain('ease-standard')
    expect(unselected.buttonClasses).not.toContain('border-3')
    expect(unselected.contentClasses).toContain('pointer-events-none')
    expect(unselected.contentClasses).toContain('p-3')
    expect(unselected.countClasses).toContain('text-label-small')
    expect(unselected.countClasses).toContain('text-on-surface-variant')
    expect(unselected.emptyHintClasses).toContain('text-label-small')
    expect(unselected.emptyHintClasses).toContain('text-on-surface-variant')
  })

  it('renders selected cells with 3px prio border, prio container fill, on-prio-container text, and zero-shift p-2.5 padding across all priority levels', () => {
    const highSelected = getPoolCellPresentation('High Prio', true)
    const semiSelected = getPoolCellPresentation('Semi Prio', true)
    const fearlessSelected = getPoolCellPresentation('Fearless Prio', true)

    expect(highSelected.buttonClasses).toContain('border-3')
    expect(highSelected.buttonClasses).toContain('border-high-prio')
    expect(highSelected.buttonClasses).toContain('bg-high-prio-container')
    expect(highSelected.buttonClasses).toContain('text-on-high-prio-container')
    expect(highSelected.buttonClasses).toContain('p-2.5')
    expect(highSelected.buttonClasses).toContain('state-layer')
    expect(highSelected.buttonClasses).toContain('focus-ring')
    expect(highSelected.countClasses).toContain('text-on-high-prio-container')
    expect(highSelected.emptyHintClasses).toContain(
      'text-on-high-prio-container',
    )

    expect(semiSelected.buttonClasses).toContain('border-3')
    expect(semiSelected.buttonClasses).toContain('border-semi-prio')
    expect(semiSelected.buttonClasses).toContain('bg-semi-prio-container')
    expect(semiSelected.buttonClasses).toContain('text-on-semi-prio-container')
    expect(semiSelected.buttonClasses).toContain('p-2.5')
    expect(semiSelected.countClasses).toContain('text-on-semi-prio-container')

    expect(fearlessSelected.buttonClasses).toContain('border-3')
    expect(fearlessSelected.buttonClasses).toContain('border-fearless-prio')
    expect(fearlessSelected.buttonClasses).toContain(
      'bg-fearless-prio-container',
    )
    expect(fearlessSelected.buttonClasses).toContain(
      'text-on-fearless-prio-container',
    )
    expect(fearlessSelected.buttonClasses).toContain('p-2.5')
    expect(fearlessSelected.countClasses).toContain(
      'text-on-fearless-prio-container',
    )
  })

  it('uses only M3 token classes with zero raw palette, hex, or raw Tailwind scale classes', () => {
    const cases = [
      getPoolCellPresentation('High Prio', false),
      getPoolCellPresentation('High Prio', true),
      getPoolCellPresentation('Semi Prio', false),
      getPoolCellPresentation('Semi Prio', true),
      getPoolCellPresentation('Fearless Prio', false),
      getPoolCellPresentation('Fearless Prio', true),
    ]

    for (const item of cases) {
      const joined = [
        item.buttonClasses,
        item.contentClasses,
        item.countClasses,
        item.emptyHintClasses,
      ].join(' ')
      expect(joined).not.toMatch(FORBIDDEN_TOKEN_PATTERN)
    }
  })
})
