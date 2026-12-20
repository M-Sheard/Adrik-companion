import { describe, expect, it } from 'vitest'
import { classCatalog, classDefinition, classIdFromName } from '../data/classCatalog.ts'
import { createBlankCharacter } from '../data/defaults.ts'
import { createDefaultAdrik, emptyAdrikLibrary } from '../data/adrikFixture.ts'
import {
  ADRIK_LOCAL_ID,
  RULESET_2014_5E,
  RULESET_2024_5E,
  type LocalCharacterLibrary,
} from '../types.ts'
import { exportLibraryBackup, inspectBackupText, mergeLibraries } from './backup.ts'
import { calculatedSpellSaveDc, preparedSpellLimit } from './calculations.ts'
import {
  createCharacter,
  duplicateCharacter,
  emptyLibrary,
  parseLibrary,
  wrapCharacter,
} from './characterLibrary.ts'
import { isCleric, isLightDomain } from './identity.ts'
import { previewLevelUp } from './progression.ts'
import {
  DEFAULT_NEW_CHARACTER_RULESET,
  parseRulesetField,
  rulesetLimitationNote,
} from './ruleset.ts'
import { toBackup, validateBackup } from './validate.ts'

describe('ruleset parsing', () => {
  it('defaults missing values to 2014 as legacy data', () => {
    expect(parseRulesetField(undefined)).toEqual({
      ok: true,
      ruleset: RULESET_2014_5E,
      source: 'legacy-default',
    })
    expect(parseRulesetField(null)).toEqual({
      ok: true,
      ruleset: RULESET_2014_5E,
      source: 'legacy-default',
    })
    expect(parseRulesetField('')).toEqual({
      ok: true,
      ruleset: RULESET_2014_5E,
      source: 'legacy-default',
    })
  })

  it('accepts explicit 2014 and 2024 values', () => {
    expect(parseRulesetField(RULESET_2014_5E)).toEqual({
      ok: true,
      ruleset: RULESET_2014_5E,
      source: 'explicit',
    })
    expect(parseRulesetField(RULESET_2024_5E)).toEqual({
      ok: true,
      ruleset: RULESET_2024_5E,
      source: 'explicit',
    })
  })

  it('rejects unknown rulesets instead of converting them to 2014', () => {
    const result = parseRulesetField('dnd-5e-2034')
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toMatch(/Unsupported ruleset "dnd-5e-2034"/)
      expect(result.error).not.toMatch(/converted to 2014/)
    }
    expect(parseRulesetField(12).ok).toBe(false)
  })
})

