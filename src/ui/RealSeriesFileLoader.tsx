import { useId, useRef } from 'react'
import type { ChangeEvent } from 'react'
import type { RequiredTableKind } from '../data/seriesImport'
import { Button } from './Button'
import { Card } from './Card'
import { CheckIcon, WarningIcon } from './DraftIcons'
import { Icon } from './Icon'
import {
  formatLoadedFilesAnnouncement,
  formatLoadedFilesSummary,
} from './realSeries'
import {
  REQUIRED_CSV_TABLES,
  type ImportLoadingSource,
} from './useImportedSeries'

export interface RealSeriesFileLoaderProps {
  foundTables: ReadonlySet<RequiredTableKind>
  hasDraftActions?: boolean
  fileCount: number
  seriesCount: number
  isLoading: boolean
  loadingSource?: ImportLoadingSource
  errorMessage: string | null
  onAddFiles: (files: readonly File[]) => Promise<void>
  onLoadHostedData?: () => Promise<void>
  onClear: () => void
}

const TABLE_DESCRIPTIONS: Record<RequiredTableKind, string> = {
  series: 'Series schedule',
  games: 'Game results',
  rosters: 'Champion picks',
}

export function RealSeriesFileLoader({
  foundTables,
  hasDraftActions = false,
  fileCount,
  seriesCount,
  isLoading,
  loadingSource = null,
  errorMessage,
  onAddFiles,
  onLoadHostedData,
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

  function handleReplaceFilesClick() {
    if (fileInputRef.current !== null) {
      fileInputRef.current.value = ''
    }
    onClear()
    fileInputRef.current?.click()
  }

  const canClear =
    fileCount > 0 || foundTables.size > 0 || errorMessage !== null || isLoading
  const showSummaryStrip =
    foundTables.size === REQUIRED_CSV_TABLES.length &&
    !isLoading &&
    errorMessage === null

  const liveRegionMessage = isLoading
    ? loadingSource === 'hosted'
      ? 'Loading hosted series data…'
      : 'Reading and parsing CSV files…'
    : showSummaryStrip
      ? formatLoadedFilesAnnouncement(seriesCount, hasDraftActions)
      : ''

  return (
    <div>
      <input
        ref={fileInputRef}
        id={fileInputId}
        type="file"
        hidden
        multiple
        accept=".csv"
        disabled={isLoading}
        onChange={handleFileChange}
      />

      {showSummaryStrip ? (
        <Card
          variant="outlined"
          padding="compact"
          className="px-4 py-1.5"
        >
          <section
            aria-label="Loaded CSV files summary"
            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
          >
            <div className="flex min-w-0 items-center gap-2 text-body-medium text-on-surface">
              <Icon
                name="check"
                size={18}
                className="shrink-0 text-primary"
              />
              <span className="tabular-nums">
                {formatLoadedFilesSummary(seriesCount, hasDraftActions)}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <Button
                variant="text"
                onClick={() => handleReplaceFilesClick()}
              >
                Replace files
              </Button>
              <Button
                variant="text"
                onClick={() => handleClearClick()}
              >
                Clear
              </Button>
            </div>
          </section>
        </Card>
      ) : (
        <Card variant="outlined" className="medium:p-5">
          <section aria-labelledby={`${fileInputId}-heading`}>
            <div className="flex flex-col gap-3 medium:flex-row medium:items-start medium:justify-between">
              <div>
                <h2
                  id={`${fileInputId}-heading`}
                  className="text-title-medium font-semibold text-on-surface"
                >
                  Load local CSV files
                </h2>
                <p className="mt-1 text-body-small text-on-surface-variant">
                  Select the{' '}
                  <code className="text-on-surface-variant">series</code>,{' '}
                  <code className="text-on-surface-variant">games</code>, and{' '}
                  <code className="text-on-surface-variant">rosters</code> CSV
                  files from your computer (in one pick or across several
                  picks). Files are read in memory only and never saved.
                </p>
              </div>

              {canClear && (
                <Button
                  variant="text"
                  onClick={() => handleClearClick()}
                  className="self-start"
                >
                  Clear imported data
                </Button>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-3 rounded-medium border border-outline-variant bg-surface-container-low p-3.5 medium:flex-row medium:items-center medium:justify-between">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={fileInputId}
                  className="text-label-small font-semibold tracking-wider text-on-surface-variant uppercase"
                >
                  CSV files
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {fileCount > 0 && (
                  <span className="text-body-small text-on-surface-variant tabular-nums">
                    {fileCount} {fileCount === 1 ? 'file' : 'files'} loaded
                  </span>
                )}

                <Button
                  variant="tonal"
                  leadingIcon={<Icon name="upload_file" size={18} />}
                  disabled={isLoading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Add files
                </Button>

                {onLoadHostedData !== undefined && (
                  <Button
                    variant="tonal"
                    leadingIcon={<Icon name="upload_file" size={18} />}
                    disabled={isLoading}
                    onClick={() => {
                      void onLoadHostedData()
                    }}
                  >
                    Load hosted series data
                  </Button>
                )}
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
                    className={`flex items-center justify-between gap-2 rounded-medium border px-3.5 py-2.5 ${
                      isFound
                        ? 'border-primary bg-primary-container text-on-primary-container'
                        : 'border-outline-variant bg-surface-container-low text-on-surface-variant'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-title-small font-semibold text-on-surface">
                        {tableKind}
                      </p>
                      <p className="text-body-small text-on-surface-variant">
                        {TABLE_DESCRIPTIONS[tableKind]}
                      </p>
                    </div>

                    {isFound ? (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-small border border-primary bg-primary-container px-2.5 py-1 text-label-small font-semibold text-on-primary-container">
                        <CheckIcon className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span>Found</span>
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-small border border-error bg-error-container px-2.5 py-1 text-label-small font-semibold text-on-error-container">
                        <WarningIcon className="h-3.5 w-3.5 shrink-0 text-error" />
                        <span>Missing</span>
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>

            {!isLoading && errorMessage !== null && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-medium border border-error bg-error-container px-3.5 py-2.5 text-body-small font-medium text-on-error-container"
              >
                <WarningIcon className="mt-0.5 h-4 w-4 shrink-0 text-error" />
                <p>{errorMessage}</p>
              </div>
            )}
          </section>
        </Card>
      )}

      {onLoadHostedData !== undefined && (
        <p className="mt-2 text-label-small text-on-surface-variant">
          Series data from the Sky&apos;s The Limit hackathon dataset (Cloud9,
          match data provided by GRID). Shown for hackathon judging.
        </p>
      )}

      <p
        role="status"
        aria-live="polite"
        className={
          isLoading
            ? 'mt-3 rounded-medium border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-small font-medium text-on-surface'
            : 'sr-only'
        }
      >
        {liveRegionMessage}
      </p>
    </div>
  )
}
