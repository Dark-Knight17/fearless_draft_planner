import { normalizeChampionName } from './championName'
import type { Champion } from './championParser'

export type ChampionNameResolver = (rawName: string) => string | null

export function createChampionNameResolver(
  champions: readonly Champion[],
): ChampionNameResolver {
  const byNormalizedName = new Map<string, string>()
  const byNormalizedId = new Map<string, string>()

  for (const champion of champions) {
    const normalizedName = normalizeChampionName(champion.name)
    if (normalizedName.length > 0 && !byNormalizedName.has(normalizedName)) {
      byNormalizedName.set(normalizedName, champion.id)
    }

    const normalizedId = normalizeChampionName(champion.id)
    if (normalizedId.length > 0 && !byNormalizedId.has(normalizedId)) {
      byNormalizedId.set(normalizedId, champion.id)
    }
  }

  return (rawName: string): string | null => {
    const normalizedRaw = normalizeChampionName(rawName)
    if (normalizedRaw.length === 0) {
      return null
    }

    return (
      byNormalizedName.get(normalizedRaw) ??
      byNormalizedId.get(normalizedRaw) ??
      null
    )
  }
}
