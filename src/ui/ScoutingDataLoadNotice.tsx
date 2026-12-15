import { useId, useRef } from 'react'
import type { ChangeEvent } from 'react'
import { Button } from './Button'
import { Icon } from './Icon'
import type { ImportLoadingSource } from './useImportedSeries'

export interface ScoutingDataLoadProps {
  isLoading: boolean
  loadingSource?: ImportLoadingSource
  errorMessage: string | null
  onAddFiles: (files: readonly File[]) => Promise<void>
  onLoadHostedData?: () => Promise<void>
}

export interface ScoutingDataLoadNoticeProps extends ScoutingDataLoadProps {
  compact?: boolean
}

export function ScoutingDataLoadNotice({
  isLoading,
  loadingSource = null,
  errorMessage,
  onAddFiles,
  onLoadHostedData,
  compact = false,
}: ScoutingDataLoadNoticeProps) {
  const fileInputId = useId()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files =
      event.currentTarget.files === null
        ? []
        : Array.from(event.currentTarget.files)
    event.currentTarget.value = ''
    if (files.length > 0) {
      void onAddFiles(files)
    }
  }

  return (
    <div
      data-scouting-load-notice=""
      className={`rounded-medium border border-outline-variant bg-surface-container ${
        compact ? 'space-y-2 p-2.5' : 'space-y-2.5 p-3.5'
      }`}
    >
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

      <p className="text-body-small text-on-surface-variant">
        Load data to see scouting
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {onLoadHostedData !== undefined && (
          <Button
            variant="tonal"
            disabled={isLoading}
            leadingIcon={<Icon name="upload_file" size={18} />}
            onClick={() => {
              void onLoadHostedData()
            }}
          >
            {isLoading && loadingSource === 'hosted'
              ? 'Loading hosted data…'
              : 'Load hosted series data'}
          </Button>
        )}

        <Button
          variant={onLoadHostedData !== undefined ? 'outlined' : 'tonal'}
          disabled={isLoading}
          leadingIcon={<Icon name="upload_file" size={18} />}
          onClick={() => fileInputRef.current?.click()}
        >
          {isLoading && loadingSource === 'local'
            ? 'Loading files…'
            : 'Add files'}
        </Button>
      </div>

      {errorMessage !== null && (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-label-small text-error"
        >
          <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
          <span>{errorMessage}</span>
        </p>
      )}
    </div>
  )
}
