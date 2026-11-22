export interface Champion {
  id: string
  name: string
  iconUrl: string
  tags: readonly string[]
}

export type ParseChampionsResult =
  | { ok: true; value: Champion[] }
  | { ok: false; error: { code: 'InvalidResponse' } }

export function parseChampions(
  raw: unknown,
  version: string,
): ParseChampionsResult {
  if (version.trim().length === 0 || !isRecord(raw) || !isRecord(raw.data)) {
    return invalidResponseResult()
  }

  const entries = Object.values(raw.data)
  if (entries.length === 0) {
    return invalidResponseResult()
  }

  const champions: Champion[] = []

  for (const entry of entries) {
    if (
      !isRecord(entry) ||
      !isNonEmptyString(entry.id) ||
      !isNonEmptyString(entry.name) ||
      !isValidTags(entry.tags)
    ) {
      return invalidResponseResult()
    }

    champions.push({
      id: entry.id,
      name: entry.name,
      iconUrl: `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${entry.id}.png`,
      tags: [...entry.tags],
    })
  }

  champions.sort((left, right) => {
    const byName = left.name.localeCompare(right.name, 'en')
    return byName !== 0 ? byName : left.id.localeCompare(right.id, 'en')
  })

  return { ok: true, value: champions }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isValidTags(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isNonEmptyString)
}

function invalidResponseResult(): ParseChampionsResult {
  return { ok: false, error: { code: 'InvalidResponse' } }
}
