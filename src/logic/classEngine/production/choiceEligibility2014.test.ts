/**
 * 2014 choice-eligibility matrix.
 *
 * Expected unlock levels and slot caps are copied from the 2014 PHB, not from
 * engine helpers, so a relaxed check fails this file.
 */

import { describe, expect, it } from 'vitest'
import { classCatalog } from '../../../data/classCatalog.ts'
import { RULESET_2014_5E } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import { createBlankCharacter } from '../../../data/defaults.ts'
import { buildNewCharacterDraft } from '../../characterCreation.ts'
import { hasSkillExpertise } from '../../calculations.ts'
import { parseCharacter } from '../../validate.ts'
import {
  magicalSecretOffered,
  permittedSpellLevelFromView,
  spellChoiceOffered,
} from '../../spellChoiceEligibility.ts'
import {
  asSubject,
  BARD_2014,
  CLERIC_2014,
  engineDefinitionFor,
  FIGHTER_2014,
  findWizardSpell,
  inscribeFoundSpell,
  learnKnownSpell,
  learnSpellbookSpell,
  PALADIN_2014,
  permittedSpellLevelForCaster,
  productionClassDefinitions,
  RANGER_2014,
  selectChoice,
  selectKnownSpell,
  selectMagicalSecret,
  selectPrepared,
  selectSubclass,
  sheetForFixture,
  SORCERER_2014,
  spellcastingView,
  WARLOCK_2014,
  WIZARD_2014,
} from '../index.ts'
import type { ClassEngineDefinition } from '../types.ts'

/** 2014 PHB subclass unlock. */
const PHB_SUBCLASS_LEVEL: Record<string, number> = {
  barbarian: 3,
  bard: 3,
  cleric: 1,
  druid: 2,
  fighter: 3,
  monk: 3,
  paladin: 3,
  ranger: 3,
  rogue: 3,
  sorcerer: 1,
  warlock: 1,
  wizard: 2,
}

/** Highest ordinary or pact spell level a single-class 2014 caster can use. */
const PHB_MAX_SPELL_LEVEL: Record<string, number[]> = {
  full: [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 9, 9],
  half: [0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5],
  third: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4],
  pact: [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
}

function sheet(
  definition: ClassEngineDefinition,
  level: number,
  subclassId: string | null = null,
  extra?: Partial<CharacterState>,
): CharacterState {
  return {
    ...sheetForFixture(definition, { level, subclassId, name: `${definition.name} ${level}` }),
    spellPreparationOpen: true,
    knownSpellSelectionOpen: true,
    cantripSelectionOpen: true,
    ...extra,
  }
}

function caster(definition: ClassEngineDefinition, state: CharacterState) {
  const view = spellcastingView(asSubject(state, definition), definition)
  expect(view.ok, view.ok ? '' : view.errors.join('; ')).toBe(true)
  if (!view.ok || view.value.kind !== 'caster') throw new Error(`expected caster ${definition.id}`)
  return view.value
}

describe('2014 subclass unlock eligibility', () => {
  it('covers all 12 classes and 40 subclasses, and rejects a subclass before its unlock level', () => {
    const definitions = productionClassDefinitions()
    expect(definitions).toHaveLength(12)
    expect(definitions.flatMap((row) => row.subclasses)).toHaveLength(40)
    const catalog = classCatalog(RULESET_2014_5E)
    expect(catalog).toHaveLength(12)

    for (const definition of definitions) {
      const unlock = PHB_SUBCLASS_LEVEL[definition.id]
      expect(unlock, definition.id).toBe(definition.subclassLevel)
      expect(catalog.find((row) => row.id === definition.id)?.subclassLevel).toBe(unlock)
      for (const subclass of definition.subclasses) {
        if (unlock > 1) {
          const early = sheet(definition, unlock - 1)
          const denied = selectSubclass(asSubject(early, definition), definition, subclass.id)
          expect(denied.ok, `${definition.id} ${subclass.id} at ${unlock - 1}`).toBe(false)
        }
        const ready = sheet(definition, unlock)
        const chosen = selectSubclass(asSubject(ready, definition), definition, subclass.id)
        expect(chosen.ok, chosen.ok ? '' : chosen.errors.join('; ')).toBe(true)
        const foreign = definitions.find((row) => row.id !== definition.id)?.subclasses[0]
        if (foreign) {
          const stolen = selectSubclass(asSubject(ready, definition), definition, foreign.id)
          expect(stolen.ok).toBe(false)
        }
      }
    }
  })

  it('does not record a name-only subclass before the unlock, and keeps a stored early subclass on load', () => {
    const created = createBlankCharacter({
      name: 'Early',
      race: 'Human',
      className: 'Fighter',
      subclass: 'Champion',
      level: 1,
      ruleset: RULESET_2014_5E,
    })
    expect(created.classes[0]?.subclassId).toBeNull()
    expect(created.identity.subclass).toBe('')

    const stored = {
      ...created,
      identity: { ...created.identity, subclass: 'Champion' },
      classes: [{ classId: 'fighter', subclassId: 'fighter-champion', levels: 1, choices: {} }],
    }
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(stored)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.classes[0]?.subclassId).toBe('fighter-champion')
  })

  it('rejects a creation draft that names a subclass before the class unlock', () => {
    const draft = buildNewCharacterDraft({
      name: 'Bram',
      ruleset: RULESET_2014_5E,
      raceId: 'human',
      customRace: '',
      classId: 'fighter',
      customClass: '',
      subclassId: 'fighter-champion',
      customSubclass: '',
      level: 2,
    })
    expect(draft.ok).toBe(false)
  })
})

