import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseCsvTable, type CsvTable } from '../src/data/csvParser.ts'
import {
  OPTIONAL_HEADERS,
  REQUIRED_HEADERS,
  REQUIRED_TABLE_KINDS,
  type RequiredTableKind,
} from '../src/data/seriesImportSchema.ts'

export interface TrimmedTableSummary {
  kind: RequiredTableKind
  fileName: string
  rowCount: number
  byteSize: number
}

export interface TrimmedTableOutput {
  kind: RequiredTableKind
  fileName: string
  csvText: string
  rowCount: number
}

export const PROJECT_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
)

const OUTPUT_FILE_NAMES: Readonly<Record<RequiredTableKind, string>> = {
  series: 'series.csv',
  games: 'games.csv',
  rosters: 'rosters.csv',
}

function resolveRealOrAncestorPath(targetPath: string): string {
  const absolutePath = path.resolve(targetPath)
  const pendingSegments: string[] = []
  let current = absolutePath

  while (!fs.existsSync(current)) {
    const parent = path.dirname(current)
    if (parent === current) {
      return absolutePath
    }
    pendingSegments.unshift(path.basename(current))
    current = parent
  }

  const realExisting = fs.realpathSync(current)
  return pendingSegments.length === 0
    ? realExisting
    : path.join(realExisting, ...pendingSegments)
}

