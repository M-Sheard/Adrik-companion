import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../../../data/defaults.ts'
import { createDefaultAdrik } from '../../../data/adrikFixture.ts'
import { classCatalog, classDefinition, subclassDefinition } from '../../../data/classCatalog.ts'
import { DATA_VERSION, RULESET_2014_5E, RULESET_2024_5E } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import { parseCharacter, toBackup, validateBackup } from '../../validate.ts'
import { applyLongRest, applyShortRest } from '../../resources.ts'
import {
  applyEngineProgression,
  applyResourceRest,
  asSubject,
  BATTLE_MASTER_2014,
  BATTLE_MASTER_MANEUVERS,
  battleMasterManeuverCountAt,
  battleMasterSuperiorityDiceAt,
  engineReadiness,
  FIGHTER_2014,
  FIGHTER_ACTION_SURGE_ID,
  FIGHTER_BM_SUPERIORITY_DICE_ID,
  FIGHTER_INDOMITABLE_ID,
  FIGHTER_SECOND_WIND_ID,
  fighterActionSurgeUsesAt,
  fighterIndomitableUsesAt,
  listClassResources,
  requiredPendingChoices,
  resolveChoices,
  resolveFeatures,
  restoreClassResource,
  selectChoice,
  selectSubclass,
  sheetForFixture,
  spendClassResource,
  superiorityDieAt,
} from '../index.ts'
import { engineDefinitionFor, productionClassDefinitions } from './index.ts'

function battleMaster(level: number, extra?: Partial<CharacterState>): CharacterState {
  const pick = battleMasterManeuverCountAt(level)
  const maneuvers = BATTLE_MASTER_MANEUVERS.slice(0, pick).map((row) => row.id)
  const sheet = sheetForFixture(FIGHTER_2014, {
    level,
    subclassId: level >= 3 ? 'fighter-battle-master' : null,
    choices: {
      'fighter-class-skills': ['athletics', 'perception'],
      'fighter-fighting-style': ['defense'],
      ...(level >= 3
        ? {
            'fighter-bm-combat-superiority': maneuvers,
            'fighter-bm-student-of-war': ['smiths-tools'],
          }
        : {}),
    },
    abilities: { str: 16, dex: 14, con: 14 },
    name: 'Synthetic Battle Master',
  })
  return extra ? { ...sheet, ...extra } : sheet
}

function featuresOf(state: CharacterState) {
  const result = resolveFeatures(asSubject(state, FIGHTER_2014), FIGHTER_2014)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  return result.ok ? result.value : []
}