describe('character creation ruleset', () => {
  it('defaults a new character to 2014', () => {
    expect(DEFAULT_NEW_CHARACTER_RULESET).toBe(RULESET_2014_5E)
    const created = createCharacter(emptyLibrary(), {
      name: 'Nyx',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 1,
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(created.library.characters[0]?.ruleset).toBe(RULESET_2014_5E)
    expect(created.library.characters[0]?.state.classes[0]?.classId).toBe('cleric')
  })

  it('can create an explicit 2024 character', () => {
    const created = createCharacter(emptyLibrary(), {
      name: 'Nyx',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 1,
      ruleset: RULESET_2024_5E,
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(created.library.characters[0]?.ruleset).toBe(RULESET_2024_5E)
  })

  it('keeps a default 2014 character on 2014 through duplication, export, restore, and merge', () => {
    const adrik = wrapCharacter(createDefaultAdrik(), { id: ADRIK_LOCAL_ID, ruleset: RULESET_2014_5E })
    let library: LocalCharacterLibrary = {
      format: 'adrik-companion-library',
      formatVersion: 1,
      activeCharacterId: ADRIK_LOCAL_ID,
      characters: [adrik],
    }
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
    const bram = library.characters.find((row) => row.state.identity.name === 'Bram')!
    expect(bram.ruleset).toBe(RULESET_2014_5E)
    const copy = duplicateCharacter(library, bram.id)
    expect(copy.ok).toBe(true)
    if (!copy.ok) return
    expect(copy.library.characters.find((row) => row.state.identity.name === 'Bram (copy)')?.ruleset).toBe(
      RULESET_2014_5E,
    )
    const backup = toBackup(bram.state, '2026-12-20T00:00:00.000Z', bram.ruleset)
    const imported = validateBackup(backup)
    expect(imported.ok).toBe(true)
    if (!imported.ok) return
    expect(imported.ruleset).toBe(RULESET_2014_5E)
    const text = exportLibraryBackup(copy.library, '2026-12-20T00:00:00.000Z')
    const inspected = inspectBackupText(text)
    expect(inspected.kind).toBe('library')
    if (inspected.kind !== 'library') return
    const restored = parseLibrary(inspected.backup, [])
    expect(restored?.characters.find((row) => row.state.identity.name === 'Bram')?.ruleset).toBe(RULESET_2014_5E)
    expect(restored?.characters.find((row) => row.id === ADRIK_LOCAL_ID)?.ruleset).toBe(RULESET_2014_5E)
    const merged = mergeLibraries(emptyAdrikLibrary(), restored!)
    expect(merged.characters.find((row) => row.state.identity.name === 'Bram')?.ruleset).toBe(RULESET_2014_5E)
    expect(merged.characters.find((row) => row.id === ADRIK_LOCAL_ID)?.ruleset).toBe(RULESET_2014_5E)
  })

  it('can create an explicit 2014 character', () => {
    const created = createCharacter(emptyLibrary(), {
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: 'Champion',
      level: 3,
      ruleset: RULESET_2014_5E,
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(created.library.characters[0]?.ruleset).toBe(RULESET_2014_5E)
    expect(created.library.characters[0]?.state.hitDice.die).toBe(10)
    expect(created.library.characters[0]?.state.classes[0]?.classId).toBe('fighter')
  })

  it('preserves ruleset when duplicating', () => {
    const adrik = wrapCharacter(createDefaultAdrik(), { id: ADRIK_LOCAL_ID, ruleset: RULESET_2014_5E })
    let library: LocalCharacterLibrary = {
      format: 'adrik-companion-library',
      formatVersion: 1,
      activeCharacterId: ADRIK_LOCAL_ID,
      characters: [adrik],
    }
    const twentyFour = createCharacter(library, {
      name: 'Ilyra',
      race: 'Elf',
      className: 'Wizard',
      subclass: '',
      level: 2,
      ruleset: RULESET_2024_5E,
    })
    expect(twentyFour.ok).toBe(true)
    if (!twentyFour.ok) return
    library = twentyFour.library
    const ilyraId = library.characters.find((row) => row.state.identity.name === 'Ilyra')!.id
    const copy = duplicateCharacter(library, ilyraId)
    expect(copy.ok).toBe(true)
    if (!copy.ok) return
    const duplicated = copy.library.characters.find((row) => row.state.identity.name === 'Ilyra (copy)')
    expect(duplicated?.ruleset).toBe(RULESET_2024_5E)
    expect(copy.library.characters.find((row) => row.id === ADRIK_LOCAL_ID)?.ruleset).toBe(RULESET_2014_5E)
  })
})

describe('ruleset separation', () => {
  it('gives a 2014 cleric 2014 definitions and calculations', () => {
    const adrik = createDefaultAdrik()
    const record = wrapCharacter(adrik, { id: ADRIK_LOCAL_ID, ruleset: RULESET_2014_5E })
    expect(record.ruleset).toBe(RULESET_2014_5E)
    expect(isCleric(adrik, RULESET_2014_5E)).toBe(true)
    expect(isLightDomain(adrik, RULESET_2014_5E)).toBe(true)
    expect(classDefinition('cleric', RULESET_2014_5E)?.spellcasting?.ability).toBe('wis')
    expect(calculatedSpellSaveDc(adrik, RULESET_2014_5E)).toBe(15)
    expect(preparedSpellLimit(adrik, RULESET_2014_5E)).toBe(9)
    expect(previewLevelUp(adrik, RULESET_2014_5E)?.automatedClass).toBe('cleric')
  })

  it('does not apply 2014 class definitions to a 2024 character with the same class name', () => {
    const sheet = createBlankCharacter({
      name: 'Cleric 2024',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 5,
      ruleset: RULESET_2024_5E,
    })
    expect(classCatalog(RULESET_2024_5E)).toEqual([])
    expect(classDefinition('cleric', RULESET_2024_5E)).toBeNull()
    expect(classIdFromName('Cleric', RULESET_2024_5E)).toBeNull()
    expect(sheet.classes).toEqual([])
    expect(isCleric(sheet, RULESET_2024_5E)).toBe(false)
    expect(isLightDomain(sheet, RULESET_2024_5E)).toBe(false)
    expect(calculatedSpellSaveDc(sheet, RULESET_2024_5E)).toBe(0)
    expect(preparedSpellLimit(sheet, RULESET_2024_5E)).toBe(0)
    expect(previewLevelUp(sheet, RULESET_2024_5E)?.automatedClass).toBe('manual')
    expect(rulesetLimitationNote(RULESET_2024_5E)).toMatch(/will not use 2014/)
  })

  it('keeps one character’s ruleset from affecting another in the same library', () => {
    let library = emptyAdrikLibrary()
    const created = createCharacter(library, {
      name: 'Nyx',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 5,
      ruleset: RULESET_2024_5E,
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    library = created.library
    const adrik = library.characters.find((row) => row.id === ADRIK_LOCAL_ID)!
    const nyx = library.characters.find((row) => row.state.identity.name === 'Nyx')!
    expect(adrik.ruleset).toBe(RULESET_2014_5E)
    expect(nyx.ruleset).toBe(RULESET_2024_5E)
    expect(isLightDomain(adrik.state, adrik.ruleset)).toBe(true)
    expect(isLightDomain(nyx.state, nyx.ruleset)).toBe(false)
    expect(calculatedSpellSaveDc(adrik.state, adrik.ruleset)).toBe(15)
    expect(calculatedSpellSaveDc(nyx.state, nyx.ruleset)).toBe(0)
  })
})

describe('backup and library integrity for ruleset', () => {
  it('preserves ruleset on single-character export and import', () => {
    const state = createBlankCharacter({
      name: 'Ilyra',
      race: 'Elf',
      className: 'Wizard',
      subclass: '',
      level: 2,
      ruleset: RULESET_2024_5E,
    })
    const backup = toBackup(state, '2026-12-17T00:00:00.000Z', RULESET_2024_5E)
    expect(backup.ruleset).toBe(RULESET_2024_5E)
    const result = validateBackup(backup)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.ruleset).toBe(RULESET_2024_5E)
    const inspected = inspectBackupText(JSON.stringify(backup))
    expect(inspected.kind).toBe('character')
    if (inspected.kind === 'character') expect(inspected.ruleset).toBe(RULESET_2024_5E)
  })

  it('treats a legacy single-character backup with no ruleset as 2014', () => {
    const backup = {
      version: 3,
      savedAt: '2026-12-16T00:00:00.000Z',
      app: 'adrik-companion',
      character: createDefaultAdrik(),
    }
    const result = validateBackup(backup)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.ruleset).toBe(RULESET_2014_5E)
  })

  it('rejects an unknown ruleset on a single-character backup', () => {
    const backup = toBackup(createDefaultAdrik(), 't', RULESET_2014_5E)
    const result = validateBackup({ ...backup, ruleset: 'homebrew-7e' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors[0]).toMatch(/Unsupported ruleset "homebrew-7e"/)
  })

  it('preserves each character’s ruleset on full-library backup, restore, and merge', () => {
    let library = emptyAdrikLibrary()
    const created = createCharacter(library, {
      name: 'Nyx',
      race: 'Human',
      className: 'Rogue',
      subclass: '',
      level: 2,
      ruleset: RULESET_2024_5E,
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    library = created.library
    const text = exportLibraryBackup(library, '2026-12-17T00:00:00.000Z')
    const inspected = inspectBackupText(text)
    expect(inspected.kind).toBe('library')
    if (inspected.kind !== 'library') return
    const restored = parseLibrary(inspected.backup, [])
    expect(restored?.characters.find((row) => row.id === ADRIK_LOCAL_ID)?.ruleset).toBe(RULESET_2014_5E)
    expect(restored?.characters.find((row) => row.state.identity.name === 'Nyx')?.ruleset).toBe(RULESET_2024_5E)

    const merged = mergeLibraries(emptyAdrikLibrary(), restored!)
    expect(merged.characters.find((row) => row.id === ADRIK_LOCAL_ID)?.ruleset).toBe(RULESET_2014_5E)
    expect(merged.characters.find((row) => row.state.identity.name === 'Nyx')?.ruleset).toBe(RULESET_2024_5E)
  })

  it('fails a library that contains an unknown ruleset and explains the issue', () => {
    const errors: string[] = []
    const parsed = parseLibrary(
      {
        format: 'adrik-companion-library',
        formatVersion: 1,
        activeCharacterId: 'x',
        characters: [
          {
            id: 'x',
            ownerUserId: null,
            campaignId: null,
            ruleset: 'pathfinder-2e',
            schemaVersion: 3,
            createdAt: 't',
            updatedAt: 't',
            archived: false,
            state: createBlankCharacter({
              name: 'Other',
              race: '',
              className: '',
              subclass: '',
              level: 1,
            }),
          },
        ],
      },
      errors,
    )
    expect(parsed).toBeNull()
    expect(errors.some((item) => item.includes('pathfinder-2e'))).toBe(true)
  })

  it('keeps Adrik on 2014 through wrap, duplicate, and export', () => {
    const library = emptyAdrikLibrary()
    const adrik = library.characters[0]!
    expect(adrik.id).toBe(ADRIK_LOCAL_ID)
    expect(adrik.ruleset).toBe(RULESET_2014_5E)
    expect(adrik.state.identity.name).toBe('Adrik Frostbeard')
    expect(adrik.state.ac).toBe(18)
    expect(adrik.state.maxHp).toBe(38)
    expect(adrik.state.spells.some((spell) => spell.kind === 'domain')).toBe(true)
    const copy = duplicateCharacter(library, ADRIK_LOCAL_ID)
    expect(copy.ok).toBe(true)
    if (!copy.ok) return
    expect(copy.library.characters.find((row) => row.id === ADRIK_LOCAL_ID)?.ruleset).toBe(RULESET_2014_5E)
    expect(copy.library.characters.find((row) => row.state.identity.name === 'Adrik Frostbeard (copy)')?.ruleset).toBe(
      RULESET_2014_5E,
    )
    const backup = toBackup(adrik.state, 't', adrik.ruleset)
    expect(backup.ruleset).toBe(RULESET_2014_5E)
    expect(isLightDomain(adrik.state, RULESET_2024_5E)).toBe(false)
  })
})
