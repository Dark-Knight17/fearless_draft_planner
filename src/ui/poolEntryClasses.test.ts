import { describe, expect, it } from 'vitest'
import { getPoolEntryPresentation } from './poolEntryClasses'

const FORBIDDEN_TOKEN_PATTERN =
  /\b(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-|#[0-9a-fA-F]{3,8}\b|\b(?:dark|light):|\brounded-(?:sm|md|lg|xl|2xl|3xl)\b|\btext-(?:xs|sm|base|lg|xl|2xl)\b|\b(?:sm|md|lg|xl|2xl):/

describe('getPoolEntryPresentation', () => {
  it('maps an unlocked pool entry to a 32px M3 Input Chip with 24px circular avatar, Label Large name, and exact remove label', () => {
    const presentation = getPoolEntryPresentation({
      championName: 'Solari Lancer',
      teamName: 'Obsidian Owls',
      role: 'Jungle',
      prio: 'High Prio',
      isLocked: false,
    })

    expect(presentation.chipClasses).toContain('h-8')
    expect(presentation.chipClasses).toContain('rounded-small')
    expect(presentation.chipClasses).toContain('isolate')
    expect(presentation.chipClasses).toContain('border')
    expect(presentation.chipClasses).toContain('border-outline-variant')
    expect(presentation.chipClasses).toContain('bg-surface-container-high')
    expect(presentation.chipClasses).toContain(
      'duration-[var(--duration-short4)]',
    )
    expect(presentation.chipClasses).toContain('ease-standard')
    expect(presentation.avatarClasses).toContain('h-6')
    expect(presentation.avatarClasses).toContain('w-6')
    expect(presentation.avatarClasses).toContain('rounded-full')
    expect(presentation.avatarClasses).not.toContain('grayscale')
    expect(presentation.nameClasses).toContain('text-label-large')
    expect(presentation.nameClasses).toContain('text-on-surface')
    expect(presentation.nameClasses).not.toContain('line-through')
    expect(presentation.lockedAccessibleLabel).toBeNull()
    expect(presentation.tooltip).toBe('Solari Lancer')
    expect(presentation.removeLabel).toBe(
      'Remove Solari Lancer from Obsidian Owls Jungle High Prio',
    )
  })

  it('maps a locked pool entry with a game number to grayscale avatar, struck-through name, and Locked · Game N accessible label', () => {
    const presentation = getPoolEntryPresentation({
      championName: 'Frostblade Sentinel',
      teamName: 'Cobalt Ravens',
      role: 'Mid',
      prio: 'Semi Prio',
      isLocked: true,
      lockedGameNumber: 2,
    })

    expect(presentation.chipClasses).toContain('h-8')
    expect(presentation.chipClasses).toContain('rounded-small')
    expect(presentation.chipClasses).toContain('bg-surface-container')
    expect(presentation.avatarClasses).toContain('h-6')
    expect(presentation.avatarClasses).toContain('w-6')
    expect(presentation.avatarClasses).toContain('rounded-full')
    expect(presentation.avatarClasses).toContain('grayscale')
    expect(presentation.lockBadgeClasses).toContain('rounded-full')
    expect(presentation.lockBadgeClasses).toContain(
      'bg-surface-container-highest',
    )
    expect(presentation.lockBadgeClasses).toContain('text-on-surface')
    expect(presentation.nameClasses).toContain('text-label-large')
    expect(presentation.nameClasses).toContain('text-on-surface-variant')
    expect(presentation.nameClasses).toContain('line-through')
    expect(presentation.lockedAccessibleLabel).toBe('Locked · Game 2')
    expect(presentation.tooltip).toBe('Frostblade Sentinel — Locked · Game 2')
    expect(presentation.removeLabel).toBe(
      'Remove Frostblade Sentinel from Cobalt Ravens Mid Semi Prio',
    )
  })

  it('falls back to Locked accessible label when lockedGameNumber is omitted', () => {
    const presentation = getPoolEntryPresentation({
      championName: 'Ember Alchemist',
      teamName: 'Cobalt Ravens',
      role: 'Support',
      prio: 'Fearless Prio',
      isLocked: true,
    })

    expect(presentation.lockedAccessibleLabel).toBe('Locked')
    expect(presentation.tooltip).toBe('Ember Alchemist — Locked')
    expect(presentation.removeLabel).toBe(
      'Remove Ember Alchemist from Cobalt Ravens Support Fearless Prio',
    )
  })

  it('uses only M3 token classes with zero raw palette, hex, or raw Tailwind scale classes', () => {
    const cases = [
      getPoolEntryPresentation({
        championName: 'Solari Lancer',
        teamName: 'Obsidian Owls',
        role: 'Top',
        prio: 'High Prio',
        isLocked: false,
      }),
      getPoolEntryPresentation({
        championName: 'Frostblade Sentinel',
        teamName: 'Cobalt Ravens',
        role: 'Bot',
        prio: 'Fearless Prio',
        isLocked: true,
        lockedGameNumber: 1,
        hasOpponentTag: true,
      }),
    ]

    for (const item of cases) {
      const joined = [
        item.chipClasses,
        item.avatarClasses,
        item.lockBadgeClasses,
        item.nameClasses,
      ].join(' ')
      expect(joined).not.toMatch(FORBIDDEN_TOKEN_PATTERN)
    }
  })
})
