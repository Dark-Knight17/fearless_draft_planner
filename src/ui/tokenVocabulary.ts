export interface TokenViolation {
  kind: string
  match: string
}

const CLASS_TOKEN_PATTERN = /(?:^|[\s"'`])([^\s"'`]+)(?=$|[\s"'`])/g
const COLOR_LITERAL_PATTERN =
  /(?<![\w-])(?:#[\da-f]{3,4}\b|#[\da-f]{6}(?:[\da-f]{2})?\b|(?:rgba?|hsla?|oklch)\(\s*[^)]*\))(?![\w-])/gi
const COLOR_UTILITY_PREFIX_PATTERN =
  /^(?:bg|text|border(?:-(?:x|y|t|r|b|l|s|e))?|divide|outline|ring(?:-offset)?|fill|stroke|decoration|accent|caret|shadow|from|via|to)-/
const PALETTE_COLOR_PATTERN = new RegExp(
  '^(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950)(?:/(?:\\d+(?:\\.\\d+)?|\\[[\\d.]+%?\\]))?$',
  'i',
)
const COLOR_KEYWORD_PATTERN =
  /^(?:white|black|transparent|current|inherit)(?:\/(?:\d+(?:\.\d+)?|\[[\d.]+%?\]))?$/i
const ARBITRARY_COLOR_PATTERN =
  /^(?:#[\da-f]{3,4}|#[\da-f]{6}(?:[\da-f]{2})?|rgba?\([^)]*\)|hsla?\([^)]*\)|oklch\([^)]*\)|color-mix\([^)]*\)|var\([^)]*(?:color|scrim|primary|secondary|tertiary|surface|outline|error|team[12])[^)]*\))$/i

const RAW_UTILITY_PATTERNS: readonly {
  kind: string
  pattern: RegExp
}[] = [
  { kind: 'radius', pattern: /^rounded-(?:sm|md|lg|xl|2xl|3xl|4xl)$/ },
  { kind: 'type-size', pattern: /^text-(?:xs|sm|base|lg|xl|[2-9]xl)$/ },
  { kind: 'shadow', pattern: /^shadow-(?:2xs|xs|sm|md|lg|xl|2xl|inner)$/ },
  { kind: 'duration', pattern: /^duration-\d+$/ },
  { kind: 'easing', pattern: /^ease-(?:in|out|in-out|linear)$/ },
]

function getVariantsAndUtility(token: string): {
  variants: string[]
  utility: string
} {
  const variants: string[] = []
  let segmentStart = 0
  let bracketDepth = 0

  for (let index = 0; index < token.length; index += 1) {
    const character = token[index]
    if (character === '[') {
      bracketDepth += 1
    } else if (character === ']') {
      bracketDepth -= 1
    } else if (character === ':' && bracketDepth === 0) {
      variants.push(token.slice(segmentStart, index))
      segmentStart = index + 1
    }
  }

  const utility = token.slice(segmentStart).replace(/^!/, '')
  return { variants, utility }
}

function getColorUtilityValue(utility: string): string | null {
  const prefixMatch = utility.match(COLOR_UTILITY_PREFIX_PATTERN)
  return prefixMatch === null ? null : utility.slice(prefixMatch[0].length)
}

function isArbitraryColor(value: string): boolean {
  const bracketMatch = value.match(/^\[(.*)\]$/)
  return bracketMatch !== null && ARBITRARY_COLOR_PATTERN.test(bracketMatch[1])
}

export function findViolations(source: string): TokenViolation[] {
  const violations: TokenViolation[] = []

  for (const tokenMatch of source.matchAll(CLASS_TOKEN_PATTERN)) {
    const token = tokenMatch[1]
    const { variants, utility } = getVariantsAndUtility(token)
    const colorValue = getColorUtilityValue(utility)

    if (colorValue !== null) {
      if (PALETTE_COLOR_PATTERN.test(colorValue)) {
        violations.push({ kind: 'palette-color', match: token })
      }
      if (COLOR_KEYWORD_PATTERN.test(colorValue)) {
        violations.push({ kind: 'color-keyword', match: token })
      }
      if (isArbitraryColor(colorValue)) {
        violations.push({ kind: 'arbitrary-color-class', match: token })
      }
    }

    if (variants.some((variant) => variant === 'dark' || variant === 'light')) {
      violations.push({ kind: 'theme-variant', match: token })
    }
    if (variants.some((variant) => /^(?:sm|md|lg|xl|2xl)$/.test(variant))) {
      violations.push({ kind: 'breakpoint-variant', match: token })
    }

    for (const { kind, pattern } of RAW_UTILITY_PATTERNS) {
      if (pattern.test(utility)) {
        violations.push({ kind, match: token })
      }
    }

  }

  for (const match of source.matchAll(COLOR_LITERAL_PATTERN)) {
    violations.push({ kind: 'color-literal', match: match[0] })
  }

  return violations
}