function resourcesOf(state: CharacterState) {
  const result = listClassResources(asSubject(state, FIGHTER_2014), FIGHTER_2014)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function mustSpend(state: CharacterState, id: string) {
  const result = spendClassResource(asSubject(state, FIGHTER_2014), FIGHTER_2014, id)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

function mustRest(state: CharacterState, rest: 'short' | 'long') {
  const result = applyResourceRest(asSubject(state, FIGHTER_2014), FIGHTER_2014, rest)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

function mustSelect(state: CharacterState, featureId: string, optionIds: string[]) {
  const result = selectChoice(asSubject(state, FIGHTER_2014), FIGHTER_2014, featureId, optionIds)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  return result.ok ? result.state : state
}

describe('production 2014 Fighter registry', () => {
  it('is engine-ready and registered only for 2014', () => {
    const ready = engineReadiness(FIGHTER_2014)
    expect(ready.ok, ready.ok ? '' : ready.errors.join('; ')).toBe(true)
    expect(FIGHTER_2014.origin).toBe('production')
    expect(FIGHTER_2014.progression).toHaveLength(20)
    expect(engineDefinitionFor('fighter', RULESET_2014_5E)).toBe(FIGHTER_2014)
    expect(engineDefinitionFor('fighter', RULESET_2024_5E)).toBeNull()
    expect(productionClassDefinitions().includes(FIGHTER_2014)).toBe(true)
    expect(classDefinition('fighter', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('fighter', 'fighter-battle-master', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('fighter', 'fighter-champion', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('fighter', 'fighter-eldritch-knight', RULESET_2014_5E)?.implemented).toBe(true)
    expect(BATTLE_MASTER_2014.implemented).toBe(true)
    expect(classCatalog(RULESET_2024_5E)).toEqual([])
  })
})

  it('excludes a racial or background skill proficiency from Fighter skill choices', () => {
    const base = sheetForFixture(FIGHTER_2014, { level: 2, name: 'Skill overlap' })
    const state = {
      ...base,
      skillProficiency: { ...base.skillProficiency, perception: true },
    }
    const pending = requiredPendingChoices(asSubject(state, FIGHTER_2014), FIGHTER_2014)
    const skills = pending.find((choice) => choice.featureId === 'fighter-class-skills')
    expect(skills?.eligibleOptionIds).not.toContain('perception')
    const duplicate = selectChoice(asSubject(state, FIGHTER_2014), FIGHTER_2014, 'fighter-class-skills', ['perception', 'athletics'])
    expect(duplicate.ok).toBe(false)
  })

describe('2014 Fighter progression 1–20', () => {
  it('unlocks class features, ASI, Extra Attack, and resources at the PHB levels', () => {
    const at = (level: number) => featuresOf(battleMaster(level)).map((row) => row.id)
    expect(at(1)).toEqual(
      expect.arrayContaining(['fighter-proficiencies', 'fighter-fighting-style', 'fighter-second-wind']),
    )
    expect(at(1)).not.toContain('fighter-action-surge')
    expect(at(2)).toContain('fighter-action-surge')
    expect(at(3)).toEqual(
      expect.arrayContaining([
        'fighter-martial-archetype',
        'fighter-bm-combat-superiority',
        'fighter-bm-student-of-war',
      ]),
    )
    expect(at(4)).toContain('fighter-asi-4')
    expect(at(5)).toContain('fighter-extra-attack')
    expect(at(6)).toContain('fighter-asi-6')
    expect(at(8)).toContain('fighter-asi-8')
    expect(at(9)).toContain('fighter-indomitable')
    expect(at(11)).toContain('fighter-extra-attack-11')
    expect(at(12)).toContain('fighter-asi-12')
    expect(at(13)).toContain('fighter-indomitable-13')
    expect(at(14)).toContain('fighter-asi-14')
    expect(at(16)).toContain('fighter-asi-16')
    expect(at(17)).toEqual(expect.arrayContaining(['fighter-action-surge-17', 'fighter-indomitable-17']))
    expect(at(19)).toContain('fighter-asi-19')
    expect(at(20)).toContain('fighter-extra-attack-20')
    expect(at(7)).toContain('fighter-bm-know-your-enemy')
    expect(at(10)).toContain('fighter-bm-improved-combat-superiority')
    expect(at(15)).toContain('fighter-bm-relentless')
    expect(at(18)).toContain('fighter-bm-improved-combat-superiority-18')

    for (let level = 1; level <= 20; level += 1) {
      const sheet = battleMaster(level)
      expect(sheet.hitDice.die).toBe(10)
      const secondWind = resourcesOf(sheet).find((row) => row.id === FIGHTER_SECOND_WIND_ID)
      expect(secondWind?.max).toBe(1)
      const surge = resourcesOf(sheet).find((row) => row.id === FIGHTER_ACTION_SURGE_ID)
      const surgeMax = fighterActionSurgeUsesAt(level)
      if (surgeMax === 0) expect(surge).toBeUndefined()
      else expect(surge?.max).toBe(surgeMax)
      const indomitable = resourcesOf(sheet).find((row) => row.id === FIGHTER_INDOMITABLE_ID)
      const indomitableMax = fighterIndomitableUsesAt(level)
      if (indomitableMax === 0) expect(indomitable).toBeUndefined()
      else expect(indomitable?.max).toBe(indomitableMax)
      const dice = resourcesOf(sheet).find((row) => row.id === FIGHTER_BM_SUPERIORITY_DICE_ID)
      if (level < 3) expect(dice).toBeUndefined()
      else expect(dice?.max).toBe(battleMasterSuperiorityDiceAt(level))
    }
  })

  it('levels 1–20 through the engine with Fighting Style, subclass, and maneuvers', () => {
    let sheet = sheetForFixture(FIGHTER_2014, {
      level: 1,
      subclassId: null,
      abilities: { str: 16, con: 14 },
      name: 'Level-up Battle Master',
    })
    sheet = mustSelect(sheet, 'fighter-class-skills', ['athletics', 'perception'])
    sheet = mustSelect(sheet, 'fighter-fighting-style', ['archery'])
    for (let to = 2; to <= 20; to += 1) {
      const applied = applyEngineProgression(asSubject(sheet, FIGHTER_2014), FIGHTER_2014, {
        hpGained: 7,
        asiNotes: '',
        notes: `to ${to}`,
        date: '2026-12-17',
      })
      expect(applied.ok, applied.ok ? '' : applied.errors.join('; ')).toBe(true)
      if (!applied.ok) return
      sheet = applied.state
      expect(sheet.identity.level).toBe(to)
      expect(sheet.hitDice.die).toBe(10)
      expect(sheet.hitDice.max).toBe(to)
      if (to === 3) {
        const chosen = selectSubclass(asSubject(sheet, FIGHTER_2014), FIGHTER_2014, 'fighter-battle-master')
        expect(chosen.ok).toBe(true)
        if (!chosen.ok) return
        sheet = chosen.state
        sheet = mustSelect(sheet, 'fighter-bm-student-of-war', ['smiths-tools'])
        sheet = mustSelect(
          sheet,
          'fighter-bm-combat-superiority',
          BATTLE_MASTER_MANEUVERS.slice(0, 3).map((row) => row.id),
        )
      }
      if (to === 7 || to === 10 || to === 15) {
        const pick = battleMasterManeuverCountAt(to)
        sheet = mustSelect(
          sheet,
          'fighter-bm-combat-superiority',
          BATTLE_MASTER_MANEUVERS.slice(0, pick).map((row) => row.id),
        )
      }
    }
    expect(sheet.progression.history).toHaveLength(19)
    expect(resourcesOf(sheet).find((row) => row.id === FIGHTER_ACTION_SURGE_ID)?.max).toBe(2)
    expect(resourcesOf(sheet).find((row) => row.id === FIGHTER_INDOMITABLE_ID)?.max).toBe(3)
    expect(resourcesOf(sheet).find((row) => row.id === FIGHTER_BM_SUPERIORITY_DICE_ID)?.max).toBe(6)
    expect(superiorityDieAt(20)).toBe('d12')
    expect(featuresOf(sheet).some((row) => row.id === 'fighter-extra-attack-20')).toBe(true)
  })
})

describe('Fighting Style and Battle Master maneuvers', () => {
  it('requires Fighting Style at level 1 and rejects unknown styles', () => {
    const sheet = sheetForFixture(FIGHTER_2014, { level: 1, subclassId: null })
    const pending = requiredPendingChoices(asSubject(sheet, FIGHTER_2014), FIGHTER_2014)
    expect(pending.ok).toBe(true)
    if (!pending.ok) return
    expect(pending.value.some((row) => row.featureId === 'fighter-fighting-style')).toBe(true)
    const blocked = applyEngineProgression(asSubject(sheet, FIGHTER_2014), FIGHTER_2014, {
      hpGained: 7,
      asiNotes: '',
      notes: '',
      date: '2026-12-17',
    })
    expect(blocked.ok).toBe(false)
    const invalid = selectChoice(asSubject(sheet, FIGHTER_2014), FIGHTER_2014, 'fighter-fighting-style', ['sneak'])
    expect(invalid.ok).toBe(false)
    const chosen = mustSelect(sheet, 'fighter-fighting-style', ['defense'])
    expect(chosen.classes[0]?.choices['fighter-fighting-style']).toEqual(['defense'])
  })

  it('does not require a subclass until the character is already 3rd level', () => {
    const sheet = mustSelect(
      mustSelect(sheetForFixture(FIGHTER_2014, { level: 2, subclassId: null }), 'fighter-class-skills', [
        'athletics',
        'perception',
      ]),
      'fighter-fighting-style',
      ['dueling'],
    )
    const pending = requiredPendingChoices(asSubject(sheet, FIGHTER_2014), FIGHTER_2014)
    expect(pending.ok).toBe(true)
    if (pending.ok) {
      expect(pending.value.some((row) => row.choiceId === 'subclass')).toBe(false)
    }
    const tooEarly = selectSubclass(asSubject(sheet, FIGHTER_2014), FIGHTER_2014, 'fighter-battle-master')
    expect(tooEarly.ok).toBe(false)
    const reached = applyEngineProgression(asSubject(sheet, FIGHTER_2014), FIGHTER_2014, {
      hpGained: 7,
      asiNotes: '',
      notes: '',
      date: '2026-12-17',
    })
    expect(reached.ok).toBe(true)
    if (!reached.ok) return
    expect(reached.state.identity.level).toBe(3)
    const atThree = requiredPendingChoices(asSubject(reached.state, FIGHTER_2014), FIGHTER_2014)
    expect(atThree.ok).toBe(true)
    if (atThree.ok) {
      expect(atThree.value.some((row) => row.choiceId === 'subclass')).toBe(true)
    }
  })

  it('grows maneuver picks at 3, 7, 10, and 15 and allows replacement within the cap', () => {
    expect(battleMasterManeuverCountAt(3)).toBe(3)
    expect(battleMasterManeuverCountAt(7)).toBe(5)
    expect(battleMasterManeuverCountAt(10)).toBe(7)
    expect(battleMasterManeuverCountAt(15)).toBe(9)
    const three = battleMaster(3)
    const status = resolveChoices(asSubject(three, FIGHTER_2014), FIGHTER_2014)
    expect(status.ok).toBe(true)
    if (!status.ok) return
    const maneuvers = status.value.find((row) => row.featureId === 'fighter-bm-combat-superiority')
    expect(maneuvers?.pick).toBe(3)
    expect(maneuvers?.kind).toBe('completed')
    const extra = selectChoice(
      asSubject(three, FIGHTER_2014),
      FIGHTER_2014,
      'fighter-bm-combat-superiority',
      BATTLE_MASTER_MANEUVERS.slice(0, 4).map((row) => row.id),
    )
    expect(extra.ok).toBe(false)
    const seven = battleMaster(7)
    const sevenChoices = resolveChoices(asSubject(seven, FIGHTER_2014), FIGHTER_2014)
    expect(sevenChoices.ok).toBe(true)
    if (!sevenChoices.ok) return
    expect(sevenChoices.value.find((row) => row.featureId === 'fighter-bm-combat-superiority')?.pick).toBe(5)
    const replaced = mustSelect(
      seven,
      'fighter-bm-combat-superiority',
      ['trip-attack', ...BATTLE_MASTER_MANEUVERS.slice(1, 5).map((row) => row.id)],
    )
    expect(replaced.classes[0]?.choices['fighter-bm-combat-superiority']).toContain('trip-attack')
  })

  it('stores Champion without Battle Master features or dice', () => {
    const sheet = sheetForFixture(FIGHTER_2014, {
      level: 5,
      subclassId: 'fighter-champion',
      choices: { 'fighter-fighting-style': ['archery'] },
    })
    const ids = featuresOf(sheet).map((row) => row.id)
    expect(ids).not.toContain('fighter-bm-combat-superiority')
    expect(resourcesOf(sheet).map((row) => row.id)).not.toContain(FIGHTER_BM_SUPERIORITY_DICE_ID)
    expect(resourcesOf(sheet).map((row) => row.id)).toEqual(
      expect.arrayContaining([FIGHTER_SECOND_WIND_ID, FIGHTER_ACTION_SURGE_ID]),
    )
  })
})

describe('Fighter resources, rests, and persistence', () => {
  it('spends and restores Second Wind, Action Surge, Indomitable, and Superiority Dice', () => {
    const sheet = battleMaster(17)
    expect(resourcesOf(sheet).find((row) => row.id === FIGHTER_ACTION_SURGE_ID)?.max).toBe(2)
    expect(resourcesOf(sheet).find((row) => row.id === FIGHTER_INDOMITABLE_ID)?.max).toBe(3)
    expect(resourcesOf(sheet).find((row) => row.id === FIGHTER_BM_SUPERIORITY_DICE_ID)?.max).toBe(6)
    const spentWind = mustSpend(sheet, FIGHTER_SECOND_WIND_ID)
    const spentSurge = mustSpend(mustSpend(spentWind, FIGHTER_ACTION_SURGE_ID), FIGHTER_ACTION_SURGE_ID)
    const spentIndomitable = mustSpend(spentSurge, FIGHTER_INDOMITABLE_ID)
    const spentDice = mustSpend(spentIndomitable, FIGHTER_BM_SUPERIORITY_DICE_ID)
    expect(spentDice.classResourceUsage?.[FIGHTER_SECOND_WIND_ID]?.used).toBe(1)
    expect(spentDice.classResourceUsage?.[FIGHTER_ACTION_SURGE_ID]?.used).toBe(2)
    expect(spentDice.classResourceUsage?.[FIGHTER_INDOMITABLE_ID]?.used).toBe(1)
    expect(spentDice.classResourceUsage?.[FIGHTER_BM_SUPERIORITY_DICE_ID]?.used).toBe(1)
    expect(spentDice.channelDivinity).toEqual({ max: 0, used: 0 })
    const short = mustRest(spentDice, 'short')
    expect(short.classResourceUsage?.[FIGHTER_SECOND_WIND_ID]?.used).toBe(0)
    expect(short.classResourceUsage?.[FIGHTER_ACTION_SURGE_ID]?.used).toBe(0)
    expect(short.classResourceUsage?.[FIGHTER_BM_SUPERIORITY_DICE_ID]?.used).toBe(0)
    expect(short.classResourceUsage?.[FIGHTER_INDOMITABLE_ID]?.used).toBe(1)
    const long = mustRest(short, 'long')
    expect(long.classResourceUsage?.[FIGHTER_INDOMITABLE_ID]?.used).toBe(0)
    const restored = restoreClassResource(asSubject(spentDice, FIGHTER_2014), FIGHTER_2014, FIGHTER_BM_SUPERIORITY_DICE_ID)
    expect(restored.ok).toBe(true)
    if (restored.ok) {
      expect(restored.state.classResourceUsage?.[FIGHTER_BM_SUPERIORITY_DICE_ID]?.used).toBe(0)
    }
  })

  it('round-trips a Battle Master through backup and live rest helpers', () => {
    const original = battleMaster(9)
    const spent = mustSpend(mustSpend(original, FIGHTER_SECOND_WIND_ID), FIGHTER_INDOMITABLE_ID)
    const backup = toBackup(spent, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    expect(backup.version).toBe(DATA_VERSION)
    const parsed = validateBackup(backup)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.character.classes[0]?.classId).toBe('fighter')
    expect(parsed.character.classes[0]?.subclassId).toBe('fighter-battle-master')
    expect(parsed.character.classes[0]?.choices['fighter-fighting-style']).toEqual(['defense'])
    expect(parsed.character.classResourceUsage?.[FIGHTER_SECOND_WIND_ID]?.used).toBe(1)
    const errors: string[] = []
    const roundTrip = parseCharacter(JSON.parse(JSON.stringify(parsed.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(roundTrip?.classes[0]?.choices['fighter-bm-combat-superiority']?.length).toBe(5)
    const short = applyShortRest(parsed.character)
    expect(short.classResourceUsage?.[FIGHTER_SECOND_WIND_ID]?.used).toBe(1)
    const engineShort = mustRest(parsed.character, 'short')
    expect(engineShort.classResourceUsage?.[FIGHTER_SECOND_WIND_ID]?.used).toBe(0)
    expect(engineShort.classResourceUsage?.[FIGHTER_INDOMITABLE_ID]?.used).toBe(1)
    const long = applyLongRest(engineShort, true, false, RULESET_2014_5E)
    expect(long.classResourceUsage?.[FIGHTER_INDOMITABLE_ID]?.used).toBe(1)
  })

  it('does not alter an existing Cleric record', () => {
    const adrik = createDefaultAdrik()
    expect(adrik.identity.level).toBe(5)
    expect(adrik.classes[0]?.classId).toBe('cleric')
    expect(engineDefinitionFor('cleric', RULESET_2014_5E)?.id).toBe('cleric')
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: 'Battle Master',
      level: 3,
      ruleset: RULESET_2014_5E,
    })
    expect(fighter.classes[0]?.classId).toBe('fighter')
    expect(fighter.hitDice.die).toBe(10)
    expect(adrik.maxHp).toBe(38)
    expect(fighter.maxHp).toBe(22)
  })
})
