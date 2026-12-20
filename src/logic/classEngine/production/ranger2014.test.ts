import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../../../data/defaults.ts'
import { createDefaultAdrik } from '../../../data/adrikFixture.ts'
import { classCatalog, classDefinition, subclassDefinition } from '../../../data/classCatalog.ts'
import { isSpellOnList } from '../../../data/spellLibrary.ts'
import { DATA_VERSION, RULESET_2014_5E, RULESET_2024_5E } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import { parseCharacter, toBackup, validateBackup } from '../../validate.ts'
import {
  applyCharacterProgression,
  applyKnownSpell,
  previewCharacterProgression,
  resolveClassAutomation,
} from '../../classAutomation.ts'
import {
  applyEngineProgression,
  asSubject,
  engineReadiness,
  HUNTER_2014,
  learnKnownSpell,
  listClassResources,
  RANGER_2014,
  rangerFavoredEnemyPickAt,
  rangerNaturalExplorerPickAt,
  rangerSpellsKnownAt,
  requiredPendingChoices,
  resolveFeatures,
  selectChoice,
  selectSubclass,
  sheetForFixture,
  spellcastingView,
} from '../index.ts'
import { engineDefinitionFor, productionClassDefinitions } from './index.ts'

function hunter(level: number, extra?: Partial<CharacterState>): CharacterState {
  const sheet = sheetForFixture(RANGER_2014, {
    level,
    subclassId: level >= 3 ? 'ranger-hunter' : null,
    choices: {
      'ranger-class-skills': ['stealth', 'perception', 'survival'],
      'ranger-favored-enemy': ['beasts', ...(level >= 6 ? ['undead'] : []), ...(level >= 14 ? ['fiends'] : [])],
      'ranger-favored-enemy-languages': [
        'common',
        ...(level >= 6 ? ['orc'] : []),
        ...(level >= 14 ? ['infernal'] : []),
      ],
      'ranger-natural-explorer': ['forest', ...(level >= 6 ? ['coast'] : []), ...(level >= 10 ? ['mountain'] : [])],
      ...(level >= 2 ? { 'ranger-fighting-style': ['archery'] } : {}),
      ...(level >= 3 ? { 'ranger-hunter-prey': ['colossus-slayer'] } : {}),
      ...(level >= 7 ? { 'ranger-hunter-defensive-tactics': ['escape-the-horde'] } : {}),
      ...(level >= 11 ? { 'ranger-hunter-multiattack': ['volley'] } : {}),
      ...(level >= 15 ? { 'ranger-hunter-superior-defense': ['evasion'] } : {}),
    },
    abilities: { str: 14, dex: 16, con: 14, wis: 14 },
    name: 'Synthetic Hunter',
  })
  return extra ? { ...sheet, ...extra } : sheet
}

function viewOf(state: CharacterState) {
  const result = spellcastingView(asSubject(state, RANGER_2014), RANGER_2014)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  if (!result.ok || result.value.kind !== 'caster') throw new Error('expected caster view')
  return result.value
}

