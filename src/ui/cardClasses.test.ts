import { describe, expect, it } from 'vitest'
import { getCardClasses } from './cardClasses'

describe('getCardClasses', () => {
  it('returns filled card classes by default', () => {
    const classes = getCardClasses()
    expect(classes).toContain('rounded-medium')
    expect(classes).toContain('p-4')
    expect(classes).toContain('bg-surface-container-highest')
    expect(classes).not.toContain('border-outline-variant')
  })

  it('returns filled card classes when variant is filled', () => {
    const classes = getCardClasses('filled')
    expect(classes).toContain('rounded-medium')
    expect(classes).toContain('p-4')
    expect(classes).toContain('bg-surface-container-highest')
  })

  it('returns outlined card classes when variant is outlined', () => {
    const classes = getCardClasses('outlined')
    expect(classes).toContain('rounded-medium')
    expect(classes).toContain('p-4')
    expect(classes).toContain('bg-surface')
    expect(classes).toContain('border')
    expect(classes).toContain('border-outline-variant')
  })

  it('supports compact 12px padding and surface-container-low surface role', () => {
    const compactFilled = getCardClasses('filled', { padding: 'compact' })
    expect(compactFilled).toContain('rounded-medium')
    expect(compactFilled).toContain('p-3')
    expect(compactFilled).not.toContain('p-4')
    expect(compactFilled).toContain('bg-surface-container-highest')

    const lowCompact = getCardClasses('filled', {
      padding: 'compact',
      surface: 'low',
    })
    expect(lowCompact).toContain('rounded-medium')
    expect(lowCompact).toContain('p-3')
    expect(lowCompact).toContain('bg-surface-container-low')
    expect(lowCompact).not.toContain('bg-surface-container-highest')
  })

  it('does not include hover, interactive, or elevated classes', () => {
    for (const variant of ['filled', 'outlined'] as const) {
      const classes = getCardClasses(variant)
      expect(classes).not.toContain('hover:')
      expect(classes).not.toContain('state-layer')
      expect(classes).not.toContain('cursor-pointer')
      expect(classes).not.toContain('shadow-level-1')
    }
  })
})
