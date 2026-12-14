import type { SelectedCsvFile } from './seriesImport'
import type { RequiredTableKind } from './seriesImportSchema'

export interface HostedCsvTarget {
  table: RequiredTableKind
  fileName: string
  url: string
}

export type HostedFetchError =
  | { code: 'NotConfigured' }
  | { code: 'HttpError'; fileName: string; status: number }
  | { code: 'NetworkError' }

export type HostedFetchResult =
  | { ok: true; value: SelectedCsvFile[] }
  | { ok: false; error: HostedFetchError }

const HOSTED_CSV_FILES: readonly {
  table: RequiredTableKind
  fileName: string
}[] = [
  { table: 'series', fileName: 'series.csv' },
  { table: 'games', fileName: 'games.csv' },
  { table: 'rosters', fileName: 'rosters.csv' },
]

export function normalizeHostedDataBaseUrl(
  rawBaseUrl: string | undefined,
): string | null {
  if (rawBaseUrl === undefined) {
    return null
  }

  const trimmed = rawBaseUrl.trim()
  if (trimmed.length === 0) {
    return null
  }

  return trimmed.replace(/\/+$/, '')
}

export function isHostedSeriesEnabled(
  rawBaseUrl: string | undefined,
): boolean {
  return normalizeHostedDataBaseUrl(rawBaseUrl) !== null
}

export function buildHostedCsvUrls(
  rawBaseUrl: string | undefined,
): HostedCsvTarget[] | null {
  const normalizedBase = normalizeHostedDataBaseUrl(rawBaseUrl)
  if (normalizedBase === null) {
    return null
  }

  return HOSTED_CSV_FILES.map(({ table, fileName }) => ({
    table,
    fileName,
    url: `${normalizedBase}/${fileName}`,
  }))
}

export function formatHostedFetchError(error: HostedFetchError): string {
  switch (error.code) {
    case 'NotConfigured':
      return 'Hosted series data is not configured. Add local CSV files instead.'
    case 'HttpError':
      return `Could not load hosted series data (${error.fileName} returned HTTP ${error.status}). You can still add local CSV files.`
    case 'NetworkError':
      return 'Could not load hosted series data due to a network or cross-origin error. You can still add local CSV files.'
  }
}

export const HOSTED_DRAFT_ACTIONS_FILE_NAME = 'draft_actions.csv'

export function buildOptionalHostedDraftActionsUrl(
  rawBaseUrl: string | undefined,
): string | null {
  const normalizedBase = normalizeHostedDataBaseUrl(rawBaseUrl)
  if (normalizedBase === null) {
    return null
  }

  return `${normalizedBase}/${HOSTED_DRAFT_ACTIONS_FILE_NAME}`
}

export async function fetchHostedSeriesCsvFiles(
  rawBaseUrl: string | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<HostedFetchResult> {
  const targets = buildHostedCsvUrls(rawBaseUrl)
  if (targets === null) {
    return { ok: false, error: { code: 'NotConfigured' } }
  }

  const optionalDraftUrl = buildOptionalHostedDraftActionsUrl(rawBaseUrl)

  try {
    const [responses, optionalDraftResponse] = await Promise.all([
      Promise.all(
        targets.map(async (target) => {
          const response = await fetchImpl(target.url, { cache: 'no-store' })
          return { target, response }
        }),
      ),
      optionalDraftUrl !== null
        ? fetchImpl(optionalDraftUrl, { cache: 'no-store' }).catch(() => null)
        : Promise.resolve(null),
    ])

    for (const { target, response } of responses) {
      if (response.status !== 200) {
        return {
          ok: false,
          error: {
            code: 'HttpError',
            fileName: target.fileName,
            status: response.status,
          },
        }
      }
    }

    const csvFiles: SelectedCsvFile[] = await Promise.all(
      responses.map(async ({ target, response }) => ({
        name: target.fileName,
        text: await response.text(),
      })),
    )

    if (
      optionalDraftResponse !== null &&
      optionalDraftResponse.status === 200
    ) {
      csvFiles.push({
        name: HOSTED_DRAFT_ACTIONS_FILE_NAME,
        text: await optionalDraftResponse.text(),
      })
    }

    return { ok: true, value: csvFiles }
  } catch {
    return { ok: false, error: { code: 'NetworkError' } }
  }
}
