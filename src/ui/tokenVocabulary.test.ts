import { describe, expect, it } from 'vitest'
import { findViolations } from './tokenVocabulary'

const projectSources = import.meta.glob<string>(
  ['/src/**/*.{ts,tsx}', '/src/index.css', '/index.html'],
  { eager: true, query: '?raw', import: 'default' },
)

describe('findViolations', () => {
  it.each([
    {
      kind: 'palette-color',
      source: 'class="focus:hover:bg-emerald-500/45"',
      match: 'focus:hover:bg-emerald-500/45',
    },
    {
      kind: 'color-keyword',
      source: 'class="text-white"',
      match: 'text-white',
    },
    {
      kind: 'color-keyword',
      source: 'class="bg-black/30"',
      match: 'bg-black/30',
    },
    {
      kind: 'color-keyword',
      source: 'class="bg-transparent"',
      match: 'bg-transparent',
    },
    {
      kind: 'color-keyword',
      source: 'class="text-current"',
      match: 'text-current',
    },
    {
      kind: 'color-keyword',
      source: 'class="border-inherit"',
      match: 'border-inherit',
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
      source: 'class="bg-[#f00]"',
      match: 'bg-[#f00]',
    },
    {
      kind: 'arbitrary-color-class',
      source: 'class="text-[rgb(12,34,56)]"',
      match: 'text-[rgb(12,34,56)]',
    },
    {
      kind: 'arbitrary-color-class',
      source: 'class="peer-focus-visible:outline-[var(--md-focus-ring-color,currentColor)]"',
      match: 'peer-focus-visible:outline-[var(--md-focus-ring-color,currentColor)]',
    },
    {
      kind: 'theme-variant',
      source: 'class="dark:bg-surface"',
      match: 'dark:bg-surface',
    },
    {
      kind: 'theme-variant',
      source: 'class="light:text-on-surface"',
      match: 'light:text-on-surface',
    },
    {
      kind: 'breakpoint-variant',
      source: 'class="lg:grid-cols-2"',
      match: 'lg:grid-cols-2',
    },
    {
      kind: 'radius',
      source: 'class="rounded-md"',
      match: 'rounded-md',
    },
    {
      kind: 'type-size',
      source: 'class="text-xs"',
      match: 'text-xs',
    },
    {
      kind: 'shadow',
      source: 'class="shadow-inner"',
      match: 'shadow-inner',
    },
    {
      kind: 'duration',
      source: 'class="duration-150"',
      match: 'duration-150',
    },
    {
      kind: 'easing',
      source: 'class="ease-in-out"',
      match: 'ease-in-out',
    },
  ])('flags $kind token $match', ({ kind, source, match }) => {
    expect(findViolations(source)).toContainEqual({ kind, match })
  })

  it('flags every supported default breakpoint variant', () => {
    for (const breakpoint of ['sm', 'md', 'lg', 'xl', '2xl']) {
      const match = `${breakpoint}:grid`
      expect(findViolations(`class="${match}"`)).toContainEqual({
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
    const source =
      'const roundedMd = "my-rounded-md"; const breakpoint = "mdish:grid";'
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