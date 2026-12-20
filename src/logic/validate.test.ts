import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { createDefaultAdrik } from '../data/adrikFixture.ts'
import { RULESET_2014_5E } from '../types.ts'
import { parseCharacter, toBackup, validateBackup } from './validate.ts'

describe('backup import', () => {
  it('accepts a valid export', () => {
    const backup = toBackup(createDefaultAdrik(), new Date().toISOString())
    const result = validateBackup(backup)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.character.identity.name).toBe('Adrik Frostbeard')
      expect(result.character.ac).toBe(18)
    }
  })

  it('rejects invalid JSON shapes', () => {
    expect(validateBackup(null).ok).toBe(false)
    expect(validateBackup('adrik').ok).toBe(false)
    expect(validateBackup({ app: 'other-app', character: 3 }).ok).toBe(false)
  })

  it('rejects spells that are not a list', () => {
    const backup = toBackup(createDefaultAdrik(), new Date().toISOString())
    const broken = { ...backup, character: { ...backup.character, spells: 'fireball' } }
    const result = validateBackup(broken)
    expect(result.ok).toBe(false)
  })

  it('migrates a version 1 backup and fills new trackers', () => {
    const v1 = {
      version: 1,
      savedAt: '2026-01-01T00:00:00.000Z',
      app: 'adrik-companion',
      character: {
        identity: { name: 'Adrik Frostbeard', level: 5 },
        abilities: { str: 14, dex: 8, con: 15, int: 10, wis: 18, cha: 12 },
        maxHp: 38,
        currentHp: 22,
        ac: 18,
        spells: [{ id: 'hist-aid', name: 'Aid', level: 2, kind: 'other' }],
        spellSlots: { 1: { max: 4, used: 1 }, 2: { max: 3, used: 0 }, 3: { max: 2, used: 0 } },
      },
    }
    const result = validateBackup(v1)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.character.identity.name).toBe('Adrik Frostbeard')
      expect(result.character.currentHp).toBe(22)
      expect(result.character.maxHp).toBe(38)
      expect(result.character.ac).toBe(18)
      expect(result.character.concentration.active).toBe(false)
      expect(result.character.deathSaves.successes).toBe(0)
      expect(result.character.journal.sessions).toEqual([])
      expect(result.character.currency.gp).toBe(0)
      expect(result.character.spellSlots[4].max).toBe(0)
      expect(result.character.identity.deity).toBe('')
      expect(result.character.identity.personality).toBe('')
      expect(result.character.equipment).toEqual([])
    }
  })

  it('does not treat unnamed AC 18 / HP 38 as Adrik', () => {
    const result = validateBackup({
      version: 3,
      savedAt: '2026-01-01T00:00:00.000Z',
      app: 'adrik-companion',
      character: {
        identity: { name: '', level: 5 },
        maxHp: 38,
        currentHp: 38,
        ac: 18,
      },
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.character.identity.name).toBe('')
    expect(result.character.identity.deity).toBe('')
    expect(result.character.equipment).toEqual([])
    expect(result.character.knownCantripIds).toEqual([])
  })

  it('includes journal and inventory extras in a round-trip backup', () => {
    const adrik = createDefaultAdrik()
    adrik.journal.storySoFar = 'Phandelver is done.'
    adrik.currency.gp = 12
    const backup = toBackup(adrik, new Date().toISOString())
    const result = validateBackup(backup)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.character.journal.storySoFar).toBe('Phandelver is done.')
      expect(result.character.currency.gp).toBe(12)
    }
  })

  it('preserves unrecognised character fields on round-trip', () => {
    const fighter = createBlankCharacter({
      name: 'Kael',
      race: 'Human',
      className: 'Fighter',
      subclass: 'Champion',
      level: 3,
    })
    const raw = { ...fighter, futureField: { nested: true } }
    const errors: string[] = []
    const parsed = parseCharacter(raw, errors)
    expect(errors).toEqual([])
    expect(parsed?.unrecognized.futureField).toEqual({ nested: true })
    expect(parsed?.identity.name).toBe('Kael')
  })

  it('keeps Light Domain spells locked after import', () => {
    const backup = toBackup(createDefaultAdrik(), new Date().toISOString())
    backup.character.spells = backup.character.spells.filter((s) => s.kind !== 'domain')
    const result = validateBackup(backup)
    expect(result.ok).toBe(true)
    if (result.ok) {
      const domain = result.character.spells.filter((s) => s.kind === 'domain')
      expect(domain).toHaveLength(6)
      expect(domain.every((s) => s.locked)).toBe(true)
    }
  })

  it('round-trips structured origin selections and language grant sources', () => {
    const character = createBlankCharacter({
      name: 'Kael',
      race: 'High Elf',
      className: 'Fighter',
      subclass: '',
      level: 1,
    })
    character.originSelections = { raceId: 'high-elf', backgroundId: 'sage' }
    character.originChoiceSelections = { race: { cantrip: ['minor-illusion'] }, background: { languages: ['draconic', 'elvish'] } }
    character.baseAbilityScores = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }
    character.racialAbilityBonuses = { dex: 2, wis: 1 }
    character.racialFeatureIds = ['keen-senses', 'fey-ancestry']
    character.racialDarkvisionFeet = 60
    character.racialSpeedFeet = 30
    character.racialDamageResistance = 'lightning'
    character.racialBreathWeapon = { damageType: 'lightning', shape: 'line', lengthFeet: 30, widthFeet: 5 }
    character.racialGrantedCantripIds = ['mage-hand']
    character.languages = ['common', 'elvish', 'draconic']
    character.languageProficiencySources = { draconic: ['background:sage'] }
    const result = validateBackup(toBackup(character, new Date().toISOString()))

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.character.originSelections).toEqual({ raceId: 'high-elf', backgroundId: 'sage' })
      expect(result.character.originChoiceSelections).toEqual({ race: { cantrip: ['minor-illusion'] }, background: { languages: ['draconic', 'elvish'] } })
      expect(result.character.baseAbilityScores).toEqual({ str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 })
      expect(result.character.racialAbilityBonuses).toEqual({ dex: 2, wis: 1 })
      expect(result.character.racialFeatureIds).toEqual(['keen-senses', 'fey-ancestry'])
      expect(result.character.racialDarkvisionFeet).toBe(60)
      expect(result.character.racialSpeedFeet).toBe(30)
      expect(result.character.racialDamageResistance).toBe('lightning')
      expect(result.character.racialBreathWeapon).toEqual({ damageType: 'lightning', shape: 'line', lengthFeet: 30, widthFeet: 5 })
      expect(result.character.racialGrantedCantripIds).toEqual(['mage-hand'])
      expect(result.character.languages).toEqual(['common', 'elvish', 'draconic'])
      expect(result.character.languageProficiencySources).toEqual({ draconic: ['background:sage'] })
    }
  })

  it('does not invent origin selections or languages for legacy records', () => {
    const result = validateBackup({
      version: 1,
      savedAt: '2026-01-01T00:00:00.000Z',
      app: 'adrik-companion',
      character: { identity: { name: 'Legacy', level: 1 }, maxHp: 8, currentHp: 8, ac: 10 },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.character.originSelections).toBeUndefined()
      expect(result.character.languages).toBeUndefined()
    }
  })


  it('round-trips structured feat selections and ASI history', () => {
    const base = createBlankCharacter({
      name: 'Feat Test',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 4,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    const character = {
      ...base,
      feats: [{ featId: 'athlete', name: 'Athlete', level: 4, abilityIncrease: 'dex' as const }],
      backgroundFeatureNotes: 'My hermit discovered a hidden shrine.',
      racialSpellGrants: [{ spellId: 'hellish-rebuke', spellLevel: 2, minimumLevel: 3, usesPerLongRest: 1 }],
      racialSpellUses: { 'hellish-rebuke': 1 },
      racialSpellcastingAbility: 'cha' as const,
      racialFeatureUses: { 'breath-weapon': true },
      startingImprovementSelections: { '4': { kind: 'increase' as const, increases: { str: 2 } } },
      progression: {
        ...base.progression,
        history: [{
          level: 4,
          date: '2026-12-20',
          hpGained: 6,
          notes: '',
          asi: 'Athlete',
          features: 'asi',
          improvement: { kind: 'feat' as const, featId: 'athlete', abilityIncrease: 'dex' as const },
        }],
      },
    }
    const result = validateBackup(toBackup(character, '2026-12-20T00:00:00.000Z'))
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.character.feats).toEqual(character.feats)
      expect(result.character.backgroundFeatureNotes).toBe(character.backgroundFeatureNotes)
      expect(result.character.racialSpellGrants).toEqual(character.racialSpellGrants)
      expect(result.character.racialSpellUses).toEqual(character.racialSpellUses)
      expect(result.character.racialSpellcastingAbility).toBe('cha')
      expect(result.character.racialFeatureUses).toEqual(character.racialFeatureUses)
      expect(result.character.startingImprovementSelections).toEqual(character.startingImprovementSelections)
      expect(result.character.progression.history[0]?.improvement).toEqual(character.progression.history[0]?.improvement)
    }
  })

})
