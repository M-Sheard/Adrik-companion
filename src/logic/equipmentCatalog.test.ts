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
import { calculatedEquipmentAc } from './calculations.ts'
import { characterEquipmentAc } from './classAutomation.ts'
import {
  addCatalogItemToInventory,
  catalogDisplayName,
  customInventoryItem,
  inventoryDisplayName,
  inventoryFromCatalog,
  searchEquipmentCatalog,
  validateEquipmentCatalog,
} from './equipmentCatalog.ts'
import { clearLibraryForTests, loadLibraryFromStorage, saveLibrary } from './storage.ts'
import { createCharacter, emptyLibrary } from './characterLibrary.ts'
import { parseCharacter, toBackup, validateBackup } from './validate.ts'

const longsword = EQUIPMENT_CATALOG.find((entry) => entry.name === 'Longsword')!

describe('equipment catalogue', () => {
  it('validates every shipped entry and records its correct source and licence', () => {
    expect(validateEquipmentCatalog()).toEqual([])
    expect(EQUIPMENT_CATALOG.length).toBeGreaterThan(150)
    expect(new Set(EQUIPMENT_CATALOG.map((entry) => entry.id)).size).toBe(EQUIPMENT_CATALOG.length)
    for (const entry of EQUIPMENT_CATALOG) {
      if (entry.source === EQUIPMENT_CATALOG_SOURCE) {
        expect(entry.license).toBe(EQUIPMENT_CATALOG_LICENSE)
      } else {
        expect(entry.source).toBe("Player's Handbook (2014)")
        expect(entry.license).toBe('Original short summary; no verbatim PHB text reproduced')
      }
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
    expect(parsed?.equipment.find((item) => item.id === 'dragonguard')?.magicalBonus).toBe(1)
  })

  it('filters by category together with search and keeps armour distinct from leather goods', () => {
    const leatherGoods = searchEquipmentCatalog('leather', RULESET_2014_5E).map((entry) => entry.name)
    expect(leatherGoods).toEqual(expect.arrayContaining(['Leather', 'Studded leather', 'Leatherworker’s tools']))
    const armourOnly = searchEquipmentCatalog('leather', RULESET_2014_5E, EQUIPMENT_CATALOG, 'armor')
    expect(armourOnly.map((entry) => entry.name).sort()).toEqual(['Leather', 'Studded leather'])
    expect(armourOnly.every((entry) => entry.category === 'armor')).toBe(true)
    expect(searchEquipmentCatalog('leather', RULESET_2014_5E, EQUIPMENT_CATALOG, 'tool').map((entry) => entry.name)).toEqual([
      'Leatherworker’s tools',
    ])
    expect(searchEquipmentCatalog('', RULESET_2014_5E, EQUIPMENT_CATALOG, 'armor').every((entry) => entry.category === 'armor')).toBe(
      true,
    )
    expect(searchEquipmentCatalog('', RULESET_2014_5E)).toEqual([])
    const leather = EQUIPMENT_CATALOG.find((entry) => entry.name === 'Leather')!
    expect(leather.name).toBe('Leather')
    expect(catalogDisplayName(leather)).toBe('Light Armour – Leather')
    expect(catalogDisplayName(EQUIPMENT_CATALOG.find((entry) => entry.name === 'Studded leather')!)).toBe(
      'Light Armour – Studded leather',
    )
    expect(catalogDisplayName(EQUIPMENT_CATALOG.find((entry) => entry.name === 'Leatherworker’s tools')!)).toBe(
      'Leatherworker’s tools',
    )
    expect(searchEquipmentCatalog('leather armour', RULESET_2014_5E, EQUIPMENT_CATALOG, 'armor').map((entry) => entry.name)).toContain(
      'Leather',
    )
  })

  it('adds armour as a normal copy by default and keeps modifiers on separate copies', () => {
    const leather = EQUIPMENT_CATALOG.find((entry) => entry.name === 'Leather')!
    const normal = addCatalogItemToInventory([], leather.id, RULESET_2014_5E, { id: 'leather-normal' })
    expect(normal.status).toBe('added')
    if (normal.status !== 'added') return
    expect(normal.equipment[0]?.magicalBonus).toBe(0)
    expect(normal.equipment[0]?.name).toBe('Leather')
    expect(inventoryDisplayName(normal.equipment[0]!)).toBe('Light Armour – Leather')
    expect(leather.name).toBe('Leather')

    const plusOne = addCatalogItemToInventory(normal.equipment, leather.id, RULESET_2014_5E, {
      id: 'leather-plus-one',
      magicalBonus: 1,
    })
    expect(plusOne.status).toBe('added')
    if (plusOne.status !== 'added') return
    expect(plusOne.equipment).toHaveLength(2)
    const edited = plusOne.equipment.map((item) => (item.id === 'leather-plus-one' ? { ...item, magicalBonus: 2 } : item))
    expect(edited.find((item) => item.id === 'leather-normal')?.magicalBonus).toBe(0)
    expect(edited.find((item) => item.id === 'leather-plus-one')?.magicalBonus).toBe(2)
    expect(EQUIPMENT_CATALOG.find((entry) => entry.id === leather.id)?.name).toBe('Leather')
    expect(customInventoryItem('Camp stool', 'custom-2').magicalBonus).toBe(0)
    expect(customInventoryItem('Camp stool', 'custom-2').inventoryOrigin).toBe('custom')
  })

  it('applies an equipped armour modifier to AC once and removes it when the item is unequipped or replaced', () => {
    const leather = inventoryFromCatalog(EQUIPMENT_CATALOG.find((entry) => entry.name === 'Leather')!, {
      id: 'leather-plus',
      magicalBonus: 1,
    })
    const worn = { ...leather, equipped: true }
    const ac = calculatedEquipmentAc([worn], 2)
    expect(ac.total).toBe(14)
    expect(ac.breakdown.filter((line) => line.includes('Enhancement')).length).toBe(1)
    expect(calculatedEquipmentAc([{ ...worn, equipped: false }], 2).total).toBe(12)
    expect(calculatedEquipmentAc([], 2).total).toBe(12)

    const chain = inventoryFromCatalog(EQUIPMENT_CATALOG.find((entry) => entry.name === 'Chain mail')!, { id: 'chain' })
    expect(calculatedEquipmentAc([{ ...chain, equipped: true }], 2).total).toBe(16)
    expect(calculatedEquipmentAc([{ ...worn, equipped: false }, { ...chain, equipped: true }], 2).total).toBe(16)

    const sheet = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    sheet.abilities.dex = 14
    sheet.equipment = [worn]
    expect(characterEquipmentAc(sheet, RULESET_2014_5E).total).toBe(14)
    sheet.equipment = [{ ...worn, equipped: false }]
    expect(characterEquipmentAc(sheet, RULESET_2014_5E).total).toBe(12)
  })

  it('keeps a modifier through save, reload, and backup restore', () => {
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
    const leather = EQUIPMENT_CATALOG.find((entry) => entry.name === 'Leather')!
    const added = addCatalogItemToInventory([], leather.id, RULESET_2014_5E, {
      id: 'leather-plus',
      magicalBonus: 1,
    })
    expect(added.status).toBe('added')
    if (added.status !== 'added') return
    const state = { ...created.library.characters[0].state, equipment: added.equipment }
    saveLibrary({
      ...created.library,
      characters: [{ ...created.library.characters[0], state }],
    })
    const loaded = loadLibraryFromStorage().library.characters[0].state.equipment
    expect(loaded[0]?.magicalBonus).toBe(1)
    expect(loaded[0]?.name).toBe('Leather')
    const restored = validateBackup(toBackup(state, '2026-12-20T00:00:00.000Z', RULESET_2014_5E))
    expect(restored.ok).toBe(true)
    if (!restored.ok) return
    expect(restored.character.equipment[0]?.magicalBonus).toBe(1)
    clearLibraryForTests()
  })
})
