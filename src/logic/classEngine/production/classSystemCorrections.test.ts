import { describe, expect, it } from 'vitest'
import { BARD_MAGICAL_SECRETS_BY_MIN_LEVEL } from './bard2014'
import { emptyLibrarySpell } from '../../../data/spellLibrary.ts'
import { hasSkillExpertise } from '../../calculations.ts'
import { RULESET_2014_5E } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import {
  applyCharacterRest,
  applyEngineSheetMigration,
  applyFoundWizardSpell,
  applyInscribeWizardSpell,
  applySpellbookSpell,
} from '../../classAutomation.ts'
import {
  asSubject,
  BARD_2014,
  CLERIC_2014,
  DRUID_2014,
  FIGHTER_2014,
  PALADIN_2014,
  findWizardSpell,
  inscribeFoundSpell,
  learnKnownSpell,
  learnSpellbookSpell,
  requiredPendingChoices,
  resolveChoices,
  resolveFeatures,
  RANGER_2014,
  ROGUE_2014,
  seedMissingClassSkillChoices,
  selectChoice,
  sheetForFixture,
  SORCERER_2014,
  spellcastingView,
  WARLOCK_2014,
  WIZARD_2014,
} from '../index.ts'
import { MYSTIC_ARCANUM_BY_LEVEL } from './phbChoices2014.ts'
import { parseCharacter, toBackup } from '../../validate.ts'
import {
  convertSlotToPoints,
  createSlotFromPoints,
  createdUnusedSlots,
  ordinaryUnusedSlots,
  spendCreatedAwareSlot,
} from '../sorcererFont.ts'
import {
  applyExpertDivination,
  applyOverchannel,
  applyWizardCast,
  absorbArcaneWardDamage,
  overchannelNecroticDice,
  portentRollCount,
  recordPortentRolls,
  spendPortentRoll,
  wizardInscriptionCost,
} from '../wizardCasting.ts'

function wizard(level: number, extra?: Partial<CharacterState>): CharacterState {
  const sheet = sheetForFixture(WIZARD_2014, {
    level,
    subclassId: level >= 2 ? 'wizard-evocation' : null,
    choices: { 'wizard-class-skills': ['arcana', 'history'] },
    abilities: { int: 16, wis: 12, con: 14 },
    name: 'Correction Wizard',
  })
  return extra ? { ...sheet, ...extra } : sheet
}

function sorcerer(level: number): CharacterState {
  return applyEngineSheetMigration(
    sheetForFixture(SORCERER_2014, {
      level,
      subclassId: 'sorcerer-draconic',
      choices: {
        'sorcerer-class-skills': ['arcana', 'persuasion'],
        'sorcerer-draconic-ancestor': ['red'],
        ...(level >= 3 ? { 'sorcerer-metamagic': ['twinned', 'quickened'] } : {}),
      },
      abilities: { cha: 16, con: 14 },
      name: 'Correction Sorcerer',
    }),
    RULESET_2014_5E,
  )
}

function fiend(level: number, extraChoices: Record<string, string[]> = {}): CharacterState {
  return sheetForFixture(WARLOCK_2014, {
    level,
    subclassId: 'warlock-fiend',
    choices: {
      'warlock-class-skills': ['arcana', 'deception'],
      ...(level >= 2 ? { 'warlock-eldritch-invocations': ['armor-of-shadows', 'beast-speech'] } : {}),
      ...(level >= 3 ? { 'warlock-pact-boon': ['blade'] } : {}),
      ...extraChoices,
    },
    abilities: { cha: 16, con: 14 },
    name: 'Correction Fiend',
  })
}

describe('2014 cantrip replacement is not a general PHB option', () => {
  it('keeps Bard, Sorcerer, Warlock, Cleric, Druid, EK, and AT from replacing cantrips on level-up', () => {
    const views = [
      spellcastingView(asSubject(sheetForFixture(BARD_2014, { level: 4 }), BARD_2014), BARD_2014),
      spellcastingView(asSubject(sorcerer(4), SORCERER_2014), SORCERER_2014),
      spellcastingView(asSubject(fiend(4), WARLOCK_2014), WARLOCK_2014),
      spellcastingView(asSubject(sheetForFixture(CLERIC_2014, { level: 4, subclassId: 'cleric-light' }), CLERIC_2014), CLERIC_2014),
      spellcastingView(asSubject(sheetForFixture(DRUID_2014, { level: 4, subclassId: 'druid-land' }), DRUID_2014), DRUID_2014),
      spellcastingView(
        asSubject(
          sheetForFixture(FIGHTER_2014, { level: 3, subclassId: 'fighter-eldritch-knight' }),
          FIGHTER_2014,
        ),
        FIGHTER_2014,
      ),
      spellcastingView(
        asSubject(sheetForFixture(ROGUE_2014, { level: 3, subclassId: 'rogue-arcane-trickster' }), ROGUE_2014),
        ROGUE_2014,
      ),
    ]
    for (const view of views) {
      expect(view.ok && view.value.kind === 'caster' && view.value.replaceCantripOnLevelUp).toBe(false)
    }
  })
})

