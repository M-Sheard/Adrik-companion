import { describe, expect, it } from 'vitest'
import { classDefinition, subclassDefinition } from '../../../data/classCatalog.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import { parseCharacter, toBackup } from '../../validate.ts'
import { applyCharacterEldritchMaster, applyCharacterRest, applyEngineSheetMigration } from '../../classAutomation.ts'
import {
  asSubject,
  bookOfAncientSecretsSpellIds,
  bookRitualTranscriptionCost,
  engineReadiness,
  inscribeBookOfAncientSecretsRitual,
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
  fiendishResilienceSelectableTypes,
  isFiendishExcludedDamageType,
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

  it('rejects bludgeoning, piercing, and slashing for Fiendish Resilience and keeps rest timing', () => {
    const features = resolveFeatures(asSubject(fiend(10), WARLOCK_2014), WARLOCK_2014)
    const resilience = features.ok ? features.value.find((row) => row.id === 'warlock-fiendish-resilience') : null
    expect(resilience?.description).toMatch(/other than bludgeoning, piercing, or slashing/)
    expect(resilience?.description).not.toMatch(/silvered/)
    expect(isFiendishExcludedDamageType('bludgeoning')).toBe(true)
    expect(isFiendishExcludedDamageType('piercing')).toBe(true)
    expect(isFiendishExcludedDamageType('slashing')).toBe(true)
    expect(isFiendishExcludedDamageType('fire')).toBe(false)
    expect(fiendishResilienceSelectableTypes().map((row) => row.id)).toEqual([
      'acid',
      'cold',
      'fire',
      'force',
      'lightning',
      'necrotic',
      'poison',
      'psychic',
      'radiant',
      'thunder',
    ])
    expect(fiendishResilienceCurrentCopy('bludgeoning')).toBe('Current resistance: Bludgeoning.')
    expect(fiendishResilienceCurrentCopy('bludgeoning')).not.toMatch(/silvered/)
    expect(fiendishResilienceCurrentCopy('fire')).toBe('Current resistance: Fire.')

    expect(chooseFiendishResilience(fiend(10), 'fire').ok).toBe(false)
    const opened = applyCharacterRest(fiend(10, { fiendishResilienceType: 'cold' }), 'long', RULESET_2014_5E)
    expect(opened.fiendishResilienceOpen).toBe(true)
    expect(opened.fiendishResilienceType).toBe('cold')

    for (const excluded of ['bludgeoning', 'piercing', 'slashing'] as const) {
      const rejected = chooseFiendishResilience(opened, excluded)
      expect(rejected.ok).toBe(false)
      expect(opened.fiendishResilienceType).toBe('cold')
      expect(opened.fiendishResilienceOpen).toBe(true)
    }

    for (const row of fiendishResilienceSelectableTypes()) {
      const accepted = chooseFiendishResilience(opened, row.id)
      expect(accepted.ok).toBe(true)
      if (!accepted.ok) return
      expect(accepted.state.fiendishResilienceType).toBe(row.id)
      expect(accepted.state.fiendishResilienceOpen).toBe(false)
    }

    const fire = chooseFiendishResilience(opened, 'fire')
    expect(fire.ok).toBe(true)
    if (!fire.ok) return
    expect(chooseFiendishResilience(fire.state, 'acid').ok).toBe(false)
    expect(fire.state.fiendishResilienceType).toBe('fire')

    const shortOpen = applyCharacterRest(fire.state, 'short', RULESET_2014_5E)
    expect(shortOpen.fiendishResilienceOpen).toBe(true)
    expect(shortOpen.fiendishResilienceType).toBe('fire')
    const lightning = chooseFiendishResilience(shortOpen, 'lightning')
    expect(lightning.ok && lightning.state.fiendishResilienceType).toBe('lightning')
    if (!lightning.ok) return
    expect(lightning.state.fiendishResilienceOpen).toBe(false)

    const longOpen = applyCharacterRest(lightning.state, 'long', RULESET_2014_5E)
    expect(longOpen.fiendishResilienceOpen).toBe(true)
    expect(chooseFiendishResilience(opened, 'not-a-type').ok).toBe(false)
    expect(chooseFiendishResilience(applyCharacterRest(fiend(9), 'long', RULESET_2014_5E), 'fire').ok).toBe(false)
  })

  it('round-trips a stored Fiendish Resilience type without rewriting it', () => {
    const stored = {
      ...fiend(10),
      fiendishResilienceType: 'bludgeoning',
      fiendishResilienceOpen: false,
    }
    const backup = toBackup(stored, '2026-12-18T00:00:00.000Z', RULESET_2014_5E)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(backup.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.fiendishResilienceType).toBe('bludgeoning')
    expect(parsed?.fiendishResilienceOpen).toBe(false)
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

  it('tracks Eldritch Master as 1/long at Warlock 20 without consuming it on short rest', () => {
    const nineteen = applyEngineSheetMigration(fiend(19), RULESET_2014_5E)
    expect(applyCharacterEldritchMaster(nineteen, RULESET_2014_5E).ok).toBe(false)

    const twenty = spendPactSlot(spendPactSlot(applyEngineSheetMigration(fiend(20), RULESET_2014_5E)))
    expect(twenty.pactMagicUsage?.used).toBe(2)

    const shortRested = applyCharacterRest(twenty, 'short', RULESET_2014_5E)
    expect(shortRested.pactMagicUsage?.used).toBe(0)
    expect(shortRested.classResourceUsage?.['warlock-eldritch-master']?.used ?? 0).toBe(0)

    const used = applyCharacterEldritchMaster(twenty, RULESET_2014_5E)
    expect(used.ok).toBe(true)
    if (!used.ok) return
    expect(used.state.pactMagicUsage?.used).toBe(0)
    expect(used.state.classResourceUsage?.['warlock-eldritch-master']?.used).toBe(1)

    const again = applyCharacterEldritchMaster(spendPactSlot(used.state), RULESET_2014_5E)
    expect(again.ok).toBe(false)

    const longRested = applyCharacterRest(used.state, 'long', RULESET_2014_5E)
    expect(longRested.classResourceUsage?.['warlock-eldritch-master']?.used).toBe(0)
  })

  it('reports the 2014 Book of Ancient Secrets transcription cost per spell level', () => {
    expect(bookRitualTranscriptionCost(1)).toEqual({ hours: 2, gp: 50 })
    expect(bookRitualTranscriptionCost(2)).toEqual({ hours: 4, gp: 100 })
    expect(bookRitualTranscriptionCost(5)).toEqual({ hours: 10, gp: 250 })
    expect(bookRitualTranscriptionCost(0)).toEqual({ hours: 2, gp: 50 })
  })

  it('requires two 1st-level rituals for Book of Ancient Secrets, inscribes eligible rituals, stays separate from knownSpellIds, and survives backup', () => {
    const tome3 = fiend(3, {
      classes: [
        {
          classId: 'warlock',
          subclassId: 'warlock-fiend',
          levels: 3,
          choices: {
            'warlock-class-skills': ['arcana', 'deception'],
            'warlock-pact-boon': ['tome'],
            'warlock-tome-cantrips': ['guidance', 'light', 'thaumaturgy'],
            'warlock-eldritch-invocations': ['devils-sight', 'book-of-ancient-secrets'],
          },
        },
      ],
    })
    const pending = requiredPendingChoices(asSubject(tome3, WARLOCK_2014), WARLOCK_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'warlock-ancient-secrets-rituals')).toBe(true)

    const picked = selectChoice(asSubject(tome3, WARLOCK_2014), WARLOCK_2014, 'warlock-ancient-secrets-rituals', [
      'detect-magic',
      'find-familiar',
    ])
    expect(picked.ok, picked.ok ? '' : picked.errors.join('; ')).toBe(true)
    if (!picked.ok) return
    expect(picked.state.bookOfAncientSecretsIds).toEqual(expect.arrayContaining(['detect-magic', 'find-familiar']))
    expect(picked.state.knownSpellIds ?? []).not.toContain('find-familiar')

    // Reject non-ritual and over-level rituals (at level 3, max ritual level is 2)
    expect(inscribeBookOfAncientSecretsRitual(picked.state, 'shield').ok).toBe(false)
    expect(inscribeBookOfAncientSecretsRitual(picked.state, 'leomunds-tiny-hut').ok).toBe(false)

    // Inscribe an eligible 2nd-level ritual (silence)
    const inscribed = inscribeBookOfAncientSecretsRitual(picked.state, 'silence')
    expect(inscribed.ok, inscribed.ok ? '' : inscribed.errors.join('; ')).toBe(true)
    if (!inscribed.ok) return
    expect(bookOfAncientSecretsSpellIds(inscribed.state)).toEqual(
      expect.arrayContaining(['detect-magic', 'find-familiar', 'silence']),
    )
    expect(inscribed.state.knownSpellIds ?? []).not.toContain('silence')

    // Backup round-trip
    const backup = toBackup(inscribed.state, '2026-12-19T17:00:00.000Z', RULESET_2014_5E)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(backup.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.bookOfAncientSecretsIds).toEqual(expect.arrayContaining(['detect-magic', 'find-familiar', 'silence']))

    // Removing the invocation hides Book rituals and does not copy them into knownSpellIds
    const dropped = selectChoice(asSubject(inscribed.state, WARLOCK_2014), WARLOCK_2014, 'warlock-eldritch-invocations', [
      'devils-sight',
      'armor-of-shadows',
    ])
    expect(dropped.ok).toBe(true)
    if (!dropped.ok) return
    expect(bookOfAncientSecretsSpellIds(dropped.state)).toEqual([])
    expect(dropped.state.knownSpellIds ?? []).not.toContain('find-familiar')
    expect(dropped.state.knownSpellIds ?? []).not.toContain('silence')
  })
})
