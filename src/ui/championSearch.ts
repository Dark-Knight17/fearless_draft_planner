import type { Champion } from '../data/championParser'

const IGNORED_SEARCH_CHARS = /[\s'’‘.]+/g

export function filterChampions(
  champions: readonly Champion[],
  query: string,
): Champion[] {
  const normalizedQuery = normalizeSearchText(query)
  if (normalizedQuery.length === 0) {
    return [...champions]
  }

  return champions.filter((champion) =>
    normalizeSearchText(champion.name).includes(normalizedQuery),
  )
}

function normalizeSearchText(value: string): string {
  return value.toLowerCase().replace(IGNORED_SEARCH_CHARS, '')
}