describe('Wizard found-then-inscribe', () => {
  it('marks a spell found, inscribes it into the book, and does not let catalogue Learn bypass the quota', () => {
    const sheet = wizard(1, {
      spellbookIds: ['magic-missile', 'shield', 'burning-hands', 'detect-magic', 'mage-armor', 'charm-person'],
    })
    const found = applyFoundWizardSpell(sheet, RULESET_2014_5E, 'alarm')
    expect(found.result.ok).toBe(true)
    expect(found.state.wizardFoundSpellIds).toContain('alarm')
    expect(found.state.spellbookIds).not.toContain('alarm')
    const direct = applySpellbookSpell(found.state, RULESET_2014_5E, 'sleep')
    expect(direct.result.ok).toBe(false)
    const inscribed = applyInscribeWizardSpell(found.state, RULESET_2014_5E, 'alarm')
    expect(inscribed.result.ok).toBe(true)
    expect(inscribed.state.spellbookIds).toContain('alarm')
    expect(inscribed.state.wizardFoundSpellIds ?? []).not.toContain('alarm')
  })

  it('applies Evocation Savant halved cost to an evocation copy and refuses to drop Spell Mastery from the book', () => {
    const sheet = wizard(20, {
      spellbookIds: ['magic-missile', 'shield', 'invisibility', 'fireball'],
      wizardFoundSpellIds: ['thunderwave'],
    })
    sheet.classes[0] = {
      ...sheet.classes[0]!,
      choices: {
        'wizard-class-skills': ['arcana', 'history'],
        'wizard-spell-mastery-1st': ['magic-missile'],
      },
    }
    const cost = wizardInscriptionCost(sheet, 'thunderwave')
    expect(cost).toEqual({ hours: 1, gp: 25, savant: true, school: 'Evocation' })
    const drop = learnSpellbookSpell(asSubject(sheet, WIZARD_2014), WIZARD_2014, 'magic-missile')
    expect(drop.ok).toBe(false)
  })

  it('lets a custom 1st-level wizard spell be found and inscribed', () => {
    const custom = emptyLibrarySpell({
      id: 'custom-found-bolt',
      name: 'Found Bolt',
      level: 1,
      school: 'Evocation',
    })
    const sheet = wizard(1, {
      spellbookIds: ['magic-missile', 'shield', 'burning-hands', 'detect-magic', 'mage-armor', 'charm-person'],
      customLibrarySpells: [custom],
    })
    const marked = findWizardSpell(asSubject(sheet, WIZARD_2014), WIZARD_2014, custom.id)
    expect(marked.ok).toBe(true)
    if (!marked.ok) return
    const copied = inscribeFoundSpell(asSubject(marked.state, WIZARD_2014), WIZARD_2014, custom.id)
    expect(copied.ok).toBe(true)
    if (!copied.ok) return
    expect(copied.state.spellbookIds).toContain(custom.id)
  })
})

describe('Spell Mastery and Signature Spells', () => {
  it('requires a prepared Spell Mastery spell for the free cast and spends a slot at a higher level', () => {
    const book = ['magic-missile', 'shield', 'invisibility', 'blur', 'fireball', 'counterspell']
    const sheet = wizard(20, { spellbookIds: book, preparedSpellIds: [] })
    sheet.classes[0] = {
      ...sheet.classes[0]!,
      choices: {
        'wizard-class-skills': ['arcana', 'history'],
        'wizard-spell-mastery-1st': ['magic-missile'],
        'wizard-spell-mastery-2nd': ['invisibility'],
        'wizard-signature-spells': ['fireball', 'counterspell'],
      },
    }
    expect(applyWizardCast(sheet, WIZARD_2014, 'magic-missile', 'spell-mastery').ok).toBe(false)
    const prepared = {
      ...sheet,
      preparedSpellIds: ['magic-missile'],
      spellSlots: {
        ...sheet.spellSlots,
        1: { max: 4, used: 0 },
        2: { max: 3, used: 0 },
      },
    }
    const free = applyWizardCast(prepared, WIZARD_2014, 'magic-missile', 'spell-mastery')
    expect(free.ok).toBe(true)
    if (!free.ok) return
    expect(free.state.spellSlots[1].used).toBe(0)
    const higher = applyWizardCast(prepared, WIZARD_2014, 'magic-missile', 'slot', 2)
    expect(higher.ok).toBe(true)
    if (!higher.ok) return
    expect(higher.state.spellSlots[2].used).toBe(1)
  })

  it('tracks Signature Spell free uses separately and does not spend them on an ordinary slot', () => {
    const sheet = applyEngineSheetMigration(
      wizard(20, {
        spellbookIds: ['magic-missile', 'shield', 'invisibility', 'fireball', 'counterspell', 'fly'],
        preparedSpellIds: ['magic-missile'],
      }),
      RULESET_2014_5E,
    )
    sheet.classes[0] = {
      ...sheet.classes[0]!,
      choices: {
        'wizard-class-skills': ['arcana', 'history'],
        'wizard-spell-mastery-1st': ['magic-missile'],
        'wizard-spell-mastery-2nd': ['invisibility'],
        'wizard-signature-spells': ['fireball', 'counterspell'],
      },
    }
    const free = applyWizardCast(sheet, WIZARD_2014, 'fireball', 'signature-free')
    expect(free.ok).toBe(true)
    if (!free.ok) return
    expect(applyWizardCast(free.state, WIZARD_2014, 'fireball', 'signature-free').ok).toBe(false)
    const slotted = applyWizardCast(free.state, WIZARD_2014, 'fireball', 'slot', 3)
    expect(slotted.ok).toBe(true)
    if (!slotted.ok) return
    expect(slotted.state.classResourceUsage?.['wizard-signature-free-first']?.used).toBe(1)
    const other = applyWizardCast(free.state, WIZARD_2014, 'counterspell', 'signature-free')
    expect(other.ok).toBe(true)
  })

  it('accepts an eligible custom 1st-level spell from the spellbook as Spell Mastery', () => {
    const custom = emptyLibrarySpell({
      id: 'custom-mastery-ward',
      name: 'Custom Ward',
      level: 1,
      school: 'Abjuration',
    })
    const sheet = wizard(18, {
      spellbookIds: ['magic-missile', 'shield', custom.id],
      customLibrarySpells: [custom],
    })
    const chosen = selectChoice(asSubject(sheet, WIZARD_2014), WIZARD_2014, 'wizard-spell-mastery-1st', [
      custom.id,
    ])
    expect(chosen.ok).toBe(true)
  })
})

