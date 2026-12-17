import { afterEach, describe, expect, it } from 'vitest'
import { createBlankCharacter, createDefaultAdrik } from '../data/defaults.ts'
import { ADRIK_LOCAL_ID, RULESET_2014_5E } from '../types.ts'
import { looksLikeAdrik, parseCharacter } from './validate.ts'
import {
  createCharacter,
  deleteCharacter,
  duplicateCharacter,
  emptyAdrikLibrary,
  emptyLibrary,
  replaceActiveState,
  selectCharacter,
} from './characterLibrary.ts'
import { exportLibraryBackup, inspectBackupText, mergeLibraries, validateLibraryBackup } from './backup.ts'
import {
  LIBRARY_STORAGE_KEY,
  clearLibraryForTests,
  loadLibrary,
  saveLibrary,
} from './storage.ts'
import {
  calculatedEquipmentAc,
  calculatedSpellSaveDc,
  proficiencyBonus,
} from './calculations.ts'
import { abilityModifier } from './calculations.ts'
import { applyLevelUp, previewLevelUp } from './progression.ts'

afterEach(() => {
  clearLibraryForTests()
})

describe('empty arrays stay empty', () => {
  it('does not give a fighter Adrik’s gear or Light Domain spells on parse', () => {
    const fighter = createBlankCharacter({
      name: 'Kael',
      race: 'Human',
      className: 'Fighter',
      subclass: 'Champion',
      level: 3,
      ruleset: RULESET_2014_5E,
    })
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(fighter)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.equipment).toEqual([])
    expect(parsed?.spells).toEqual([])
    expect(parsed?.knownCantripIds).toEqual([])
    expect(parsed?.wardingFlare.max).toBe(0)
    expect(parsed?.identity.name).toBe('Kael')
    expect(parsed?.hitDice.die).toBe(10)
    expect(parsed?.classes[0]?.classId).toBe('fighter')
    expect(looksLikeAdrik(JSON.parse(JSON.stringify(fighter)) as Record<string, unknown>)).toBe(false)
  })

  it('keeps blank optional fields blank after save-shaped JSON', () => {
    const blank = createBlankCharacter({
      name: 'New',
      race: '',
      className: '',
      subclass: '',
      level: 1,
    })
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(blank)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.identity.race).toBe('')
    expect(parsed?.identity.deity).toBe('')
    expect(parsed?.identity.personality).toBe('')
    expect(parsed?.equipment).toEqual([])
    expect(parsed?.spells).toEqual([])
    expect(parsed?.identity.name).not.toBe('Adrik Frostbeard')
  })
})

