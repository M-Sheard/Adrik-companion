import { describe, expect, it } from 'vitest'
import { classCatalog, classDefinition, subclassDefinition } from '../../../data/classCatalog.ts'
import { isSpellOnList } from '../../../data/spellLibrary.ts'
import { DATA_VERSION, RULESET_2014_5E, RULESET_2024_5E } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import { parseCharacter, toBackup, validateBackup } from '../../validate.ts'
import {
  applyCharacterArcaneRecovery,
  applyCharacterRest,
  applyFoundWizardSpell,
  applyInscribeWizardSpell,
  applyPreparedSpell,
  applySpellbookSpell,
  beginCharacterShortRest,
  cancelCharacterShortRest,
  resolveClassAutomation,
} from '../../classAutomation.ts'
import { canCompleteCreation } from '../../choiceCompletion.ts'
import {
  applyArcaneRecovery,
  applyNaturalRecovery,
  asSubject,
  DRUID_2014,
  engineReadiness,
  findWizardSpell,
  inscribeFoundSpell,
  learnSpellbookSpell,
  listClassResources,
  requiredPendingChoices,
  resolveFeatures,
  selectCantrip,
  selectChoice,
  selectPrepared,
  sheetForFixture,
  spellcastingView,
  WIZARD_2014,
  WIZARD_ARCANE_RECOVERY_ID,
  WIZARD_CLASS_SKILL_IDS,
  wizardCantripsKnownAt,
  wizardSpellbookTargetAt,
} from '../index.ts'
import {
  applyExpertDivination,
  applyOverchannel,
  applyWizardCast,
  overchannelNecroticDice,
  spellMasteryIds,
  wizardSpellDealsDamage,
} from '../wizardCasting.ts'
import { resolveSpell } from '../../../data/spellLibrary.ts'
import { engineDefinitionFor, productionClassDefinitions } from './index.ts'

function evoker(level: number, extra?: Partial<CharacterState>): CharacterState {
  const sheet = sheetForFixture(WIZARD_2014, {
    level,
    subclassId: level >= 2 ? 'wizard-evocation' : null,
    choices: {
      'wizard-class-skills': ['arcana', 'history'],
    },
    abilities: { int: 16, wis: 12, con: 14 },
    name: 'Evoker',
  })
  return { ...sheet, ...extra }
}

function withBook(sheet: CharacterState, ids: string[]): CharacterState {
  return { ...sheet, spellbookIds: ids }
}

describe('production Wizard registry', () => {
  it('is the live 2014 Wizard, not a fixture, and all eight schools are implemented', () => {
    expect(WIZARD_2014.origin).toBe('production')
    expect(WIZARD_2014.implemented).toBe(true)
    expect(engineDefinitionFor('wizard', RULESET_2014_5E)).toBe(WIZARD_2014)
    expect(engineDefinitionFor('wizard', RULESET_2024_5E)).toBeNull()
    expect(productionClassDefinitions().includes(WIZARD_2014)).toBe(true)
    expect(classDefinition('wizard', RULESET_2014_5E)?.implemented).toBe(true)
    expect(classCatalog(RULESET_2014_5E).find((row) => row.id === 'wizard')?.subclasses).toHaveLength(8)
    for (const school of WIZARD_2014.subclasses) {
      expect(school.implemented).toBe(true)
      expect(subclassDefinition('wizard', school.id, RULESET_2014_5E)?.implemented).toBe(true)
    }
    const ready = engineReadiness(WIZARD_2014)
    expect(ready.ok, ready.ok ? '' : ready.errors.join('; ')).toBe(true)
  })
})

