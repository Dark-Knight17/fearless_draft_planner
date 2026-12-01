import { describe, expect, it } from 'vitest'
import { findViolations } from './tokenVocabulary'

const projectSources = import.meta.glob<string>(
  ['/src/**/*.{ts,tsx}', '/src/index.css', '/index.html'],
  { eager: true, query: '?raw', import: 'default' },
)

function classFixture(...parts: string[]) {
  const match = parts.join('')
  return { source: `class="${match}"`, match }
}

describe('findViolations', () => {
  it.each([
    {
      kind: 'palette-color',
      ...classFixture('focus:hover:bg-', 'emerald-500/45'),
    },
    {
      kind: 'color-keyword',
      ...classFixture('text-', 'white'),
    },
    {
      kind: 'color-keyword',
      ...classFixture('bg-', 'black/30'),
    },
    {
      kind: 'color-keyword',
      ...classFixture('bg-', 'transparent'),
    },
    {
      kind: 'color-keyword',
      ...classFixture('text-', 'current'),
    },
    {
      kind: 'color-keyword',
      ...classFixture('border-', 'inherit'),
    },
    {
      kind: 'color-literal',
      source: 'color: #f00;',
      match: '#f00',
    },
    {
      kind: 'color-literal',
      source: 'color:#0f0;',
      match: '#0f0',
    },
    {
      kind: 'color-literal',
      source: 'color: rgb(12 34 56);',
      match: 'rgb(12 34 56)',
    },
    {
      kind: 'color-literal',
      source: 'color: rgba(12, 34, 56, 0.4);',
      match: 'rgba(12, 34, 56, 0.4)',
    },
    {
      kind: 'color-literal',
      source: 'color: hsl(12 34% 56%);',
      match: 'hsl(12 34% 56%)',
    },
    {
      kind: 'color-literal',
      source: 'color: oklch(0.7 0.1 120);',
      match: 'oklch(0.7 0.1 120)',
    },
    {
      kind: 'arbitrary-color-class',
      ...classFixture('bg-[', '#f00', ']'),
    },
    {
      kind: 'arbitrary-color-class',
      ...classFixture('text-[', 'rgb(12,34,56)', ']'),
    },
    {
      kind: 'arbitrary-color-class',
      ...classFixture(
        'peer-focus-visible:outline-[',
        'var(--md-focus-ring-color,currentColor)',
        ']',
      ),
    },
    {
      kind: 'theme-variant',
      ...classFixture('dark:', 'bg-surface'),
    },
    {
      kind: 'theme-variant',
      ...classFixture('light:', 'text-on-surface'),
    },
    {
      kind: 'breakpoint-variant',
      ...classFixture('lg:', 'grid-cols-2'),
    },
    {
      kind: 'radius',
      ...classFixture('rounded-', 'md'),
    },
    {
      kind: 'type-size',
      ...classFixture('text-', 'xs'),
    },
    {
      kind: 'shadow',
      ...classFixture('shadow-', 'inner'),
    },
    {
      kind: 'duration',
      ...classFixture('duration-', '150'),
    },
    {
      kind: 'easing',
      ...classFixture('ease-', 'in-out'),
    },
  ])('flags $kind token $match', ({ kind, source, match }) => {
    expect(findViolations(source)).toContainEqual({ kind, match })
  })

  it('flags every supported default breakpoint variant', () => {
    for (const breakpoint of ['sm', 'md', 'lg', 'xl', '2xl']) {
      const { source, match } = classFixture(`${breakpoint}:`, 'grid')
      expect(findViolations(source)).toContainEqual({
        kind: 'breakpoint-variant',
        match,
      })
    }
  })

  it('allows M3 names, approved special radii, and M3 window variants', () => {
    const source =
      'class="rounded-full rounded-none rounded-small text-body-large shadow-level-1 duration-short2 ease-standard medium:grid-cols-2 bg-scrim/32 text-on-surface/0"'
    expect(findViolations(source)).toEqual([])
  })

  it('does not treat ordinary identifiers or words as class tokens', () => {
    const identifier = ['my-rounded-', 'md'].join('')
    const breakpoint = ['mdish:', 'grid'].join('')
    const source = `const roundedMd = "${identifier}"; const breakpoint = "${breakpoint}";`
    expect(findViolations(source)).toEqual([])
  })
})

describe('repository token vocabulary', () => {
  it('has no forbidden token classes or raw color literals outside the theme', () => {
    const sourceEntries = Object.entries(projectSources)
    const sourcePaths = sourceEntries.map(([path]) => path)
    const productionSources = sourceEntries.filter(
      ([path]) =>
        !path.endsWith('.test.ts') &&
        !path.endsWith('.test.tsx') &&
        !path.endsWith('/tokenVocabulary.ts'),
    )
    const sourceModules = productionSources.filter(
      ([path]) => path.startsWith('/src/') && /\.(?:ts|tsx)$/.test(path),
    )

    expect(sourcePaths).toContain('/src/index.css')
    expect(sourcePaths).toContain('/index.html')
    expect(sourceModules.length).toBeGreaterThan(0)

    const violations = productionSources
      .flatMap(([path, source]) =>
        findViolations(source).map(
          ({ kind, match }) => `${path}: ${kind}: ${match}`,
        ),
      )

    if (violations.length > 0) {
      throw new Error(violations.join('\n'))
    }
  })
})