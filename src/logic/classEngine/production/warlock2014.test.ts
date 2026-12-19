import { describe, expect, it } from 'vitest'
import { classDefinition, subclassDefinition } from '../../../data/classCatalog.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import { parseCharacter, toBackup } from '../../validate.ts'
import { applyCharacterRest, applyEngineSheetMigration } from '../../classAutomation.ts'
import {
  asSubject,
  engineReadiness,
  listClassResources,
  productionClassDefinitions,
  remainingPactSlots,
  requiredPendingChoices,
  resolveFeatures,
  restorePactSlot,
  selectChoice,
  sheetForFixture,
  spendPactSlot,
  spellcastingView,
  WARLOCK_2014,
} from '../index.ts'
import { engineDefinitionFor } from './index.ts'
import {
  chooseFiendishResilience,
  fiendishResilienceCurrentCopy,
  fiendishResilienceExceptionCopy,
  isFiendishWeaponDamageType,
} from '../fiendishResilience.ts'

function fiend(level: number, extra?: Partial<CharacterState>): CharacterState {
  const sheet = sheetForFixture(WARLOCK_2014, {
    level,
    subclassId: 'warlock-fiend',
    choices: {
      'warlock-class-skills': ['arcana', 'deception'],
      ...(level >= 2 ? { 'warlock-eldritch-invocations': ['armor-of-shadows', 'beast-speech'] } : {}),
      ...(level >= 3 ? { 'warlock-pact-boon': ['tome'] } : {}),
    },
    abilities: { cha: 16, con: 14 },
    name: 'Synthetic Fiend Warlock',
  })
  return extra ? { ...sheet, ...extra } : sheet
}

function viewOf(state: CharacterState) {
  const result = spellcastingView(asSubject(state, WARLOCK_2014), WARLOCK_2014)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  if (!result.ok || result.value.kind !== 'caster') throw new Error('expected caster view')
  return result.value
}

