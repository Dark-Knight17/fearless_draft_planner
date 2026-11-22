import type { Champion } from '../data/championParser'
import type { ChampionStatus } from './championStatus'

export const CHAMPION_CLASSES = [
  'Assassin',
  'Fighter',
  'Mage',
  'Marksman',
  'Support',
  'Tank',
] as const

export type ChampionClass = (typeof CHAMPION_CLASSES)[number]

export type StatusFilter = 'all' | 'available' | 'locked' | 'banned' | 'picked'

export interface GroupedChampions {
  available: Champion[]
  locked: Champion[]
  banned: Champion[]
  picked: Champion[]
}

export function filterByClass(
  champions: readonly Champion[],
  className: string | null,
): Champion[] {
  if (className === null) {
    return [...champions]
  }

  return champions.filter((champion) => champion.tags.includes(className))
}

export function groupChampionsByStatus(
  champions: readonly Champion[],
  getStatus: (championId: string) => ChampionStatus,
): GroupedChampions {
  const groups: GroupedChampions = {
    available: [],
    locked: [],
    banned: [],
    picked: [],
  }

  for (const champion of champions) {
    const status = getStatus(champion.id)
    switch (status.kind) {
      case 'available':
        groups.available.push(champion)
        break
      case 'locked':
        groups.locked.push(champion)
        break
      case 'banned':
        groups.banned.push(champion)
        break
      case 'picked':
        groups.picked.push(champion)
        break
      default: {
        const exhaustiveCheck: never = status
        return exhaustiveCheck
      }
    }
  }

  groups.available.sort(compareChampionsByName)
  groups.locked.sort(compareChampionsByName)
  groups.banned.sort(compareChampionsByName)
  groups.picked.sort(compareChampionsByName)

  return groups
}

function compareChampionsByName(left: Champion, right: Champion): number {
  const byName = left.name.localeCompare(right.name, 'en')
  return byName !== 0 ? byName : left.id.localeCompare(right.id, 'en')
}