function pointsUsed(state: CharacterState): number {
  return state.classResourceUsage?.['sorcerer-sorcery-points']?.used ?? 0
}

describe('Font of Magic slot model', () => {
  it('creates additional slots while ordinary slots remain unused, without changing the table max', () => {
    const sheet = sorcerer(5)
    const tableMax = sheet.spellSlots[1].max
    expect(ordinaryUnusedSlots(sheet, 1)).toBe(tableMax)
    const created = createSlotFromPoints(sheet, SORCERER_2014, 1)
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(created.state.spellSlots[1].max).toBe(tableMax)
    expect(created.state.spellSlots[1].used).toBe(0)
    expect(created.state.createdSpellSlots?.[1]).toBe(1)
    expect(ordinaryUnusedSlots(created.state, 1)).toBe(tableMax)
    expect(createdUnusedSlots(created.state, 1)).toBe(1)
    expect(pointsUsed(created.state)).toBe(2)
  })

  it('creates a 4th-level slot before ordinary 4th-level progression', () => {
    const sheet = sorcerer(6)
    expect(sheet.spellSlots[4].max).toBe(0)
    const created = createSlotFromPoints(sheet, SORCERER_2014, 4)
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(created.state.spellSlots[4].max).toBe(0)
    expect(created.state.spellSlots[4].used).toBe(0)
    expect(created.state.createdSpellSlots?.[4]).toBe(1)
    const spent = spendCreatedAwareSlot(created.state, 4)
    expect(spent.ok).toBe(true)
    if (!spent.ok) return
    expect(spent.state.createdSpellSlots).toBeUndefined()
    expect(spent.state.spellSlots[4].max).toBe(0)
    expect(spent.state.spellSlots[4].used).toBe(0)
  })

  it('creates a 5th-level slot before ordinary 5th-level progression', () => {
    const sheet = sorcerer(7)
    expect(sheet.spellSlots[5].max).toBe(0)
    const created = createSlotFromPoints(sheet, SORCERER_2014, 5)
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(created.state.createdSpellSlots?.[5]).toBe(1)
    expect(created.state.spellSlots[5].max).toBe(0)
  })

  it('tracks multiple created slots, spends them first, and converts both created and ordinary slots', () => {
    const sheet = sorcerer(5)
    const tableMax = sheet.spellSlots[1].max
    const first = createSlotFromPoints(sheet, SORCERER_2014, 1)
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const second = createSlotFromPoints(first.state, SORCERER_2014, 1)
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.state.createdSpellSlots?.[1]).toBe(2)
    expect(second.state.spellSlots[1].used).toBe(0)
    const spentCreated = spendCreatedAwareSlot(second.state, 1, 'created')
    expect(spentCreated.ok).toBe(true)
    if (!spentCreated.ok) return
    expect(spentCreated.state.createdSpellSlots?.[1]).toBe(1)
    expect(spentCreated.state.spellSlots[1].used).toBe(0)
    const convertedOrdinary = convertSlotToPoints(spentCreated.state, SORCERER_2014, 1)
    expect(convertedOrdinary.ok).toBe(true)
    if (!convertedOrdinary.ok) return
    expect(convertedOrdinary.state.spellSlots[1].used).toBe(1)
    expect(convertedOrdinary.state.createdSpellSlots?.[1]).toBe(1)
    expect(pointsUsed(convertedOrdinary.state)).toBe(3)
    const emptiedOrdinary = {
      ...convertedOrdinary.state,
      spellSlots: { ...convertedOrdinary.state.spellSlots, 1: { max: tableMax, used: tableMax } },
    }
    const convertedCreated = convertSlotToPoints(emptiedOrdinary, SORCERER_2014, 1)
    expect(convertedCreated.ok).toBe(true)
    if (!convertedCreated.ok) return
    expect(convertedCreated.state.createdSpellSlots).toBeUndefined()
    expect(convertedCreated.state.spellSlots[1].used).toBe(tableMax)
    expect(pointsUsed(convertedCreated.state)).toBe(2)
  })

  it('does not convert a slot when Sorcery Points are already at maximum', () => {
    const sheet = sorcerer(5)
    expect(convertSlotToPoints(sheet, SORCERER_2014, 1).ok).toBe(false)
    expect(sheet.spellSlots[1].used).toBe(0)
    expect(sheet.createdSpellSlots).toBeUndefined()
  })

  it('expires created slots on a long rest without changing ordinary slot recovery', () => {
    const sheet = sorcerer(5)
    const tableMax = sheet.spellSlots[1].max
    const spent = {
      ...sheet,
      spellSlots: { ...sheet.spellSlots, 1: { max: tableMax, used: tableMax } },
    }
    const created = createSlotFromPoints(spent, SORCERER_2014, 1)
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(created.state.spellSlots[1].used).toBe(tableMax)
    expect(created.state.createdSpellSlots?.[1]).toBe(1)
    const rested = applyCharacterRest(created.state, 'long', RULESET_2014_5E)
    expect(rested.createdSpellSlots).toBeUndefined()
    expect(rested.spellSlots[1].max).toBe(tableMax)
    expect(rested.spellSlots[1].used).toBe(0)
    expect(pointsUsed(rested)).toBe(0)
  })

  it('round-trips created slots through backup and restore', () => {
    const sheet = sorcerer(5)
    const created = createSlotFromPoints(sheet, SORCERER_2014, 1)
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const backup = toBackup(created.state, '2026-12-18T00:00:00.000Z', RULESET_2014_5E)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(backup.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.createdSpellSlots?.[1]).toBe(1)
    expect(parsed?.spellSlots[1].max).toBe(sheet.spellSlots[1].max)
    expect(parsed?.spellSlots[1].used).toBe(0)
  })
})