describe('2014 spell-level eligibility', () => {
  it('matches PHB full, half, third, and pact caps at every class level', () => {
    const cases: { definition: ClassEngineDefinition; subclassId: string | null; table: number[] }[] = [
      { definition: WIZARD_2014, subclassId: null, table: PHB_MAX_SPELL_LEVEL.full },
      { definition: CLERIC_2014, subclassId: 'cleric-light', table: PHB_MAX_SPELL_LEVEL.full },
      { definition: BARD_2014, subclassId: null, table: PHB_MAX_SPELL_LEVEL.full },
      { definition: SORCERER_2014, subclassId: 'sorcerer-draconic', table: PHB_MAX_SPELL_LEVEL.full },
      { definition: PALADIN_2014, subclassId: null, table: PHB_MAX_SPELL_LEVEL.half },
      { definition: RANGER_2014, subclassId: null, table: PHB_MAX_SPELL_LEVEL.half },
      { definition: WARLOCK_2014, subclassId: 'warlock-fiend', table: PHB_MAX_SPELL_LEVEL.pact },
      { definition: FIGHTER_2014, subclassId: 'fighter-eldritch-knight', table: PHB_MAX_SPELL_LEVEL.third },
    ]
    for (const row of cases) {
      for (let level = 1; level <= 20; level += 1) {
        const subclassId = level >= row.definition.subclassLevel ? row.subclassId : null
        const state = sheet(row.definition, level, subclassId)
        const view = spellcastingView(asSubject(state, row.definition), row.definition)
        if (row.definition.id === 'fighter' && level < 3) {
          expect(view.ok && view.value.kind === 'none').toBe(true)
          continue
        }
        if (!view.ok || view.value.kind !== 'caster') {
          throw new Error(`${row.definition.id} ${level} is not a caster`)
        }
        expect(permittedSpellLevelForCaster(view.value), `${row.definition.id} ${level}`).toBe(row.table[level])
        expect(permittedSpellLevelFromView(view.value)).toBe(row.table[level])
      }
    }
  })

  it('keeps Wizard learn, find, copy, and prepare on the prepare-level rule', () => {
    const first = sheet(WIZARD_2014, 1)
    expect(learnSpellbookSpell(asSubject(first, WIZARD_2014), WIZARD_2014, 'magic-missile').ok).toBe(true)
    expect(learnSpellbookSpell(asSubject(first, WIZARD_2014), WIZARD_2014, 'fireball').ok).toBe(false)
    expect(findWizardSpell(asSubject(first, WIZARD_2014), WIZARD_2014, 'fireball').ok).toBe(false)
    expect(findWizardSpell(asSubject(first, WIZARD_2014), WIZARD_2014, 'wish').ok).toBe(false)

    const plantedFound = { ...first, wizardFoundSpellIds: ['fireball'] }
    expect(inscribeFoundSpell(asSubject(plantedFound, WIZARD_2014), WIZARD_2014, 'fireball').ok).toBe(false)
    expect(plantedFound.wizardFoundSpellIds).toEqual(['fireball'])
    const plantedBook = { ...first, spellbookIds: ['fireball'] }
    expect(selectPrepared(asSubject(plantedBook, WIZARD_2014), WIZARD_2014, 'fireball').ok).toBe(false)
    expect(plantedBook.spellbookIds).toEqual(['fireball'])

    const second = sheet(WIZARD_2014, 2, 'wizard-evocation')
    expect(learnSpellbookSpell(asSubject(second, WIZARD_2014), WIZARD_2014, 'scorching-ray').ok).toBe(false)
    const third = sheet(WIZARD_2014, 3, 'wizard-evocation')
    expect(learnSpellbookSpell(asSubject(third, WIZARD_2014), WIZARD_2014, 'scorching-ray').ok).toBe(true)
    const fourth = sheet(WIZARD_2014, 4, 'wizard-evocation')
    expect(findWizardSpell(asSubject(fourth, WIZARD_2014), WIZARD_2014, 'fireball').ok).toBe(false)
    const fifth = sheet(WIZARD_2014, 5, 'wizard-evocation')
    const found = findWizardSpell(asSubject(fifth, WIZARD_2014), WIZARD_2014, 'fireball')
    expect(found.ok).toBe(true)
    if (!found.ok) return
    expect(inscribeFoundSpell(asSubject(found.state, WIZARD_2014), WIZARD_2014, 'fireball').ok).toBe(true)
    expect(learnSpellbookSpell(asSubject(fifth, WIZARD_2014), WIZARD_2014, 'fireball').ok).toBe(true)
  })

  it('rejects full-caster, half-caster, pact, and third-caster spells above the current cap', () => {
    const cleric2 = sheet(CLERIC_2014, 2, 'cleric-light')
    expect(selectPrepared(asSubject(cleric2, CLERIC_2014), CLERIC_2014, 'spiritual-weapon').ok).toBe(false)
    const cleric3 = sheet(CLERIC_2014, 3, 'cleric-light')
    expect(selectPrepared(asSubject(cleric3, CLERIC_2014), CLERIC_2014, 'spiritual-weapon').ok).toBe(true)

    const paladin1 = sheet(PALADIN_2014, 1)
    expect(selectPrepared(asSubject(paladin1, PALADIN_2014), PALADIN_2014, 'bless').ok).toBe(false)
    const paladin2 = sheet(PALADIN_2014, 2)
    expect(selectPrepared(asSubject(paladin2, PALADIN_2014), PALADIN_2014, 'bless').ok).toBe(true)
    const paladin4 = sheet(PALADIN_2014, 4, 'paladin-devotion')
    expect(selectPrepared(asSubject(paladin4, PALADIN_2014), PALADIN_2014, 'magic-weapon').ok).toBe(false)
    const paladin5 = sheet(PALADIN_2014, 5, 'paladin-devotion')
    expect(selectPrepared(asSubject(paladin5, PALADIN_2014), PALADIN_2014, 'magic-weapon').ok).toBe(true)

    const ranger1 = sheet(RANGER_2014, 1)
    expect(learnKnownSpell(asSubject(ranger1, RANGER_2014), RANGER_2014, 'hunters-mark').ok).toBe(false)
    const ranger2 = sheet(RANGER_2014, 2)
    expect(learnKnownSpell(asSubject(ranger2, RANGER_2014), RANGER_2014, 'hunters-mark').ok).toBe(true)
    const ranger4 = sheet(RANGER_2014, 4, 'ranger-hunter')
    expect(learnKnownSpell(asSubject(ranger4, RANGER_2014), RANGER_2014, 'pass-without-trace').ok).toBe(false)
    const ranger5 = sheet(RANGER_2014, 5, 'ranger-hunter')
    expect(learnKnownSpell(asSubject(ranger5, RANGER_2014), RANGER_2014, 'pass-without-trace').ok).toBe(true)

    const bard2 = sheet(BARD_2014, 2)
    expect(selectKnownSpell(asSubject(bard2, BARD_2014), BARD_2014, 'hold-person').ok).toBe(false)
    const bard3 = sheet(BARD_2014, 3, 'bard-valor')
    expect(selectKnownSpell(asSubject(bard3, BARD_2014), BARD_2014, 'hold-person').ok).toBe(true)

    const sorcerer4 = sheet(SORCERER_2014, 4, 'sorcerer-draconic')
    expect(learnKnownSpell(asSubject(sorcerer4, SORCERER_2014), SORCERER_2014, 'fireball').ok).toBe(false)
    const sorcerer5 = sheet(SORCERER_2014, 5, 'sorcerer-draconic')
    expect(learnKnownSpell(asSubject(sorcerer5, SORCERER_2014), SORCERER_2014, 'fireball').ok).toBe(true)

    const warlock2 = sheet(WARLOCK_2014, 2, 'warlock-fiend')
    expect(learnKnownSpell(asSubject(warlock2, WARLOCK_2014), WARLOCK_2014, 'hold-person').ok).toBe(false)
    const warlock3 = sheet(WARLOCK_2014, 3, 'warlock-fiend')
    expect(learnKnownSpell(asSubject(warlock3, WARLOCK_2014), WARLOCK_2014, 'hold-person').ok).toBe(true)
    const warlock4 = sheet(WARLOCK_2014, 4, 'warlock-fiend')
    expect(learnKnownSpell(asSubject(warlock4, WARLOCK_2014), WARLOCK_2014, 'counterspell').ok).toBe(false)
    const warlock5 = sheet(WARLOCK_2014, 5, 'warlock-fiend')
    expect(learnKnownSpell(asSubject(warlock5, WARLOCK_2014), WARLOCK_2014, 'counterspell').ok).toBe(true)
    const warlock11 = sheet(WARLOCK_2014, 11, 'warlock-fiend')
    expect(learnKnownSpell(asSubject(warlock11, WARLOCK_2014), WARLOCK_2014, 'circle-of-death').ok).toBe(false)
    expect(caster(WARLOCK_2014, warlock5).slotMaxes).toBeNull()
    expect(permittedSpellLevelForCaster(caster(WARLOCK_2014, warlock5))).toBe(3)

    const ek3 = sheet(FIGHTER_2014, 3, 'fighter-eldritch-knight')
    expect(learnKnownSpell(asSubject(ek3, FIGHTER_2014), FIGHTER_2014, 'magic-missile').ok).toBe(true)
    expect(learnKnownSpell(asSubject(ek3, FIGHTER_2014), FIGHTER_2014, 'scorching-ray').ok).toBe(false)
    const ek6 = sheet(FIGHTER_2014, 6, 'fighter-eldritch-knight')
    expect(learnKnownSpell(asSubject(ek6, FIGHTER_2014), FIGHTER_2014, 'scorching-ray').ok).toBe(false)
    const ek7 = sheet(FIGHTER_2014, 7, 'fighter-eldritch-knight')
    expect(learnKnownSpell(asSubject(ek7, FIGHTER_2014), FIGHTER_2014, 'scorching-ray').ok).toBe(true)
  })

  it('lets Magical Secrets use cantrips and the current castable level, and keeps a stored illegal secret', () => {
    const ten = sheet(BARD_2014, 10, 'bard-valor')
    expect(selectMagicalSecret(asSubject(ten, BARD_2014), BARD_2014, 'fireball').ok).toBe(true)
    expect(selectMagicalSecret(asSubject(ten, BARD_2014), BARD_2014, 'eyebite').ok).toBe(false)
    const eleven = sheet(BARD_2014, 11, 'bard-valor')
    expect(selectMagicalSecret(asSubject(eleven, BARD_2014), BARD_2014, 'eyebite').ok).toBe(true)
    expect(magicalSecretOffered({ level: 0 }, 5, false)).toBe(true)
    expect(magicalSecretOffered({ level: 6 }, 5, false)).toBe(false)
    expect(magicalSecretOffered({ level: 6 }, 5, true)).toBe(true)
    expect(spellChoiceOffered({ level: 3 }, 1, false)).toBe(false)
    expect(spellChoiceOffered({ level: 3 }, 1, true)).toBe(true)
    expect(spellChoiceOffered({ level: 0 }, 1, false)).toBe(true)

    const stored = sheet(BARD_2014, 10, 'bard-valor', { magicalSecretsIds: ['eyebite'] })
    expect(stored.magicalSecretsIds).toEqual(['eyebite'])
    const drop = selectMagicalSecret(asSubject(stored, BARD_2014), BARD_2014, 'eyebite')
    expect(drop.ok).toBe(true)
  })
})