describe('Wizard spellbook, found-then-inscribe, and preparation', () => {
  it('uses a spellbook collection, never knownSpellIds, and prepares only from the book', () => {
    const sheet = withBook(evoker(1), [
      'magic-missile',
      'shield',
      'burning-hands',
      'detect-magic',
      'mage-armor',
      'charm-person',
    ])
    const view = spellcastingView(asSubject(sheet, WIZARD_2014), WIZARD_2014)
    expect(view.ok && view.value.kind === 'caster' && view.value.collection.kind === 'spellbook').toBe(true)
    expect(sheet.knownSpellIds ?? []).toEqual([])
    expect(wizardSpellbookTargetAt(1)).toBe(6)
    expect(wizardSpellbookTargetAt(5)).toBe(14)
    expect(wizardCantripsKnownAt(1)).toBe(3)
    expect(wizardCantripsKnownAt(4)).toBe(4)
    expect(wizardCantripsKnownAt(10)).toBe(5)
    const prepared = selectPrepared(asSubject({ ...sheet, spellPreparationOpen: true }, WIZARD_2014), WIZARD_2014, 'magic-missile')
    expect(prepared.ok).toBe(true)
    const notInBook = selectPrepared(
      asSubject({ ...sheet, spellPreparationOpen: true }, WIZARD_2014),
      WIZARD_2014,
      'find-familiar',
    )
    expect(notInBook.ok).toBe(false)
    expect(isSpellOnList('wizard', 'find-familiar')).toBe(true)
  })

  it('offers non-SRD 2014 PHB Wizard spells in Wizard spell-choice features', () => {
    const mastery = WIZARD_2014.features.find((feature) => feature.id === 'wizard-spell-mastery-1st')
    expect(mastery?.choice?.options?.some((option) => option.id === 'ray-of-sickness')).toBe(true)
    expect(isSpellOnList('wizard', 'ray-of-sickness')).toBe(true)
  })

  it('finds a spell, then inscribes it; finding alone does not add it to the book', () => {
    const sheet = evoker(1)
    const found = findWizardSpell(asSubject(sheet, WIZARD_2014), WIZARD_2014, 'magic-missile')
    expect(found.ok).toBe(true)
    if (!found.ok) return
    expect(found.state.wizardFoundSpellIds).toEqual(['magic-missile'])
    expect(found.state.spellbookIds).toBeUndefined()
    expect(found.state.knownSpellIds ?? []).toEqual([])
    const inscribed = inscribeFoundSpell(asSubject(found.state, WIZARD_2014), WIZARD_2014, 'magic-missile')
    expect(inscribed.ok).toBe(true)
    if (!inscribed.ok) return
    expect(inscribed.state.spellbookIds).toEqual(['magic-missile'])
    expect(inscribed.state.wizardFoundSpellIds).toEqual([])
    expect(inscribed.state.knownSpellIds ?? []).toEqual([])
    const liveFind = applyFoundWizardSpell(sheet, RULESET_2014_5E, 'shield')
    expect(liveFind.result.ok).toBe(true)
    const liveInscribe = applyInscribeWizardSpell(liveFind.state, RULESET_2014_5E, 'shield')
    expect(liveInscribe.result.ok).toBe(true)
    expect(liveInscribe.state.spellbookIds).toEqual(['shield'])
  })

  it('adds free book spells up to the level target and refuses known-list writes', () => {
    const sheet = evoker(1)
    const first = learnSpellbookSpell(asSubject(sheet, WIZARD_2014), WIZARD_2014, 'alarm')
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.state.spellbookIds).toEqual(['alarm'])
    expect(first.state.knownSpellIds ?? []).toEqual([])
    const live = applySpellbookSpell(sheet, RULESET_2014_5E, 'burning-hands')
    expect(live.result.ok).toBe(true)
    expect(live.state.spellbookIds).toEqual(['burning-hands'])
  })

  it('requires six book spells and two class skills before creation can complete', () => {
    const empty = evoker(1)
    empty.classes[0] = { ...empty.classes[0]!, choices: {} }
    const gate = canCompleteCreation(empty, RULESET_2014_5E)
    expect(gate.ok).toBe(false)
    if (gate.ok) return
    expect(gate.spells.some((row) => row.id === 'spell:spellbook')).toBe(true)
    expect(gate.blocking.some((row) => row.featureId === 'wizard-class-skills')).toBe(true)
  })
})

describe('Wizard Arcane Recovery window', () => {
  it('recovers slots only after a finished short rest, not during it, and not instead of Natural Recovery', () => {
    const sheet = evoker(5)
    sheet.spellSlots[1] = { max: 4, used: 2 }
    sheet.spellSlots[2] = { max: 3, used: 1 }
    const during = beginCharacterShortRest(sheet, RULESET_2014_5E)
    expect(during.slotRecoveryWindow).toBeUndefined()
    expect(applyArcaneRecovery(during, WIZARD_2014, { 1: 1 }).ok).toBe(false)
    const finished = applyCharacterRest(sheet, 'short', RULESET_2014_5E)
    expect(finished.slotRecoveryWindow).toBe('after-short-rest')
    const recovered = applyArcaneRecovery(finished, WIZARD_2014, { 1: 1, 2: 1 })
    expect(recovered.ok).toBe(true)
    if (!recovered.ok) return
    expect(recovered.state.spellSlots[1].used).toBe(1)
    expect(recovered.state.spellSlots[2].used).toBe(0)
    expect(recovered.state.classResourceUsage?.[WIZARD_ARCANE_RECOVERY_ID]?.used).toBe(1)
    expect(recovered.state.slotRecoveryWindow).toBeUndefined()
    const live = applyCharacterArcaneRecovery({ ...finished, spellSlots: sheet.spellSlots }, RULESET_2014_5E, { 1: 1 })
    expect(live.ok).toBe(true)
    const land = sheetForFixture(DRUID_2014, { level: 5, subclassId: 'druid-land' })
    land.spellSlots[1] = { max: 4, used: 2 }
    land.slotRecoveryWindow = 'after-short-rest'
    expect(applyNaturalRecovery(land, DRUID_2014, { 1: 1 }).ok).toBe(false)
    land.slotRecoveryWindow = 'during-short-rest'
    expect(applyNaturalRecovery(land, DRUID_2014, { 1: 1 }).ok).toBe(true)
    const cancelled = cancelCharacterShortRest(during)
    expect(cancelled.slotRecoveryWindow).toBeUndefined()
  })
})

