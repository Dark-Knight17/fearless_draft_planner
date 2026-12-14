import { useRef, useState } from 'react'
import {
  fetchHostedSeriesCsvFiles,
  formatHostedFetchError,
} from '../data/hostedSeries'
import {
  hasDraftActionsTable,
  importSeriesFromCsvFiles,
  type ImportedSeries,
  type RequiredTableKind,
  type SelectedCsvFile,
} from '../data/seriesImport'

export const REQUIRED_CSV_TABLES: readonly RequiredTableKind[] = [
  'series',
  'games',
  'rosters',
]

export type ImportLoadingSource = 'local' | 'hosted' | null

export interface ImportedSeriesState {
  importedSeries: readonly ImportedSeries[]
  hasDraftActions: boolean
  foundTables: ReadonlySet<RequiredTableKind>
  fileCount: number
  isLoading: boolean
  loadingSource: ImportLoadingSource
  errorMessage: string | null
  addFiles: (files: readonly File[]) => Promise<void>
  loadHostedData: (baseUrl: string) => Promise<void>
  clearImportedData: () => void
}

const EMPTY_TABLES: ReadonlySet<RequiredTableKind> = new Set()

function isSameFile(left: File, right: File): boolean {
  return (
    left.name === right.name &&
    left.size === right.size &&
    left.lastModified === right.lastModified
  )
}

function mergeAccumulatedFiles(
  existingFiles: readonly File[],
  incomingFiles: readonly File[],
): File[] {
  const merged: File[] = []

  for (const candidate of [...incomingFiles, ...existingFiles]) {
    const alreadyIncluded = merged.some((existing) =>
      isSameFile(existing, candidate),
    )
    if (!alreadyIncluded) {
      merged.push(candidate)
    }
  }

  return merged
}

function formatMissingTablesMessage(
  missingTables: readonly RequiredTableKind[],
  source: 'local' | 'hosted',
): string {
  if (missingTables.length === REQUIRED_CSV_TABLES.length) {
    return source === 'hosted'
      ? 'The hosted data did not match the required series, games, or rosters CSV headers. You can still add local CSV files.'
      : 'None of the selected files matched the required series, games, or rosters CSV headers.'
  }

  const formattedList =
    missingTables.length === 1
      ? missingTables[0]
      : `${missingTables.slice(0, -1).join(', ')} and ${missingTables[missingTables.length - 1]}`

  if (source === 'hosted') {
    return `Hosted data is missing required CSV ${missingTables.length === 1 ? 'table' : 'tables'}: ${formattedList}. You can still add local CSV files.`
  }

  return `Missing required CSV ${missingTables.length === 1 ? 'table' : 'tables'}: ${formattedList}. Add the remaining CSV ${missingTables.length === 1 ? 'file' : 'files'} to finish loading.`
}

async function readFilesAsText(
  files: readonly File[],
): Promise<
  | { ok: true; value: SelectedCsvFile[] }
  | { ok: false; failedFileName: string }
> {
  const loadedFiles: SelectedCsvFile[] = []

  for (const file of files) {
    try {
      const text = await file.text()
      loadedFiles.push({ name: file.name, text })
    } catch {
      return { ok: false, failedFileName: file.name }
    }
  }

  return { ok: true, value: loadedFiles }
}

export function useImportedSeries(): ImportedSeriesState {
  const accumulatedFilesRef = useRef<File[]>([])
  const loadRequestIdRef = useRef(0)

  const [importedSeries, setImportedSeries] = useState<
    readonly ImportedSeries[]
  >([])
  const [hasDraftActions, setHasDraftActions] = useState(false)
  const [foundTables, setFoundTables] =
    useState<ReadonlySet<RequiredTableKind>>(EMPTY_TABLES)
  const [fileCount, setFileCount] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [loadingSource, setLoadingSource] =
    useState<ImportLoadingSource>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  function applyImportedCsvFiles(
    csvFiles: readonly SelectedCsvFile[],
    source: 'local' | 'hosted',
  ): void {
    const importResult = importSeriesFromCsvFiles(csvFiles)
    setIsLoading(false)
    setLoadingSource(null)

    if (!importResult.ok) {
      const missingSet = new Set(importResult.error.missingTables)
      const nextFoundTables = new Set(
        REQUIRED_CSV_TABLES.filter((table) => !missingSet.has(table)),
      )
      setFoundTables(nextFoundTables)
      setImportedSeries([])
      setHasDraftActions(false)
      setErrorMessage(
        formatMissingTablesMessage(importResult.error.missingTables, source),
      )
      return
    }

    setFoundTables(new Set(REQUIRED_CSV_TABLES))
    setImportedSeries(importResult.value)
    setHasDraftActions(hasDraftActionsTable(csvFiles))
    setErrorMessage(null)
  }

  async function addFiles(incomingFiles: readonly File[]): Promise<void> {
    if (incomingFiles.length === 0) {
      return
    }

    const candidateFiles = mergeAccumulatedFiles(
      accumulatedFilesRef.current,
      incomingFiles,
    )
    const requestId = loadRequestIdRef.current + 1
    loadRequestIdRef.current = requestId

    setIsLoading(true)
    setLoadingSource('local')
    setErrorMessage(null)

    const readResult = await readFilesAsText(candidateFiles)
    if (loadRequestIdRef.current !== requestId) {
      return
    }

    if (!readResult.ok) {
      setIsLoading(false)
      setLoadingSource(null)
      setErrorMessage(
        `Could not read "${readResult.failedFileName}". Check that the file is accessible and try again.`,
      )
      return
    }

    accumulatedFilesRef.current = candidateFiles
    setFileCount(candidateFiles.length)
    applyImportedCsvFiles(readResult.value, 'local')
  }

  async function loadHostedData(baseUrl: string): Promise<void> {
    const requestId = loadRequestIdRef.current + 1
    loadRequestIdRef.current = requestId

    setIsLoading(true)
    setLoadingSource('hosted')
    setErrorMessage(null)

    const fetchResult = await fetchHostedSeriesCsvFiles(baseUrl)
    if (loadRequestIdRef.current !== requestId) {
      return
    }

    if (!fetchResult.ok) {
      setIsLoading(false)
      setLoadingSource(null)
      setErrorMessage(formatHostedFetchError(fetchResult.error))
      return
    }

    accumulatedFilesRef.current = []
    setFileCount(fetchResult.value.length)
    applyImportedCsvFiles(fetchResult.value, 'hosted')
  }

  function clearImportedData(): void {
    loadRequestIdRef.current += 1
    accumulatedFilesRef.current = []
    setImportedSeries([])
    setHasDraftActions(false)
    setFoundTables(EMPTY_TABLES)
    setFileCount(0)
    setIsLoading(false)
    setLoadingSource(null)
    setErrorMessage(null)
  }

  return {
    importedSeries,
    hasDraftActions,
    foundTables,
    fileCount,
    isLoading,
    loadingSource,
    errorMessage,
    addFiles,
    loadHostedData,
    clearImportedData,
  }
}
