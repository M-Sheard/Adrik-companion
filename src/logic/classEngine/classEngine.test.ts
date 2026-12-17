import { describe, expect, it } from 'vitest'
import { createDefaultAdrik } from '../../data/defaults.ts'
import { classCatalog, classDefinition } from '../../data/classCatalog.ts'
import { DATA_VERSION, RULESET_2014_5E, RULESET_2024_5E } from '../../types.ts'
import type { CharacterState } from '../../types.ts'
import { parseCharacter, validateBackup } from '../validate.ts'
import { applyLevelUp, previewLevelUp } from '../progression.ts'
import { applyLongRest, applyShortRest } from '../resources.ts'
import { toBackup } from '../validate.ts'
import { proficiencyBonus } from '../calculations.ts'
import {
  applyEngineProgression,
  applyResourceRest,
  asSubject,
  completeProgression,
  engineReadiness,
  inspectMechanic,
  inspectMechanics,
  listClassResources,
  previewEngineProgression,
  requiredPendingChoices,
  resolveFeatures,
  selectChoice,
  selectSubclass,
  spendClassResource,
  spellcastingSnapshot,
} from './index.ts'
import type { ClassEngineDefinition, EngineSubject } from './types.ts'
import {
  FIXTURE_BARBARIAN,
  FIXTURE_CLERIC,
  FIXTURE_CLERIC_2014,
  FIXTURE_FIGHTER,
  FIXTURE_UNIMPLEMENTED,
  sheetForFixture,
} from './fixtures.ts'

function subj(state: CharacterState, definition: ClassEngineDefinition): EngineSubject {
  return asSubject(state, definition)
}

