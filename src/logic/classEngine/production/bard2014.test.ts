import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../../../data/defaults.ts'
import { createDefaultAdrik } from '../../../data/adrikFixture.ts'
import { classCatalog, classDefinition, subclassDefinition } from '../../../data/classCatalog.ts'
import { isSpellOnAnyClassList, isSpellOnList } from '../../../data/spellLibrary.ts'
import { DATA_VERSION, RULESET_2014_5E, RULESET_2024_5E } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import { parseCharacter, toBackup, validateBackup } from '../../validate.ts'
import {
  applyCharacterRest,
  characterSkillBonus,
  resolveClassAutomation,
} from '../../classAutomation.ts'
import { skillBonus } from '../../calculations.ts'
import {
  applyResourceRest,
  asSubject,
  BARD_2014,
  BARD_BARDIC_INSPIRATION_ID,
  bardCantripsKnownAt,
  bardMagicalSecretsAt,
  bardSpellsKnownAt,
  bardicInspirationDieAt,
  engineReadiness,
  learnKnownSpell,
  listClassResources,
  magicalSecretsBudget,
  requiredPendingChoices,
  resolveFeatures,
  selectKnownSpell,
  selectMagicalSecret,
  sheetForFixture,
  songOfRestDieAt,
  spellcastingView,
  spendClassResource,
  VALOR_2014,
} from '../index.ts'
import { engineDefinitionFor, productionClassDefinitions } from './index.ts'

function valor(level: number, extra?: Partial<CharacterState>): CharacterState {
  const sheet = sheetForFixture(BARD_2014, {
    level,
    subclassId: level >= 3 ? 'bard-valor' : null,
    choices: {
      'bard-class-skills': ['performance', 'persuasion', 'insight'],
      ...(level >= 3
        ? {
            'bard-expertise': ['performance', 'persuasion', ...(level >= 10 ? ['deception', 'insight'] : [])],
          }
        : {}),
    },
    abilities: { dex: 14, con: 12, cha: 16 },
    name: 'Synthetic Valor Bard',
  })
  sheet.skillProficiency = {
    ...sheet.skillProficiency,
    performance: true,
    persuasion: true,
    deception: true,
    insight: true,
  }
  return extra ? { ...sheet, ...extra } : sheet
}

function viewOf(state: CharacterState) {
  const result = spellcastingView(asSubject(state, BARD_2014), BARD_2014)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  if (!result.ok || result.value.kind !== 'caster') throw new Error('expected caster view')
  return result.value
}

