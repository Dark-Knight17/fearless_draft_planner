import { useId, useRef } from 'react'
import type { ChangeEvent } from 'react'
import type { RequiredTableKind } from '../data/seriesImport'
import { CheckIcon, WarningIcon } from './DraftIcons'
import { REQUIRED_CSV_TABLES } from './useImportedSeries'

export interface RealSeriesFileLoaderProps {
  foundTables: ReadonlySet<RequiredTableKind>
  fileCount: number
  isLoading: boolean
  errorMessage: string | null
  onAddFiles: (files: readonly File[]) => Promise<void>
  onClear: () => void
}

const TABLE_DESCRIPTIONS: Record<RequiredTableKind, string> = {
  series: 'Series schedule',
  games: 'Game results',
  rosters: 'Champion picks',
}

export function RealSeriesFileLoader({
  foundTables,
  fileCount,
  isLoading,
  errorMessage,
  onAddFiles,
  onClear,
}: RealSeriesFileLoaderProps) {
  const fileInputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles =
      event.currentTarget.files === null
        ? []
        : Array.from(event.currentTarget.files)
    event.currentTarget.value = ''
    if (selectedFiles.length > 0) {
      void onAddFiles(selectedFiles)
    }
  }

  function handleClearClick() {
    if (fileInputRef.current !== null) {
      fileInputRef.current.value = ''
    }
    onClear()
  }

  const canClear =
    fileCount > 0 || foundTables.size > 0 || errorMessage !== null || isLoading

  return (
    <section
      aria-labelledby={`${fileInputId}-heading`}
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-lg shadow-black/20 medium:p-5"
    >
      <div className="flex flex-col gap-3 medium:flex-row medium:items-start medium:justify-between">
        <div>
          <h2
            id={`${fileInputId}-heading`}
            className="text-base font-semibold text-slate-100"
          >
            Load local CSV files
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Select the <code className="text-slate-300">series</code>,{' '}
            <code className="text-slate-300">games</code>, and{' '}
            <code className="text-slate-300">rosters</code> CSV files from your
            computer (in one pick or across several picks). Files are read in
            memory only and never saved.
          </p>
        </div>

        {canClear && (
          <button
            type="button"
            onClick={handleClearClick}
            className="shrink-0 self-start rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
          >
            Clear imported data
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5 medium:flex-row medium:items-center medium:justify-between">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={fileInputId}
            className="text-xs font-semibold tracking-wider text-slate-300 uppercase"
          >
            CSV files
          </label>
          <input
            ref={fileInputRef}
            id={fileInputId}
            type="file"
            multiple
            accept=".csv"
            disabled={isLoading}
            onChange={handleFileChange}
            className="block w-full max-w-md text-xs text-slate-300 file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-slate-700 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-200 hover:file:border-slate-500 hover:file:bg-slate-700 focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none disabled:opacity-60"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {fileCount > 0 && (
            <span className="text-xs text-slate-400 tabular-nums">
              {fileCount} {fileCount === 1 ? 'file' : 'files'} loaded
            </span>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            Add files
          </button>
        </div>
      </div>

      <ul
        aria-label="Required CSV tables checklist"
        className="mt-4 grid gap-2.5 medium:grid-cols-3"
      >
        {REQUIRED_CSV_TABLES.map((tableKind) => {
          const isFound = foundTables.has(tableKind)

          return (
            <li
              key={tableKind}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
                isFound
                  ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-100'
                  : 'border-slate-800 bg-slate-950/70 text-slate-300'
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-100">
                  {tableKind}
                </p>
                <p className="text-xs text-slate-400">
                  {TABLE_DESCRIPTIONS[tableKind]}
                </p>
              </div>

              {isFound ? (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-950/50 px-2.5 py-1 text-xs font-semibold text-emerald-200">
                  <CheckIcon className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                  <span>Found</span>
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/40 px-2.5 py-1 text-xs font-semibold text-amber-200">
                  <WarningIcon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>Missing</span>
                </span>
              )}
            </li>
          )
        })}
      </ul>

      {isLoading && (
        <p
          role="status"
          aria-live="polite"
          className="mt-3 rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-xs font-medium text-slate-200"
        >
          Reading and parsing CSV files…
        </p>
      )}

      {!isLoading && errorMessage !== null && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/45 bg-amber-950/35 px-3.5 py-2.5 text-xs font-medium text-amber-100"
        >
          <WarningIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p>{errorMessage}</p>
        </div>
      )}
    </section>
  )
}