function featuresOf(state: CharacterState, definition: ClassEngineDefinition) {
  const result = resolveFeatures(subj(state, definition), definition)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function resourcesOf(state: CharacterState, definition: ClassEngineDefinition | null, ruleset = RULESET_2014_5E) {
  const subject = definition ? subj(state, definition) : { state, ruleset }
  const result = listClassResources(subject, definition)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function mustSpend(
  state: CharacterState,
  definition: ClassEngineDefinition | null,
  resourceId: string,
  ruleset = RULESET_2014_5E,
) {
  const subject = definition ? subj(state, definition) : { state, ruleset }
  const result = spendClassResource(subject, definition, resourceId)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

function mustRest(state: CharacterState, definition: ClassEngineDefinition, rest: 'short' | 'long') {
  const result = applyResourceRest(subj(state, definition), definition, rest)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

const PROFICIENCY_FIXTURE: ClassEngineDefinition = {
  id: 'fixture-proficiency',
  name: 'Proficiency Tester',
  ruleset: RULESET_2014_5E,
  hitDie: 8,
  savingThrows: ['str', 'dex'],
  subclassLevel: 20,
  implemented: true,
  origin: 'architecture-fixture',
  spellcasting: null,
  features: [
    {
      id: 'fx-ki',
      name: 'Ki',
      level: 1,
      source: 'class',
      grant: 'automatic',
      resourceIds: ['ki'],
    },
  ],
  resources: [
    {
      id: 'ki',
      name: 'Ki',
      minLevel: 1,
      recharge: { short: 'all', long: 'all' },
      max: { kind: 'proficiency' },
    },
  ],
  subclasses: [],
  progression: completeProgression([{ level: 1, featureIds: ['fx-ki'] }]),
}

describe('class engine foundations', () => {
  it('refuses unimplemented definitions', () => {
    const sheet = sheetForFixture(FIXTURE_UNIMPLEMENTED, { level: 1 })
    const preview = previewEngineProgression(subj(sheet, FIXTURE_UNIMPLEMENTED), FIXTURE_UNIMPLEMENTED)
    expect(preview.ok).toBe(false)
    if (!preview.ok) expect(preview.errors[0]).toMatch(/not implemented/i)
  })

  it('previews 1–20 Cleric fixture features, events and resources', () => {
    let sheet = sheetForFixture(FIXTURE_CLERIC, {
      level: 1,
      choices: { 'fx-cleric-divine-order': ['thaumaturge'] },
      abilities: { wis: 16, con: 14 },
    })
    const eventsByLevel: Record<number, string[]> = {}
    const channelMax: Record<number, number> = {}
    for (let to = 2; to <= 20; to += 1) {
      const previewed = previewEngineProgression(subj(sheet, FIXTURE_CLERIC), FIXTURE_CLERIC, to)
      expect(previewed.ok).toBe(true)
      if (!previewed.ok) return
      eventsByLevel[to] = previewed.preview.events
      const channel = previewed.preview.resourceChanges.find((row) => row.id === 'fixture-channel')
      if (channel) channelMax[to] = channel.toMax
      if (to === 3) {
        sheet = selectSubclass(sheet, 'fx-cleric-life')
      }
      if (to === 7) {
        sheet = selectChoice(sheet, 'fx-cleric-blessed-strikes', ['divine-strike'])
      }
      const applied = applyEngineProgression(subj(sheet, FIXTURE_CLERIC), FIXTURE_CLERIC, {
        hpGained: 5,
        asiNotes: '',
        notes: `to ${to}`,
        date: '2026-12-17',
      })
      expect(applied.ok).toBe(true)
      if (!applied.ok) return
      sheet = applied.state
      expect(sheet.identity.level).toBe(to)
      expect(sheet.classes[0]?.levels).toBe(to)
    }
    expect(eventsByLevel[4]).toEqual(['asi'])
    expect(eventsByLevel[19]).toEqual(['epic-boon'])
    expect(eventsByLevel[19]).not.toContain('asi')
    expect(channelMax[2]).toBe(2)
    expect(channelMax[6]).toBe(3)
    expect(channelMax[18]).toBe(4)
    expect(sheet.maxHp).toBe(8 + 5 * 19)
    expect(sheet.progression.history).toHaveLength(19)
    expect(sheet.spellSlots[1].max).toBe(0)
  })

  it('requires Divine Order before leaving level 1', () => {
    const sheet = sheetForFixture(FIXTURE_CLERIC, { level: 1 })
    const pending = requiredPendingChoices(subj(sheet, FIXTURE_CLERIC), FIXTURE_CLERIC)
    expect(pending.ok).toBe(true)
    if (!pending.ok) return
    expect(pending.value.some((row) => row.featureId === 'fx-cleric-divine-order')).toBe(true)
    const applied = applyEngineProgression(subj(sheet, FIXTURE_CLERIC), FIXTURE_CLERIC, {
      hpGained: 5,
      asiNotes: '',
      notes: '',
      date: '2026-12-17',
    })
    expect(applied.ok).toBe(false)
  })

  it('grants Protector training only after that choice', () => {
    const none = sheetForFixture(FIXTURE_CLERIC, { level: 1 })
    expect(featuresOf(none, FIXTURE_CLERIC).map((f) => f.id)).not.toContain('fx-cleric-protector-training')
    const protector = selectChoice(none, 'fx-cleric-divine-order', ['protector'])
    expect(featuresOf(protector, FIXTURE_CLERIC).map((f) => f.id)).toContain('fx-cleric-protector-training')
  })

  it('does not grant subclass features before the subclass level', () => {
    const sheet = selectSubclass(
      sheetForFixture(FIXTURE_CLERIC, { level: 2, choices: { 'fx-cleric-divine-order': ['thaumaturge'] } }),
      'fx-cleric-life',
    )
    expect(featuresOf(sheet, FIXTURE_CLERIC).some((f) => f.id === 'fx-life-disciple')).toBe(false)
    const atThree = { ...sheet, identity: { ...sheet.identity, level: 3 }, classes: [{ ...sheet.classes[0]!, levels: 3 }] }
    expect(featuresOf(atThree, FIXTURE_CLERIC).some((f) => f.id === 'fx-life-disciple')).toBe(true)
  })

  it('requires a subclass at level 3 and rejects unknown subclasses', () => {
    const sheet = sheetForFixture(FIXTURE_CLERIC, {
      level: 2,
      choices: { 'fx-cleric-divine-order': ['thaumaturge'] },
    })
    const preview = previewEngineProgression(subj(sheet, FIXTURE_CLERIC), FIXTURE_CLERIC, 3)
    expect(preview.ok).toBe(true)
    if (!preview.ok) return
    expect(preview.preview.requiredPendingChoices.some((row) => row.choiceId === 'subclass')).toBe(true)
    const invalid = selectSubclass(sheet, 'not-a-domain')
    const invalidPreview = previewEngineProgression(subj(invalid, FIXTURE_CLERIC), FIXTURE_CLERIC, 3)
    expect(invalidPreview.ok).toBe(true)
    if (!invalidPreview.ok) return
    expect(invalidPreview.preview.invalidChoices.some((row) => row.choiceId === 'subclass')).toBe(true)
  })

  it('keeps Improved Blessed Strikes locked until the base choice exists', () => {
    const sheet = sheetForFixture(FIXTURE_CLERIC, {
      level: 14,
      subclassId: 'fx-cleric-life',
      choices: { 'fx-cleric-divine-order': ['thaumaturge'] },
    })
    expect(featuresOf(sheet, FIXTURE_CLERIC).map((f) => f.id)).not.toContain(
      'fx-cleric-improved-blessed-strikes',
    )
    const chosen = selectChoice(sheet, 'fx-cleric-blessed-strikes', ['divine-strike'])
    expect(featuresOf(chosen, FIXTURE_CLERIC).map((f) => f.id)).toContain(
      'fx-cleric-improved-blessed-strikes',
    )
  })

  it('derives resource maxes and persists usage only', () => {
    const sheet = sheetForFixture(FIXTURE_CLERIC, {
      level: 6,
      subclassId: 'fx-cleric-life',
      choices: { 'fx-cleric-divine-order': ['thaumaturge'] },
    })
    const channel = resourcesOf(sheet, FIXTURE_CLERIC).find((row) => row.id === 'fixture-channel')
    expect(channel?.max).toBe(3)
    expect(channel?.legacyDedicated).toBe(false)
    const spent = mustSpend(sheet, FIXTURE_CLERIC, 'fixture-channel')
    expect(spent.classResourceUsage?.['fixture-channel']?.used).toBe(1)
    expect(spent.channelDivinity).toEqual({ max: 0, used: 0 })
    const short = mustRest(spent, FIXTURE_CLERIC, 'short')
    expect(short.classResourceUsage?.['fixture-channel']?.used).toBe(0)
    const spentTwice = mustSpend(mustSpend(sheet, FIXTURE_CLERIC, 'fixture-channel'), FIXTURE_CLERIC, 'fixture-channel')
    expect(spentTwice.classResourceUsage?.['fixture-channel']?.used).toBe(2)
    const oneRestored = mustRest(spentTwice, FIXTURE_CLERIC, 'short')
    expect(oneRestored.classResourceUsage?.['fixture-channel']?.used).toBe(1)
    const long = mustRest(spentTwice, FIXTURE_CLERIC, 'long')
    expect(long.classResourceUsage?.['fixture-channel']?.used).toBe(0)
  })

  it('does not copy legacy Cleric fields into classResourceUsage', () => {
    const adrik = createDefaultAdrik()
    const views = resourcesOf(adrik, null, RULESET_2014_5E)
    expect(views.map((row) => row.id).sort()).toEqual(['channel-divinity', 'warding-flare'])
    expect(views.every((row) => row.legacyDedicated)).toBe(true)
    const spent = mustSpend(adrik, null, 'channel-divinity', RULESET_2014_5E)
    expect(spent.channelDivinity.used).toBe(1)
    expect(spent.classResourceUsage).toBeUndefined()
    expect(spent.wardingFlare).toEqual(adrik.wardingFlare)
  })

  it('strips legacy ids if they appear in classResourceUsage JSON', () => {
    const adrik = createDefaultAdrik()
    const errors: string[] = []
    const parsed = parseCharacter(
      {
        ...adrik,
        classResourceUsage: {
          'channel-divinity': { used: 9 },
          rage: { used: 1 },
        },
      },
      errors,
      RULESET_2014_5E,
    )
    expect(errors).toEqual([])
    expect(parsed?.classResourceUsage).toEqual({ rage: { used: 1 } })
    expect(parsed?.channelDivinity).toEqual(adrik.channelDivinity)
  })

  it('round-trips Adrik backups without requiring classResourceUsage', () => {
    const backup = toBackup(createDefaultAdrik(), '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    const result = validateBackup(backup)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.character.classResourceUsage).toBeUndefined()
    expect(result.character.version).toBe(DATA_VERSION)
    expect(result.character.channelDivinity).toEqual({ max: 1, used: 0 })
    expect(result.character.wardingFlare).toEqual({ max: 4, used: 0 })
  })

  it('isolates 2014 vs 2024 fixture events and prepared models', () => {
    expect(FIXTURE_CLERIC.ruleset).toBe(RULESET_2024_5E)
    expect(FIXTURE_CLERIC_2014.ruleset).toBe(RULESET_2014_5E)
    expect(FIXTURE_CLERIC.subclassLevel).toBe(3)
    expect(FIXTURE_CLERIC_2014.subclassLevel).toBe(1)
    expect(FIXTURE_CLERIC.spellcasting?.prepared).toBe('table')
    expect(FIXTURE_CLERIC_2014.spellcasting?.prepared).toBe('mod-plus-level')
    const as2024 = sheetForFixture(FIXTURE_CLERIC, {
      level: 18,
      choices: { 'fx-cleric-divine-order': ['thaumaturge'], 'fx-cleric-blessed-strikes': ['divine-strike'] },
      subclassId: 'fx-cleric-life',
    })
    const as2014 = sheetForFixture(FIXTURE_CLERIC_2014, { level: 18 })
    const p2024 = previewEngineProgression(subj(as2024, FIXTURE_CLERIC), FIXTURE_CLERIC, 19)
    const p2014 = previewEngineProgression(subj(as2014, FIXTURE_CLERIC_2014), FIXTURE_CLERIC_2014, 19)
    expect(p2024.ok && p2024.preview.events).toEqual(['epic-boon'])
    expect(p2014.ok && p2014.preview.events).toEqual(['asi'])
  })

  it('rejects unregistered and incompatible mechanics', () => {
    expect(inspectMechanic({ mechanicId: 'not-a-real-mechanic' })).toMatchObject({
      ok: false,
      registered: false,
    })
    expect(inspectMechanic({ mechanicId: 'sneak-attack-dice' })).toMatchObject({
      ok: false,
      registered: true,
    })
    expect(
      inspectMechanic({ mechanicId: 'sneak-attack-dice', params: { diceByLevel: { 1: '1d6' } } }).ok,
    ).toBe(true)
    const inspections = inspectMechanics([
      { mechanicId: 'pact-magic' },
      { mechanicId: 'invented-script' },
    ])
    expect(inspections.filter((row) => !row.ok).map((row) => row.mechanicId)).toEqual(['invented-script'])
  })

  it('does not register fixtures in the production catalog', () => {
    expect(classCatalog(RULESET_2024_5E)).toEqual([])
    expect(classDefinition('cleric', RULESET_2024_5E)).toBeNull()
    expect(classDefinition('cleric', RULESET_2014_5E)?.implemented).toBe(true)
    expect(classDefinition('cleric', RULESET_2014_5E)?.subclassLevel).toBe(1)
  })
})

describe('proficiency-based resource maximums', () => {
  it('uses atLevel, not identity.level, so previews see the proficiency threshold', () => {
    const sheet = sheetForFixture(PROFICIENCY_FIXTURE, { level: 4 })
    expect(sheet.identity.level).toBe(4)
    expect(proficiencyBonus(4)).toBe(2)
    expect(proficiencyBonus(5)).toBe(3)
    const atFour = resourcesOf(sheet, PROFICIENCY_FIXTURE).find((row) => row.id === 'ki')
    expect(atFour?.max).toBe(2)
    const previewedAtFive = listClassResources(subj(sheet, PROFICIENCY_FIXTURE), PROFICIENCY_FIXTURE, 5)
    expect(previewedAtFive.ok).toBe(true)
    if (!previewedAtFive.ok) return
    expect(previewedAtFive.value.find((row) => row.id === 'ki')?.max).toBe(3)
    const preview = previewEngineProgression(subj(sheet, PROFICIENCY_FIXTURE), PROFICIENCY_FIXTURE, 5)
    expect(preview.ok).toBe(true)
    if (!preview.ok) return
    expect(preview.preview.resourceChanges).toContainEqual({
      id: 'ki',
      name: 'Ki',
      fromMax: 2,
      toMax: 3,
    })
    const atNine = sheetForFixture(PROFICIENCY_FIXTURE, { level: 9 })
    expect(resourcesOf(atNine, PROFICIENCY_FIXTURE).find((row) => row.id === 'ki')?.max).toBe(4)
    const atOne = sheetForFixture(PROFICIENCY_FIXTURE, { level: 1 })
    expect(resourcesOf(atOne, PROFICIENCY_FIXTURE).find((row) => row.id === 'ki')?.max).toBe(2)
  })
})

describe('class and ruleset identity', () => {
  it('rejects a 2014 Cleric fixture processed with the 2024 Cleric definition', () => {
    const sheet = sheetForFixture(FIXTURE_CLERIC_2014, { level: 5 })
    const result = previewEngineProgression(
      { state: sheet, ruleset: RULESET_2014_5E },
      FIXTURE_CLERIC,
    )
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.some((error) => error.includes('ruleset'))).toBe(true)
    }
    const features = resolveFeatures({ state: sheet, ruleset: RULESET_2014_5E }, FIXTURE_CLERIC)
    expect(features.ok).toBe(false)
    const resources = listClassResources({ state: sheet, ruleset: RULESET_2014_5E }, FIXTURE_CLERIC)
    expect(resources.ok).toBe(false)
  })

  it('rejects a character whose class id does not match the definition', () => {
    const sheet = sheetForFixture(FIXTURE_BARBARIAN, { level: 3, subclassId: 'fx-barb-berserker' })
    const result = previewEngineProgression(subj(sheet, FIXTURE_BARBARIAN), FIXTURE_FIGHTER)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.some((error) => error.includes('does not match definition'))).toBe(true)
    }
    const spent = spendClassResource(subj(sheet, FIXTURE_BARBARIAN), FIXTURE_FIGHTER, 'action-surge')
    expect(spent.ok).toBe(false)
  })

  it('rejects a character with no primary class', () => {
    const sheet = sheetForFixture(FIXTURE_CLERIC, {
      level: 1,
      choices: { 'fx-cleric-divine-order': ['thaumaturge'] },
    })
    sheet.classes = []
    const result = previewEngineProgression({ state: sheet, ruleset: RULESET_2024_5E }, FIXTURE_CLERIC)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors[0]).toMatch(/no primary class/i)
  })
})