function featuresOf(state: CharacterState) {
  const result = resolveFeatures(asSubject(state, BARD_2014), BARD_2014)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function resourcesOf(state: CharacterState) {
  const result = listClassResources(asSubject(state, BARD_2014), BARD_2014)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

describe('production 2014 Bard registry', () => {
  it('is engine-ready and registered only for 2014', () => {
    const ready = engineReadiness(BARD_2014)
    expect(ready.ok, ready.ok ? '' : ready.errors.join('; ')).toBe(true)
    expect(BARD_2014.origin).toBe('production')
    expect(BARD_2014.hitDie).toBe(8)
    expect(BARD_2014.savingThrows).toEqual(['dex', 'cha'])
    expect(BARD_2014.subclassLevel).toBe(3)
    expect(BARD_2014.progression).toHaveLength(20)
    expect(engineDefinitionFor('bard', RULESET_2014_5E)).toBe(BARD_2014)
    expect(engineDefinitionFor('bard', RULESET_2024_5E)).toBeNull()
    expect(productionClassDefinitions().includes(BARD_2014)).toBe(true)
    expect(classDefinition('bard', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('bard', 'bard-valor', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('bard', 'bard-lore', RULESET_2014_5E)?.implemented).toBe(true)
    expect(VALOR_2014.implemented).toBe(true)
    expect(classCatalog(RULESET_2024_5E)).toEqual([])
  })
})

describe('2014 Bard progression 1–20', () => {
  it('unlocks class features at the PHB levels', () => {
    const at = (level: number) => featuresOf(valor(level)).map((row) => row.id)
    expect(at(1)).toEqual(
      expect.arrayContaining(['bard-proficiencies', 'bard-spellcasting', 'bard-bardic-inspiration']),
    )
    expect(at(2)).toEqual(expect.arrayContaining(['bard-jack-of-all-trades', 'bard-song-of-rest']))
    expect(at(3)).toEqual(expect.arrayContaining(['bard-expertise', 'bard-college', 'bard-valor-combat-inspiration']))
    expect(at(5)).toContain('bard-font-of-inspiration')
    expect(at(6)).toEqual(expect.arrayContaining(['bard-countercharm', 'bard-valor-extra-attack']))
    expect(at(10)).toContain('bard-magical-secrets-10')
    expect(at(14)).toEqual(expect.arrayContaining(['bard-magical-secrets-14', 'bard-valor-battle-magic']))
    expect(at(18)).toContain('bard-magical-secrets-18')
    expect(at(20)).toContain('bard-superior-inspiration')
    expect(at(20)).not.toContain('bard-magical-secrets-20')
  })

  it('uses a known full-caster table distinct from Ranger', () => {
    expect(bardSpellsKnownAt(1)).toBe(4)
    expect(bardSpellsKnownAt(10)).toBe(14)
    expect(bardSpellsKnownAt(20)).toBe(22)
    expect(viewOf(valor(1)).ordinaryKnownLimit).toBe(4)
    expect(viewOf(valor(1)).ability).toBe('cha')
    expect(viewOf(valor(1)).collection.kind).toBe('known')
    expect(viewOf(valor(1)).preparedLimit).toBeNull()
    expect(viewOf(valor(1)).cantripLimit).toBe(bardCantripsKnownAt(1))
    expect(viewOf(valor(4)).cantripLimit).toBe(3)
    expect(viewOf(valor(10)).cantripLimit).toBe(4)
    expect(viewOf(valor(1)).listId).toBe('bard')
    expect(viewOf(valor(2)).slotMaxes?.[0]).toBeGreaterThan(0)
    expect(bardSpellsKnownAt(2)).not.toBe(2)
  })

  it('scales Bardic Inspiration and Song of Rest dice', () => {
    expect(bardicInspirationDieAt(1)).toBe('d6')
    expect(bardicInspirationDieAt(5)).toBe('d8')
    expect(bardicInspirationDieAt(10)).toBe('d10')
    expect(bardicInspirationDieAt(15)).toBe('d12')
    expect(songOfRestDieAt(1)).toBeNull()
    expect(songOfRestDieAt(2)).toBe('d6')
    expect(songOfRestDieAt(9)).toBe('d8')
  })
})

describe('Bardic Inspiration and Font of Inspiration', () => {
  it('uses Charisma modifier uses, long rest before 5, short rest from 5', () => {
    const one = valor(1)
    const bi = resourcesOf(one).find((row) => row.id === BARD_BARDIC_INSPIRATION_ID)
    expect(bi?.max).toBe(3)
    expect(bi?.recharge).toEqual({ short: 'none', long: 'all' })
    const spent = spendClassResource(asSubject(one, BARD_2014), BARD_2014, BARD_BARDIC_INSPIRATION_ID)
    expect(spent.ok).toBe(true)
    if (!spent.ok) return
    const short = applyResourceRest(asSubject(spent.state, BARD_2014), BARD_2014, 'short')
    expect(short.ok && short.state.classResourceUsage?.[BARD_BARDIC_INSPIRATION_ID]?.used).toBe(1)
    const five = valor(5)
    const bi5 = resourcesOf(five).find((row) => row.id === BARD_BARDIC_INSPIRATION_ID)
    expect(bi5?.recharge).toEqual({ short: 'all', long: 'all' })
    const spent5 = spendClassResource(asSubject(five, BARD_2014), BARD_2014, BARD_BARDIC_INSPIRATION_ID)
    expect(spent5.ok).toBe(true)
    if (!spent5.ok) return
    const recovered = applyCharacterRest(spent5.state, 'short', RULESET_2014_5E)
    expect(recovered.classResourceUsage?.[BARD_BARDIC_INSPIRATION_ID]?.used).toBe(0)
  })
})

describe('Magical Secrets', () => {
  it('picks from other class lists and keeps ordinary known separate', () => {
    expect(isSpellOnList('bard', 'fireball')).toBe(false)
    expect(isSpellOnAnyClassList('fireball')).toBe(true)
    expect(bardMagicalSecretsAt(10)).toBe(2)
    expect(bardMagicalSecretsAt(14)).toBe(4)
    expect(bardMagicalSecretsAt(17)).toBe(4)
    expect(bardMagicalSecretsAt(18)).toBe(6)
    expect(bardMagicalSecretsAt(20)).toBe(6)
    const ten = valor(10, { knownSpellIds: ['healing-word', 'cure-wounds', 'thunderwave'] })
    const budget = magicalSecretsBudget(ten, BARD_2014, 10)
    expect(budget.limit).toBe(2)
    expect(budget.tableIncluded).toBe(2)
    expect(viewOf(ten).ordinaryKnownLimit).toBe(bardSpellsKnownAt(10) - 2)
    const secret = selectMagicalSecret(asSubject(ten, BARD_2014), BARD_2014, 'fireball')
    expect(secret.ok, secret.ok ? '' : secret.errors.join('; ')).toBe(true)
    if (!secret.ok) return
    expect(secret.state.magicalSecretsIds).toContain('fireball')
    expect(secret.state.knownSpellIds ?? []).not.toContain('fireball')
    const asOrdinary = selectKnownSpell(asSubject(secret.state, BARD_2014), BARD_2014, 'fireball')
    expect(asOrdinary.ok).toBe(false)
    const eighteen = valor(18)
    const at18 = magicalSecretsBudget(eighteen, BARD_2014, 18)
    expect(at18.limit).toBe(6)
    expect(at18.tableIncluded).toBe(6)
    expect(viewOf(eighteen).ordinaryKnownLimit).toBe(bardSpellsKnownAt(18) - 6)
    const twenty = valor(20)
    const at20 = magicalSecretsBudget(twenty, BARD_2014, 20)
    expect(at20.limit).toBe(6)
    expect(at20.tableIncluded).toBe(6)
    expect(viewOf(twenty).ordinaryKnownLimit).toBe(bardSpellsKnownAt(20) - 6)
  })
})

describe('College of Valor and Jack of All Trades', () => {
  it('stores Lore without Valor features', () => {
    const lore = sheetForFixture(BARD_2014, { level: 6, subclassId: 'bard-lore' })
    const ids = featuresOf(lore).map((row) => row.id)
    expect(ids).not.toContain('bard-valor-combat-inspiration')
    expect(ids).not.toContain('bard-valor-extra-attack')
  })

  it('adds half proficiency to untrained skills from the mechanic, not class id', () => {
    const sheet = valor(2)
    expect(sheet.skillProficiency.athletics).toBeFalsy()
    expect(characterSkillBonus(sheet, RULESET_2014_5E, 'athletics')).toBe(
      skillBonus(sheet, 'athletics') + Math.floor(2 / 2),
    )
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 2,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    expect(characterSkillBonus(fighter, RULESET_2014_5E, 'athletics')).toBe(skillBonus(fighter, 'athletics'))
  })

  it('does not require Expertise at level 1', () => {
    const sheet = sheetForFixture(BARD_2014, { level: 1, subclassId: null })
    const pending = requiredPendingChoices(asSubject(sheet, BARD_2014), BARD_2014)
    expect(pending.ok).toBe(true)
    if (pending.ok) {
      expect(pending.value.some((row) => row.featureId === 'bard-expertise')).toBe(false)
    }
  })
})

describe('Bard known-spell isolation and backups', () => {
  it('rejects ranger-only spells as ordinary known', () => {
    const sheet = valor(1)
    const ok = learnKnownSpell(asSubject(sheet, BARD_2014), BARD_2014, 'healing-word')
    expect(ok.ok).toBe(true)
    const rangerOnly = learnKnownSpell(asSubject(ok.ok ? ok.state : sheet, BARD_2014), BARD_2014, 'hunters-mark')
    expect(rangerOnly.ok).toBe(false)
    expect(createDefaultAdrik().knownSpellIds).toBeUndefined()
    expect(DATA_VERSION).toBe(3)
    expect(resolveClassAutomation(createDefaultAdrik(), RULESET_2014_5E).kind).toBe('engine')
  })

  it('round-trips known spells and Magical Secrets', () => {
    const sheet = valor(10, {
      knownSpellIds: ['healing-word', 'cure-wounds'],
      magicalSecretsIds: ['fireball'],
    })
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(sheet)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.knownSpellIds).toEqual(['healing-word', 'cure-wounds'])
    expect(parsed?.magicalSecretsIds).toEqual(['fireball'])
    expect(validateBackup(toBackup(sheet, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)).ok).toBe(true)
  })
})
