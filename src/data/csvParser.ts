export type CsvRecord = Record<string, string>

export interface CsvTable {
  headers: string[]
  rows: CsvRecord[]
}

export function parseCsvTable(text: string): CsvTable {
  const cleanText = text.startsWith('\uFEFF') ? text.slice(1) : text
  if (cleanText.length === 0) {
    return { headers: [], rows: [] }
  }

  const rawRows = parseRawRows(cleanText)
  if (rawRows.length === 0) {
    return { headers: [], rows: [] }
  }

  const headers = rawRows[0] ?? []
  const rows: CsvRecord[] = []

  for (let rowIndex = 1; rowIndex < rawRows.length; rowIndex += 1) {
    const rawRow = rawRows[rowIndex] ?? []
    const record: CsvRecord = {}

    for (let colIndex = 0; colIndex < headers.length; colIndex += 1) {
      const header = headers[colIndex]
      if (header !== undefined) {
        record[header] = rawRow[colIndex] ?? ''
      }
    }

    rows.push(record)
  }

  return { headers, rows }
}

export function parseCsv(text: string): CsvRecord[] {
  return parseCsvTable(text).rows
}

function parseRawRows(text: string): string[][] {
  const rows: string[][] = []
  let currentRow: string[] = []
  let currentField = ''
  let inQuotes = false
  let rowStarted = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]

    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          currentField += '"'
          index += 1
        } else {
          inQuotes = false
        }
      } else {
        currentField += char
      }
      continue
    }

    if (char === '"' && currentField.length === 0) {
      inQuotes = true
      rowStarted = true
    } else if (char === ',') {
      rowStarted = true
      currentRow.push(currentField)
      currentField = ''
    } else if (char === '\r' || char === '\n') {
      if (char === '\r' && text[index + 1] === '\n') {
        index += 1
      }
      if (rowStarted) {
        currentRow.push(currentField)
        rows.push(currentRow)
        currentRow = []
        currentField = ''
        rowStarted = false
      }
    } else {
      rowStarted = true
      currentField += char
    }
  }

  if (rowStarted) {
    currentRow.push(currentField)
    rows.push(currentRow)
  }

  return rows
}
