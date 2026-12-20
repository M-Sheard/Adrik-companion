import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../../../data/defaults.ts'
import { createDefaultAdrik } from '../../../data/adrikFixture.ts'
import { classCatalog, classDefinition, subclassDefinition } from '../../../data/classCatalog.ts'
import { DATA_VERSION, RULESET_2014_5E, RULESET_2024_5E } from '../../../types.ts'
import type { CharacterState, Equipment } from '../../../types.ts'
import {
  applyCharacterDiamondSoulReroll,
  applyCharacterRest,
  characterEffectiveAc,
  characterEquipmentAc,
  characterSavingThrowBonus,
  characterSavingThrowProficient,
  resolveClassAutomation,
} from '../../classAutomation.ts'
import { savingThrowBonus } from '../../calculations.ts'
import { wrapCharacter } from '../../characterLibrary.ts'
import { parseCharacter, toBackup, validateBackup } from '../../validate.ts'
import {
  applyEngineProgression,
  applyResourceRest,
  asSubject,
  engineReadiness,
  listClassResources,
  MONK_2014,
  MONK_KI_ID,
  MONK_WHOLENESS_ID,
  monkKiMaximumAt,
  monkMartialArtsDieAt,
  monkUnarmouredMovementAt,
  OPEN_HAND_2014,
  requiredPendingChoices,
  resolveFeatures,
  scalingReadoutsFromFeatures,
  selectSubclass,
  sheetForFixture,
  spendClassResource,
} from '../index.ts'
import { engineDefinitionFor, productionClassDefinitions } from './index.ts'

function gear(partial: Partial<Equipment> & Pick<Equipment, 'id' | 'name' | 'category'>): Equipment {
  return {
    description: '',
    notes: '',
    equipped: true,
    magicalBonus: 0,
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
    ...partial,
  }
}

function openHand(level: number, extra?: Partial<CharacterState>): CharacterState {
  const sheet = sheetForFixture(MONK_2014, {
    level,
    subclassId: level >= 3 ? 'monk-open-hand' : null,
    choices: { 'monk-class-skills': ['acrobatics', 'stealth'], 'monk-tools': ['smiths-tools'] },
    abilities: { str: 12, dex: 16, con: 14, wis: 16 },
    name: 'Synthetic Open Hand',
  })
  return extra ? { ...sheet, ...extra } : sheet
}

function featuresOf(state: CharacterState) {
  const result = resolveFeatures(asSubject(state, MONK_2014), MONK_2014)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  return result.ok ? result.value : []
}