function featuresOf(state: CharacterState) {
  const result = resolveFeatures(asSubject(state, RANGER_2014), RANGER_2014)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function mustSelect(state: CharacterState, featureId: string, optionIds: string[]) {
  const result = selectChoice(asSubject(state, RANGER_2014), RANGER_2014, featureId, optionIds)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  return result.ok ? result.state : state
}

describe('production 2014 Ranger registry', () => {
  it('is engine-ready and registered only for 2014', () => {
    const ready = engineReadiness(RANGER_2014)
    expect(ready.ok, ready.ok ? '' : ready.errors.join('; ')).toBe(true)
    expect(RANGER_2014.origin).toBe('production')
    expect(RANGER_2014.hitDie).toBe(10)
    expect(RANGER_2014.savingThrows).toEqual(['str', 'dex'])
    expect(RANGER_2014.subclassLevel).toBe(3)
    expect(RANGER_2014.progression).toHaveLength(20)
    expect(engineDefinitionFor('ranger', RULESET_2014_5E)).toBe(RANGER_2014)
    expect(engineDefinitionFor('ranger', RULESET_2024_5E)).toBeNull()
    expect(productionClassDefinitions().includes(RANGER_2014)).toBe(true)
    expect(classDefinition('ranger', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('ranger', 'ranger-hunter', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('ranger', 'ranger-beast-master', RULESET_2014_5E)?.implemented).toBe(true)
    expect(HUNTER_2014.implemented).toBe(true)
    expect(classCatalog(RULESET_2024_5E)).toEqual([])
  })
})

describe('2014 Ranger progression 1–20', () => {
  it('unlocks class features at the PHB levels', () => {
    const at = (level: number) => featuresOf(hunter(level)).map((row) => row.id)
    expect(at(1)).toEqual(
      expect.arrayContaining(['ranger-proficiencies', 'ranger-favored-enemy', 'ranger-natural-explorer']),
    )
    expect(at(1)).not.toContain('ranger-spellcasting')
    expect(at(2)).toEqual(expect.arrayContaining(['ranger-fighting-style', 'ranger-spellcasting']))
    expect(at(3)).toEqual(expect.arrayContaining(['ranger-primeval-awareness', 'ranger-archetype', 'ranger-hunter-prey']))
    expect(at(5)).toContain('ranger-extra-attack')
    expect(at(8)).toContain('ranger-lands-stride')
    expect(at(10)).toContain('ranger-hide-in-plain-sight')
    expect(at(14)).toContain('ranger-vanish')
    expect(at(18)).toContain('ranger-feral-senses')
    expect(at(20)).toContain('ranger-foe-slayer')
  })

  it('uses half-caster known spells from level 2 and Wisdom', () => {
    expect(viewOf(hunter(1)).ordinaryKnownLimit).toBe(0)
    expect(viewOf(hunter(1)).slotMaxes?.[0]).toBe(0)
    expect(viewOf(hunter(2)).ordinaryKnownLimit).toBe(2)
    expect(viewOf(hunter(2)).ability).toBe('wis')
    expect(viewOf(hunter(2)).collection.kind).toBe('known')
    expect(viewOf(hunter(2)).preparedLimit).toBeNull()
    expect(viewOf(hunter(2)).cantrips).toBe('none')
    expect(viewOf(hunter(5)).ordinaryKnownLimit).toBe(rangerSpellsKnownAt(5))
    expect(viewOf(hunter(20)).ordinaryKnownLimit).toBe(11)
    expect(viewOf(hunter(2)).replaceKnownSpellOnLevelUp).toBe(true)
    expect(viewOf(hunter(2)).listId).toBe('ranger')
  })

  it('grows Favored Enemy and Natural Explorer picks at the PHB levels', () => {
    expect(rangerFavoredEnemyPickAt(1)).toBe(1)
    expect(rangerFavoredEnemyPickAt(6)).toBe(2)
    expect(rangerFavoredEnemyPickAt(14)).toBe(3)
    expect(rangerNaturalExplorerPickAt(1)).toBe(1)
    expect(rangerNaturalExplorerPickAt(6)).toBe(2)
    expect(rangerNaturalExplorerPickAt(10)).toBe(3)
  })
})

describe('Hunter choices', () => {
  it('requires Favored Enemy and Natural Explorer at 1, not Fighting Style', () => {
    const sheet = sheetForFixture(RANGER_2014, { level: 1, subclassId: null })
    const pending = requiredPendingChoices(asSubject(sheet, RANGER_2014), RANGER_2014)
    expect(pending.ok).toBe(true)
    if (!pending.ok) return
    expect(pending.value.some((row) => row.featureId === 'ranger-favored-enemy')).toBe(true)
    expect(pending.value.some((row) => row.featureId === 'ranger-natural-explorer')).toBe(true)
    expect(pending.value.some((row) => row.featureId === 'ranger-fighting-style')).toBe(false)
  })

  it('unlocks Fighting Style at 2 and Hunter’s Prey at 3', () => {
    let sheet = hunter(1)
    const toTwo = applyEngineProgression(asSubject(sheet, RANGER_2014), RANGER_2014, {
      hpGained: 7,
      asiNotes: '',
      notes: '',
      date: '2026-12-17',
    })
    expect(toTwo.ok, toTwo.ok ? '' : toTwo.errors.join('; ')).toBe(true)
    if (!toTwo.ok) return
    const pending2 = requiredPendingChoices(asSubject(toTwo.state, RANGER_2014), RANGER_2014)
    expect(pending2.ok && pending2.value.some((row) => row.featureId === 'ranger-fighting-style')).toBe(true)
    sheet = mustSelect(toTwo.state, 'ranger-fighting-style', ['archery'])
    const toThree = applyEngineProgression(asSubject(sheet, RANGER_2014), RANGER_2014, {
      hpGained: 7,
      asiNotes: '',
      notes: '',
      date: '2026-12-17',
    })
    expect(toThree.ok).toBe(true)
    if (!toThree.ok) return
    const sub = selectSubclass(asSubject(toThree.state, RANGER_2014), RANGER_2014, 'ranger-hunter')
    expect(sub.ok).toBe(true)
    if (!sub.ok) return
    const pending3 = requiredPendingChoices(asSubject(sub.state, RANGER_2014), RANGER_2014)
    expect(pending3.ok && pending3.value.some((row) => row.featureId === 'ranger-hunter-prey')).toBe(true)
  })

  it('rejects Great Weapon Fighting and stores Beast Master without Hunter features', () => {
    const sheet = hunter(2)
    const invalid = selectChoice(asSubject(sheet, RANGER_2014), RANGER_2014, 'ranger-fighting-style', [
      'great-weapon-fighting',
    ])
    expect(invalid.ok).toBe(false)
    const beast = sheetForFixture(RANGER_2014, {
      level: 5,
      subclassId: 'ranger-beast-master',
      choices: {
        'ranger-favored-enemy': ['beasts'],
        'ranger-natural-explorer': ['forest'],
        'ranger-fighting-style': ['defense'],
      },
    })
    expect(featuresOf(beast).some((row) => row.id === 'ranger-hunter-prey')).toBe(false)
    expect(listClassResources(asSubject(beast, RANGER_2014), RANGER_2014).ok).toBe(true)
  })
})

describe('Ranger known-spell isolation', () => {
  it('learns ranger-list spells and rejects cleric-only spells', () => {
    expect(isSpellOnList('ranger', 'hunters-mark')).toBe(true)
    expect(isSpellOnList('ranger', 'sacred-flame')).toBe(false)
    let sheet = hunter(2)
    const learned = learnKnownSpell(asSubject(sheet, RANGER_2014), RANGER_2014, 'hunters-mark')
    expect(learned.ok).toBe(true)
    if (!learned.ok) return
    sheet = learned.state
    const second = learnKnownSpell(asSubject(sheet, RANGER_2014), RANGER_2014, 'cure-wounds')
    expect(second.ok).toBe(true)
    const cleric = learnKnownSpell(asSubject(second.ok ? second.state : sheet, RANGER_2014), RANGER_2014, 'guiding-bolt')
    expect(cleric.ok).toBe(false)
    const prepared = applyKnownSpell(second.ok ? second.state : sheet, RULESET_2014_5E, 'hunters-mark')
    expect(prepared.state.preparedSpellIds ?? []).not.toContain('hunters-mark')
  })

  it('does not change Adrik or existing production classes', () => {
    const adrik = createDefaultAdrik()
    expect(resolveClassAutomation(adrik, RULESET_2014_5E).kind).toBe('engine')
    expect(adrik.knownSpellIds).toBeUndefined()
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    expect(resolveClassAutomation(fighter, RULESET_2014_5E).kind).toBe('engine')
    expect(DATA_VERSION).toBe(3)
  })
})

describe('Ranger backups', () => {
  it('round-trips known spells and choices', () => {
    const sheet = hunter(5, { knownSpellIds: ['hunters-mark', 'cure-wounds', 'goodberry', 'fog-cloud'] })
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(sheet)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.knownSpellIds).toEqual(['hunters-mark', 'cure-wounds', 'goodberry', 'fog-cloud'])
    expect(parsed?.classes[0]?.choices['ranger-favored-enemy']).toEqual(['beasts'])
    const backup = toBackup(sheet, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    expect(validateBackup(backup).ok).toBe(true)
  })
})

describe('Ranger live dispatcher', () => {
  it('projects slots on create and requires known spells when levelling 1 to 2', () => {
    const created = createBlankCharacter({
      name: 'Ryn',
      race: 'Human',
      className: 'Ranger',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'ranger',
    })
    expect(resolveClassAutomation(created, RULESET_2014_5E).kind).toBe('engine')
    const ready = hunter(1)
    const preview = previewCharacterProgression(ready, RULESET_2014_5E)
    expect(preview?.additionalOrdinaryKnown).toBe(2)
    const blocked = applyCharacterProgression(
      ready,
      { hpGained: 7, asiNotes: '', notes: '', date: '2026-12-17' },
      RULESET_2014_5E,
    )
    expect(blocked.ok).toBe(false)
    const applied = applyCharacterProgression(
      ready,
      {
        hpGained: 7,
        asiNotes: '',
        notes: '',
        date: '2026-12-17',
        knownLearn: ['hunters-mark', 'cure-wounds'],
      },
      RULESET_2014_5E,
    )
    expect(applied.ok).toBe(true)
    if (!applied.ok) return
    expect(applied.state.identity.level).toBe(2)
    expect(applied.state.knownSpellIds).toEqual(expect.arrayContaining(['hunters-mark', 'cure-wounds']))
    expect(applied.state.spellSlots[1].max).toBeGreaterThan(0)
  })
})