describe('malformed progression definitions', () => {
  it('rejects duplicate, missing and out-of-range levels even when length is 20', () => {
    const duplicate = {
      ...FIXTURE_FIGHTER,
      progression: [
        ...FIXTURE_FIGHTER.progression.slice(0, 19),
        { ...FIXTURE_FIGHTER.progression[0]!, level: 1 },
      ],
    }
    const dupReady = engineReadiness(duplicate)
    expect(dupReady.ok).toBe(false)
    if (!dupReady.ok) {
      expect(dupReady.errors.some((error) => error.includes('2 rows for level 1'))).toBe(true)
      expect(dupReady.errors.some((error) => error.includes('missing level 20'))).toBe(true)
    }

    const outOfRange = {
      ...FIXTURE_FIGHTER,
      progression: FIXTURE_FIGHTER.progression.map((row, index) =>
        index === 0 ? { ...row, level: 0 } : row,
      ),
    }
    const rangeReady = engineReadiness(outOfRange)
    expect(rangeReady.ok).toBe(false)
    if (!rangeReady.ok) {
      expect(rangeReady.errors.some((error) => error.includes('invalid level 0'))).toBe(true)
      expect(rangeReady.errors.some((error) => error.includes('missing level 1'))).toBe(true)
    }

    const sheet = sheetForFixture(FIXTURE_FIGHTER, { level: 1, choices: { 'fx-fighter-style': ['defence'] } })
    const preview = previewEngineProgression(subj(sheet, FIXTURE_FIGHTER), duplicate)
    expect(preview.ok).toBe(false)
  })
})

