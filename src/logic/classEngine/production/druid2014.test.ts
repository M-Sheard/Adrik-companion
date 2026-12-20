import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../../../data/defaults.ts'
import { createDefaultAdrik } from '../../../data/adrikFixture.ts'
import { classCatalog, classDefinition, subclassDefinition } from '../../../data/classCatalog.ts'
import { isSpellOnList } from '../../../data/spellLibrary.ts'
import { DATA_VERSION, RULESET_2014_5E, RULESET_2024_5E } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import { parseCharacter, toBackup, validateBackup } from '../../validate.ts'
import { applyCharacterNaturalRecovery, applyCharacterRest, resolveClassAutomation } from '../../classAutomation.ts'
import { clericCantripsKnown, clericSpellSlotsForLevel } from '../../calculations.ts'
import { SPELL_SLOT_LEVELS } from '../../../types.ts'
import {
  applyEngineProgression,
  applyNaturalRecovery,
  applyResourceRest,
  asSubject,
  CIRCLE_OF_THE_LAND_2014,
  DRUID_2014,
  DRUID_NATURAL_RECOVERY_ID,
  DRUID_WEAPON_PROFICIENCIES,
  DRUID_WILD_SHAPE_ID,
  engineReadiness,
  listClassResources,
  naturalRecoveryBudget,
  requiredPendingChoices,
  resolveFeatures,
  scalingReadoutsFromFeatures,
  selectChoice,
  selectPrepared,
  selectSubclass,
  sheetForFixture,
  spendClassResource,
  spellcastingView,
  wildShapeCrAt,
  wildShapeLimitsAt,
} from '../index.ts'
import { engineDefinitionFor, productionClassDefinitions } from './index.ts'

function landDruid(level: number, extra?: Partial<CharacterState>): CharacterState {
  const sheet = sheetForFixture(DRUID_2014, {
    level,
    subclassId: level >= 2 ? 'druid-land' : null,
    choices: {
      'druid-class-skills': ['nature', 'survival'],
      ...(level >= 2
        ? {
            'druid-land-bonus-cantrip': ['produce-flame'],
            'druid-land-circle-spells': ['forest'],
          }
        : {}),
    },
    abilities: { wis: 16, int: 12, con: 14 },
    name: 'Synthetic Land Druid',
  })
  return extra ? { ...sheet, ...extra } : sheet
}

function viewOf(state: CharacterState) {
  const result = spellcastingView(asSubject(state, DRUID_2014), DRUID_2014)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  if (!result.ok || result.value.kind !== 'caster') throw new Error('expected caster view')
  return result.value
}

