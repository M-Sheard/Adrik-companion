import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../../../data/defaults.ts'
import { createDefaultAdrik } from '../../../data/adrikFixture.ts'
import { classCatalog, classDefinition, subclassDefinition } from '../../../data/classCatalog.ts'
import { isSpellOnList } from '../../../data/spellLibrary.ts'
import { DATA_VERSION, RULESET_2014_5E, RULESET_2024_5E } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import { parseCharacter, toBackup, validateBackup } from '../../validate.ts'
import {
  applyCharacterRest,
  applyPreparedSpell,
  previewCharacterProgression,
  resolveClassAutomation,
} from '../../classAutomation.ts'
import { applyShortRest } from '../../resources.ts'
import {
  applyEngineProgression,
  applyResourceRest,
  asSubject,
  DEVOTION_2014,
  engineReadiness,
  listClassResources,
  ordinarySlotsAt,
  padSlotMaxes,
  PALADIN_2014,
  PALADIN_CHANNEL_DIVINITY_ID,
  PALADIN_CLEANSING_TOUCH_ID,
  PALADIN_DIVINE_SENSE_ID,
  PALADIN_LAY_ON_HANDS_ID,
  paladinDivineSenseAt,
  paladinLayOnHandsAt,
  requiredPendingChoices,
  resolveChoices,
  resolveFeatures,
  selectChoice,
  selectPrepared,
  sheetForFixture,
  spendClassResource,
  spellcastingView,
} from '../index.ts'
import { engineDefinitionFor, productionClassDefinitions } from './index.ts'
import { paladinFightingStyles2014 } from './fightingStyles2014.ts'

function devotion(level: number, extra?: Partial<CharacterState>): CharacterState {
  const sheet = sheetForFixture(PALADIN_2014, {
    level,
    subclassId: level >= 3 ? 'paladin-devotion' : null,
    choices: {
      'paladin-class-skills': ['athletics', 'persuasion'],
      ...(level >= 2 ? { 'paladin-fighting-style': ['defense'] } : {}),
    },
    abilities: { str: 16, dex: 10, con: 14, cha: 16 },
    name: 'Synthetic Devotion Paladin',
  })
  return extra ? { ...sheet, ...extra } : sheet
}

function viewOf(state: CharacterState) {
  const result = spellcastingView(asSubject(state, PALADIN_2014), PALADIN_2014)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  if (!result.ok || result.value.kind !== 'caster') throw new Error('expected caster view')
  return result.value
}

