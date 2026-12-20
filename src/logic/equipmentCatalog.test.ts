import { describe, expect, it } from 'vitest'
import { createDefaultAdrik } from '../data/adrikFixture.ts'
import {
  EQUIPMENT_CATALOG,
  EQUIPMENT_CATALOG_ATTRIBUTION,
  EQUIPMENT_CATALOG_LICENSE,
  EQUIPMENT_CATALOG_SOURCE,
  type EquipmentCatalogEntry,
} from '../data/equipmentCatalog.ts'
import { createBlankCharacter } from '../data/defaults.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import {
  addCatalogItemToInventory,
  customInventoryItem,
  inventoryFromCatalog,
  searchEquipmentCatalog,
  validateEquipmentCatalog,
} from './equipmentCatalog.ts'
import { clearLibraryForTests, loadLibraryFromStorage, saveLibrary } from './storage.ts'
import { createCharacter, emptyLibrary } from './characterLibrary.ts'
import { parseCharacter, toBackup, validateBackup } from './validate.ts'

const longsword = EQUIPMENT_CATALOG.find((entry) => entry.name === 'Longsword')!

describe('equipment catalogue', () => {
  it('validates every shipped entry and records SRD 5.1 under CC BY 4.0', () => {
    expect(validateEquipmentCatalog()).toEqual([])
    expect(EQUIPMENT_CATALOG.length).toBeGreaterThan(150)
    expect(new Set(EQUIPMENT_CATALOG.map((entry) => entry.id)).size).toBe(EQUIPMENT_CATALOG.length)
    for (const entry of EQUIPMENT_CATALOG) {
      expect(entry.source).toBe(EQUIPMENT_CATALOG_SOURCE)
      expect(entry.license).toBe(EQUIPMENT_CATALOG_LICENSE)
      expect(entry.ruleset).toBe(RULESET_2014_5E)
    }
    expect(EQUIPMENT_CATALOG_ATTRIBUTION).toContain('Creative Commons Attribution 4.0')
    expect(EQUIPMENT_CATALOG.some((entry) => entry.ruleset === RULESET_2024_5E)).toBe(false)
  })

  it('rejects an entry that is missing required catalogue fields', () => {
    const broken = { ...longsword, id: '', name: '', source: '', license: '' }
    expect(validateEquipmentCatalog([broken]).length).toBeGreaterThan(0)
  })

  it('finds exact, partial, case-insensitive, and spaced names', () => {
    expect(searchEquipmentCatalog('Longsword', RULESET_2014_5E).map((entry) => entry.name)).toContain('Longsword')
    expect(searchEquipmentCatalog('long', RULESET_2014_5E).map((entry) => entry.name)).toEqual(
      expect.arrayContaining(['Longsword', 'Longbow', 'Longship']),
    )
    expect(searchEquipmentCatalog('CHAIN MAIL', RULESET_2014_5E).map((entry) => entry.name)).toContain('Chain mail')
    expect(searchEquipmentCatalog('chainmail', RULESET_2014_5E).map((entry) => entry.name)).toContain('Chain mail')
    expect(searchEquipmentCatalog('chain  mail', RULESET_2014_5E).map((entry) => entry.name)).toContain('Chain mail')
    expect(searchEquipmentCatalog('alchemists fire', RULESET_2014_5E).map((entry) => entry.name)).toContain(
      'Alchemist’s fire (flask)',
    )
    expect(searchEquipmentCatalog('', RULESET_2014_5E)).toEqual([])
    expect(searchEquipmentCatalog('no-such-item', RULESET_2014_5E)).toEqual([])
  })

  it('offers only the active ruleset and does not mix 2024 entries', () => {
    const future: EquipmentCatalogEntry = {
      ...longsword,
      id: 'future-longsword',
      name: 'Future longsword',
      ruleset: RULESET_2024_5E,
    }
    const mixed = [...EQUIPMENT_CATALOG, future]
    expect(searchEquipmentCatalog('longsword', RULESET_2014_5E, mixed).every((entry) => entry.ruleset === RULESET_2014_5E)).toBe(
      true,
    )
    expect(searchEquipmentCatalog('longsword', RULESET_2024_5E, mixed).map((entry) => entry.name)).toEqual(['Future longsword'])
    expect(searchEquipmentCatalog('longsword', RULESET_2024_5E)).toEqual([])
  })

  it('adds a catalogue copy, keeps quantity, and leaves the catalogue unchanged when the copy is edited', () => {
    const added = addCatalogItemToInventory([], longsword.id, RULESET_2014_5E, { id: 'inv-1', quantity: 2 })
    expect(added.status).toBe('added')
    if (added.status !== 'added') return
    const row = added.equipment[0]
    expect(row.catalogId).toBe(longsword.id)
    expect(row.quantity).toBe(2)
    expect(row.damage).toBe('1d8')
    expect(row.weaponProficiencyId).toBe('longswords')
    expect(row.inventoryOrigin).toBe('catalog')
    const edited = { ...row, name: 'Renamed blade', quantity: 4 }
    expect(longsword.name).toBe('Longsword')
    expect(edited.name).toBe('Renamed blade')
    expect(EQUIPMENT_CATALOG.find((entry) => entry.id === longsword.id)?.name).toBe('Longsword')
  })

  it('asks before a second catalogue add and can increase quantity or add a separate copy', () => {
    const first = addCatalogItemToInventory([], longsword.id, RULESET_2014_5E, { id: 'inv-1' })
    expect(first.status).toBe('added')
    if (first.status !== 'added') return
    const again = addCatalogItemToInventory(first.equipment, longsword.id, RULESET_2014_5E, { id: 'inv-2' })
    expect(again.status).toBe('needs-choice')
    const increased = addCatalogItemToInventory(first.equipment, longsword.id, RULESET_2014_5E, {
      id: 'inv-2',
      quantity: 3,
      duplicate: 'increase',
    })
    expect(increased.status).toBe('added')
    if (increased.status !== 'added') return
    expect(increased.equipment).toHaveLength(1)
    expect(increased.equipment[0].quantity).toBe(4)
    const separate = addCatalogItemToInventory(first.equipment, longsword.id, RULESET_2014_5E, {
      id: 'inv-2',
      duplicate: 'separate',
    })
    expect(separate.status).toBe('added')
    if (separate.status !== 'added') return
    expect(separate.equipment).toHaveLength(2)
  })

  it('keeps custom items distinct and does not create catalogue records', () => {
    const before = EQUIPMENT_CATALOG.length
    const custom = customInventoryItem('Moon spoon', 'custom-1')
    expect(custom.inventoryOrigin).toBe('custom')
    expect(custom.catalogId).toBeUndefined()
    expect(searchEquipmentCatalog('Moon spoon', RULESET_2014_5E)).toEqual([])
    expect(EQUIPMENT_CATALOG.length).toBe(before)
  })

  it('copies armour properties needed by the existing armour class calculation', () => {
    const chain = EQUIPMENT_CATALOG.find((entry) => entry.name === 'Chain mail')!
    const row = inventoryFromCatalog(chain, { id: 'armor-1' })
    expect(row.category).toBe('armor')
    expect(row.armorKind).toBe('heavy')
    expect(row.armorBase).toBe(16)
  })

  it('survives save, reload, export, and import', () => {
    clearLibraryForTests()
    const created = createCharacter(emptyLibrary(), {
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const added = addCatalogItemToInventory([], longsword.id, RULESET_2014_5E, { id: 'inv-longsword', quantity: 2 })
    expect(added.status).toBe('added')
    if (added.status !== 'added') return
    const custom = customInventoryItem('Camp stool', 'custom-stool')
    const state = { ...created.library.characters[0].state, equipment: [...added.equipment, custom] }
    const library = {
      ...created.library,
      characters: [{ ...created.library.characters[0], state }],
    }
    saveLibrary(library)
    const loaded = loadLibraryFromStorage()
    const saved = loaded.library.characters[0].state.equipment
    expect(saved.find((item) => item.id === 'inv-longsword')?.catalogId).toBe(longsword.id)
    expect(saved.find((item) => item.id === 'inv-longsword')?.quantity).toBe(2)
    expect(saved.find((item) => item.id === 'custom-stool')?.inventoryOrigin).toBe('custom')

    const backup = toBackup(state, '2026-12-20T00:00:00.000Z', RULESET_2014_5E)
    const restored = validateBackup(backup)
    expect(restored.ok).toBe(true)
    if (!restored.ok) return
    expect(restored.character.equipment.find((item) => item.id === 'inv-longsword')?.costLabel).toBe('15 gp')
    clearLibraryForTests()
  })

  it('keeps an existing inventory that has no catalogue fields', () => {
    const adrik = createDefaultAdrik()
    const parsed = parseCharacter(adrik, [])
    expect(parsed?.equipment.map((item) => item.id)).toEqual(adrik.equipment.map((item) => item.id))
    expect(parsed?.equipment.find((item) => item.id === 'lightbringer')?.catalogId).toBeUndefined()
    expect(parsed?.equipment.find((item) => item.id === 'lightbringer')?.name).toBe('Lightbringer')
    const blank = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
    })
    expect(blank.equipment).toEqual([])
  })
})
