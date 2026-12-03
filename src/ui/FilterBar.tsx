import type { ReactNode } from 'react'

export interface FilterBarProps {
  search: ReactNode
  filters: ReactNode
}

export function FilterBar({ search, filters }: FilterBarProps) {
  return (
    <div className="flex min-w-0 flex-col gap-3 medium:flex-row medium:items-center">
      <div className="min-w-0 w-full medium:flex-1">{search}</div>
      <div className="flex min-w-0 items-center gap-1 medium:gap-2 max-medium:-mr-4">
        {filters}
      </div>
    </div>
  )
}