function featuresOf(state: CharacterState) {
  const result = resolveFeatures(asSubject(state, PALADIN_2014), PALADIN_2014)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function resourcesOf(state: CharacterState) {
  const result = listClassResources(asSubject(state, PALADIN_2014), PALADIN_2014)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function mustSpend(state: CharacterState, id: string, amount = 1) {
  const result = spendClassResource(asSubject(state, PALADIN_2014), PALADIN_2014, id, amount)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

function mustRest(state: CharacterState, rest: 'short' | 'long') {
  const result = applyResourceRest(asSubject(state, PALADIN_2014), PALADIN_2014, rest)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

describe('production 2014 Paladin registry', () => {
  it('is engine-ready and registered only for 2014', () => {
    const ready = engineReadiness(PALADIN_2014)
    expect(ready.ok, ready.ok ? '' : ready.errors.join('; ')).toBe(true)
    expect(PALADIN_2014.origin).toBe('production')
    expect(PALADIN_2014.hitDie).toBe(10)
    expect(PALADIN_2014.savingThrows).toEqual(['wis', 'cha'])
    expect(PALADIN_2014.subclassLevel).toBe(3)
    expect(PALADIN_2014.progression).toHaveLength(20)
    expect(engineDefinitionFor('paladin', RULESET_2014_5E)).toBe(PALADIN_2014)
    expect(engineDefinitionFor('paladin', RULESET_2024_5E)).toBeNull()
    expect(productionClassDefinitions().includes(PALADIN_2014)).toBe(true)
    expect(classDefinition('paladin', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('paladin', 'paladin-devotion', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('paladin', 'paladin-ancients', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('paladin', 'paladin-vengeance', RULESET_2014_5E)?.implemented).toBe(true)
    expect(DEVOTION_2014.implemented).toBe(true)
    expect(classCatalog(RULESET_2024_5E)).toEqual([])
  })
})

describe('2014 Paladin progression 1–20', () => {
  it('unlocks class features at the PHB levels', () => {
    const at = (level: number) => featuresOf(devotion(level)).map((row) => row.id)
    expect(at(1)).toEqual(
      expect.arrayContaining(['paladin-proficiencies', 'paladin-divine-sense', 'paladin-lay-on-hands']),
    )
    expect(at(1)).not.toContain('paladin-spellcasting')
    expect(at(2)).toEqual(
      expect.arrayContaining(['paladin-fighting-style', 'paladin-spellcasting', 'paladin-divine-smite']),
    )
    expect(at(3)).toEqual(
      expect.arrayContaining(['paladin-divine-health', 'paladin-sacred-oath', 'paladin-channel-divinity']),
    )
    expect(at(4)).toContain('paladin-asi-4')
    expect(at(5)).toContain('paladin-extra-attack')
    expect(at(6)).toContain('paladin-aura-of-protection')
    expect(at(10)).toContain('paladin-aura-of-courage')
    expect(at(11)).toContain('paladin-improved-divine-smite')
    expect(at(14)).toContain('paladin-cleansing-touch')
    expect(at(18)).toEqual(expect.arrayContaining(['paladin-aura-improvements', 'paladin-aura-courage-18']))
    expect(at(19)).toContain('paladin-asi-19')
  })

  it('uses half-caster slots from level 2 and Charisma preparation with halved level', () => {
    expect(viewOf(devotion(1)).slotMaxes).toEqual(padSlotMaxes(ordinarySlotsAt('half-caster-2014', 1)))
    expect(viewOf(devotion(1)).slotMaxes?.[0]).toBe(0)
    expect(viewOf(devotion(2)).slotMaxes).toEqual(padSlotMaxes(ordinarySlotsAt('half-caster-2014', 2)))
    expect(viewOf(devotion(5)).slotMaxes).toEqual(padSlotMaxes(ordinarySlotsAt('half-caster-2014', 5)))
    expect(viewOf(devotion(20)).slotMaxes).toEqual(padSlotMaxes(ordinarySlotsAt('half-caster-2014', 20)))
    const view = viewOf(devotion(5))
    expect(view.ability).toBe('cha')
    expect(view.preparedLimit).toBe(3 + 2)
    expect(view.cantrips).toBe('none')
    expect(view.cantripProgression).toEqual({ kind: 'supported', limit: 0 })
    expect(view.preparationChange).toEqual({ kind: 'replace', trigger: 'long-rest', quantity: 'all' })
    expect(view.listId).toBe('paladin')
    expect(viewOf(devotion(1)).preparedLimit).toBe(Math.max(1, 3 + 0))
  })

  it('does not use 2024 replace-one preparation', () => {
    expect(PALADIN_2014.spellcasting?.preparationChange).toEqual({
      kind: 'replace',
      trigger: 'long-rest',
      quantity: 'all',
    })
  })
})

describe('Oath of Devotion', () => {
  it('unlocks Devotion features and oath spells by Paladin level', () => {
    const ids = (level: number) => featuresOf(devotion(level)).map((row) => row.id)
    expect(ids(3)).toEqual(
      expect.arrayContaining([
        'paladin-devotion-oath-spells',
        'paladin-devotion-channel-sacred-weapon',
        'paladin-devotion-channel-turn-the-unholy',
      ]),
    )
    expect(ids(7)).toContain('paladin-devotion-aura-of-devotion')
    expect(ids(15)).toContain('paladin-devotion-purity-of-spirit')
    expect(ids(20)).toContain('paladin-devotion-holy-nimbus')
    expect(viewOf(devotion(3)).alwaysPreparedIds).toEqual(['protection-from-evil-and-good', 'sanctuary'])
    expect(viewOf(devotion(5)).alwaysPreparedIds).toEqual(
      expect.arrayContaining(['lesser-restoration', 'zone-of-truth']),
    )
    expect(viewOf(devotion(17)).alwaysPreparedIds).toHaveLength(10)
  })

  it('does not grant Devotion features to a stored Ancients oath', () => {
    const sheet = sheetForFixture(PALADIN_2014, {
      level: 20,
      subclassId: 'paladin-ancients',
      choices: { 'paladin-fighting-style': ['defense'] },
    })
    const ids = featuresOf(sheet).map((row) => row.id)
    expect(ids).toContain('paladin-channel-divinity')
    expect(ids).not.toContain('paladin-devotion-oath-spells')
    expect(ids).not.toContain('paladin-devotion-holy-nimbus')
    expect(viewOf(sheet).alwaysPreparedIds).toEqual(
      expect.arrayContaining([
        'ensnaring-strike',
        'speak-with-animals',
        'moonbeam',
        'misty-step',
        'plant-growth',
        'protection-from-energy',
        'ice-storm',
        'stoneskin',
        'commune-with-nature',
        'tree-stride',
      ]),
    )
  })
})

describe('Paladin resources', () => {
  it('scales Lay on Hands as 5 × Paladin level, spends amounts, and restores on a long rest', () => {
    expect(paladinLayOnHandsAt(1)).toBe(5)
    expect(paladinLayOnHandsAt(5)).toBe(25)
    expect(paladinLayOnHandsAt(20)).toBe(100)
    const sheet = devotion(4)
    const pool = resourcesOf(sheet).find((row) => row.id === PALADIN_LAY_ON_HANDS_ID)
    expect(pool?.max).toBe(20)
    expect(pool?.presentation).toBe('pool')
    const spent = mustSpend(sheet, PALADIN_LAY_ON_HANDS_ID, 8)
    expect(spent.classResourceUsage?.[PALADIN_LAY_ON_HANDS_ID]?.used).toBe(8)
    expect(resourcesOf(spent).find((row) => row.id === PALADIN_LAY_ON_HANDS_ID)?.remaining).toBe(12)
    const short = mustRest(spent, 'short')
    expect(short.classResourceUsage?.[PALADIN_LAY_ON_HANDS_ID]?.used).toBe(8)
    const long = mustRest(spent, 'long')
    expect(long.classResourceUsage?.[PALADIN_LAY_ON_HANDS_ID]?.used).toBe(0)
    expect(applyCharacterRest(spent, 'long', RULESET_2014_5E).classResourceUsage?.[PALADIN_LAY_ON_HANDS_ID]?.used).toBe(
      0,
    )
  })

  it('tracks Divine Sense as 1 + Charisma modifier and restores on a long rest', () => {
    expect(paladinDivineSenseAt(3)).toBe(4)
    const sheet = devotion(1)
    expect(resourcesOf(sheet).find((row) => row.id === PALADIN_DIVINE_SENSE_ID)?.max).toBe(4)
    const spent = mustSpend(sheet, PALADIN_DIVINE_SENSE_ID)
    expect(applyShortRest(spent).classResourceUsage?.[PALADIN_DIVINE_SENSE_ID]?.used).toBe(1)
    expect(mustRest(spent, 'short').classResourceUsage?.[PALADIN_DIVINE_SENSE_ID]?.used).toBe(1)
    expect(mustRest(spent, 'long').classResourceUsage?.[PALADIN_DIVINE_SENSE_ID]?.used).toBe(0)
  })

  it('gives Paladin Channel Divinity one use from 3rd, restored on a short rest', () => {
    expect(resourcesOf(devotion(2)).find((row) => row.id === PALADIN_CHANNEL_DIVINITY_ID)).toBeUndefined()
    const sheet = devotion(3)
    expect(resourcesOf(sheet).find((row) => row.id === PALADIN_CHANNEL_DIVINITY_ID)?.max).toBe(1)
    expect(resourcesOf(devotion(18)).find((row) => row.id === PALADIN_CHANNEL_DIVINITY_ID)?.max).toBe(1)
    const spent = mustSpend(sheet, PALADIN_CHANNEL_DIVINITY_ID)
    expect(mustRest(spent, 'short').classResourceUsage?.[PALADIN_CHANNEL_DIVINITY_ID]?.used).toBe(0)
  })

  it('unlocks Cleansing Touch at 14 with Charisma-mod uses', () => {
    expect(resourcesOf(devotion(13)).find((row) => row.id === PALADIN_CLEANSING_TOUCH_ID)).toBeUndefined()
    expect(resourcesOf(devotion(14)).find((row) => row.id === PALADIN_CLEANSING_TOUCH_ID)?.max).toBe(3)
  })
})

describe('Paladin Fighting Style, preparation, and creation', () => {
  it('offers only the 2014 Paladin Fighting Style subset', () => {
    expect(paladinFightingStyles2014().map((row) => row.id).sort()).toEqual([
      'defense',
      'dueling',
      'great-weapon-fighting',
      'protection',
    ])
    const choices = resolveChoices(asSubject(devotion(2), PALADIN_2014), PALADIN_2014)
    expect(choices.ok).toBe(true)
    if (!choices.ok) return
    const style = choices.value.find((row) => row.featureId === 'paladin-fighting-style')
    expect(style?.allOptionIds).not.toContain('archery')
    expect(style?.allOptionIds).not.toContain('two-weapon-fighting')
    expect(style?.allOptionIds).toContain('defense')
  })

  it('prepares Paladin-list spells after a long rest and refuses Cleric-only spells', () => {
    const sheet = { ...devotion(5), spellPreparationOpen: true }
    const bless = selectPrepared(asSubject(sheet, PALADIN_2014), PALADIN_2014, 'bless')
    expect(bless.ok).toBe(true)
    const fireball = selectPrepared(asSubject(sheet, PALADIN_2014), PALADIN_2014, 'fireball')
    expect(fireball.ok).toBe(false)
    expect(isSpellOnList('paladin', 'fireball')).toBe(false)
    const live = applyPreparedSpell(sheet, RULESET_2014_5E, 'bless')
    expect(live.result.ok).toBe(true)
    const locked = applyPreparedSpell({ ...sheet, spellPreparationOpen: false }, RULESET_2014_5E, 'command')
    expect(locked.result.ok).toBe(false)
  })

  it('requires Fighting Style at 2 and subclass at 3, and keeps Adrik a Cleric', () => {
    const sheet = devotion(1)
    expect(resolveClassAutomation(sheet, RULESET_2014_5E).kind).toBe('engine')
    const pending1 = requiredPendingChoices(asSubject(sheet, PALADIN_2014), PALADIN_2014)
    expect(pending1.ok && pending1.value.some((row) => row.featureId === 'paladin-fighting-style')).toBe(false)
    const toTwo = applyEngineProgression(asSubject(sheet, PALADIN_2014), PALADIN_2014, {
      hpGained: 7,
      asiNotes: '',
      notes: '',
      date: '2026-12-17',
    })
    expect(toTwo.ok).toBe(true)
    if (!toTwo.ok) return
    const pending2 = requiredPendingChoices(asSubject(toTwo.state, PALADIN_2014), PALADIN_2014)
    expect(pending2.ok && pending2.value.some((row) => row.featureId === 'paladin-fighting-style')).toBe(true)
    const chosen = selectChoice(asSubject(toTwo.state, PALADIN_2014), PALADIN_2014, 'paladin-fighting-style', [
      'defense',
    ])
    expect(chosen.ok).toBe(true)
    const adrik = createDefaultAdrik()
    expect(resolveClassAutomation(adrik, RULESET_2014_5E).kind).toBe('engine')
    expect(adrik.identity.className).toBe('Cleric')
    expect(adrik.classResourceUsage).toBeUndefined()
  })

  it('round-trips Paladin resource usage through backup parse', () => {
    const spent = mustSpend(devotion(5), PALADIN_LAY_ON_HANDS_ID, 5)
    const backup = toBackup(spent, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    expect(backup.version).toBe(DATA_VERSION)
    const parsed = validateBackup(backup)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.character.classResourceUsage?.[PALADIN_LAY_ON_HANDS_ID]?.used).toBe(5)
    const errors: string[] = []
    const roundTrip = parseCharacter(JSON.parse(JSON.stringify(parsed.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(roundTrip?.classResourceUsage?.[PALADIN_LAY_ON_HANDS_ID]?.used).toBe(5)
    const created = createBlankCharacter({
      name: 'Rowan',
      race: 'Human',
      className: 'Paladin',
      subclass: 'Oath of Devotion',
      level: 3,
      ruleset: RULESET_2014_5E,
      classId: 'paladin',
      subclassId: 'paladin-devotion',
    })
    expect(resolveClassAutomation(created, RULESET_2014_5E).kind).toBe('engine')
    const preview = previewCharacterProgression(devotion(5), RULESET_2014_5E)
    expect(preview?.to).toBe(6)
    expect(preview?.destroyUndead).toBeNull()
    expect(preview?.preparedLimit).toBe(6)
  })
})