function featuresOf(state: CharacterState) {
  const result = resolveFeatures(asSubject(state, DRUID_2014), DRUID_2014)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function resourcesOf(state: CharacterState) {
  const result = listClassResources(asSubject(state, DRUID_2014), DRUID_2014)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function mustSpend(state: CharacterState, id: string) {
  const result = spendClassResource(asSubject(state, DRUID_2014), DRUID_2014, id)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

function mustRest(state: CharacterState, rest: 'short' | 'long') {
  const result = applyResourceRest(asSubject(state, DRUID_2014), DRUID_2014, rest)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

function liveSlotMaxes(level: number): number[] {
  const slots = clericSpellSlotsForLevel(level)
  return SPELL_SLOT_LEVELS.map((slotLevel) => slots[slotLevel].max)
}

describe('production 2014 Druid registry', () => {
  it('is engine-ready and registered only for 2014', () => {
    const ready = engineReadiness(DRUID_2014)
    expect(ready.ok, ready.ok ? '' : ready.errors.join('; ')).toBe(true)
    expect(DRUID_2014.origin).toBe('production')
    expect(DRUID_2014.hitDie).toBe(8)
    expect(DRUID_2014.savingThrows).toEqual(['int', 'wis'])
    expect(DRUID_2014.subclassLevel).toBe(2)
    expect(DRUID_2014.progression).toHaveLength(20)
    expect(engineDefinitionFor('druid', RULESET_2014_5E)).toBe(DRUID_2014)
    expect(engineDefinitionFor('druid', RULESET_2024_5E)).toBeNull()
    expect(productionClassDefinitions().includes(DRUID_2014)).toBe(true)
    expect(classDefinition('druid', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('druid', 'druid-land', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('druid', 'druid-moon', RULESET_2014_5E)?.implemented).toBe(true)
    expect(CIRCLE_OF_THE_LAND_2014.implemented).toBe(true)
    expect(classCatalog(RULESET_2024_5E)).toEqual([])
  })
})

describe('2014 Druid progression 1–20', () => {
  it('unlocks class features, full-caster slots, and cantrips at the PHB levels', () => {
    const at = (level: number) => featuresOf(landDruid(level)).map((row) => row.id)
    expect(at(1)).toEqual(expect.arrayContaining(['druid-proficiencies', 'druid-druidic', 'druid-spellcasting']))
    expect(at(1)).not.toContain('druid-wild-shape')
    expect(at(2)).toEqual(expect.arrayContaining(['druid-wild-shape', 'druid-druid-circle']))
    expect(at(4)).toEqual(expect.arrayContaining(['druid-asi-4', 'druid-wild-shape-4']))
    expect(at(8)).toContain('druid-wild-shape-8')
    expect(at(18)).toEqual(expect.arrayContaining(['druid-timeless-body', 'druid-beast-spells']))
    expect(at(20)).toContain('druid-archdruid')
    for (let level = 1; level <= 20; level += 1) {
      const view = viewOf(landDruid(level))
      expect(view.slotMaxes, `slots at ${level}`).toEqual(liveSlotMaxes(level))
      expect(view.ability).toBe('wis')
      expect(view.preparedLimit).toBe(Math.max(1, 3 + level))
      expect(view.listId).toBe('druid')
      expect(view.ritual).toBe('prepared')
      expect(view.preparationChange).toEqual({ kind: 'replace', trigger: 'long-rest', quantity: 'all' })
    }
    expect(viewOf(landDruid(1)).cantripLimit).toBe(2)
    expect(viewOf(landDruid(4)).cantripLimit).toBe(3)
    expect(viewOf(landDruid(10)).cantripLimit).toBe(4)
    expect(clericCantripsKnown(1)).toBe(3)
  })
})

describe('Circle of the Land', () => {
  it('grants circle spells from the chosen land and a bonus cantrip', () => {
    expect(viewOf(landDruid(2)).grantedCantripIds).toEqual(['produce-flame'])
    expect(viewOf(landDruid(2)).alwaysPreparedIds).toEqual([])
    expect(viewOf(landDruid(3)).alwaysPreparedIds).toEqual(['barkskin', 'spider-climb'])
    expect(viewOf(landDruid(5)).alwaysPreparedIds).toEqual(
      expect.arrayContaining(['call-lightning', 'plant-growth']),
    )
    expect(viewOf(landDruid(9)).alwaysPreparedIds).toContain('tree-stride')
    const ids = featuresOf(landDruid(14)).map((row) => row.id)
    expect(ids).toContain('druid-land-lands-stride')
    expect(ids).toContain('druid-land-natures-ward')
    expect(ids).toContain('druid-land-natures-sanctuary')
  })

  it('offers thorn whip as a Circle of the Land bonus cantrip without counting against the Druid table', () => {
    const sheet = {
      ...sheetForFixture(DRUID_2014, {
        level: 2,
        subclassId: 'druid-land',
        choices: {
          'druid-class-skills': ['nature', 'perception'],
          'druid-land-bonus-cantrip': ['thorn-whip'],
          'druid-land-circle-spells': ['forest'],
        },
      }),
      knownCantripIds: ['druidcraft', 'guidance'],
    }
    const view = viewOf(sheet)
    expect(view.grantedCantripIds).toEqual(['thorn-whip'])
    expect(view.cantripLimit).toBe(2)
    expect(view.issues).toEqual([])
  })

  it('does not grant Land features to a stored Moon druid', () => {
    const sheet = sheetForFixture(DRUID_2014, { level: 14, subclassId: 'druid-moon' })
    const ids = featuresOf(sheet).map((row) => row.id)
    expect(ids).toContain('druid-wild-shape')
    expect(ids).not.toContain('druid-land-natural-recovery')
    expect(ids).not.toContain('druid-land-natures-sanctuary')
    expect(viewOf(sheet).alwaysPreparedIds).toEqual([])
  })
})

describe('Wild Shape', () => {
  it('has two uses from 2nd, restores on a short rest, and is unlimited at 20', () => {
    expect(resourcesOf(landDruid(1)).find((row) => row.id === DRUID_WILD_SHAPE_ID)).toBeUndefined()
    const sheet = landDruid(2)
    expect(resourcesOf(sheet).find((row) => row.id === DRUID_WILD_SHAPE_ID)?.max).toBe(2)
    expect(wildShapeCrAt(2)).toBe('1/4')
    expect(wildShapeCrAt(4)).toBe('1/2')
    expect(wildShapeCrAt(8)).toBe('1')
    const spent = mustSpend(mustSpend(sheet, DRUID_WILD_SHAPE_ID), DRUID_WILD_SHAPE_ID)
    expect(mustRest(spent, 'short').classResourceUsage?.[DRUID_WILD_SHAPE_ID]?.used).toBe(0)
    const at20 = landDruid(20)
    const wild = resourcesOf(at20).find((row) => row.id === DRUID_WILD_SHAPE_ID)
    expect(wild?.unlimited).toBe(true)
    expect(wild?.max).toBe(0)
    expect(JSON.stringify(wild)).not.toMatch(/99/)
    expect(mustSpend(at20, DRUID_WILD_SHAPE_ID).classResourceUsage?.[DRUID_WILD_SHAPE_ID]).toBeUndefined()
  })

  it('sets CR and movement limits at 2nd, 4th, and 8th, and keeps descriptions in agreement', () => {
    expect(wildShapeLimitsAt(1)).toBeNull()
    expect(wildShapeLimitsAt(2)).toEqual({ cr: '1/4', swimming: false, flying: false })
    expect(wildShapeLimitsAt(3)).toEqual({ cr: '1/4', swimming: false, flying: false })
    expect(wildShapeLimitsAt(4)).toEqual({ cr: '1/2', swimming: true, flying: false })
    expect(wildShapeLimitsAt(7)).toEqual({ cr: '1/2', swimming: true, flying: false })
    expect(wildShapeLimitsAt(8)).toEqual({ cr: '1', swimming: true, flying: true })
    expect(wildShapeLimitsAt(20)).toEqual({ cr: '1', swimming: true, flying: true })

    const base = DRUID_2014.features.find((row) => row.id === 'druid-wild-shape')
    const atFour = DRUID_2014.features.find((row) => row.id === 'druid-wild-shape-4')
    const atEight = DRUID_2014.features.find((row) => row.id === 'druid-wild-shape-8')
    expect(base?.description).toMatch(/CR 1\/4 or lower; swimming and flying speeds are prohibited/)
    expect(base?.description).toMatch(/CR 1\/2; swimming speeds are permitted, flying speeds remain prohibited/)
    expect(base?.description).toMatch(/CR 1; flying speeds are permitted/)
    expect(atFour?.description).toMatch(/CR 1\/2 or lower/)
    expect(atFour?.description).toMatch(/Swimming speeds are permitted/)
    expect(atFour?.description).toMatch(/Flying speeds remain prohibited/)
    expect(atFour?.description).not.toMatch(/that has a swimming speed/)
    expect(atEight?.description).toMatch(/CR 1 or lower/)
    expect(atEight?.description).toMatch(/Flying speeds are permitted/)
    expect(atEight?.description).not.toMatch(/that has a flying speed/)

    const readout = (level: number) =>
      scalingReadoutsFromFeatures(featuresOf(landDruid(level)), level).find((row) => row.id === 'druid-wild-shape')
    expect(readout(2)?.value).toBe('CR 1/4')
    expect(readout(2)?.note).toMatch(/Swimming and flying speeds are prohibited/)
    expect(readout(4)?.value).toBe('CR 1/2')
    expect(readout(4)?.note).toMatch(/Swimming speeds are permitted/)
    expect(readout(4)?.note).toMatch(/Flying speeds remain prohibited/)
    expect(readout(8)?.value).toBe('CR 1')
    expect(readout(8)?.note).toMatch(/Flying speeds are permitted/)
  })
})

describe('Druid proficiencies', () => {
  it('grants the complete 2014 Druid weapon list in mechanics', () => {
    expect([...DRUID_WEAPON_PROFICIENCIES]).toEqual([
      'clubs',
      'daggers',
      'darts',
      'javelins',
      'maces',
      'quarterstaffs',
      'scimitars',
      'sickles',
      'slings',
      'spears',
    ])
    const feature = DRUID_2014.features.find((row) => row.id === 'druid-proficiencies')
    const grant = feature?.mechanics?.find((row) => row.mechanicId === 'grant-proficiency')
    expect(grant?.params?.proficiencies).toEqual(['shields', ...DRUID_WEAPON_PROFICIENCIES])
    const resolved = featuresOf(landDruid(1)).find((row) => row.id === 'druid-proficiencies')
    const resolvedGrant = resolved?.mechanics.find((row) => row.mechanicId === 'grant-proficiency')
    expect(resolvedGrant?.params?.proficiencies).toEqual(['shields', ...DRUID_WEAPON_PROFICIENCIES])
  })
})

describe('Natural Recovery', () => {
  it('restores expended slots within half-level rounded up and not 6th or higher', () => {
    expect(naturalRecoveryBudget(2)).toBe(1)
    expect(naturalRecoveryBudget(3)).toBe(2)
    expect(naturalRecoveryBudget(5)).toBe(3)
    const sheet = landDruid(5)
    sheet.spellSlots[1] = { max: 4, used: 2 }
    sheet.spellSlots[2] = { max: 3, used: 1 }
    sheet.spellSlots[3] = { max: 2, used: 1 }
    expect(applyNaturalRecovery(sheet, DRUID_2014, { 1: 1 }).ok).toBe(false)
    sheet.slotRecoveryWindow = 'during-short-rest'
    const recovered = applyNaturalRecovery(sheet, DRUID_2014, { 1: 1, 2: 1 })
    expect(recovered.ok).toBe(true)
    if (!recovered.ok) return
    expect(recovered.state.spellSlots[1].used).toBe(1)
    expect(recovered.state.spellSlots[2].used).toBe(0)
    expect(recovered.state.classResourceUsage?.[DRUID_NATURAL_RECOVERY_ID]?.used).toBe(1)
    const again = applyNaturalRecovery(recovered.state, DRUID_2014, { 1: 1 })
    expect(again.ok).toBe(false)
    const sixth = applyNaturalRecovery(sheet, DRUID_2014, { 6: 1 })
    expect(sixth.ok).toBe(false)
    sheet.spellSlots[6] = { max: 1, used: 1 }
    expect(applyNaturalRecovery(sheet, DRUID_2014, { 3: 2 }).ok).toBe(false)
    const live = applyCharacterNaturalRecovery(sheet, RULESET_2014_5E, { 1: 1 })
    expect(live.ok).toBe(true)
    const long = applyCharacterRest(recovered.state, 'long', RULESET_2014_5E)
    expect(long.classResourceUsage?.[DRUID_NATURAL_RECOVERY_ID]?.used).toBe(0)
  })
})

describe('Druid preparation, subclass timing, and isolation', () => {
  it('prepares Druid-list spells and refuses Paladin-only spells', () => {
    const sheet = { ...landDruid(3), spellPreparationOpen: true }
    const entangle = selectPrepared(asSubject(sheet, DRUID_2014), DRUID_2014, 'entangle')
    expect(entangle.ok).toBe(true)
    const branding = selectPrepared(asSubject(sheet, DRUID_2014), DRUID_2014, 'branding-smite')
    expect(branding.ok).toBe(false)
    expect(isSpellOnList('druid', 'branding-smite')).toBe(false)
    expect(isSpellOnList('paladin', 'branding-smite')).toBe(true)
  })

  it('requires the circle at 2, not at 1', () => {
    const sheet = landDruid(1)
    const pending = requiredPendingChoices(asSubject(sheet, DRUID_2014), DRUID_2014)
    expect(pending.ok && pending.value.some((row) => row.choiceId === 'subclass')).toBe(false)
    const tooEarly = selectSubclass(asSubject(sheet, DRUID_2014), DRUID_2014, 'druid-land')
    expect(tooEarly.ok).toBe(false)
    const reached = applyEngineProgression(asSubject(sheet, DRUID_2014), DRUID_2014, {
      hpGained: 5,
      asiNotes: '',
      notes: '',
      date: '2026-12-17',
    })
    expect(reached.ok).toBe(true)
    if (!reached.ok) return
    const atTwo = requiredPendingChoices(asSubject(reached.state, DRUID_2014), DRUID_2014)
    expect(atTwo.ok && atTwo.value.some((row) => row.choiceId === 'subclass')).toBe(true)
    const land = selectSubclass(asSubject(reached.state, DRUID_2014), DRUID_2014, 'druid-land')
    expect(land.ok).toBe(true)
    if (!land.ok) return
    const bonus = selectChoice(asSubject(land.state, DRUID_2014), DRUID_2014, 'druid-land-bonus-cantrip', [
      'shillelagh',
    ])
    expect(bonus.ok).toBe(true)
  })

  it('does not change Adrik and round-trips usage', () => {
    const adrik = createDefaultAdrik()
    expect(adrik.identity.className).toBe('Cleric')
    expect(resolveClassAutomation(adrik, RULESET_2014_5E).kind).toBe('engine')
    const spent = mustSpend(landDruid(5), DRUID_WILD_SHAPE_ID)
    const backup = toBackup(spent, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    expect(backup.version).toBe(DATA_VERSION)
    const parsed = validateBackup(backup)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.character.classResourceUsage?.[DRUID_WILD_SHAPE_ID]?.used).toBe(1)
    const errors: string[] = []
    const roundTrip = parseCharacter(JSON.parse(JSON.stringify(parsed.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(roundTrip?.classResourceUsage?.[DRUID_WILD_SHAPE_ID]?.used).toBe(1)
    const created = createBlankCharacter({
      name: 'Ash',
      race: 'Human',
      className: 'Druid',
      subclass: 'Circle of the Land',
      level: 2,
      ruleset: RULESET_2014_5E,
      classId: 'druid',
      subclassId: 'druid-land',
    })
    expect(resolveClassAutomation(created, RULESET_2014_5E).kind).toBe('engine')
  })
})
