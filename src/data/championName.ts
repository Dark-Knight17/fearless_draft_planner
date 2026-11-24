const IGNORED_CHAMPION_NAME_CHARS = /[\s'’‘.]+/g

export function normalizeChampionName(value: string): string {
  return value.toLowerCase().replace(IGNORED_CHAMPION_NAME_CHARS, '')
}