describe('Warlock corrections', () => {
  it('requires Eldritch Blast to be known before Agonizing Blast', () => {
    const sheet = fiend(2, { 'warlock-eldritch-invocations': [] })
    const without = selectChoice(asSubject(sheet, WARLOCK_2014), WARLOCK_2014, 'warlock-eldritch-invocations', [
      'agonizing-blast',
      'armor-of-shadows',
    ])
    expect(without.ok).toBe(false)
    const withBlast = {
      ...sheet,
      knownCantripIds: ['eldritch-blast', 'prestidigitation'],
    }
    const ok = selectChoice(asSubject(withBlast, WARLOCK_2014), WARLOCK_2014, 'warlock-eldritch-invocations', [
      'agonizing-blast',
      'armor-of-shadows',
    ])
    expect(ok.ok).toBe(true)
  })

  it('stores Pact of the Tome cantrips as granted cantrips that do not use the Warlock table', () => {
    const sheet = fiend(3, {
      'warlock-pact-boon': ['tome'],
      'warlock-tome-cantrips': ['guidance', 'shillelagh', 'sacred-flame'],
    })
    const view = spellcastingView(asSubject(sheet, WARLOCK_2014), WARLOCK_2014)
    expect(view.ok && view.value.kind === 'caster').toBe(true)
    if (!view.ok || view.value.kind !== 'caster') return
    expect(view.value.grantedCantripIds).toEqual(
      expect.arrayContaining(['guidance', 'shillelagh', 'sacred-flame']),
    )
    expect(view.value.cantripLimit).toBe(2)
    const blade = fiend(3, { 'warlock-pact-boon': ['blade'] })
    const pending = requiredPendingChoices(asSubject(blade, WARLOCK_2014), WARLOCK_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'warlock-tome-cantrips')).toBe(false)
  })

  it('adds expanded Fiend spells to the selectable Warlock list and lists complete Arcanum options', () => {
    const sheet = fiend(5)
    const view = spellcastingView(asSubject(sheet, WARLOCK_2014), WARLOCK_2014)
    expect(view.ok && view.value.kind === 'caster' && view.value.extraListSpellIds.includes('fireball')).toBe(true)
    const learned = learnKnownSpell(asSubject(sheet, WARLOCK_2014), WARLOCK_2014, 'command')
    expect(learned.ok).toBe(true)
    expect(MYSTIC_ARCANUM_BY_LEVEL[6].map((row) => row.id)).toEqual(
      expect.arrayContaining(['arcane-gate', 'circle-of-death', 'true-seeing']),
    )
    expect(MYSTIC_ARCANUM_BY_LEVEL[7]).toHaveLength(3)
    expect(MYSTIC_ARCANUM_BY_LEVEL[8]).toHaveLength(5)
    expect(MYSTIC_ARCANUM_BY_LEVEL[9]).toHaveLength(5)
  })
})

function diviner(level: number, extra?: Partial<CharacterState>): CharacterState {
  const sheet = wizard(level)
  sheet.classes[0] = { ...sheet.classes[0]!, subclassId: 'wizard-divination' }
  return extra ? { ...sheet, ...extra } : sheet
}

