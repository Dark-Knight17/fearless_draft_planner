import { describe, expect, it } from 'vitest'
import type { Champion } from '../data/championParser'
import { filterChampions } from './championSearch'

const makeCatalog = (): readonly Champion[] => [
  {
    id: 'Ashpaw',
    name: 'Ashpaw',
    iconUrl: 'https://example.test/img/Ashpaw.png',
    tags: ['Marksman'],
  },
  {
    id: 'DrQuill',
    name: 'Dr. Quill',
    iconUrl: 'https://example.test/img/DrQuill.png',
    tags: ['Fighter', 'Tank'],
  },
  {
    id: 'KorvanIV',
    name: 'Korvan IV',
    iconUrl: 'https://example.test/img/KorvanIV.png',
    tags: ['Tank', 'Fighter'],
  },
  {
    id: 'Thornbark',
    name: 'Thornbark',
    iconUrl: 'https://example.test/img/Thornbark.png',
    tags: ['Tank', 'Support'],
  },
  {
    id: 'VelOra',
    name: "Vel'Ora",
    iconUrl: 'https://example.test/img/VelOra.png',
    tags: ['Mage', 'Assassin'],
  },
  {
    id: 'ZephRa',
    name: 'Zeph’Ra',
    iconUrl: 'https://example.test/img/ZephRa.png',
    tags: ['Support', 'Mage'],
  },
]

describe('filterChampions', () => {
  it('returns a copy of all champions in order when the query normalizes to empty', () => {
    const catalog = makeCatalog()
    const snapshot = [...catalog]

    const emptyResult = filterChampions(catalog, '')
    expect(emptyResult).toEqual(snapshot)
    expect(emptyResult).not.toBe(catalog)

    expect(filterChampions(catalog, '   ')).toEqual(snapshot)
    expect(filterChampions(catalog, " ' ’ . ")).toEqual(snapshot)
    expect(catalog).toEqual(snapshot)
  })

  it('matches case-insensitively at the start, middle, and end of a name', () => {
    const catalog = makeCatalog()

    expect(filterChampions(catalog, 'THORN').map((c) => c.id)).toEqual([
      'Thornbark',
    ])
    expect(filterChampions(catalog, 'ornba').map((c) => c.id)).toEqual([
      'Thornbark',
    ])
    expect(filterChampions(catalog, 'BARK').map((c) => c.id)).toEqual([
      'Thornbark',
    ])
  })

  it('ignores straight and curly apostrophes in champion names and queries', () => {
    const catalog = makeCatalog()

    expect(filterChampions(catalog, 'velora').map((c) => c.id)).toEqual([
      'VelOra',
    ])
    expect(filterChampions(catalog, 'vel’ora').map((c) => c.id)).toEqual([
      'VelOra',
    ])
    expect(filterChampions(catalog, 'zephra').map((c) => c.id)).toEqual([
      'ZephRa',
    ])
    expect(filterChampions(catalog, "zeph'ra").map((c) => c.id)).toEqual([
      'ZephRa',
    ])
  })

  it('ignores spaces in champion names and queries', () => {
    const catalog = makeCatalog()

    expect(filterChampions(catalog, 'korvan').map((c) => c.id)).toEqual([
      'KorvanIV',
    ])
    expect(filterChampions(catalog, 'korvaniv').map((c) => c.id)).toEqual([
      'KorvanIV',
    ])
    expect(filterChampions(catalog, 'kor van iv').map((c) => c.id)).toEqual([
      'KorvanIV',
    ])
  })

  it('ignores periods and spaces so Dr. Quill matches drquill and dr quill', () => {
    const catalog = makeCatalog()

    expect(filterChampions(catalog, 'drquill').map((c) => c.id)).toEqual([
      'DrQuill',
    ])
    expect(filterChampions(catalog, 'dr quill').map((c) => c.id)).toEqual([
      'DrQuill',
    ])
    expect(filterChampions(catalog, 'dr.quill').map((c) => c.id)).toEqual([
      'DrQuill',
    ])
    expect(filterChampions(catalog, 'quill').map((c) => c.id)).toEqual([
      'DrQuill',
    ])
  })

  it('returns an empty array when no champion matches the query', () => {
    const catalog = makeCatalog()

    expect(filterChampions(catalog, 'nonexistent')).toEqual([])
  })
})
