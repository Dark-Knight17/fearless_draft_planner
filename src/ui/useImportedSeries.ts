import { useRef, useState } from 'react'
import {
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

export interface ImportedSeriesState {
  importedSeries: readonly ImportedSeries[]
  foundTables: ReadonlySet<RequiredTableKind>
  fileCount: number
  isLoading: boolean
  errorMessage: string | null
  addFiles: (files: readonly File[]) => Promise<void>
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
): string {
  if (missingTables.length === REQUIRED_CSV_TABLES.length) {
    return 'None of the selected files matched the required series, games, or rosters CSV headers.'
  }

  const formattedList =
    missingTables.length === 1
      ? missingTables[0]
      : `${missingTables.slice(0, -1).join(', ')} and ${missingTables[missingTables.length - 1]}`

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
  const [foundTables, setFoundTables] =
    useState<ReadonlySet<RequiredTableKind>>(EMPTY_TABLES)
  const [fileCount, setFileCount] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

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
    setErrorMessage(null)

    const readResult = await readFilesAsText(candidateFiles)
    if (loadRequestIdRef.current !== requestId) {
      return
    }

    if (!readResult.ok) {
      setIsLoading(false)
      setErrorMessage(
        `Could not read "${readResult.failedFileName}". Check that the file is accessible and try again.`,
      )
      return
    }

    accumulatedFilesRef.current = candidateFiles
    setFileCount(candidateFiles.length)

    const importResult = importSeriesFromCsvFiles(readResult.value)
    setIsLoading(false)

    if (!importResult.ok) {
      const missingSet = new Set(importResult.error.missingTables)
      const nextFoundTables = new Set(
        REQUIRED_CSV_TABLES.filter((table) => !missingSet.has(table)),
      )
      setFoundTables(nextFoundTables)
      setImportedSeries([])
      setErrorMessage(
        formatMissingTablesMessage(importResult.error.missingTables),
      )
      return
    }

    setFoundTables(new Set(REQUIRED_CSV_TABLES))
    setImportedSeries(importResult.value)
    setErrorMessage(null)
  }

  function clearImportedData(): void {
    loadRequestIdRef.current += 1
    accumulatedFilesRef.current = []
    setImportedSeries([])
    setFoundTables(EMPTY_TABLES)
    setFileCount(0)
    setIsLoading(false)
    setErrorMessage(null)
  }

  return {
    importedSeries,
    foundTables,
    fileCount,
    isLoading,
    errorMessage,
    addFiles,
    clearImportedData,
  }
}