describe('Wizard school operations', () => {
  it('records Portent only in an explicit long-rest window and does not reopen after the last spend', () => {
    const sheet = diviner(2)
    expect(portentRollCount(2)).toBe(2)
    expect(portentRollCount(14)).toBe(3)
    expect(recordPortentRolls(sheet, [4, 17]).ok).toBe(false)
    const rested = applyCharacterRest(sheet, 'long', RULESET_2014_5E)
    expect(rested.portentRollsOpen).toBe(true)
    const recorded = recordPortentRolls(rested, [4, 17])
    expect(recorded.ok).toBe(true)
    if (!recorded.ok) return
    expect(recorded.state.portentRollsOpen).toBeUndefined()
    expect(recordPortentRolls(recorded.state, [8, 12]).ok).toBe(false)
    const spentOne = spendPortentRoll(recorded.state, 17)
    expect(spentOne.ok).toBe(true)
    if (!spentOne.ok) return
    expect(spentOne.state.portentRolls).toEqual([4])
    expect(spentOne.state.portentRollsOpen).toBeUndefined()
    const spentAll = spendPortentRoll(spentOne.state, 4)
    expect(spentAll.ok).toBe(true)
    if (!spentAll.ok) return
    expect(spentAll.state.portentRolls).toBeUndefined()
    expect(spentAll.state.portentRollsOpen).toBeUndefined()
    expect(recordPortentRolls(spentAll.state, [3, 19]).ok).toBe(false)
    const fourteen = applyCharacterRest(diviner(14), 'long', RULESET_2014_5E)
    const three = recordPortentRolls(fourteen, [2, 11, 20])
    expect(three.ok).toBe(true)
    if (!three.ok) return
    expect(three.state.portentRolls).toEqual([2, 11, 20])
    const reset = applyCharacterRest(three.state, 'long', RULESET_2014_5E)
    expect(reset.portentRolls).toBeUndefined()
    expect(reset.portentRollsOpen).toBe(true)
  })

  it('creates, absorbs, and restores Arcane Ward from abjuration casts', () => {
    const sheet = wizard(2)
    sheet.classes[0] = { ...sheet.classes[0]!, subclassId: 'wizard-abjuration' }
    sheet.spellbookIds = ['shield', 'mage-armor']
    sheet.preparedSpellIds = ['shield']
    sheet.spellSlots[1] = { max: 3, used: 0 }
    const cast = applyWizardCast(sheet, WIZARD_2014, 'shield', 'slot', 1)
    expect(cast.ok).toBe(true)
    if (!cast.ok) return
    expect(cast.state.arcaneWardHp).toBe(2 * 2 + 3)
    const hit = absorbArcaneWardDamage(cast.state, 5)
    expect(hit.ok).toBe(true)
    if (!hit.ok) return
    expect(hit.state.arcaneWardHp).toBe(2)
    expect(hit.leftover).toBe(0)
    const again = applyWizardCast(hit.state, WIZARD_2014, 'shield', 'slot', 1)
    expect(again.ok).toBe(true)
    if (!again.ok) return
    expect(again.state.arcaneWardHp).toBe(4)
  })

  it('keeps Overchannel necrotic dice at 2d12 per spell level after the first use', () => {
    const sheet = wizard(14, {
      spellbookIds: ['magic-missile', 'scorching-ray', 'fireball', 'ice-storm', 'cone-of-cold', 'shield', 'chain-lightning'],
    })
    expect(overchannelNecroticDice(1, 1)).toBe(0)
    expect(overchannelNecroticDice(1, 5)).toBe(0)
    expect(overchannelNecroticDice(2, 1)).toBe(2)
    expect(overchannelNecroticDice(2, 3)).toBe(6)
    expect(overchannelNecroticDice(3, 2)).toBe(4)
    expect(overchannelNecroticDice(3, 3)).toBe(6)
    expect(overchannelNecroticDice(4, 5)).toBe(10)
    expect(applyOverchannel(sheet, 3).ok).toBe(false)
    expect(applyOverchannel(sheet, 3, 'not-a-spell').ok).toBe(false)
    expect(applyOverchannel(sheet, 3, 'lightning-bolt').ok).toBe(false)
    const first = applyOverchannel(sheet, 3, 'fireball')
    expect(first.ok && first.necroticDice).toBe(0)
    if (!first.ok) return
    const second = applyOverchannel(first.state, 3, 'fireball')
    expect(second.ok && second.necroticDice).toBe(6)
    if (!second.ok) return
    const third = applyOverchannel(second.state, 2, 'scorching-ray')
    expect(third.ok && third.necroticDice).toBe(4)
    if (!third.ok) return
    const fourth = applyOverchannel(third.state, 5, 'cone-of-cold')
    expect(fourth.ok && fourth.necroticDice).toBe(10)
    expect(applyOverchannel(fourth.ok ? fourth.state : sheet, 6, 'chain-lightning').ok).toBe(false)
    expect(applyOverchannel(sheet, 1, 'shield').ok).toBe(false)
    expect(sheet.overchannelUsesSinceLongRest).toBeUndefined()
    const rested = applyCharacterRest(fourth.ok ? fourth.state : sheet, 'long', RULESET_2014_5E)
    expect(rested.overchannelUsesSinceLongRest).toBeUndefined()
    const afterRest = applyOverchannel(rested, 4, 'ice-storm')
    expect(afterRest.ok && afterRest.necroticDice).toBe(0)
  })

  it('recovers Expert Divination only from a validated 2nd-level-or-higher divination slot cast', () => {
    const base = diviner(6, {
      spellbookIds: ['detect-magic', 'detect-thoughts', 'magic-missile', 'shield'],
      preparedSpellIds: ['detect-magic', 'detect-thoughts', 'magic-missile'],
    })
    base.spellSlots[1] = { max: 4, used: 1 }
    base.spellSlots[2] = { max: 3, used: 0 }
    expect(applyExpertDivination(base, 1).ok).toBe(false)
    expect(applyExpertDivination(wizard(6), 1).ok).toBe(false)

    const evocation = applyWizardCast(
      { ...base, classes: [{ ...base.classes[0]!, subclassId: 'wizard-evocation' }] },
      WIZARD_2014,
      'magic-missile',
      'slot',
      2,
    )
    expect(evocation.ok).toBe(true)
    if (!evocation.ok) return
    expect(evocation.state.expertDivinationPending).toBeUndefined()
    expect(applyExpertDivination(evocation.state, 1).ok).toBe(false)

    const firstLevel = applyWizardCast(base, WIZARD_2014, 'detect-magic', 'slot', 1)
    expect(firstLevel.ok).toBe(true)
    if (!firstLevel.ok) return
    expect(firstLevel.state.expertDivinationPending).toBeUndefined()
    expect(applyExpertDivination(firstLevel.state, 1).ok).toBe(false)

    const cantrip = applyWizardCast(base, WIZARD_2014, 'fire-bolt', 'slot', 1)
    expect(cantrip.ok).toBe(false)

    const slotFree = applyWizardCast(
      {
        ...diviner(18, {
          spellbookIds: ['detect-thoughts', 'magic-missile', 'shield', 'invisibility'],
          preparedSpellIds: ['detect-thoughts', 'magic-missile'],
        }),
        classes: [
          {
            ...diviner(18).classes[0]!,
            subclassId: 'wizard-divination',
            choices: {
              'wizard-class-skills': ['arcana', 'history'],
              'wizard-spell-mastery-1st': ['magic-missile'],
              'wizard-spell-mastery-2nd': ['detect-thoughts'],
            },
          },
        ],
      },
      WIZARD_2014,
      'detect-thoughts',
      'spell-mastery',
    )
    expect(slotFree.ok).toBe(true)
    if (!slotFree.ok) return
    expect(slotFree.state.expertDivinationPending).toBeUndefined()
    expect(applyExpertDivination(slotFree.state, 1).ok).toBe(false)

    const triggered = applyWizardCast(base, WIZARD_2014, 'detect-thoughts', 'slot', 2)
    expect(triggered.ok).toBe(true)
    if (!triggered.ok) return
    expect(triggered.state.expertDivinationPending).toEqual({ spellId: 'detect-thoughts', slotLevel: 2 })
    expect(triggered.state.spellSlots[2].used).toBe(1)
    expect(applyExpertDivination(triggered.state, 2).ok).toBe(false)
    expect(applyExpertDivination(triggered.state, 6).ok).toBe(false)

    const restoredTrigger = {
      ...triggered.state,
      spellSlots: { ...triggered.state.spellSlots, 2: { max: 3, used: 0 } },
    }
    expect(applyExpertDivination(restoredTrigger, 1).ok).toBe(false)

    const noExpendedLower = {
      ...triggered.state,
      spellSlots: {
        ...triggered.state.spellSlots,
        1: { max: 4, used: 0 },
      },
    }
    expect(applyExpertDivination(noExpendedLower, 1).ok).toBe(false)

    const recovered = applyExpertDivination(triggered.state, 1)
    expect(recovered.ok).toBe(true)
    if (!recovered.ok) return
    expect(recovered.state.spellSlots[1].used).toBe(0)
    expect(recovered.state.spellSlots[2].used).toBe(1)
    expect(recovered.state.expertDivinationPending).toBeUndefined()
    expect(applyExpertDivination(recovered.state, 1).ok).toBe(false)
  })

  it('applies Arcane Ward and Transmuter Stone on free Wizard casts without spending a slot', () => {
    const abjurer = applyEngineSheetMigration(
      wizard(20, {
        spellbookIds: ['shield', 'magic-missile', 'invisibility', 'counterspell', 'fly', 'fireball'],
        preparedSpellIds: ['shield', 'magic-missile'],
      }),
      RULESET_2014_5E,
    )
    abjurer.classes[0] = {
      ...abjurer.classes[0]!,
      subclassId: 'wizard-abjuration',
      choices: {
        'wizard-class-skills': ['arcana', 'history'],
        'wizard-spell-mastery-1st': ['shield'],
        'wizard-spell-mastery-2nd': ['invisibility'],
        'wizard-signature-spells': ['counterspell', 'fireball'],
      },
    }
    abjurer.spellSlots[1] = { max: 4, used: 0 }
    abjurer.spellSlots[3] = { max: 3, used: 0 }
    const mastery = applyWizardCast(abjurer, WIZARD_2014, 'shield', 'spell-mastery')
    expect(mastery.ok).toBe(true)
    if (!mastery.ok) return
    expect(mastery.state.spellSlots[1].used).toBe(0)
    expect(mastery.state.arcaneWardHp).toBe(2 * 20 + 3)
    const hit = absorbArcaneWardDamage(mastery.state, 10)
    expect(hit.ok).toBe(true)
    if (!hit.ok) return
    expect(hit.state.arcaneWardHp).toBe(2 * 20 + 3 - 10)
    const signature = applyWizardCast(hit.state, WIZARD_2014, 'counterspell', 'signature-free')
    expect(signature.ok).toBe(true)
    if (!signature.ok) return
    expect(signature.state.spellSlots[3].used).toBe(0)
    expect(signature.state.arcaneWardHp).toBe(2 * 20 + 3 - 10 + 6)
    const slotted = applyWizardCast(abjurer, WIZARD_2014, 'shield', 'slot', 1)
    expect(slotted.ok).toBe(true)
    if (!slotted.ok) return
    expect(slotted.state.spellSlots[1].used).toBe(1)
    expect(slotted.state.arcaneWardHp).toBe(2 * 20 + 3)

    const transmuter = applyEngineSheetMigration(
      wizard(20, {
        spellbookIds: ['expeditious-retreat', 'magic-missile', 'invisibility', 'fly', 'haste', 'fireball'],
        preparedSpellIds: ['expeditious-retreat', 'magic-missile'],
      }),
      RULESET_2014_5E,
    )
    transmuter.classes[0] = {
      ...transmuter.classes[0]!,
      subclassId: 'wizard-transmutation',
      choices: {
        'wizard-class-skills': ['arcana', 'history'],
        'wizard-spell-mastery-1st': ['expeditious-retreat'],
        'wizard-spell-mastery-2nd': ['invisibility'],
        'wizard-signature-spells': ['fly', 'haste'],
      },
    }
    transmuter.spellSlots[1] = { max: 4, used: 0 }
    transmuter.spellSlots[3] = { max: 3, used: 0 }
    const freeStone = applyWizardCast(transmuter, WIZARD_2014, 'expeditious-retreat', 'spell-mastery')
    expect(freeStone.ok).toBe(true)
    if (!freeStone.ok) return
    expect(freeStone.state.spellSlots[1].used).toBe(0)
    expect(freeStone.state.transmuterStoneChangeOpen).toBe(true)
    const signatureStone = applyWizardCast(
      { ...transmuter, transmuterStoneChangeOpen: false },
      WIZARD_2014,
      'fly',
      'signature-free',
    )
    expect(signatureStone.ok).toBe(true)
    if (!signatureStone.ok) return
    expect(signatureStone.state.spellSlots[3].used).toBe(0)
    expect(signatureStone.state.transmuterStoneChangeOpen).toBe(true)
    const slottedStone = applyWizardCast(
      { ...transmuter, transmuterStoneChangeOpen: false },
      WIZARD_2014,
      'expeditious-retreat',
      'slot',
      1,
    )
    expect(slottedStone.ok).toBe(true)
    if (!slottedStone.ok) return
    expect(slottedStone.state.spellSlots[1].used).toBe(1)
    expect(slottedStone.state.transmuterStoneChangeOpen).toBe(true)
  })

  it('opens Transmuter’s Stone only for a Transmutation Wizard 6+ after an eligible transmutation cast, not after rest', () => {
    const stoneWizard = (level: number, subclassId: string) => {
      const sheet = wizard(level, {
        spellbookIds: ['expeditious-retreat', 'magic-missile', 'fly'],
        preparedSpellIds: ['expeditious-retreat', 'magic-missile'],
      })
      sheet.classes[0] = { ...sheet.classes[0]!, subclassId }
      sheet.spellSlots[1] = { max: 4, used: 0 }
      return sheet
    }
    const transmuterSix = stoneWizard(6, 'wizard-transmutation')
    const afterShort = applyCharacterRest(transmuterSix, 'short', RULESET_2014_5E)
    expect(afterShort.transmuterStoneChangeOpen).not.toBe(true)
    const afterLong = applyCharacterRest(transmuterSix, 'long', RULESET_2014_5E)
    expect(afterLong.transmuterStoneChangeOpen).not.toBe(true)

    const evokerCast = applyWizardCast(stoneWizard(6, 'wizard-evocation'), WIZARD_2014, 'expeditious-retreat', 'slot', 1)
    expect(evokerCast.ok).toBe(true)
    if (!evokerCast.ok) return
    expect(evokerCast.state.transmuterStoneChangeOpen).not.toBe(true)

    const belowSix = applyWizardCast(
      stoneWizard(5, 'wizard-transmutation'),
      WIZARD_2014,
      'expeditious-retreat',
      'slot',
      1,
    )
    expect(belowSix.ok).toBe(true)
    if (!belowSix.ok) return
    expect(belowSix.state.transmuterStoneChangeOpen).not.toBe(true)

    const eligible = applyWizardCast(transmuterSix, WIZARD_2014, 'expeditious-retreat', 'slot', 1)
    expect(eligible.ok).toBe(true)
    if (!eligible.ok) return
    expect(eligible.state.transmuterStoneChangeOpen).toBe(true)
    expect(eligible.state.spellSlots[1].used).toBe(1)
  })
})