describe('Wizard skills, cantrips, Spell Mastery, and Signature Spells', () => {
  it('requires two class skills from the PHB list and grants those proficiencies', () => {
    expect(WIZARD_CLASS_SKILL_IDS).toEqual(['arcana', 'history', 'insight', 'investigation', 'medicine', 'religion'])
    const sheet = evoker(1)
    sheet.classes[0] = { ...sheet.classes[0]!, choices: {} }
    const pending = requiredPendingChoices(asSubject(sheet, WIZARD_2014), WIZARD_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'wizard-class-skills')).toBe(true)
    const chosen = selectChoice(asSubject(sheet, WIZARD_2014), WIZARD_2014, 'wizard-class-skills', ['arcana', 'investigation'])
    expect(chosen.ok).toBe(true)
    if (!chosen.ok) return
    expect(chosen.state.skillProficiency.arcana).toBe(true)
    expect(chosen.state.skillProficiency.investigation).toBe(true)
    const invalid = selectChoice(asSubject(sheet, WIZARD_2014), WIZARD_2014, 'wizard-class-skills', ['stealth', 'arcana'])
    expect(invalid.ok).toBe(false)
  })

  it('does not replace cantrips on level-up', () => {
    const sheet = { ...evoker(4), knownCantripIds: ['fire-bolt', 'light', 'mage-hand', 'prestidigitation'], cantripSelectionOpen: false }
    const replaced = selectCantrip(asSubject(sheet, WIZARD_2014), WIZARD_2014, 'fire-bolt')
    expect(replaced.ok).toBe(false)
  })

  it('casts Spell Mastery without a slot and Signature Spells as always-prepared with a free rest use', () => {
    const book = ['magic-missile', 'shield', 'invisibility', 'blur', 'fireball', 'counterspell', 'fly']
    const sheet = withBook(evoker(20), book)
    sheet.classes[0] = {
      ...sheet.classes[0]!,
      choices: {
        'wizard-class-skills': ['arcana', 'history'],
        'wizard-spell-mastery-1st': ['magic-missile'],
        'wizard-spell-mastery-2nd': ['invisibility'],
        'wizard-signature-spells': ['fireball', 'counterspell'],
      },
    }
    sheet.spellSlots[1] = { max: 4, used: 0 }
    sheet.preparedSpellIds = ['magic-missile', 'invisibility']
    expect(spellMasteryIds(sheet)).toEqual(['magic-missile', 'invisibility'])
    const unprepared = applyWizardCast(
      { ...sheet, preparedSpellIds: [] },
      WIZARD_2014,
      'magic-missile',
      'spell-mastery',
    )
    expect(unprepared.ok).toBe(false)
    const mastery = applyWizardCast(sheet, WIZARD_2014, 'magic-missile', 'spell-mastery')
    expect(mastery.ok).toBe(true)
    if (!mastery.ok) return
    expect(mastery.state.spellSlots[1].used).toBe(0)
    const features = resolveFeatures(asSubject(sheet, WIZARD_2014), WIZARD_2014)
    expect(features.ok && features.value.some((row) => row.id === 'wizard-signature-spells')).toBe(true)
    const view = spellcastingView(asSubject(sheet, WIZARD_2014), WIZARD_2014)
    expect(view.ok && view.value.kind === 'caster' && view.value.alwaysPreparedIds.includes('fireball')).toBe(true)
    const free = applyWizardCast(sheet, WIZARD_2014, 'fireball', 'signature-free')
    expect(free.ok).toBe(true)
    if (!free.ok) return
    expect(free.state.classResourceUsage?.['wizard-signature-free-first']?.used).toBe(1)
    const again = applyWizardCast(free.state, WIZARD_2014, 'fireball', 'signature-free')
    expect(again.ok).toBe(false)
    const slot = applyWizardCast(sheet, WIZARD_2014, 'magic-missile', 'slot', 1)
    expect(slot.ok).toBe(true)
    if (!slot.ok) return
    expect(slot.state.spellSlots[1].used).toBe(1)
  })
})