describe('2014 feature-choice unlock and prerequisite rejection', () => {
  it('rejects class and subclass choices before they are granted, then accepts them at unlock', () => {
    const warlock1 = sheet(WARLOCK_2014, 1, 'warlock-fiend')
    expect(
      selectChoice(asSubject(warlock1, WARLOCK_2014), WARLOCK_2014, 'warlock-eldritch-invocations', [
        'armor-of-shadows',
        'devils-sight',
      ]).ok,
    ).toBe(false)
    expect(selectChoice(asSubject(warlock1, WARLOCK_2014), WARLOCK_2014, 'warlock-pact-boon', ['tome']).ok).toBe(false)
    const warlock2 = sheet(WARLOCK_2014, 2, 'warlock-fiend')
    expect(
      selectChoice(asSubject(warlock2, WARLOCK_2014), WARLOCK_2014, 'warlock-eldritch-invocations', [
        'armor-of-shadows',
        'devils-sight',
      ]).ok,
    ).toBe(true)
    expect(selectChoice(asSubject(warlock2, WARLOCK_2014), WARLOCK_2014, 'warlock-pact-boon', ['blade']).ok).toBe(false)
    const warlock3 = sheet(WARLOCK_2014, 3, 'warlock-fiend', {
      knownCantripIds: ['eldritch-blast'],
    })
    expect(selectChoice(asSubject(warlock3, WARLOCK_2014), WARLOCK_2014, 'warlock-pact-boon', ['tome']).ok).toBe(true)
    expect(
      selectChoice(asSubject(warlock3, WARLOCK_2014), WARLOCK_2014, 'warlock-tome-cantrips', [
        'light',
        'mage-hand',
        'guidance',
      ]).ok,
    ).toBe(false)
    const withTome = selectChoice(asSubject(warlock3, WARLOCK_2014), WARLOCK_2014, 'warlock-pact-boon', ['tome'])
    expect(withTome.ok).toBe(true)
    if (!withTome.ok) return
    expect(
      selectChoice(asSubject(withTome.state, WARLOCK_2014), WARLOCK_2014, 'warlock-tome-cantrips', [
        'light',
        'mage-hand',
        'guidance',
      ]).ok,
    ).toBe(true)
    expect(
      selectChoice(asSubject(warlock3, WARLOCK_2014), WARLOCK_2014, 'warlock-ancient-secrets-rituals', [
        'detect-magic',
        'identify',
      ]).ok,
    ).toBe(false)
    expect(selectChoice(asSubject(warlock3, WARLOCK_2014), WARLOCK_2014, 'warlock-mystic-6', ['circle-of-death']).ok).toBe(
      false,
    )
    const warlock11 = sheet(WARLOCK_2014, 11, 'warlock-fiend')
    expect(
      selectChoice(asSubject(warlock11, WARLOCK_2014), WARLOCK_2014, 'warlock-mystic-6', ['circle-of-death']).ok,
    ).toBe(true)

    const paladin1 = sheet(PALADIN_2014, 1)
    expect(selectChoice(asSubject(paladin1, PALADIN_2014), PALADIN_2014, 'paladin-fighting-style', ['defense']).ok).toBe(
      false,
    )
    const paladin2 = sheet(PALADIN_2014, 2)
    expect(selectChoice(asSubject(paladin2, PALADIN_2014), PALADIN_2014, 'paladin-fighting-style', ['defense']).ok).toBe(
      true,
    )
    expect(selectChoice(asSubject(paladin2, PALADIN_2014), PALADIN_2014, 'paladin-fighting-style', ['archery']).ok).toBe(
      false,
    )

    const ranger1 = sheet(RANGER_2014, 1)
    expect(selectChoice(asSubject(ranger1, RANGER_2014), RANGER_2014, 'ranger-fighting-style', ['archery']).ok).toBe(false)
    const ranger2 = sheet(RANGER_2014, 2)
    expect(selectChoice(asSubject(ranger2, RANGER_2014), RANGER_2014, 'ranger-fighting-style', ['archery']).ok).toBe(true)

    const sorcerer2 = sheet(SORCERER_2014, 2, 'sorcerer-draconic')
    expect(
      selectChoice(asSubject(sorcerer2, SORCERER_2014), SORCERER_2014, 'sorcerer-metamagic', ['twinned', 'quickened']).ok,
    ).toBe(false)
    const sorcerer3 = sheet(SORCERER_2014, 3, 'sorcerer-draconic')
    expect(
      selectChoice(asSubject(sorcerer3, SORCERER_2014), SORCERER_2014, 'sorcerer-metamagic', ['twinned', 'quickened']).ok,
    ).toBe(true)
    expect(
      selectChoice(asSubject(sorcerer3, SORCERER_2014), SORCERER_2014, 'sorcerer-metamagic', [
        'twinned',
        'quickened',
        'subtle',
      ]).ok,
    ).toBe(false)

    const fighter2 = sheet(FIGHTER_2014, 2, 'fighter-battle-master')
    expect(
      selectChoice(asSubject(fighter2, FIGHTER_2014), FIGHTER_2014, 'fighter-bm-combat-superiority', [
        'trip-attack',
        'riposte',
        'precision-attack',
      ]).ok,
    ).toBe(false)
    const fighter3 = sheet(FIGHTER_2014, 3, 'fighter-battle-master')
    expect(
      selectChoice(asSubject(fighter3, FIGHTER_2014), FIGHTER_2014, 'fighter-bm-combat-superiority', [
        'trip-attack',
        'riposte',
        'precision-attack',
      ]).ok,
    ).toBe(true)

    const wizard17 = sheet(WIZARD_2014, 17, 'wizard-evocation', {
      spellbookIds: ['magic-missile', 'shield'],
    })
    expect(
      selectChoice(asSubject(wizard17, WIZARD_2014), WIZARD_2014, 'wizard-spell-mastery-1st', ['magic-missile']).ok,
    ).toBe(false)
    const wizard18 = sheet(WIZARD_2014, 18, 'wizard-evocation', {
      spellbookIds: ['magic-missile', 'shield'],
    })
    expect(
      selectChoice(asSubject(wizard18, WIZARD_2014), WIZARD_2014, 'wizard-spell-mastery-1st', ['magic-missile']).ok,
    ).toBe(true)
    expect(selectChoice(asSubject(wizard18, WIZARD_2014), WIZARD_2014, 'wizard-spell-mastery-1st', ['wish']).ok).toBe(
      false,
    )
  })

  it('does not apply Bard Expertise before level 3, and leaves the stored choice in place', () => {
    const bard = sheet(BARD_2014, 1, null, {
      skillProficiency: { performance: true },
      classes: [
        {
          classId: 'bard',
          subclassId: null,
          levels: 1,
          choices: { 'bard-expertise': ['performance'] },
        },
      ],
    })
    expect(bard.classes[0]?.choices['bard-expertise']).toEqual(['performance'])
    expect(hasSkillExpertise(bard, 'performance')).toBe(false)
    expect(
      selectChoice(asSubject(sheet(BARD_2014, 1), BARD_2014), BARD_2014, 'bard-expertise', ['performance', 'persuasion'])
        .ok,
    ).toBe(false)
    const ready = sheet(BARD_2014, 3, 'bard-valor', {
      skillProficiency: { performance: true, persuasion: true },
    })
    const chosen = selectChoice(asSubject(ready, BARD_2014), BARD_2014, 'bard-expertise', ['performance', 'persuasion'])
    expect(chosen.ok, chosen.ok ? '' : chosen.errors.join('; ')).toBe(true)
    if (!chosen.ok) return
    expect(hasSkillExpertise(chosen.state, 'performance')).toBe(true)
  })

  it('keeps invocation prerequisites after the invocation feature is granted', () => {
    const warlock = sheet(WARLOCK_2014, 2, 'warlock-fiend')
    expect(
      selectChoice(asSubject(warlock, WARLOCK_2014), WARLOCK_2014, 'warlock-eldritch-invocations', [
        'agonizing-blast',
        'devils-sight',
      ]).ok,
    ).toBe(false)
    const withBlast = { ...warlock, knownCantripIds: ['eldritch-blast'] }
    expect(
      selectChoice(asSubject(withBlast, WARLOCK_2014), WARLOCK_2014, 'warlock-eldritch-invocations', [
        'agonizing-blast',
        'devils-sight',
      ]).ok,
    ).toBe(true)
  })
})

describe('creation and level-up spell offers stay on the destination cap', () => {
  it('uses Pact Magic, not ordinary slots, for a level 5 Warlock creation cap', () => {
    const warlock = sheet(WARLOCK_2014, 5, 'warlock-fiend')
    const view = caster(WARLOCK_2014, warlock)
    expect(view.slotMaxes).toBeNull()
    expect(permittedSpellLevelFromView(view)).toBe(3)
    expect(engineDefinitionFor('warlock', RULESET_2014_5E)?.spellcasting?.slotProgression).toBe('pact')
  })
})