describe('Mandatory choices and grandfathering', () => {
  it('requires Bard instruments, Monk tools, and Knowledge Domain skills with double proficiency', () => {
    const bard = sheetForFixture(BARD_2014, { level: 1, choices: { 'bard-class-skills': ['performance', 'persuasion', 'insight'] } })
    const bardPending = requiredPendingChoices(asSubject(bard, BARD_2014), BARD_2014)
    expect(bardPending.ok && bardPending.value.some((row) => row.featureId === 'bard-instruments')).toBe(true)
    const view = spellcastingView(asSubject(bard, BARD_2014), BARD_2014)
    expect(view.ok && view.value.kind === 'caster' && view.value.ritual).toBe('known')

    const knowledge = sheetForFixture(CLERIC_2014, {
      level: 1,
      subclassId: 'cleric-knowledge',
      choices: {
        'cleric-class-skills': ['insight', 'medicine'],
        'cleric-knowledge-blessings': ['arcana', 'history'],
        'cleric-knowledge-languages': ['elvish', 'dwarvish'],
      },
    })
    knowledge.skillProficiency = { ...knowledge.skillProficiency, arcana: true, history: true }
    expect(hasSkillExpertise(knowledge, 'arcana')).toBe(true)
    expect(hasSkillExpertise(knowledge, 'insight')).toBe(false)
  })

  it('does not invent class-skill picks for existing sheets that lack enough ticks', () => {
    const sheet = sheetForFixture(WIZARD_2014, { level: 5, choices: {} })
    sheet.skillProficiency = { ...sheet.skillProficiency, arcana: true }
    const seeded = seedMissingClassSkillChoices(sheet, WIZARD_2014)
    expect(seeded.classes[0]?.choices['wizard-class-skills']).toBeUndefined()
    const covered = { ...sheet, skillProficiency: { ...sheet.skillProficiency, arcana: true, history: true } }
    const filled = seedMissingClassSkillChoices(covered, WIZARD_2014)
    expect(filled.classes[0]?.choices['wizard-class-skills']).toEqual(['arcana', 'history'])
  })

  it('requires two humanoid races only after Favored Enemy humanoids is chosen', () => {
    const beasts = sheetForFixture(RANGER_2014, {
      level: 1,
      choices: { 'ranger-class-skills': ['stealth', 'perception', 'survival'], 'ranger-favored-enemy': ['beasts'] },
    })
    const without = requiredPendingChoices(asSubject(beasts, RANGER_2014), RANGER_2014)
    expect(without.ok && without.value.some((row) => row.featureId === 'ranger-favored-humanoid-races')).toBe(false)
    const humans = selectChoice(asSubject(beasts, RANGER_2014), RANGER_2014, 'ranger-favored-enemy', ['humanoids'])
    expect(humans.ok).toBe(true)
    if (!humans.ok) return
    const pending = requiredPendingChoices(asSubject(humans.state, RANGER_2014), RANGER_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'ranger-favored-humanoid-races')).toBe(true)
    const races = selectChoice(asSubject(humans.state, RANGER_2014), RANGER_2014, 'ranger-favored-humanoid-races', [
      'orcs',
      'goblins',
    ])
    expect(races.ok).toBe(true)
  })
})

