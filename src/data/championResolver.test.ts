import { describe, expect, it } from 'vitest'
import type { Champion } from './championParser'
import { createChampionNameResolver } from './championResolver'

const makeCatalog = (): readonly Champion[] => [
  {
    id: 'DrQuill',
    name: 'Dr. Quill',
    iconUrl: 'https://example.test/img/DrQuill.png',
    tags: ['Fighter'],
  },
  {
    id: 'KorvanIV',
    name: 'Korvan IV',
    iconUrl: 'https://example.test/img/KorvanIV.png',
    tags: ['Tank'],
  },
  {
    id: 'SimianLord',
    name: 'Sunstride',
    iconUrl: 'https://example.test/img/SimianLord.png',
    tags: ['Fighter'],
  },
  {
    id: 'VelOra',
    name: "Vel'Ora",
    iconUrl: 'https://example.test/img/VelOra.png',
    tags: ['Mage'],
  },
  {
    id: 'ZephRa',
    name: 'Zeph’Ra',
    iconUrl: 'https://example.test/img/ZephRa.png',
    tags: ['Support'],
  },
]

describe('createChampionNameResolver', () => {
  it('resolves display names ignoring case, spaces, straight/curly apostrophes, and periods', () => {
    const resolve = createChampionNameResolver(makeCatalog())

    expect(resolve('Dr. Quill')).toBe('DrQuill')
    expect(resolve('Dr Quill')).toBe('DrQuill')
    expect(resolve('drquill')).toBe('DrQuill')

    expect(resolve('Korvan IV')).toBe('KorvanIV')
    expect(resolve('korvan iv')).toBe('KorvanIV')

    expect(resolve("Vel'Ora")).toBe('VelOra')
    expect(resolve('Vel’Ora')).toBe('VelOra')
    expect(resolve('Vel‘Ora')).toBe('VelOra')
    expect(resolve('velora')).toBe('VelOra')

    expect(resolve("Zeph'Ra")).toBe('ZephRa')
    expect(resolve('Zeph’Ra')).toBe('ZephRa')
  })

  it('falls back to matching the normalised Champion.id when display name differs', () => {
    const resolve = createChampionNameResolver(makeCatalog())

    expect(resolve('Sunstride')).toBe('SimianLord')
    expect(resolve('SimianLord')).toBe('SimianLord')
    expect(resolve('Simian Lord')).toBe('SimianLord')
  })

  it('prefers normalised Champion.name over normalised Champion.id when both could match', () => {
    const catalog: readonly Champion[] = [
      {
        id: 'AlphaKey',
        name: 'DisplayOther',
        iconUrl: 'https://example.test/img/AlphaKey.png',
        tags: ['Mage'],
      },
      {
        id: 'BetaKey',
        name: 'Alpha Key',
        iconUrl: 'https://example.test/img/BetaKey.png',
        tags: ['Tank'],
      },
    ]

    const resolve = createChampionNameResolver(catalog)
    expect(resolve('Alpha Key')).toBe('BetaKey')
  })

  it('returns null for unknown or empty champion names', () => {
    const resolve = createChampionNameResolver(makeCatalog())

    expect(resolve('Unknown Wanderer')).toBeNull()
    expect(resolve('')).toBeNull()
    expect(resolve("  ' . ’ ")).toBeNull()
  })
})