function normalizeForComparison(filePath: string): string {
  const resolved = path.resolve(filePath)
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

export function isPathInsideProject(
  outputPath: string,
  projectRoot: string = PROJECT_ROOT,
): boolean {
  const resolvedRoot = normalizeForComparison(
    resolveRealOrAncestorPath(projectRoot),
  )
  const resolvedOutput = normalizeForComparison(
    resolveRealOrAncestorPath(outputPath),
  )
  const relative = path.relative(resolvedRoot, resolvedOutput)

  if (relative === '') {
    return true
  }

  return (
    relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  )
}

export function escapeCsvField(value: string): string {
  if (
    value.includes(',') ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r')
  ) {
    return `"${value.replaceAll('"', '""')}"`
  }

  return value
}

export function serializeCsvTable(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): string {
  const lines: string[] = [headers.map(escapeCsvField).join(',')]
  for (const row of rows) {
    lines.push(row.map(escapeCsvField).join(','))
  }
  return `${lines.join('\n')}\n`
}

export function trimCsvTableForKind(
  table: CsvTable,
  kind: RequiredTableKind,
): TrimmedTableOutput {
  const requiredColumns = REQUIRED_HEADERS[kind]
  const headerByTrimmedName = new Map<string, string>()

  for (const rawHeader of table.headers) {
    const trimmed = rawHeader.trim()
    if (trimmed.length > 0 && !headerByTrimmedName.has(trimmed)) {
      headerByTrimmedName.set(trimmed, rawHeader)
    }
  }

  const keptColumns = [
    ...requiredColumns,
    ...OPTIONAL_HEADERS[kind].filter((column) => headerByTrimmedName.has(column)),
  ]

  const titleHeader = headerByTrimmedName.get('title')
  const outputRows: string[][] = []

  for (const row of table.rows) {
    if (titleHeader !== undefined) {
      const titleValue = (row[titleHeader] ?? '').trim().toLowerCase()
      if (titleValue !== 'lol') {
        continue
      }
    }

    outputRows.push(
      keptColumns.map((column) => {
        const sourceHeader = headerByTrimmedName.get(column)
        return sourceHeader === undefined ? '' : (row[sourceHeader] ?? '')
      }),
    )
  }

  return {
    kind,
    fileName: OUTPUT_FILE_NAMES[kind],
    csvText: serializeCsvTable(keptColumns, outputRows),
    rowCount: outputRows.length,
  }
}

function tableMatchesKind(table: CsvTable, kind: RequiredTableKind): boolean {
  const headerSet = new Set(table.headers.map((header) => header.trim()))
  return REQUIRED_HEADERS[kind].every((column) => headerSet.has(column))
}

function listCsvFilesInDirectory(directoryPath: string): string[] {
  if (!fs.existsSync(directoryPath)) {
    return []
  }

  let stats: fs.Stats
  try {
    stats = fs.statSync(directoryPath)
  } catch {
    return []
  }

  if (!stats.isDirectory()) {
    return []
  }

  return fs
    .readdirSync(directoryPath, { withFileTypes: true })
    .filter(
      (entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.csv'),
    )
    .map((entry) => path.join(directoryPath, entry.name))
    .sort((left, right) => left.localeCompare(right))
}

function getCandidateDirectoriesForKind(
  inputMetaDir: string,
  kind: RequiredTableKind,
): string[] {
  const resolvedMeta = path.resolve(inputMetaDir)
  const nestedLol = path.join(resolvedMeta, 'lol')
  const siblingLol = path.resolve(resolvedMeta, '..', 'lol')

  const candidates =
    kind === 'series'
      ? [nestedLol, siblingLol, resolvedMeta]
      : [resolvedMeta, nestedLol, siblingLol]

  const unique: string[] = []
  for (const dir of candidates) {
    if (!unique.includes(dir)) {
      unique.push(dir)
    }
  }
  return unique
}

export function trimHostedDataDirectory(
  inputMetaDir: string,
  outputDir: string,
  projectRoot: string = PROJECT_ROOT,
): TrimmedTableSummary[] {
  if (isPathInsideProject(outputDir, projectRoot)) {
    throw new Error(
      'Refusing to write trimmed dataset files inside the project directory. Choose an output folder outside this repository.',
    )
  }

  const resolvedInput = path.resolve(inputMetaDir)
  if (
    !fs.existsSync(resolvedInput) ||
    !fs.statSync(resolvedInput).isDirectory()
  ) {
    throw new Error(`Input meta folder does not exist or is not a directory.`)
  }

  const parsedCache = new Map<string, CsvTable>()
  function getParsedCsv(filePath: string): CsvTable {
    const cached = parsedCache.get(filePath)
    if (cached !== undefined) {
      return cached
    }
    const text = fs.readFileSync(filePath, 'utf8')
    const table = parseCsvTable(text)
    parsedCache.set(filePath, table)
    return table
  }

  const matchedTables = new Map<RequiredTableKind, CsvTable>()

  for (const kind of REQUIRED_TABLE_KINDS) {
    const candidateDirs = getCandidateDirectoriesForKind(resolvedInput, kind)
    for (const dir of candidateDirs) {
      const csvPaths = listCsvFilesInDirectory(dir)
      for (const csvPath of csvPaths) {
        const table = getParsedCsv(csvPath)
        if (tableMatchesKind(table, kind)) {
          matchedTables.set(kind, table)
          break
        }
      }
      if (matchedTables.has(kind)) {
        break
      }
    }
  }

  const missingKinds = REQUIRED_TABLE_KINDS.filter(
    (kind) => !matchedTables.has(kind),
  )
  if (missingKinds.length > 0) {
    throw new Error(
      `Could not find required CSV tables matching importer headers: ${missingKinds.join(', ')}.`,
    )
  }

  const resolvedOutput = path.resolve(outputDir)
  fs.mkdirSync(resolvedOutput, { recursive: true })

  const summaries: TrimmedTableSummary[] = []

  for (const kind of REQUIRED_TABLE_KINDS) {
    const table = matchedTables.get(kind)
    if (table === undefined) {
      continue
    }
    const trimmed = trimCsvTableForKind(table, kind)
    const outputFilePath = path.join(resolvedOutput, trimmed.fileName)
    fs.writeFileSync(outputFilePath, trimmed.csvText, 'utf8')

    summaries.push({
      kind,
      fileName: trimmed.fileName,
      rowCount: trimmed.rowCount,
      byteSize: Buffer.byteLength(trimmed.csvText, 'utf8'),
    })
  }

  return summaries
}

function isDirectCliRun(): boolean {
  const entryScript = process.argv[1]
  if (entryScript === undefined) {
    return false
  }
  return (
    normalizeForComparison(resolveRealOrAncestorPath(entryScript)) ===
    normalizeForComparison(
      resolveRealOrAncestorPath(fileURLToPath(import.meta.url)),
    )
  )
}

function runCli(): void {
  const [inputMetaDir, outputDir] = process.argv.slice(2)
  if (
    inputMetaDir === undefined ||
    outputDir === undefined ||
    process.argv.length !== 4
  ) {
    process.stderr.write(
      'Usage: node scripts/trimHostedData.ts <input meta folder> <output folder>\n',
    )
    process.exitCode = 1
    return
  }

  try {
    const summaries = trimHostedDataDirectory(inputMetaDir, outputDir)
    for (const summary of summaries) {
      process.stdout.write(
        `${summary.fileName}: ${summary.rowCount} rows, ${summary.byteSize} bytes\n`,
      )
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    process.stderr.write(`Error: ${message}\n`)
    process.exitCode = 1
  }
}

if (isDirectCliRun()) {
  runCli()
}