describe('Wizard schools and Expert Divination', () => {
  it('grants Evocation Overchannel at 14 as uses-since-long-rest, not hit point math', () => {
    const features = resolveFeatures(asSubject(evoker(14), WIZARD_2014), WIZARD_2014)
    expect(features.ok && features.value.some((row) => row.id === 'wizard-evocation-overchannel')).toBe(true)
    const resources = listClassResources(asSubject(evoker(14), WIZARD_2014), WIZARD_2014)
    expect(
      resources.ok && resources.value.some((row) => row.id === 'wizard-overchannel' && row.unlimited === true),
    ).toBe(true)
    const overchannel = features.ok ? features.value.find((row) => row.id === 'wizard-evocation-overchannel') : null
    expect(overchannel?.description).toMatch(/2d12 necrotic damage per level/)
    expect(overchannel?.description).toMatch(/does not increase/)
  })

  it('charges 2d12 necrotic per spell level on the second, third, and fourth Overchannel', () => {
    const sheet = evoker(14, {
      spellbookIds: ['magic-missile', 'scorching-ray', 'fireball', 'ice-storm', 'cone-of-cold', 'shield', 'fire-bolt', 'chain-lightning'],
      preparedSpellIds: ['magic-missile'],
      knownCantripIds: ['fire-bolt'],
    })
    expect(wizardSpellDealsDamage(resolveSpell(sheet, 'magic-missile')!)).toBe(true)
    expect(wizardSpellDealsDamage(resolveSpell(sheet, 'fireball')!)).toBe(true)
    expect(overchannelNecroticDice(1, 4)).toBe(0)
    expect(overchannelNecroticDice(2, 4)).toBe(8)
    expect(overchannelNecroticDice(3, 1)).toBe(2)
    expect(overchannelNecroticDice(4, 3)).toBe(6)

    const missing = applyOverchannel(sheet, 3)
    expect(missing.ok).toBe(false)
    expect(sheet.overchannelUsesSinceLongRest).toBeUndefined()

    const unknown = applyOverchannel(sheet, 3, 'not-a-spell')
    expect(unknown.ok).toBe(false)
    expect(sheet.overchannelUsesSinceLongRest).toBeUndefined()

    const unavailable = applyOverchannel(sheet, 3, 'lightning-bolt')
    expect(unavailable.ok).toBe(false)
    expect(sheet.overchannelUsesSinceLongRest).toBeUndefined()

    const cantrip = applyOverchannel(sheet, 1, 'fire-bolt')
    expect(cantrip.ok).toBe(false)
    expect(sheet.overchannelUsesSinceLongRest).toBeUndefined()

    const sixth = applyOverchannel(sheet, 5, 'chain-lightning')
    expect(sixth.ok).toBe(false)
    expect(sheet.overchannelUsesSinceLongRest).toBeUndefined()

    const utility = applyOverchannel(sheet, 1, 'shield')
    expect(utility.ok).toBe(false)
    expect(sheet.overchannelUsesSinceLongRest).toBeUndefined()

    const tooLow = applyOverchannel(sheet, 2, 'fireball')
    expect(tooLow.ok).toBe(false)
    expect(sheet.overchannelUsesSinceLongRest).toBeUndefined()

    const first = applyOverchannel(sheet, 1, 'magic-missile')
    expect(first.ok && first.necroticDice).toBe(0)
    if (!first.ok) return
    expect(first.state.overchannelUsesSinceLongRest).toBe(1)
    const second = applyOverchannel(first.state, 4, 'ice-storm')
    expect(second.ok && second.necroticDice).toBe(8)
    if (!second.ok) return
    expect(second.state.overchannelUsesSinceLongRest).toBe(2)
    const third = applyOverchannel(second.state, 1, 'magic-missile')
    expect(third.ok && third.necroticDice).toBe(2)
    if (!third.ok) return
    expect(third.state.overchannelUsesSinceLongRest).toBe(3)
    const fourth = applyOverchannel(third.state, 3, 'fireball')
    expect(fourth.ok && fourth.necroticDice).toBe(6)
    if (!fourth.ok) return
    expect(fourth.state.overchannelUsesSinceLongRest).toBe(4)
    expect(applyOverchannel(evoker(13), 3, 'fireball').ok).toBe(false)

    const afterInvalid = applyOverchannel(fourth.state, 1, 'shield')
    expect(afterInvalid.ok).toBe(false)
    expect(fourth.state.overchannelUsesSinceLongRest).toBe(4)

    const rested = applyCharacterRest(fourth.state, 'long', RULESET_2014_5E)
    expect(rested.overchannelUsesSinceLongRest).toBeUndefined()
    const afterRest = applyOverchannel(rested, 4, 'ice-storm')
    expect(afterRest.ok && afterRest.necroticDice).toBe(0)
  })

  it('recovers a lower slot only after a 2nd-level or higher divination, not a 1st-level one', () => {
    const sheet = evoker(6)
    sheet.classes[0] = { ...sheet.classes[0]!, subclassId: 'wizard-divination', choices: { 'wizard-class-skills': ['arcana', 'history'] } }
    sheet.spellbookIds = ['detect-magic', 'detect-thoughts', 'magic-missile']
    sheet.preparedSpellIds = ['detect-magic', 'detect-thoughts']
    sheet.spellSlots[1] = { max: 4, used: 1 }
    sheet.spellSlots[2] = { max: 3, used: 0 }
    expect(applyExpertDivination(sheet, 1).ok).toBe(false)
    const first = applyWizardCast(sheet, WIZARD_2014, 'detect-magic', 'slot', 1)
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(applyExpertDivination(first.state, 1).ok).toBe(false)
    const triggered = applyWizardCast(sheet, WIZARD_2014, 'detect-thoughts', 'slot', 2)
    expect(triggered.ok).toBe(true)
    if (!triggered.ok) return
    const recovered = applyExpertDivination(triggered.state, 1)
    expect(recovered.ok).toBe(true)
    if (!recovered.ok) return
    expect(recovered.state.spellSlots[1].used).toBe(0)
    expect(applyExpertDivination(triggered.state, 2).ok).toBe(false)
  })

  it('round-trips wizard book fields through backup without writing knownSpellIds', () => {
    const sheet = withBook(evoker(3), ['magic-missile', 'shield', 'burning-hands', 'detect-magic', 'mage-armor', 'charm-person', 'invisibility', 'blur'])
    sheet.wizardFoundSpellIds = ['alarm']
    const backup = toBackup(sheet, '2026-12-18T00:00:00.000Z', RULESET_2014_5E)
    expect(backup.version).toBe(DATA_VERSION)
    const parsed = validateBackup(backup)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.character.spellbookIds).toEqual(sheet.spellbookIds)
    expect(parsed.character.wizardFoundSpellIds).toEqual(['alarm'])
    expect(parsed.character.knownSpellIds ?? []).toEqual([])
    const errors: string[] = []
    const roundTrip = parseCharacter(JSON.parse(JSON.stringify(parsed.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(roundTrip).toBeTruthy()
    if (!roundTrip) return
    expect(roundTrip.spellbookIds).toEqual(sheet.spellbookIds)
    expect(resolveClassAutomation(roundTrip, RULESET_2014_5E).kind).toBe('engine')
  })

  it('does not cap Enchantment Hypnotic Gaze as a 1/long global resource while keeping Instinctive Charm 1/long', () => {
    const enchanter = sheetForFixture(WIZARD_2014, {
      level: 6,
      subclassId: 'wizard-enchantment',
      choices: { 'wizard-class-skills': ['arcana', 'history'] },
    })
    const resources = listClassResources(asSubject(enchanter, WIZARD_2014), WIZARD_2014)
    expect(resources.ok).toBe(true)
    if (!resources.ok) return
    expect(resources.value.some((row) => row.id === 'wizard-hypnotic-gaze')).toBe(false)
    const charm = resources.value.find((row) => row.id === 'wizard-instinctive-charm')
    expect(charm?.max).toBe(1)
    expect(charm?.recharge).toEqual({ short: 'none', long: 'all' })
  })
})

describe('Wizard live prepare dispatcher', () => {
  it('refuses to prepare a wizard-list spell that is not in the book', () => {
    const sheet = withBook(evoker(3), ['magic-missile', 'shield', 'burning-hands', 'detect-magic', 'mage-armor', 'charm-person'])
    sheet.spellPreparationOpen = true
    const ok = applyPreparedSpell(sheet, RULESET_2014_5E, 'magic-missile')
    expect(ok.result.ok).toBe(true)
    const missing = applyPreparedSpell(sheet, RULESET_2014_5E, 'find-familiar')
    expect(missing.result.ok).toBe(false)
  })
})
