import { normalizeChampionName } from '../data/championName'
import type { Champion } from '../data/championParser'

export function filterChampions(
  champions: readonly Champion[],
  query: string,
): Champion[] {
  const normalizedQuery = normalizeChampionName(query)
  if (normalizedQuery.length === 0) {
    return [...champions]
  }

  return champions.filter((champion) =>
    normalizeChampionName(champion.name).includes(normalizedQuery),
  )
}
