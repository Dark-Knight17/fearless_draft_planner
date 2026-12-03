import { useCallback, useLayoutEffect, useRef, useState } from 'react'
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
  const tablistRef = useRef<HTMLDivElement | null>(null)
  const draftTabRef = useRef<HTMLButtonElement | null>(null)
  const poolsTabRef = useRef<HTMLButtonElement | null>(null)
  const realSeriesTabRef = useRef<HTMLButtonElement | null>(null)
  const [indicatorStyle, setIndicatorStyle] = useState<{
    left: number
    width: number
  } | null>(null)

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

  const updateIndicator = useCallback(() => {
    const activeButton =
      activeTab === 'draft'
        ? draftTabRef.current
        : activeTab === 'pools'
          ? poolsTabRef.current
          : realSeriesTabRef.current
    if (activeButton === null) {
      return
    }

    const inset = 2
    const nextWidth = Math.max(24, activeButton.offsetWidth - inset * 2)
    const nextLeft = activeButton.offsetLeft + inset
    setIndicatorStyle((current) =>
      current !== null &&
      current.left === nextLeft &&
      current.width === nextWidth
        ? current
        : { left: nextLeft, width: nextWidth },
    )
  }, [activeTab])

  useLayoutEffect(() => {
    updateIndicator()

    const listElement = tablistRef.current
    if (listElement === null) {
      return
    }

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => {
        updateIndicator()
      })
      observer.observe(listElement)
      return () => observer.disconnect()
    }

    window.addEventListener('resize', updateIndicator)
    return () => window.removeEventListener('resize', updateIndicator)
  }, [updateIndicator])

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
    <div
      className="bg-surface shadow-level-0"
      style={{ viewTransitionName: 'primary-tabs' }}
    >
      <div
        ref={tablistRef}
        role="tablist"
        aria-label="Planner views"
        className="relative flex w-full items-stretch overflow-x-clip"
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
            </button>
          )
        })}
        {indicatorStyle !== null && (
          <span
            aria-hidden="true"
            style={{
              transform: `translateX(${indicatorStyle.left}px)`,
              width: `${indicatorStyle.width}px`,
            }}
            className="pointer-events-none absolute bottom-0 left-0 h-[3px] min-w-6 rounded-t-[3px] bg-primary transition-[transform,width] duration-[var(--duration-medium1)] ease-standard"
          />
        )}
      </div>
      <div aria-hidden="true" className="h-px w-full bg-outline-variant" />
    </div>
  )
}