describe('production 2014 Warlock', () => {
  it('is the live 2014 Warlock with three patrons implemented', () => {
    expect(WARLOCK_2014.origin).toBe('production')
    expect(engineDefinitionFor('warlock', RULESET_2014_5E)).toBe(WARLOCK_2014)
    expect(engineDefinitionFor('warlock', RULESET_2024_5E)).toBeNull()
    expect(productionClassDefinitions().includes(WARLOCK_2014)).toBe(true)
    expect(classDefinition('warlock', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('warlock', 'warlock-fiend', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('warlock', 'warlock-archfey', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('warlock', 'warlock-great-old-one', RULESET_2014_5E)?.implemented).toBe(true)
    const ready = engineReadiness(WARLOCK_2014)
    expect(ready.ok, ready.ok ? '' : ready.errors.join('; ')).toBe(true)
  })

  it('uses Pact Magic, not the 1–9 slot table', () => {
    expect(viewOf(fiend(1)).slotProgression).toBe('pact')
    expect(viewOf(fiend(1)).pact).toEqual({ slotLevel: 1, count: 1 })
    expect(viewOf(fiend(2)).pact).toEqual({ slotLevel: 1, count: 2 })
    expect(viewOf(fiend(5)).pact).toEqual({ slotLevel: 3, count: 2 })
    expect(viewOf(fiend(11)).pact).toEqual({ slotLevel: 5, count: 3 })
    expect(viewOf(fiend(17)).pact).toEqual({ slotLevel: 5, count: 4 })
    expect(viewOf(fiend(1)).slotMaxes).toBeNull()
  })

  it('projects pact usage onto the sheet and restores it on a short rest', () => {
    const migrated = applyEngineSheetMigration(fiend(5), RULESET_2014_5E)
    expect(migrated.pactMagicUsage).toEqual({ max: 2, used: 0, slotLevel: 3 })
    const spent = spendPactSlot(spendPactSlot(migrated))
    expect(remainingPactSlots(spent)).toBe(0)
    const restored = restorePactSlot(spent)
    expect(remainingPactSlots(restored)).toBe(1)
    const short = applyCharacterRest(spent, 'short', RULESET_2014_5E)
    expect(short.pactMagicUsage?.used).toBe(0)
  })

  it('requires invocations at 2 and a Pact Boon at 3', () => {
    const two = fiend(2, {
      classes: [
        {
          classId: 'warlock',
          subclassId: 'warlock-fiend',
          levels: 2,
          choices: { 'warlock-class-skills': ['arcana', 'deception'] },
        },
      ],
    })
    const pending = requiredPendingChoices(asSubject(two, WARLOCK_2014), WARLOCK_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'warlock-eldritch-invocations')).toBe(true)
    const invocations = selectChoice(asSubject(two, WARLOCK_2014), WARLOCK_2014, 'warlock-eldritch-invocations', [
      'armor-of-shadows',
      'beast-speech',
    ])
    expect(invocations.ok).toBe(true)
    const three = fiend(3, {
      classes: [
        {
          classId: 'warlock',
          subclassId: 'warlock-fiend',
          levels: 3,
          choices: {
            'warlock-class-skills': ['arcana', 'deception'],
            'warlock-eldritch-invocations': ['armor-of-shadows', 'beast-speech'],
          },
        },
      ],
    })
    const boonPending = requiredPendingChoices(asSubject(three, WARLOCK_2014), WARLOCK_2014)
    expect(boonPending.ok && boonPending.value.some((row) => row.featureId === 'warlock-pact-boon')).toBe(true)
  })

  it('records Fiendish Resilience types with the magical or silvered weapon exception', () => {
    const features = resolveFeatures(asSubject(fiend(10), WARLOCK_2014), WARLOCK_2014)
    const resilience = features.ok ? features.value.find((row) => row.id === 'warlock-fiendish-resilience') : null
    expect(resilience?.description).toMatch(/magical or silvered weapons ignore that resistance/)
    expect(fiendishResilienceExceptionCopy()).toMatch(/bludgeoning, piercing, or slashing/)
    expect(isFiendishWeaponDamageType('bludgeoning')).toBe(true)
    expect(isFiendishWeaponDamageType('piercing')).toBe(true)
    expect(isFiendishWeaponDamageType('slashing')).toBe(true)
    expect(isFiendishWeaponDamageType('fire')).toBe(false)
    expect(fiendishResilienceCurrentCopy('bludgeoning')).toMatch(/Magical or silvered weapons ignore this bludgeoning resistance/)
    expect(fiendishResilienceCurrentCopy('piercing')).toMatch(/Magical or silvered weapons ignore this piercing resistance/)
    expect(fiendishResilienceCurrentCopy('slashing')).toMatch(/Magical or silvered weapons ignore this slashing resistance/)
    expect(fiendishResilienceCurrentCopy('fire')).toBe('Current resistance: Fire.')
    expect(fiendishResilienceCurrentCopy('fire')).not.toMatch(/silvered/)

    expect(chooseFiendishResilience(fiend(10), 'fire').ok).toBe(false)
    const opened = applyCharacterRest(fiend(10), 'long', RULESET_2014_5E)
    expect(opened.fiendishResilienceOpen).toBe(true)
    const bludgeoning = chooseFiendishResilience(opened, 'bludgeoning')
    expect(bludgeoning.ok).toBe(true)
    if (!bludgeoning.ok) return
    expect(bludgeoning.state.fiendishResilienceType).toBe('bludgeoning')
    expect(bludgeoning.state.fiendishResilienceOpen).toBe(false)
    expect(chooseFiendishResilience(bludgeoning.state, 'fire').ok).toBe(false)

    const piercingOpen = applyCharacterRest(bludgeoning.state, 'short', RULESET_2014_5E)
    const piercing = chooseFiendishResilience(piercingOpen, 'piercing')
    expect(piercing.ok && piercing.state.fiendishResilienceType).toBe('piercing')
    if (!piercing.ok) return
    const slashingOpen = applyCharacterRest(piercing.state, 'long', RULESET_2014_5E)
    const slashing = chooseFiendishResilience(slashingOpen, 'slashing')
    expect(slashing.ok && slashing.state.fiendishResilienceType).toBe('slashing')
    if (!slashing.ok) return
    const fireOpen = applyCharacterRest(slashing.state, 'short', RULESET_2014_5E)
    const fire = chooseFiendishResilience(fireOpen, 'fire')
    expect(fire.ok && fire.state.fiendishResilienceType).toBe('fire')
    expect(chooseFiendishResilience(fireOpen, 'not-a-type').ok).toBe(false)
    expect(chooseFiendishResilience(applyCharacterRest(fiend(9), 'long', RULESET_2014_5E), 'fire').ok).toBe(false)
  })

  it('grants Fiend features and Mystic Arcanum resources at 11+', () => {
    const ids = resolveFeatures(asSubject(fiend(5), WARLOCK_2014), WARLOCK_2014)
    expect(ids.ok && ids.value.some((row) => row.id === 'warlock-dark-ones-blessing')).toBe(true)
    const eleven = listClassResources(asSubject(fiend(11), WARLOCK_2014), WARLOCK_2014)
    expect(eleven.ok && eleven.value.some((row) => row.id === 'warlock-mystic-arcanum-6')).toBe(true)
  })

  it('round-trips pact usage through backup parse', () => {
    const spent = spendPactSlot(applyEngineSheetMigration(fiend(5), RULESET_2014_5E))
    const backup = toBackup(spent, '2026-12-18T00:00:00.000Z', RULESET_2014_5E)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(backup.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.pactMagicUsage).toEqual({ max: 2, used: 1, slotLevel: 3 })
  })
})
