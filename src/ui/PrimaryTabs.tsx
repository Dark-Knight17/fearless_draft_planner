import { useRef } from 'react'
import type { KeyboardEvent, RefObject } from 'react'

export type WorkspaceTab = 'draft' | 'pools' | 'real-series'

interface TabDefinition {
  id: WorkspaceTab
  label: string
  tabId: string
  panelId: string
}

interface PrimaryTabsProps {
  activeTab: WorkspaceTab
  onSelectTab: (tab: WorkspaceTab) => void
  tabIds: Record<WorkspaceTab, string>
  panelIds: Record<WorkspaceTab, string>
}

export function PrimaryTabs({
  activeTab,
  onSelectTab,
  tabIds,
  panelIds,
}: PrimaryTabsProps) {
  const draftTabRef = useRef<HTMLButtonElement | null>(null)
  const poolsTabRef = useRef<HTMLButtonElement | null>(null)
  const realSeriesTabRef = useRef<HTMLButtonElement | null>(null)

  const tabs: readonly TabDefinition[] = [
    {
      id: 'draft',
      label: 'Draft',
      tabId: tabIds.draft,
      panelId: panelIds.draft,
    },
    {
      id: 'pools',
      label: 'Pools',
      tabId: tabIds.pools,
      panelId: panelIds.pools,
    },
    {
      id: 'real-series',
      label: 'Real series',
      tabId: tabIds['real-series'],
      panelId: panelIds['real-series'],
    },
  ]

  const tabRefs: Record<
    WorkspaceTab,
    RefObject<HTMLButtonElement | null>
  > = {
    draft: draftTabRef,
    pools: poolsTabRef,
    'real-series': realSeriesTabRef,
  }

  function focusAndSelectTab(tab: WorkspaceTab) {
    onSelectTab(tab)
    tabRefs[tab].current?.focus()
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    currentTab: WorkspaceTab,
  ) {
    const currentIndex = tabs.findIndex((tab) => tab.id === currentTab)
    if (currentIndex === -1) {
      return
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault()
      const nextTab = tabs[(currentIndex + 1) % tabs.length]?.id ?? 'draft'
      focusAndSelectTab(nextTab)
      return
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      const nextTab =
        tabs[(currentIndex - 1 + tabs.length) % tabs.length]?.id ?? 'draft'
      focusAndSelectTab(nextTab)
      return
    }

    if (event.key === 'Home') {
      event.preventDefault()
      focusAndSelectTab('draft')
      return
    }

    if (event.key === 'End') {
      event.preventDefault()
      focusAndSelectTab('real-series')
    }
  }

  return (
    <div className="bg-surface shadow-level-0">
      <div
        role="tablist"
        aria-label="Planner views"
        className="flex w-full items-stretch"
      >
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id

          return (
            <button
              key={tab.id}
              ref={tabRefs[tab.id]}
              id={tab.tabId}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={tab.panelId}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onSelectTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, tab.id)}
              className={`state-layer focus-ring-inset relative flex min-h-12 flex-1 items-center justify-center px-4 text-title-small transition-colors duration-[var(--duration-short2)] ease-standard focus-visible:outline-none ${
                isSelected ? 'text-primary' : 'text-on-surface-variant'
              }`}
            >
              <span className="truncate">{tab.label}</span>
              {isSelected && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0.5 bottom-0 left-0.5 h-[3px] min-w-6 rounded-t-[3px] bg-primary"
                />
              )}
            </button>
          )
        })}
      </div>
      <div aria-hidden="true" className="h-px w-full bg-outline-variant" />
    </div>
  )
}
