import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import {
  filterImportedTeams,
  type ImportedTeamSummary,
} from '../data/teamDirectory'
import { formatTendencyDate } from '../data/teamTendencies'
import { IconButton } from './IconButton'
import { TextField } from './TextField'
import {
  formatTeamOptionMeta,
  INITIAL_TEAM_LINK_COMBOBOX_STATE,
  reduceTeamLinkComboboxKey,
  type TeamLinkComboboxState,
} from './teamLinkComboboxState'

const MAX_VISIBLE_OPTIONS = 50

export interface TeamLinkComboboxProps {
  label?: string
  teamSlotLabel: string
  teams: readonly ImportedTeamSummary[]
  selectedTeamId: string | null
  dataLoaded: boolean
  onSelectTeamId: (
    teamId: string | null,
    selectedTeam?: ImportedTeamSummary | null,
  ) => void
  initialOpen?: boolean
  initialQuery?: string
  autoFocusInput?: boolean
}

export function TeamLinkCombobox({
  label = 'Link to team in loaded data',
  teamSlotLabel,
  teams,
  selectedTeamId,
  dataLoaded,
  onSelectTeamId,
  initialOpen = false,
  initialQuery = '',
  autoFocusInput = false,
}: TeamLinkComboboxProps) {
  const baseId = useId()
  const inputId = `${baseId}-input`
  const listboxId = `${baseId}-listbox`
  const containerRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const focusSearchOnUnlinkRef = useRef(false)

  const [query, setQuery] = useState(initialQuery)
  const [comboboxState, setComboboxState] = useState<TeamLinkComboboxState>({
    ...INITIAL_TEAM_LINK_COMBOBOX_STATE,
    isOpen: initialOpen,
    activeIndex: initialOpen ? 0 : -1,
  })

  const selectedTeam = useMemo(
    () =>
      selectedTeamId === null
        ? null
        : (teams.find((team) => team.id === selectedTeamId) ?? null),
    [teams, selectedTeamId],
  )

  const filteredTeams = useMemo(
    () => filterImportedTeams(teams, query).slice(0, MAX_VISIBLE_OPTIONS),
    [teams, query],
  )

  const effectiveActiveIndex =
    comboboxState.isOpen &&
    comboboxState.activeIndex >= 0 &&
    comboboxState.activeIndex < filteredTeams.length
      ? comboboxState.activeIndex
      : -1
  const activeOptionId =
    effectiveActiveIndex >= 0
      ? `${baseId}-option-${effectiveActiveIndex}`
      : undefined

  useEffect(() => {
    if (
      selectedTeamId === null &&
      dataLoaded &&
      focusSearchOnUnlinkRef.current
    ) {
      focusSearchOnUnlinkRef.current = false
      searchInputRef.current?.focus()
    }
  }, [selectedTeamId, dataLoaded])

  useEffect(() => {
    if (!comboboxState.isOpen) {
      return
    }

    function handlePointerDown(event: globalThis.PointerEvent) {
      const container = containerRef.current
      if (
        container !== null &&
        event.target instanceof Node &&
        !container.contains(event.target)
      ) {
        setComboboxState(INITIAL_TEAM_LINK_COMBOBOX_STATE)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [comboboxState.isOpen])

  function handleSelectOption(team: ImportedTeamSummary) {
    focusSearchOnUnlinkRef.current = false
    onSelectTeamId(team.id, team)
    setQuery('')
    setComboboxState(INITIAL_TEAM_LINK_COMBOBOX_STATE)
  }

  function handleRemoveLink() {
    focusSearchOnUnlinkRef.current = true
    setQuery('')
    setComboboxState(INITIAL_TEAM_LINK_COMBOBOX_STATE)
    onSelectTeamId(null, null)
  }

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery)
    setComboboxState({
      isOpen: true,
      activeIndex: nextQuery.trim().length > 0 ? 0 : -1,
    })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const result = reduceTeamLinkComboboxKey(
      {
        isOpen: comboboxState.isOpen,
        activeIndex: effectiveActiveIndex,
      },
      event.key,
      filteredTeams.length,
    )

    if (result.preventDefault) {
      event.preventDefault()
    }
    if (result.stopPropagation) {
      event.stopPropagation()
    }

    setComboboxState(result.state)

    if (result.selectIndex !== null) {
      const chosen = filteredTeams[result.selectIndex]
      if (chosen !== undefined) {
        handleSelectOption(chosen)
      }
    }
  }

  if (selectedTeamId !== null) {
    const removeLabel =
      selectedTeam !== null
        ? `Remove link to ${selectedTeam.name}`
        : `Remove link to ${teamSlotLabel}`

    return (
      <div ref={containerRef} data-team-link-field="">
        <div
          data-linked-team-card=""
          className="flex min-w-0 items-center justify-between gap-2 rounded-small border border-outline-variant bg-surface-container py-2 pr-1 pl-3"
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            {selectedTeam !== null ? (
              <>
                <p className="break-words text-label-large text-on-surface">
                  {selectedTeam.name}
                </p>
                <div className="overflow-hidden">
                  <p
                    data-linked-team-meta=""
                    className="-ml-3 flex flex-wrap items-baseline gap-y-0.5 text-label-small tabular-nums text-on-surface-variant"
                  >
                    <span className="inline-flex max-w-full items-baseline">
                      <span
                        aria-hidden="true"
                        className="w-3 shrink-0 select-none text-center"
                      >
                        ·
                      </span>
                      <span>
                        {selectedTeam.gameCount}{' '}
                        {selectedTeam.gameCount === 1 ? 'game' : 'games'}
                      </span>
                    </span>
                    <span className="inline-flex max-w-full items-baseline">
                      <span
                        aria-hidden="true"
                        className="w-3 shrink-0 select-none text-center"
                      >
                        ·
                      </span>
                      <span>
                        Last played {formatTendencyDate(selectedTeam.lastPlayedMs)}
                      </span>
                    </span>
                  </p>
                </div>
              </>
            ) : dataLoaded ? (
              <p className="text-body-small text-on-surface-variant">
                Linked team not found in the loaded data
              </p>
            ) : (
              <p className="text-body-small text-on-surface-variant">
                Team linked in loaded data
              </p>
            )}
          </div>

          <IconButton
            icon="close"
            label={removeLabel}
            onClick={handleRemoveLink}
            className="min-h-12 min-w-12 shrink-0"
          />
        </div>
      </div>
    )
  }

  if (!dataLoaded) {
    return null
  }

  return (
    <div ref={containerRef} className="relative" data-team-link-field="">
      <TextField
        id={inputId}
        inputRef={searchInputRef}
        label={label}
        value={query}
        onChange={handleQueryChange}
        leadingIcon="search"
        clearable
        autoComplete="off"
        autoFocus={autoFocusInput}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={comboboxState.isOpen}
        aria-controls={listboxId}
        aria-activedescendant={activeOptionId}
        onFocus={() =>
          setComboboxState((current) =>
            current.isOpen ? current : { isOpen: true, activeIndex: -1 },
          )
        }
        onKeyDown={handleKeyDown}
      />

      {comboboxState.isOpen && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`${label} (${teamSlotLabel})`}
          className="absolute inset-x-0 z-30 mt-1 max-h-60 overflow-y-auto overscroll-contain rounded-medium border border-outline bg-surface-container-high py-1 shadow-level-2"
        >
          {filteredTeams.length === 0 ? (
            <li className="px-3 py-2 text-body-small text-on-surface-variant">
              No matching teams in loaded data.
            </li>
          ) : (
            filteredTeams.map((team, index) => {
              const isActive = index === effectiveActiveIndex
              return (
                <li
                  key={team.id}
                  id={`${baseId}-option-${index}`}
                  role="option"
                  aria-selected={isActive}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() =>
                    setComboboxState({ isOpen: true, activeIndex: index })
                  }
                  onClick={() => handleSelectOption(team)}
                  className={`cursor-pointer px-3 py-2 transition-colors duration-[var(--duration-short2)] ease-standard ${
                    isActive
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'text-on-surface hover:bg-surface-container-highest'
                  }`}
                >
                  <span className="block truncate text-body-medium font-medium">
                    {team.name}
                  </span>
                  <span
                    className={`block truncate text-label-small tabular-nums ${
                      isActive
                        ? 'text-on-secondary-container'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {formatTeamOptionMeta(team.gameCount, team.lastPlayedMs)}
                  </span>
                </li>
              )
            })
          )}
        </ul>
      )}
    </div>
  )
}