describe('multi-character lifecycle', () => {
  it('keeps a cleric, rogue and wizard isolated across save, reload, switch and edit', () => {
    let library = emptyLibrary()
    const drafts = [
      { name: 'Adrik Frostbeard', race: 'Hill Dwarf', className: 'Cleric', subclass: 'Light Domain', level: 5, ruleset: RULESET_2014_5E },
      { name: 'Nix', race: 'Halfling', className: 'Rogue', subclass: 'Thief', level: 4, ruleset: RULESET_2014_5E },
      { name: 'Ilyra', race: 'High Elf', className: 'Wizard', subclass: 'Evocation', level: 2, ruleset: RULESET_2014_5E },
    ]
    for (const draft of drafts) {
      const created = createCharacter(library, draft)
      expect(created.ok).toBe(true)
      if (created.ok) library = created.library
    }
    const ids = Object.fromEntries(library.characters.map((record) => [record.state.identity.name, record.id]))
    expect(new Set(Object.values(ids)).size).toBe(3)

    const nix = library.characters.find((record) => record.id === ids.Nix)!.state
    expect(nix.equipment).toEqual([])
    expect(nix.spells).toEqual([])
    expect(nix.hitDice.die).toBe(8)
    expect(library.characters.find((record) => record.id === ids.Ilyra)?.state.hitDice.die).toBe(6)

    library = replaceActiveState(
      { ...library, activeCharacterId: ids.Nix },
      {
        ...nix,
        maxHp: 20,
        currentHp: 9,
        equipment: [
          {
            id: 'shortsword',
            name: 'Shortsword',
            description: '',
            notes: '',
            equipped: true,
            magicalBonus: 0,
            category: 'weapon',
            armorKind: null,
            armorBase: null,
            damage: '1d6',
            damageType: 'piercing',
            attackBonusNote: '',
            quantity: 1,
            charges: 0,
            maxCharges: 0,
            attunementRequired: false,
            attuned: false,
          },
        ],
      },
    )
    saveLibrary(library)

    let loaded = loadLibrary()
    expect(loaded.corrupt).toBe(false)
    expect(loaded.library.characters).toHaveLength(3)
    expect(loaded.library.characters.find((record) => record.id === ids['Adrik Frostbeard'])?.state.equipment).toEqual([])
    expect(loaded.library.characters.find((record) => record.id === ids.Nix)?.state.currentHp).toBe(9)
    expect(loaded.library.characters.find((record) => record.id === ids.Nix)?.state.equipment[0]?.id).toBe('shortsword')
    expect(loaded.library.characters.find((record) => record.id === ids.Ilyra)?.state.equipment).toEqual([])
  })

  it('duplicates with a new id and does not leak later edits', () => {
    let library = emptyAdrikLibrary()
    const duplicated = duplicateCharacter(library, ADRIK_LOCAL_ID)
    expect(duplicated.ok).toBe(true)
    if (!duplicated.ok) return
    library = duplicated.library
    const copyId = library.activeCharacterId
    expect(copyId).not.toBe(ADRIK_LOCAL_ID)
    library = replaceActiveState(library, {
      ...library.characters.find((record) => record.id === copyId)!.state,
      currentHp: 3,
      abilities: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 },
    })
    expect(library.characters.find((record) => record.id === ADRIK_LOCAL_ID)?.state.currentHp).toBe(38)
    expect(library.characters.find((record) => record.id === ADRIK_LOCAL_ID)?.state.abilities.wis).toBe(18)
    expect(library.characters.find((record) => record.id === copyId)?.state.currentHp).toBe(3)
  })

  it('deletes with isolation and leaves a valid active character', () => {
    let library = emptyAdrikLibrary()
    const created = createCharacter(library, {
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: 'Champion',
      level: 3,
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    library = created.library
    const bramId = library.activeCharacterId
    const removed = deleteCharacter(library, bramId)
    expect(removed.ok).toBe(true)
    if (!removed.ok) return
    expect(removed.library.characters).toHaveLength(1)
    expect(removed.library.activeCharacterId).toBe(ADRIK_LOCAL_ID)
    expect(selectCharacter(removed.library, bramId).ok).toBe(false)
  })
})

describe('library backup and restore', () => {
  it('exports and restores every character into an empty library', () => {
    let library = emptyAdrikLibrary()
    const created = createCharacter(library, {
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 3,
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    library = created.library
    const text = exportLibraryBackup(library, '2026-12-17T00:00:00.000Z')
    const inspected = inspectBackupText(text)
    expect(inspected.kind).toBe('library')
    if (inspected.kind !== 'library') return
    expect(inspected.summary.characterCount).toBe(2)
    expect(inspected.backup.appVersion).toBe('1.2.0')
    const restored = validateLibraryBackup(JSON.parse(text))
    expect(restored.ok).toBe(true)
    if (!restored.ok) return
    expect(restored.library.characters.map((record) => record.state.identity.name).sort()).toEqual([
      'Adrik Frostbeard',
      'Bram',
    ])
  })

  it('merges duplicate ids by assigning new ids', () => {
    const current = emptyAdrikLibrary()
    const incoming = emptyAdrikLibrary()
    incoming.characters[0]!.state.currentHp = 12
    const merged = mergeLibraries(current, incoming)
    expect(merged.characters).toHaveLength(2)
    expect(new Set(merged.characters.map((record) => record.id)).size).toBe(2)
    expect(merged.characters.some((record) => record.id === ADRIK_LOCAL_ID)).toBe(true)
    expect(merged.characters.find((record) => record.id !== ADRIK_LOCAL_ID)?.state.currentHp).toBe(12)
    expect(merged.characters.find((record) => record.id === ADRIK_LOCAL_ID)?.state.currentHp).toBe(38)
  })

  it('rejects malformed backups without changing stored data', () => {
    saveLibrary(emptyAdrikLibrary())
    const before = localStorage.getItem(LIBRARY_STORAGE_KEY)
    const inspected = inspectBackupText('{not json')
    expect(inspected.kind).toBe('invalid')
    expect(localStorage.getItem(LIBRARY_STORAGE_KEY)).toBe(before)
    const notLibrary = inspectBackupText(JSON.stringify({ format: 'other', characters: [] }))
    expect(notLibrary.kind).toBe('invalid')
  })
})

describe('rules for representative classes', () => {
  it('computes proficiency, AC and spellcasting for cleric, rogue, wizard and fighter', () => {
    const cleric = createDefaultAdrik()
    const rogue = createBlankCharacter({
      name: 'Nix',
      race: 'Halfling',
      className: 'Rogue',
      subclass: 'Thief',
      level: 4,
      ruleset: RULESET_2014_5E,
    })
    rogue.abilities.dex = 16
    rogue.equipment = [
      {
        id: 'leather',
        name: 'Leather armour',
        description: '',
        notes: '',
        equipped: true,
        magicalBonus: 0,
        category: 'armor',
        armorKind: 'light',
        armorBase: 11,
        damage: '',
        damageType: '',
        attackBonusNote: '',
        quantity: 1,
        charges: 0,
        maxCharges: 0,
        attunementRequired: false,
        attuned: false,
      },
    ]
    const wizard = createBlankCharacter({
      name: 'Ilyra',
      race: 'High Elf',
      className: 'Wizard',
      subclass: 'Evocation',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    wizard.abilities.int = 16
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: 'Champion',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    fighter.abilities.dex = 14
    fighter.equipment = [
      {
        id: 'chain',
        name: 'Chain mail',
        description: '',
        notes: '',
        equipped: true,
        magicalBonus: 0,
        category: 'armor',
        armorKind: 'heavy',
        armorBase: 16,
        damage: '',
        damageType: '',
        attackBonusNote: '',
        quantity: 1,
        charges: 0,
        maxCharges: 0,
        attunementRequired: false,
        attuned: false,
      },
      {
        id: 'shield',
        name: 'Shield',
        description: '',
        notes: '',
        equipped: true,
        magicalBonus: 0,
        category: 'shield',
        armorKind: null,
        armorBase: null,
        damage: '',
        damageType: '',
        attackBonusNote: '',
        quantity: 1,
        charges: 0,
        maxCharges: 0,
        attunementRequired: false,
        attuned: false,
      },
    ]

    expect(proficiencyBonus(5)).toBe(3)
    expect(proficiencyBonus(4)).toBe(2)
    expect(calculatedSpellSaveDc(cleric, RULESET_2014_5E)).toBe(15)
    expect(calculatedSpellSaveDc(wizard, RULESET_2014_5E)).toBe(14)
    expect(calculatedSpellSaveDc(rogue, RULESET_2014_5E)).toBe(0)
    expect(calculatedEquipmentAc(rogue.equipment, abilityModifier(16)).total).toBe(14)
    expect(calculatedEquipmentAc(fighter.equipment, abilityModifier(14)).total).toBe(18)
    expect(calculatedEquipmentAc(cleric.equipment, abilityModifier(cleric.abilities.dex)).total).toBe(16)
  })

  it('does not apply Light Domain level-up to a fighter', () => {
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: 'Champion',
      level: 3,
      ruleset: RULESET_2014_5E,
    })
    const preview = previewLevelUp(fighter, RULESET_2014_5E)
    expect(preview?.automatedClass).toBe('manual')
    const next = applyLevelUp(fighter, { hpGained: 7, asiNotes: '', notes: '', date: '2026-12-17' }, RULESET_2014_5E)
    expect(next.identity.level).toBe(4)
    expect(next.spellSlots[1].max).toBe(0)
    expect(next.channelDivinity.max).toBe(0)
  })
})