describe('Adrik 2014 regression through the engine boundary', () => {
  it('keeps existing level-up, rest, and dedicated resources', () => {
    const adrik = createDefaultAdrik()
    expect(adrik.identity.level).toBe(5)
    expect(adrik.maxHp).toBe(38)
    expect(adrik.classes).toEqual([{ classId: 'cleric', subclassId: 'cleric-light', levels: 5, choices: {} }])
    const preview = previewLevelUp(adrik, RULESET_2014_5E)
    expect(preview?.automatedClass).toBe('cleric')
    expect(preview?.channelMax).toBe(2)
    expect(preview?.spellSlots[3].max).toBe(3)
    const next = applyLevelUp(adrik, { hpGained: 8, asiNotes: '', notes: 'Confirmed', date: '2026-12-17' }, RULESET_2014_5E)
    expect(next.identity.level).toBe(6)
    expect(next.maxHp).toBe(46)
    expect(next.channelDivinity.max).toBe(2)
    expect(next.wardingFlare.max).toBe(4)
    expect(next.classResourceUsage).toBeUndefined()
    const rested = applyShortRest(adrik)
    expect(rested.channelDivinity.used).toBe(0)
    const long = applyLongRest(adrik, true, true, RULESET_2014_5E)
    expect(long.wardingFlare.used).toBe(0)
  })

  it('does not use the 2024 fixture prepared table for Adrik', () => {
    const adrik = createDefaultAdrik()
    const snapshot = spellcastingSnapshot(FIXTURE_CLERIC, adrik.identity.level)
    expect(snapshot?.preparedSpells).toBe(9)
    expect(snapshot?.prepared).toBe('table')
    const preview = previewLevelUp(adrik, RULESET_2014_5E)
    expect(preview?.preparedLimit).toBe(10)
    const mixed = previewEngineProgression({ state: adrik, ruleset: RULESET_2014_5E }, FIXTURE_CLERIC)
    expect(mixed.ok).toBe(false)
  })
})
