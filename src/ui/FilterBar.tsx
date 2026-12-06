import type { ReactNode } from 'react'

export interface FilterBarProps {
  search: ReactNode
  filters: ReactNode
  inlineOnCompact?: boolean
}

export function FilterBar({
  search,
  filters,
  inlineOnCompact = false,
}: FilterBarProps) {
  if (inlineOnCompact) {
    return (
      <div className="flex min-w-0 flex-row items-center gap-1.5 medium:gap-3">
        <div className="min-w-0 flex-1">{search}</div>
        <div className="flex shrink-0 items-center gap-1 medium:gap-2">
          {filters}
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 medium:flex-row medium:items-center">
      <div className="min-w-0 w-full medium:flex-1">{search}</div>
      <div className="flex min-w-0 items-center gap-1 medium:gap-2 max-medium:-mr-4">
        {filters}
      </div>
    </div>
  )
}