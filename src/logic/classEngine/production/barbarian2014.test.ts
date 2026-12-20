import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../../../data/defaults.ts'
import { createDefaultAdrik } from '../../../data/adrikFixture.ts'
import { classCatalog, classDefinition, subclassDefinition } from '../../../data/classCatalog.ts'
import { DATA_VERSION, RULESET_2014_5E, RULESET_2024_5E } from '../../../types.ts'
import type { CharacterState, Equipment } from '../../../types.ts'
import {
  applyCharacterRest,
  characterEffectiveAc,
  characterEquipmentAc,
  resolveClassAutomation,
} from '../../classAutomation.ts'
import { effectiveAc } from '../../calculations.ts'
import { wrapCharacter } from '../../characterLibrary.ts'
import { parseCharacter, toBackup, validateBackup } from '../../validate.ts'
import {
  applyEngineProgression,
  applyResourceRest,
  asSubject,
  BARBARIAN_2014,
  BARBARIAN_RAGE_ID,
  barbarianBrutalCriticalDiceAt,
  barbarianRageDamageAt,
  barbarianRageUsesAt,
  BERSERKER_2014,
  engineReadiness,
  listClassResources,
  previewEngineProgression,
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

function berserker(level: number, extra?: Partial<CharacterState>): CharacterState {
  const sheet = sheetForFixture(BARBARIAN_2014, {
    level,
    subclassId: level >= 3 ? 'barbarian-berserker' : null,
    choices: { 'barbarian-class-skills': ['athletics', 'survival'] },
    abilities: { str: 16, dex: 14, con: 16, wis: 10 },
    name: 'Synthetic Berserker',
  })
  return extra ? { ...sheet, ...extra } : sheet
}

function featuresOf(state: CharacterState) {
  const result = resolveFeatures(asSubject(state, BARBARIAN_2014), BARBARIAN_2014)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  return result.ok ? result.value : []
}

function resourcesOf(state: CharacterState) {
  const result = listClassResources(asSubject(state, BARBARIAN_2014), BARBARIAN_2014)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function rageOf(state: CharacterState) {
  return resourcesOf(state).find((row) => row.id === BARBARIAN_RAGE_ID)
}

function mustSpend(state: CharacterState, id: string) {
  const result = spendClassResource(asSubject(state, BARBARIAN_2014), BARBARIAN_2014, id)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

function mustRest(state: CharacterState, rest: 'short' | 'long') {
  const result = applyResourceRest(asSubject(state, BARBARIAN_2014), BARBARIAN_2014, rest)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

describe('production 2014 Barbarian registry', () => {
  it('is engine-ready and registered only for 2014', () => {
    const ready = engineReadiness(BARBARIAN_2014)
    expect(ready.ok, ready.ok ? '' : ready.errors.join('; ')).toBe(true)
    expect(BARBARIAN_2014.origin).toBe('production')
    expect(BARBARIAN_2014.hitDie).toBe(12)
    expect(BARBARIAN_2014.savingThrows).toEqual(['str', 'con'])
    expect(BARBARIAN_2014.progression).toHaveLength(20)
    expect(engineDefinitionFor('barbarian', RULESET_2014_5E)).toBe(BARBARIAN_2014)
    expect(engineDefinitionFor('barbarian', RULESET_2024_5E)).toBeNull()
    expect(productionClassDefinitions().includes(BARBARIAN_2014)).toBe(true)
    expect(classDefinition('barbarian', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('barbarian', 'barbarian-berserker', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('barbarian', 'barbarian-totem', RULESET_2014_5E)?.implemented).toBe(true)
    expect(BERSERKER_2014.implemented).toBe(true)
    expect(classCatalog(RULESET_2024_5E)).toEqual([])
  })
})

describe('2014 Barbarian progression 1–20', () => {
  it('unlocks class features, Rage uses, Rage damage, and Berserker features at the PHB levels', () => {
    const at = (level: number) => featuresOf(berserker(level)).map((row) => row.id)
    expect(at(1)).toEqual(
      expect.arrayContaining(['barbarian-proficiencies', 'barbarian-rage', 'barbarian-unarmoured-defence']),
    )
    expect(at(1)).not.toContain('barbarian-reckless-attack')
    expect(at(2)).toEqual(expect.arrayContaining(['barbarian-reckless-attack', 'barbarian-danger-sense']))
    expect(at(3)).toEqual(
      expect.arrayContaining(['barbarian-primal-path', 'barbarian-berserker-frenzy']),
    )
    expect(at(4)).toContain('barbarian-asi-4')
    expect(at(5)).toEqual(expect.arrayContaining(['barbarian-extra-attack', 'barbarian-fast-movement']))
    expect(at(6)).toContain('barbarian-berserker-mindless-rage')
    expect(at(7)).toContain('barbarian-feral-instinct')
    expect(at(8)).toContain('barbarian-asi-8')
    expect(at(9)).toContain('barbarian-brutal-critical')
    expect(at(10)).toContain('barbarian-berserker-intimidating-presence')
    expect(at(11)).toContain('barbarian-relentless-rage')
    expect(at(12)).toContain('barbarian-asi-12')
    expect(at(13)).toContain('barbarian-brutal-critical-13')
    expect(at(14)).toContain('barbarian-berserker-retaliation')
    expect(at(15)).toContain('barbarian-persistent-rage')
    expect(at(16)).toContain('barbarian-asi-16')
    expect(at(17)).toContain('barbarian-brutal-critical-17')
    expect(at(18)).toContain('barbarian-indomitable-might')
    expect(at(19)).toContain('barbarian-asi-19')
    expect(at(20)).toContain('barbarian-primal-champion')

    for (let level = 1; level <= 20; level += 1) {
      const sheet = berserker(level)
      expect(sheet.hitDice.die).toBe(12)
      const rage = rageOf(sheet)
      const uses = barbarianRageUsesAt(level)
      if (uses === 'unlimited') {
        expect(rage?.unlimited).toBe(true)
        expect(rage?.max).toBe(0)
        expect(rage?.max).not.toBe(99)
      } else {
        expect(rage?.unlimited).toBeUndefined()
        expect(rage?.max).toBe(uses)
      }
      expect(barbarianRageDamageAt(level)).toBe(level >= 16 ? 4 : level >= 9 ? 3 : 2)
    }
    expect(barbarianBrutalCriticalDiceAt(8)).toBe(0)
    expect(barbarianBrutalCriticalDiceAt(9)).toBe(1)
    expect(barbarianBrutalCriticalDiceAt(13)).toBe(2)
    expect(barbarianBrutalCriticalDiceAt(17)).toBe(3)
  })

  it('levels 1–20 through the engine and selects Berserker at 3', () => {
    let sheet = sheetForFixture(BARBARIAN_2014, {
      level: 1,
      subclassId: null,
      choices: { 'barbarian-class-skills': ['athletics', 'survival'] },
      abilities: { str: 16, con: 16, dex: 14 },
      name: 'Level-up Berserker',
    })
    for (let to = 2; to <= 20; to += 1) {
      const applied = applyEngineProgression(asSubject(sheet, BARBARIAN_2014), BARBARIAN_2014, {
        hpGained: 8,
        asiNotes: '',
        notes: `to ${to}`,
        date: '2026-12-17',
      })
      expect(applied.ok, applied.ok ? '' : applied.errors.join('; ')).toBe(true)
      if (!applied.ok) return
      sheet = applied.state
      expect(sheet.identity.level).toBe(to)
      expect(sheet.hitDice.die).toBe(12)
      expect(sheet.hitDice.max).toBe(to)
      if (to === 3) {
        const chosen = selectSubclass(asSubject(sheet, BARBARIAN_2014), BARBARIAN_2014, 'barbarian-berserker')
        expect(chosen.ok).toBe(true)
        if (!chosen.ok) return
        sheet = chosen.state
      }
    }
    expect(sheet.progression.history).toHaveLength(19)
    expect(rageOf(sheet)?.unlimited).toBe(true)
    expect(featuresOf(sheet).some((row) => row.id === 'barbarian-berserker-retaliation')).toBe(true)
  })

  it('does not require a subclass until 3rd level and keeps Totem Warrior stored-only', () => {
    const sheet = sheetForFixture(BARBARIAN_2014, {
      level: 2,
      subclassId: null,
      choices: { 'barbarian-class-skills': ['athletics', 'survival'] },
    })
    const pending = requiredPendingChoices(asSubject(sheet, BARBARIAN_2014), BARBARIAN_2014)
    expect(pending.ok).toBe(true)
    if (pending.ok) {
      expect(pending.value.some((row) => row.choiceId === 'subclass')).toBe(false)
    }
    const tooEarly = selectSubclass(asSubject(sheet, BARBARIAN_2014), BARBARIAN_2014, 'barbarian-berserker')
    expect(tooEarly.ok).toBe(false)
    const reached = applyEngineProgression(asSubject(sheet, BARBARIAN_2014), BARBARIAN_2014, {
      hpGained: 8,
      asiNotes: '',
      notes: '',
      date: '2026-12-17',
    })
    expect(reached.ok).toBe(true)
    if (!reached.ok) return
    expect(reached.state.identity.level).toBe(3)
    const atThree = requiredPendingChoices(asSubject(reached.state, BARBARIAN_2014), BARBARIAN_2014)
    expect(atThree.ok).toBe(true)
    if (atThree.ok) {
      expect(atThree.value.some((row) => row.choiceId === 'subclass')).toBe(true)
    }
    const totem = selectSubclass(asSubject(reached.state, BARBARIAN_2014), BARBARIAN_2014, 'barbarian-totem')
    expect(totem.ok).toBe(true)
    if (!totem.ok) return
    const ids = featuresOf(totem.state).map((row) => row.id)
    expect(ids).toContain('barbarian-primal-path')
    expect(ids).not.toContain('barbarian-berserker-frenzy')
    expect(ids).not.toContain('barbarian-berserker-retaliation')
  })
})

describe('Rage uses, rest, and unlimited Rage at 20', () => {
  it('spends Rage, restores it on a long rest, and does not restore it on a short rest', () => {
    const sheet = berserker(5)
    expect(rageOf(sheet)?.max).toBe(3)
    const spent = mustSpend(mustSpend(sheet, BARBARIAN_RAGE_ID), BARBARIAN_RAGE_ID)
    expect(spent.classResourceUsage?.[BARBARIAN_RAGE_ID]?.used).toBe(2)
    const short = mustRest(spent, 'short')
    expect(short.classResourceUsage?.[BARBARIAN_RAGE_ID]?.used).toBe(2)
    const long = mustRest(short, 'long')
    expect(long.classResourceUsage?.[BARBARIAN_RAGE_ID]?.used).toBe(0)
    const liveShort = applyCharacterRest(spent, 'short', RULESET_2014_5E)
    expect(liveShort.classResourceUsage?.[BARBARIAN_RAGE_ID]?.used).toBe(2)
    const liveLong = applyCharacterRest(spent, 'long', RULESET_2014_5E)
    expect(liveLong.classResourceUsage?.[BARBARIAN_RAGE_ID]?.used).toBe(0)
  })

  it('treats Rage as unlimited at 20 rather than a large numbered pool', () => {
    const sheet = berserker(20)
    const rage = rageOf(sheet)
    expect(rage?.unlimited).toBe(true)
    expect(rage?.max).toBe(0)
    expect(rage?.remaining).toBe(0)
    expect(JSON.stringify(rage)).not.toMatch(/99/)
    const spent = mustSpend(sheet, BARBARIAN_RAGE_ID)
    expect(spent.classResourceUsage?.[BARBARIAN_RAGE_ID]).toBeUndefined()
    const preview = previewEngineProgression(asSubject(berserker(19), BARBARIAN_2014), BARBARIAN_2014, 20)
    expect(preview.ok).toBe(true)
    if (!preview.ok) return
    expect(preview.preview.resourceChanges).toContainEqual({
      id: BARBARIAN_RAGE_ID,
      name: 'Rage',
      fromMax: 6,
      toMax: 0,
      toUnlimited: true,
    })
  })

  it('shows Rage damage through the shared scaling readout', () => {
    const atFive = scalingReadoutsFromFeatures(featuresOf(berserker(5)), 5)
    expect(atFive.some((row) => row.title === 'Rage damage' && row.value === '+2')).toBe(true)
    const atNine = scalingReadoutsFromFeatures(featuresOf(berserker(9)), 9)
    expect(atNine.some((row) => row.title === 'Rage damage' && row.value === '+3')).toBe(true)
    const atSixteen = scalingReadoutsFromFeatures(featuresOf(berserker(16)), 16)
    expect(atSixteen.some((row) => row.title === 'Rage damage' && row.value === '+4')).toBe(true)
  })
})

describe('Barbarian Unarmoured Defence, armour, shields, and AC override', () => {
  it('uses 10 + Dex + Con when unarmoured, keeps a shield, and ignores extras in armour', () => {
    const base = berserker(1)
    expect(characterEffectiveAc(base, RULESET_2014_5E)).toBe(15)
    const withShield = {
      ...base,
      equipment: [gear({ id: 's', name: 'Shield', category: 'shield' })],
    }
    expect(characterEffectiveAc(withShield, RULESET_2014_5E)).toBe(17)
    expect(characterEquipmentAc(withShield, RULESET_2014_5E).breakdown.join(' ')).toMatch(/Constitution/)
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
    expect(characterEffectiveAc(leather, RULESET_2014_5E)).toBe(13)
    const plateShield = {
      ...base,
      equipment: [
        gear({ id: 'p', name: 'Plate', category: 'armor', armorKind: 'heavy', armorBase: 18 }),
        gear({ id: 's', name: 'Shield', category: 'shield' }),
      ],
    }
    expect(characterEffectiveAc(plateShield, RULESET_2014_5E)).toBe(20)
    const overridden = { ...base, ac: 22, overrides: { ...base.overrides, ac: true } }
    expect(characterEffectiveAc(overridden, RULESET_2014_5E)).toBe(22)
    expect(effectiveAc(overridden)).toBe(22)
  })

  it('does not change Adrik’s confirmed AC or breastplate math', () => {
    const adrik = createDefaultAdrik()
    expect(adrik.overrides.ac).toBe(true)
    expect(characterEffectiveAc(adrik, RULESET_2014_5E)).toBe(18)
    expect(characterEquipmentAc(adrik, RULESET_2014_5E).total).toBe(16)
  })
})

describe('Barbarian creation, saving, and backup', () => {
  it('creates a 2014 Berserker through the live dispatcher', () => {
    const sheet = createBlankCharacter({
      name: 'Kira',
      race: 'Human',
      className: 'Barbarian',
      subclass: 'Path of the Berserker',
      level: 3,
      ruleset: RULESET_2014_5E,
      classId: 'barbarian',
      subclassId: 'barbarian-berserker',
    })
    expect(resolveClassAutomation(sheet, RULESET_2014_5E).kind).toBe('engine')
    expect(sheet.hitDice.die).toBe(12)
    expect(featuresOf(sheet).map((row) => row.id)).toContain('barbarian-berserker-frenzy')
  })

  it('round-trips Rage usage through backup and restore', () => {
    const original = berserker(6)
    const spent = mustSpend(original, BARBARIAN_RAGE_ID)
    const backup = toBackup(spent, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    expect(backup.version).toBe(DATA_VERSION)
    const parsed = validateBackup(backup)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.character.classes[0]?.classId).toBe('barbarian')
    expect(parsed.character.classes[0]?.subclassId).toBe('barbarian-berserker')
    expect(parsed.character.classResourceUsage?.[BARBARIAN_RAGE_ID]?.used).toBe(1)
    const errors: string[] = []
    const roundTrip = parseCharacter(JSON.parse(JSON.stringify(parsed.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(roundTrip?.classResourceUsage?.[BARBARIAN_RAGE_ID]?.used).toBe(1)
    const wrapped = wrapCharacter(parsed.character, { ruleset: RULESET_2014_5E })
    expect(wrapped.ruleset).toBe(RULESET_2014_5E)
    expect(applyCharacterRest(parsed.character, 'long', RULESET_2014_5E).classResourceUsage?.[BARBARIAN_RAGE_ID]?.used).toBe(
      0,
    )
  })
})