describe('2014 class audit smoke', () => {
  it('keeps every production 2014 class from offering 2024 cantrip replacement', () => {
    for (const definition of [BARD_2014, CLERIC_2014, DRUID_2014, SORCERER_2014, WARLOCK_2014, WIZARD_2014]) {
      expect(definition.spellcasting?.replaceCantripOnLevelUp).not.toBe(true)
    }
    expect(FIGHTER_2014.subclasses.find((row) => row.id === 'fighter-eldritch-knight')?.spellcasting?.replaceCantripOnLevelUp).toBe(
      false,
    )
    expect(ROGUE_2014.subclasses.find((row) => row.id === 'rogue-arcane-trickster')?.spellcasting?.replaceCantripOnLevelUp).toBe(
      false,
    )
    for (const [def, id] of [
      [CLERIC_2014, 'cleric-spellcasting'],
      [DRUID_2014, 'druid-spellcasting'],
      [SORCERER_2014, 'sorcerer-spellcasting'],
    ] as const) {
      const desc = def.features.find((row) => row.id === id)?.description ?? ''
      expect(desc).not.toMatch(/may replace one ordinary.*cantrip/i)
      expect(desc).toMatch(/no general cantrip replacement/i)
    }
    expect(Object.keys(BARD_MAGICAL_SECRETS_BY_MIN_LEVEL).map(Number)).toEqual([10, 14, 18])
    const paladinCd = PALADIN_2014.features.find((row) => row.id === 'paladin-channel-divinity')?.description ?? ''
    expect(paladinCd).not.toMatch(/Sacred Weapon/i)
  })

  it('still grants Champion additional fighting style as a required 10th-level pick', () => {
    const sheet = sheetForFixture(FIGHTER_2014, {
      level: 10,
      subclassId: 'fighter-champion',
      choices: { 'fighter-class-skills': ['athletics', 'perception'], 'fighter-fighting-style': ['defense'] },
    })
    const features = resolveFeatures(asSubject(sheet, FIGHTER_2014), FIGHTER_2014)
    expect(features.ok && features.value.some((row) => row.id === 'fighter-champion-additional-fighting-style')).toBe(true)
    const choices = resolveChoices(asSubject(sheet, FIGHTER_2014), FIGHTER_2014)
    expect(choices.ok).toBe(true)
    if (!choices.ok) return
    const extra = choices.value.find((row) => row.featureId === 'fighter-champion-additional-fighting-style')
    expect(extra?.eligibleOptionIds.includes('defense')).toBe(false)
  })
})
