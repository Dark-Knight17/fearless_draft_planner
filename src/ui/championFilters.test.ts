import { describe, expect, it } from 'vitest'
import type { Champion } from '../data/championParser'
import {
  CHAMPION_CLASSES,
  filterByClass,
  groupChampionsByStatus,
} from './championFilters'
import type { DraftUsage } from './championStatus'
import { getChampionStatus } from './championStatus'

const makeChampions = (): readonly Champion[] => [
  {
    id: 'Thornbark',
    name: 'Thornbark',
    iconUrl: 'https://example.test/img/Thornbark.png',
    tags: ['Tank', 'Support'],
  },
  {
    id: 'Ashpaw',
    name: 'Ashpaw',
    iconUrl: 'https://example.test/img/Ashpaw.png',
    tags: ['Marksman'],
  },
  {
    id: 'VelOra',
    name: "Vel'Ora",
    iconUrl: 'https://example.test/img/VelOra.png',
    tags: ['Mage', 'Assassin'],
  },
  {
    id: 'StoneSimian',
    name: 'Bramble',
    iconUrl: 'https://example.test/img/StoneSimian.png',
    tags: ['Fighter', 'Assassin'],
  },
  {
    id: 'Coraline',
    name: 'Coraline',
    iconUrl: 'https://example.test/img/Coraline.png',
    tags: ['Mage', 'Support'],
  },
  {
    id: 'UntaggedRelic',
    name: 'Relic',
    iconUrl: 'https://example.test/img/UntaggedRelic.png',
    tags: [],
  },
]

describe('CHAMPION_CLASSES', () => {
  it('lists the six Data Dragon champion classes in order', () => {
    expect(CHAMPION_CLASSES).toEqual([
      'Assassin',
      'Fighter',
      'Mage',
      'Marksman',
      'Support',
      'Tank',
    ])
  })
})

describe('filterByClass', () => {
  it('returns a shallow copy of all champions when className is null without mutating input', () => {
    const champions = makeChampions()
    const snapshot = [...champions]

    const result = filterByClass(champions, null)

    expect(result).toEqual(snapshot)
    expect(result).not.toBe(champions)
    expect(champions).toEqual(snapshot)
  })

  it('matches single-tag and dual-tag champions whose tags include the given class', () => {
    const champions = makeChampions()

    expect(filterByClass(champions, 'Marksman').map((c) => c.id)).toEqual([
      'Ashpaw',
    ])
    expect(filterByClass(champions, 'Assassin').map((c) => c.id)).toEqual([
      'VelOra',
      'StoneSimian',
    ])
    expect(filterByClass(champions, 'Support').map((c) => c.id)).toEqual([
      'Thornbark',
      'Coraline',
    ])
  })

  it('returns an empty array when no champion has the requested class', () => {
    const champions = makeChampions().filter((c) => c.id !== 'Ashpaw')

    expect(filterByClass(champions, 'Marksman')).toEqual([])
  })
})

describe('groupChampionsByStatus', () => {
  it('buckets champions into available, locked, banned, and picked using getChampionStatus and sorts each bucket alphabetically by name', () => {
    const unsortedChampions: readonly Champion[] = [
      {
        id: 'ZephyrTwo',
        name: 'Mirage',
        iconUrl: 'https://example.test/img/ZephyrTwo.png',
        tags: ['Assassin'],
      },
      {
        id: 'Thornbark',
        name: 'Thornbark',
        iconUrl: 'https://example.test/img/Thornbark.png',
        tags: ['Tank'],
      },
      {
        id: 'Ashpaw',
        name: 'Ashpaw',
        iconUrl: 'https://example.test/img/Ashpaw.png',
        tags: ['Marksman'],
      },
      {
        id: 'ZephyrOne',
        name: 'Mirage',
        iconUrl: 'https://example.test/img/ZephyrOne.png',
        tags: ['Mage'],
      },
      {
        id: 'VelOra',
        name: "Vel'Ora",
        iconUrl: 'https://example.test/img/VelOra.png',
        tags: ['Mage'],
      },
      {
        id: 'StoneSimian',
        name: 'Bramble',
        iconUrl: 'https://example.test/img/StoneSimian.png',
        tags: ['Fighter'],
      },
      {
        id: 'Coraline',
        name: 'Coraline',
        iconUrl: 'https://example.test/img/Coraline.png',
        tags: ['Support'],
      },
      {
        id: 'Ironjaw',
        name: 'Ironjaw',
        iconUrl: 'https://example.test/img/Ironjaw.png',
        tags: ['Fighter'],
      },
    ]
    const snapshot = [...unsortedChampions]

    const draftUsage: DraftUsage = {
      picks: {
        team1: ['VelOra', null, null, null, null],
        team2: ['StoneSimian', 'Thornbark', null, null, null],
      },
      bans: {
        team1: ['Ironjaw', null, null, null, null],
        team2: ['Coraline', null, null, null, null],
      },
    }
    const lockedIds = new Set<string>(['Thornbark', 'Ashpaw'])

    const grouped = groupChampionsByStatus(unsortedChampions, (id) =>
      getChampionStatus(id, draftUsage, lockedIds),
    )

    expect(grouped.available.map((c) => c.id)).toEqual([
      'ZephyrOne',
      'ZephyrTwo',
    ])
    expect(grouped.locked.map((c) => c.name)).toEqual(['Ashpaw', 'Thornbark'])
    expect(grouped.banned.map((c) => c.name)).toEqual(['Coraline', 'Ironjaw'])
    expect(grouped.picked.map((c) => c.name)).toEqual(['Bramble', "Vel'Ora"])
    expect(unsortedChampions).toEqual(snapshot)
  })

  it('returns empty arrays for statuses with no matching champions', () => {
    const champions = makeChampions().slice(0, 2)
    const emptyDraft: DraftUsage = {
      picks: {
        team1: [null, null, null, null, null],
        team2: [null, null, null, null, null],
      },
      bans: {
        team1: [null, null, null, null, null],
        team2: [null, null, null, null, null],
      },
    }

    const grouped = groupChampionsByStatus(champions, (id) =>
      getChampionStatus(id, emptyDraft, new Set()),
    )

    expect(grouped.available.map((c) => c.name)).toEqual(['Ashpaw', 'Thornbark'])
    expect(grouped.locked).toEqual([])
    expect(grouped.banned).toEqual([])
    expect(grouped.picked).toEqual([])
  })
})