function resourcesOf(state: CharacterState) {
  const result = listClassResources(asSubject(state, MONK_2014), MONK_2014)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function kiOf(state: CharacterState) {
  return resourcesOf(state).find((row) => row.id === MONK_KI_ID)
}

function mustSpend(state: CharacterState, id: string) {
  const result = spendClassResource(asSubject(state, MONK_2014), MONK_2014, id)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

function mustRest(state: CharacterState, rest: 'short' | 'long') {
  const result = applyResourceRest(asSubject(state, MONK_2014), MONK_2014, rest)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

describe('production 2014 Monk registry', () => {
  it('is engine-ready and registered only for 2014', () => {
    const ready = engineReadiness(MONK_2014)
    expect(ready.ok, ready.ok ? '' : ready.errors.join('; ')).toBe(true)
    expect(MONK_2014.origin).toBe('production')
    expect(MONK_2014.hitDie).toBe(8)
    expect(MONK_2014.savingThrows).toEqual(['str', 'dex'])
    expect(MONK_2014.progression).toHaveLength(20)
    expect(engineDefinitionFor('monk', RULESET_2014_5E)).toBe(MONK_2014)
    expect(engineDefinitionFor('monk', RULESET_2024_5E)).toBeNull()
    expect(productionClassDefinitions().includes(MONK_2014)).toBe(true)
    expect(classDefinition('monk', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('monk', 'monk-open-hand', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('monk', 'monk-shadow', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('monk', 'monk-four-elements', RULESET_2014_5E)?.implemented).toBe(true)
    expect(OPEN_HAND_2014.implemented).toBe(true)
    expect(classCatalog(RULESET_2024_5E)).toEqual([])
  })
})

describe('2014 Monk progression 1–20', () => {
  it('unlocks class features, Ki, Martial Arts die, and Open Hand features at the PHB levels', () => {
    const at = (level: number) => featuresOf(openHand(level)).map((row) => row.id)
    expect(at(1)).toEqual(
      expect.arrayContaining(['monk-proficiencies', 'monk-unarmoured-defence', 'monk-martial-arts']),
    )
    expect(at(1)).not.toContain('monk-ki')
    expect(at(2)).toEqual(
      expect.arrayContaining([
        'monk-ki',
        'monk-flurry-of-blows',
        'monk-patient-defense',
        'monk-step-of-the-wind',
        'monk-unarmoured-movement',
      ]),
    )
    expect(at(3)).toEqual(
      expect.arrayContaining(['monk-monastic-tradition', 'monk-deflect-missiles', 'monk-open-hand-technique']),
    )
    expect(at(4)).toEqual(expect.arrayContaining(['monk-asi-4', 'monk-slow-fall']))
    expect(at(5)).toEqual(expect.arrayContaining(['monk-extra-attack', 'monk-stunning-strike']))
    expect(at(6)).toEqual(expect.arrayContaining(['monk-ki-empowered-strikes', 'monk-open-hand-wholeness']))
    expect(at(7)).toEqual(expect.arrayContaining(['monk-evasion', 'monk-stillness-of-mind']))
    expect(at(8)).toContain('monk-asi-8')
    expect(at(9)).toContain('monk-unarmoured-movement-9')
    expect(at(10)).toContain('monk-purity-of-body')
    expect(at(11)).toContain('monk-open-hand-tranquility')
    expect(at(12)).toContain('monk-asi-12')
    expect(at(13)).toContain('monk-tongue-of-the-sun-and-moon')
    expect(at(14)).toContain('monk-diamond-soul')
    expect(at(15)).toContain('monk-timeless-body')
    expect(at(16)).toContain('monk-asi-16')
    expect(at(17)).toContain('monk-open-hand-quivering-palm')
    expect(at(18)).toContain('monk-empty-body')
    expect(at(19)).toContain('monk-asi-19')
    expect(at(20)).toContain('monk-perfect-self')

    expect(featuresOf(openHand(3)).find((row) => row.id === 'monk-open-hand-technique')?.description).toMatch(
      /Knock prone/i,
    )
    expect(featuresOf(openHand(3)).find((row) => row.id === 'monk-open-hand-technique')?.description).toMatch(/Push/)
    expect(featuresOf(openHand(3)).find((row) => row.id === 'monk-open-hand-technique')?.description).toMatch(
      /No reactions/,
    )
    expect(featuresOf(openHand(3)).find((row) => row.id === 'monk-open-hand-technique')?.description).toMatch(
      /does not resolve/,
    )

    for (let level = 1; level <= 20; level += 1) {
      const sheet = openHand(level)
      expect(sheet.hitDice.die).toBe(8)
      const ki = kiOf(sheet)
      const kiMax = monkKiMaximumAt(level)
      if (kiMax === 0) expect(ki).toBeUndefined()
      else expect(ki?.max).toBe(kiMax)
      expect(monkMartialArtsDieAt(level)).toBe(level >= 17 ? 'd10' : level >= 11 ? 'd8' : level >= 5 ? 'd6' : 'd4')
      if (level >= 2) {
        expect(monkUnarmouredMovementAt(level)).toBe(
          level >= 18 ? 30 : level >= 14 ? 25 : level >= 10 ? 20 : level >= 6 ? 15 : 10,
        )
      }
      const wholeness = resourcesOf(sheet).find((row) => row.id === MONK_WHOLENESS_ID)
      if (level < 6) expect(wholeness).toBeUndefined()
      else expect(wholeness?.max).toBe(1)
    }
  })

  it('levels 1–20 through the engine and selects Open Hand at 3', () => {
    let sheet = sheetForFixture(MONK_2014, {
      level: 1,
      subclassId: null,
      choices: { 'monk-class-skills': ['acrobatics', 'stealth'], 'monk-tools': ['smiths-tools'] },
      abilities: { dex: 16, wis: 16 },
      name: 'Level-up Open Hand',
    })
    for (let to = 2; to <= 20; to += 1) {
      const applied = applyEngineProgression(asSubject(sheet, MONK_2014), MONK_2014, {
        hpGained: 5,
        asiNotes: '',
        notes: `to ${to}`,
        date: '2026-12-17',
      })
      expect(applied.ok, applied.ok ? '' : applied.errors.join('; ')).toBe(true)
      if (!applied.ok) return
      sheet = applied.state
      expect(sheet.identity.level).toBe(to)
      expect(sheet.hitDice.die).toBe(8)
      expect(sheet.hitDice.max).toBe(to)
      if (to === 3) {
        const chosen = selectSubclass(asSubject(sheet, MONK_2014), MONK_2014, 'monk-open-hand')
        expect(chosen.ok).toBe(true)
        if (!chosen.ok) return
        sheet = chosen.state
      }
    }
    expect(sheet.progression.history).toHaveLength(19)
    expect(kiOf(sheet)?.max).toBe(20)
    expect(featuresOf(sheet).some((row) => row.id === 'monk-open-hand-quivering-palm')).toBe(true)
  })

  it('does not require a subclass until 3rd level and keeps Shadow stored-only', () => {
    const sheet = sheetForFixture(MONK_2014, {
      level: 2,
      subclassId: null,
      choices: { 'monk-class-skills': ['acrobatics', 'stealth'], 'monk-tools': ['smiths-tools'] },
    })
    const pending = requiredPendingChoices(asSubject(sheet, MONK_2014), MONK_2014)
    expect(pending.ok).toBe(true)
    if (pending.ok) {
      expect(pending.value.some((row) => row.choiceId === 'subclass')).toBe(false)
    }
    const tooEarly = selectSubclass(asSubject(sheet, MONK_2014), MONK_2014, 'monk-open-hand')
    expect(tooEarly.ok).toBe(false)
    const reached = applyEngineProgression(asSubject(sheet, MONK_2014), MONK_2014, {
      hpGained: 5,
      asiNotes: '',
      notes: '',
      date: '2026-12-17',
    })
    expect(reached.ok).toBe(true)
    if (!reached.ok) return
    const shadow = selectSubclass(asSubject(reached.state, MONK_2014), MONK_2014, 'monk-shadow')
    expect(shadow.ok).toBe(true)
    if (!shadow.ok) return
    const ids = featuresOf(shadow.state).map((row) => row.id)
    expect(ids).toContain('monk-monastic-tradition')
    expect(ids).not.toContain('monk-open-hand-technique')
    expect(ids).not.toContain('monk-open-hand-wholeness')
  })
})

describe('Ki maximums, short-rest recovery, and Martial Arts die', () => {
  it('sets Ki equal to Monk level from 2nd level and restores it on a short rest', () => {
    expect(kiOf(openHand(1))).toBeUndefined()
    const sheet = openHand(5)
    expect(kiOf(sheet)?.max).toBe(5)
    const spent = mustSpend(mustSpend(sheet, MONK_KI_ID), MONK_KI_ID)
    expect(spent.classResourceUsage?.[MONK_KI_ID]?.used).toBe(2)
    const short = mustRest(spent, 'short')
    expect(short.classResourceUsage?.[MONK_KI_ID]?.used).toBe(0)
    const spentAgain = mustSpend(mustSpend(sheet, MONK_KI_ID), MONK_KI_ID)
    expect(applyCharacterRest(spentAgain, 'short', RULESET_2014_5E).classResourceUsage?.[MONK_KI_ID]?.used).toBe(0)
    expect(applyCharacterRest(spentAgain, 'long', RULESET_2014_5E).classResourceUsage?.[MONK_KI_ID]?.used).toBe(0)
    const whole = openHand(6)
    const spentWhole = mustSpend(whole, MONK_WHOLENESS_ID)
    expect(spentWhole.classResourceUsage?.[MONK_WHOLENESS_ID]?.used).toBe(1)
    expect(applyCharacterRest(spentWhole, 'short', RULESET_2014_5E).classResourceUsage?.[MONK_WHOLENESS_ID]?.used).toBe(1)
    expect(applyCharacterRest(spentWhole, 'long', RULESET_2014_5E).classResourceUsage?.[MONK_WHOLENESS_ID]?.used).toBe(0)
  })

  it('shows Martial Arts die and Unarmoured Movement through the shared scaling readout', () => {
    const atOne = scalingReadoutsFromFeatures(featuresOf(openHand(1)), 1)
    expect(atOne.some((row) => row.title === 'Martial Arts die' && row.value === 'd4')).toBe(true)
    const atFive = scalingReadoutsFromFeatures(featuresOf(openHand(5)), 5)
    expect(atFive.some((row) => row.title === 'Martial Arts die' && row.value === 'd6')).toBe(true)
    const atEleven = scalingReadoutsFromFeatures(featuresOf(openHand(11)), 11)
    expect(atEleven.some((row) => row.title === 'Martial Arts die' && row.value === 'd8')).toBe(true)
    const atSeventeen = scalingReadoutsFromFeatures(featuresOf(openHand(17)), 17)
    expect(atSeventeen.some((row) => row.title === 'Martial Arts die' && row.value === 'd10')).toBe(true)
    const movement = scalingReadoutsFromFeatures(featuresOf(openHand(6)), 6)
    expect(movement.some((row) => row.title === 'Unarmoured Movement' && row.value === '+15 ft')).toBe(true)
  })
})

describe('Monk Unarmoured Defence, armour, shields, and AC override', () => {
  it('uses 10 + Dex + Wis unarmoured, drops Wisdom while a shield is equipped, and uses armour when worn', () => {
    const base = openHand(1)
    expect(characterEffectiveAc(base, RULESET_2014_5E)).toBe(16)
    const withShield = {
      ...base,
      equipment: [gear({ id: 's', name: 'Shield', category: 'shield' })],
    }
    expect(characterEffectiveAc(withShield, RULESET_2014_5E)).toBe(15)
    expect(characterEquipmentAc(withShield, RULESET_2014_5E).breakdown.join(' ')).not.toMatch(/Wisdom/)
    const leather = {
      ...base,
      equipment: [
        gear({
          id: 'l',
          name: 'Leather',
          category: 'armor',
          armorKind: 'light',
          armorBase: 11,
        }),
      ],
    }
    expect(characterEffectiveAc(leather, RULESET_2014_5E)).toBe(14)
    const leatherShield = {
      ...base,
      equipment: [
        gear({ id: 'l', name: 'Leather', category: 'armor', armorKind: 'light', armorBase: 11 }),
        gear({ id: 's', name: 'Shield', category: 'shield' }),
      ],
    }
    expect(characterEffectiveAc(leatherShield, RULESET_2014_5E)).toBe(16)
    const overridden = { ...base, ac: 19, overrides: { ...base.overrides, ac: true } }
    expect(characterEffectiveAc(overridden, RULESET_2014_5E)).toBe(19)
  })

  it('does not change Adrik’s confirmed AC', () => {
    const adrik = createDefaultAdrik()
    expect(characterEffectiveAc(adrik, RULESET_2014_5E)).toBe(18)
    expect(characterEquipmentAc(adrik, RULESET_2014_5E).total).toBe(16)
  })
})

describe('Diamond Soul', () => {
  it('grants all six saves at 14 without rewriting independent ticks', () => {
    const thirteen = openHand(13)
    expect(characterSavingThrowProficient(thirteen, RULESET_2014_5E, 'wis')).toBe(false)
    expect(characterSavingThrowProficient(thirteen, RULESET_2014_5E, 'con')).toBe(false)
    const fourteen = openHand(14)
    expect(fourteen.savingThrowProficiency.wis).toBe(false)
    expect(fourteen.savingThrowProficiency.str).toBe(false)
    for (const ability of ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const) {
      expect(characterSavingThrowProficient(fourteen, RULESET_2014_5E, ability), ability).toBe(true)
      expect(characterSavingThrowBonus(fourteen, RULESET_2014_5E, ability)).toBe(
        savingThrowBonus({ ...fourteen, savingThrowProficiency: { ...fourteen.savingThrowProficiency, [ability]: true } }, ability),
      )
    }
    expect(applyCharacterDiamondSoulReroll(thirteen, RULESET_2014_5E).ok).toBe(false)
    const reroll = applyCharacterDiamondSoulReroll(fourteen, RULESET_2014_5E)
    expect(reroll.ok, reroll.ok ? '' : reroll.errors.join('; ')).toBe(true)
    if (!reroll.ok) return
    expect(kiOf(reroll.state)?.remaining).toBe(13)
    const empty = { ...fourteen, classResourceUsage: { [MONK_KI_ID]: { used: 14 } } }
    expect(applyCharacterDiamondSoulReroll(empty, RULESET_2014_5E).ok).toBe(false)
  })

  it('does not grant Monk saves to Adrik and leaves his Wis/Cha ticks alone', () => {
    const adrik = createDefaultAdrik()
    expect(adrik.savingThrowProficiency).toEqual({
      str: false,
      dex: false,
      con: false,
      int: false,
      wis: true,
      cha: true,
    })
    expect(characterSavingThrowProficient(adrik, RULESET_2014_5E, 'wis')).toBe(true)
    expect(characterSavingThrowProficient(adrik, RULESET_2014_5E, 'cha')).toBe(true)
    expect(characterSavingThrowProficient(adrik, RULESET_2014_5E, 'str')).toBe(false)
    expect(characterSavingThrowProficient(adrik, RULESET_2014_5E, 'con')).toBe(false)
    expect(applyCharacterDiamondSoulReroll(adrik, RULESET_2014_5E).ok).toBe(false)
  })
})

describe('Monk creation, saving, and backup', () => {
  it('creates a 2014 Open Hand Monk through the live dispatcher', () => {
    const sheet = createBlankCharacter({
      name: 'Sora',
      race: 'Human',
      className: 'Monk',
      subclass: 'Way of the Open Hand',
      level: 3,
      ruleset: RULESET_2014_5E,
      classId: 'monk',
      subclassId: 'monk-open-hand',
    })
    expect(resolveClassAutomation(sheet, RULESET_2014_5E).kind).toBe('engine')
    expect(sheet.hitDice.die).toBe(8)
    expect(featuresOf(sheet).map((row) => row.id)).toContain('monk-open-hand-technique')
  })

  it('round-trips Ki usage through backup and restore', () => {
    const original = openHand(8)
    const spent = mustSpend(original, MONK_KI_ID)
    const backup = toBackup(spent, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    expect(backup.version).toBe(DATA_VERSION)
    const parsed = validateBackup(backup)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.character.classes[0]?.classId).toBe('monk')
    expect(parsed.character.classes[0]?.subclassId).toBe('monk-open-hand')
    expect(parsed.character.classResourceUsage?.[MONK_KI_ID]?.used).toBe(1)
    const errors: string[] = []
    const roundTrip = parseCharacter(JSON.parse(JSON.stringify(parsed.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(roundTrip?.classResourceUsage?.[MONK_KI_ID]?.used).toBe(1)
    const wrapped = wrapCharacter(parsed.character, { ruleset: RULESET_2014_5E })
    expect(wrapped.ruleset).toBe(RULESET_2014_5E)
    expect(applyCharacterRest(parsed.character, 'short', RULESET_2014_5E).classResourceUsage?.[MONK_KI_ID]?.used).toBe(0)
  })
})
