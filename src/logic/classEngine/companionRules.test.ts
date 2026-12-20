import { describe, expect, it } from 'vitest'
import { RULESET_2014_5E } from '../../types.ts'
import { parseCharacter, toBackup } from '../validate.ts'
import { sheetForFixture } from './fixtures.ts'
import { RANGER_2014, WARLOCK_2014, WIZARD_2014 } from './production/index.ts'
import { applyCharacterProgression } from '../classAutomation.ts'
import { getCreatureTemplate } from '../creatureLibrary.ts'
import {
  canCastFindFamiliar,
  commandBeastCompanion,
  commandFamiliarAttack,
  companionAttackOptions,
  companionBenefits,
  formatCompanionAttack,
  createBeastMasterCompanion,
  createFindFamiliar,
  createHomebrewCompanion,
  createPactChainFamiliar,
  dismissFamiliar,
  recallFamiliar,
  recastFindFamiliar,
  refreshManagedCompanions,
  resummonHomebrew,
  setHomebrewCompanionsPermitted,
  setManagedCompanionHp,
  updateCompanionDetails,
} from './companionRules.ts'
import { emptyCompanion, upsertCompanion } from './companions.ts'

function wizardWithFamiliarSpell(level = 1) {
  const sheet = sheetForFixture(WIZARD_2014, { level })
  sheet.spellbookIds = [...(sheet.spellbookIds ?? []), 'find-familiar']
  sheet.currency = { ...sheet.currency, gp: 25 }
  return sheet
}

function chainWarlock(level = 3, invocations: string[] = []) {
  const sheet = sheetForFixture(WARLOCK_2014, {
    level,
    subclassId: 'warlock-fiend',
    choices: {
      'warlock-pact-boon': ['chain'],
      ...(level >= 2 ? { 'warlock-eldritch-invocations': invocations } : {}),
    },
  })
  sheet.currency = { ...sheet.currency, gp: 25 }
  return sheet
}

function beastMaster(level = 3) {
  const sheet = sheetForFixture(RANGER_2014, {
    level,
    subclassId: 'ranger-beast-master',
    choices: {
      'ranger-class-skills': ['stealth', 'perception', 'survival'],
      'ranger-favored-enemy': ['beasts', ...(level >= 6 ? ['undead'] : []), ...(level >= 14 ? ['fiends'] : [])],
      'ranger-favored-enemy-languages': [
        'common',
        ...(level >= 6 ? ['orc'] : []),
        ...(level >= 14 ? ['infernal'] : []),
      ],
      'ranger-natural-explorer': ['forest', ...(level >= 6 ? ['coast'] : []), ...(level >= 10 ? ['mountain'] : [])],
      ...(level >= 2 ? { 'ranger-fighting-style': ['archery'] } : {}),
      'ranger-bm-companion': ['wolf'],
    },
  })
  sheet.knownSpellIds = ['hunters-mark', 'cure-wounds', 'ensnaring-strike']
  return sheet
}

describe('companion eligibility and rules separation', () => {
  it('lets a wizard with Find Familiar in the spellbook create one official familiar', () => {
    const created = createFindFamiliar(wizardWithFamiliarSpell(), {
      formId: 'owl',
      name: 'Moth',
      spiritType: 'fey',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const familiar = created.state.companions?.[0]
    expect(familiar?.origin).toBe('find-familiar')
    expect(familiar?.creatureType).toBe('fey')
    expect(familiar?.ac).toBe(11)
    expect(familiar?.maxHp).toBe(1)
    expect(created.state.currency.gp).toBe(15)
    expect(companionBenefits(created.state, familiar!).canAttack).toBe(false)
    expect(companionBenefits(created.state, familiar!).telepathy).toBe(true)
    const second = createFindFamiliar(created.state, { formId: 'cat', name: 'Other', spiritType: 'fiend' })
    expect(second.ok).toBe(false)
  })

  it('refuses Find Familiar when the character cannot cast the spell', () => {
    const fighter = sheetForFixture(RANGER_2014, { level: 1 })
    fighter.currency.gp = 25
    expect(canCastFindFamiliar(fighter)).toBe(false)
    const created = createFindFamiliar(fighter, { formId: 'owl', name: 'No', spiritType: 'fey' })
    expect(created.ok).toBe(false)
  })

  it('requires Pact of the Chain for imp, pseudodragon, quasit, and sprite', () => {
    const wizard = wizardWithFamiliarSpell(3)
    const refused = createFindFamiliar(wizard, { formId: 'imp', name: 'Ash', spiritType: 'fiend' })
    expect(refused.ok).toBe(false)

    const tome = sheetForFixture(WARLOCK_2014, {
      level: 3,
      subclassId: 'warlock-fiend',
      choices: { 'warlock-pact-boon': ['tome'] },
    })
    tome.currency.gp = 25
    expect(createPactChainFamiliar(tome, { formId: 'imp', name: 'Ash', spiritType: 'fiend' }).ok).toBe(false)

    const chained = createPactChainFamiliar(chainWarlock(3, ['voice-of-the-chain-master']), {
      formId: 'imp',
      name: 'Ash',
      spiritType: 'fiend',
    })
    expect(chained.ok).toBe(true)
    if (!chained.ok) return
    const familiar = chained.state.companions![0]!
    expect(familiar.origin).toBe('pact-of-the-chain')
    expect(familiar.creatureType).toBe('fiend')
    expect(familiar.maxHp).toBe(10)
    const benefits = companionBenefits(chained.state, familiar)
    expect(benefits.chainAttack).toBe(true)
    expect(benefits.voiceOfTheChainMaster).toBe(true)
    const recorded = commandFamiliarAttack(chained.state, familiar.id, 'Sting')
    expect(recorded.ok).toBe(true)
    if (!recorded.ok) return
    expect(recorded.state.companions![0]!.lastCommand).toMatch(/forgo one attack/)
    expect(recorded.state.companions![0]!.lastCommand).toMatch(/reaction/)
  })

  it('does not let an ordinary familiar attack', () => {
    const created = createFindFamiliar(wizardWithFamiliarSpell(), {
      formId: 'hawk',
      name: 'Kite',
      spiritType: 'celestial',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const refused = commandFamiliarAttack(created.state, created.state.companions![0]!.id, 'Talons')
    expect(refused.ok).toBe(false)
    if (refused.ok) return
    expect(refused.errors.join(' ')).toMatch(/cannot attack/)
  })

  it('applies 2014 Beast Master proficiency, HP floor, and fly speed without familiar rules', () => {
    const created = createBeastMasterCompanion(beastMaster(3), { formId: 'owl', name: 'Hover' })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const beast = created.state.companions![0]!
    expect(beast.origin).toBe('beast-master')
    expect(beast.creatureType).toBe('beast')
    expect(beast.speeds?.fly).toBe(60)
    expect(beast.baseAc).toBe(11)
    expect(beast.ac).toBe(13)
    expect(beast.maxHp).toBe(12)
    expect(beast.attacks?.[0]?.attackBonus).toBe(5)
    const benefits = companionBenefits(created.state, beast)
    expect(benefits.telepathy).toBe(false)
    expect(benefits.resummon).toBe(false)
    expect(benefits.canAttack).toBe(true)
    expect(dismissFamiliar(created.state, beast.id).ok).toBe(false)
  })

  it('refuses Beast Master companions that are too large or too strong, and refuses other rangers', () => {
    const hunter = sheetForFixture(RANGER_2014, { level: 3, subclassId: 'ranger-hunter' })
    expect(createBeastMasterCompanion(hunter, { formId: 'wolf', name: 'Fang' }).ok).toBe(false)
    expect(
      createBeastMasterCompanion(beastMaster(3), {
        name: 'Bear',
        size: 'Medium',
        cr: '1/2',
      }).ok,
    ).toBe(false)
    expect(
      createBeastMasterCompanion(beastMaster(3), {
        name: 'Giant owl',
        size: 'Large',
        cr: '1/4',
      }).ok,
    ).toBe(false)
  })

  it('keeps HOMEbrew companions free of official familiar benefits unless configured', () => {
    const denied = createHomebrewCompanion(wizardWithFamiliarSpell(), {
      name: 'Sprite friend',
      source: 'custom',
    })
    expect(denied.ok).toBe(false)

    const permitted = setHomebrewCompanionsPermitted(wizardWithFamiliarSpell(), true)
    const created = createHomebrewCompanion(permitted, {
      name: 'Sprite friend',
      source: 'template',
      templateId: 'sprite',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const companion = created.state.companions![0]!
    expect(companion.origin).toBe('homebrew')
    expect(companion.notes).toContain('HOMEbrew')
    const benefits = companionBenefits(created.state, companion)
    expect(benefits.officialFamiliar).toBe(false)
    expect(benefits.telepathy).toBe(false)
    expect(benefits.sharedSenses).toBe(false)
    expect(benefits.resummon).toBe(false)
    expect(resummonHomebrew(created.state, companion.id).ok).toBe(false)
    expect(created.state.spellbookIds).toContain('find-familiar')
    expect(canCastFindFamiliar(created.state)).toBe(true)

    const configured = createHomebrewCompanion(permitted, {
      name: 'Bound spirit',
      source: 'custom',
      config: { telepathy: true, resummon: true, canAttack: false },
      custom: { creatureType: 'fey', maxHp: 4, ac: 12 },
    })
    expect(configured.ok).toBe(true)
    if (!configured.ok) return
    const custom = configured.state.companions![0]!
    expect(companionBenefits(configured.state, custom).telepathy).toBe(true)
    expect(resummonHomebrew(configured.state, custom.id).ok).toBe(true)
    expect(commandFamiliarAttack(configured.state, custom.id, 'Claws').ok).toBe(false)
  })

  it('does not grant Find Familiar merely because a HOMEbrew companion exists', () => {
    const blank = setHomebrewCompanionsPermitted(sheetForFixture(RANGER_2014, { level: 2 }), true)
    const created = createHomebrewCompanion(blank, { name: 'Pet', source: 'custom', custom: { maxHp: 3 } })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(canCastFindFamiliar(created.state)).toBe(false)
    expect(created.state.knownSpellIds ?? []).not.toContain('find-familiar')
  })
})

describe('companion actions, persistence, and progression', () => {
  it('dismisses, recalls, and recasts an official familiar after it drops to 0 HP', () => {
    const created = createFindFamiliar(wizardWithFamiliarSpell(), {
      formId: 'cat',
      name: 'Pip',
      spiritType: 'fey',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const id = created.companionId!
    const dismissed = dismissFamiliar(created.state, id)
    expect(dismissed.ok).toBe(true)
    if (!dismissed.ok) return
    expect(dismissed.state.companions![0]!.status).toBe('dismissed')
    const recalled = recallFamiliar(dismissed.state, id)
    expect(recalled.ok).toBe(true)
    if (!recalled.ok) return
    const dead = setManagedCompanionHp(recalled.state, id, 0)
    expect(dead.ok).toBe(true)
    if (!dead.ok) return
    expect(dead.state.companions![0]!.status).toBe('dead')
    expect(recallFamiliar(dead.state, id).ok).toBe(false)
    const recast = recastFindFamiliar(dead.state, id, { formId: 'owl', name: 'Pip', spiritType: 'celestial' })
    expect(recast.ok).toBe(true)
    if (!recast.ok) return
    expect(recast.state.companions).toHaveLength(1)
    expect(recast.state.companions![0]!.formId).toBe('owl')
    expect(recast.state.companions![0]!.status).toBe('active')
    expect(recast.state.currency.gp).toBe(5)
  })

  it('raises Beast Master HP and AC when the ranger gains a level', () => {
    const created = createBeastMasterCompanion(beastMaster(3), { formId: 'wolf', name: 'Fang' })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(created.state.companions![0]!.maxHp).toBe(12)
    const leveled = applyCharacterProgression(
      created.state,
      { hpGained: 6, date: '2026-12-19', notes: '', asiNotes: '', improvement: { kind: 'increase', increases: { str: 2 } } },
      RULESET_2014_5E,
    )
    expect(leveled.ok).toBe(true)
    if (!leveled.ok) return
    expect(leveled.state.identity.level).toBe(4)
    expect(leveled.state.companions![0]!.maxHp).toBe(16)
    expect(leveled.state.companions![0]!.ac).toBe(15)
  })

  it('records the selected stored attack and keeps Pact of the Chain reaction rules', () => {
    const chained = createPactChainFamiliar(chainWarlock(), {
      formId: 'sprite',
      name: 'Glimmer',
      spiritType: 'fey',
    })
    expect(chained.ok).toBe(true)
    if (!chained.ok) return
    const familiar = chained.state.companions![0]!
    const options = companionAttackOptions(familiar)
    expect(options.map((row) => row.name)).toEqual(['Longsword', 'Shortbow'])
    const shortbow = options.find((row) => row.name === 'Shortbow')!
    expect(shortbow.attackBonus).toBe(6)
    expect(shortbow.damage).toBe('1')
    expect(shortbow.damageType).toBe('piercing')
    expect(shortbow.notes).toMatch(/DC 10 Constitution/)
    expect(shortbow.notes).toMatch(/5 or lower/)

    expect(commandFamiliarAttack(chained.state, familiar.id).ok).toBe(false)
    const unknown = commandFamiliarAttack(chained.state, familiar.id, 'Sting')
    expect(unknown.ok).toBe(false)

    const recorded = commandFamiliarAttack(chained.state, familiar.id, 'Shortbow')
    expect(recorded.ok).toBe(true)
    if (!recorded.ok) return
    const activity = recorded.state.companions![0]!.lastCommand ?? ''
    expect(activity).toContain('You forgo one attack.')
    expect(activity).toContain('reaction')
    expect(activity).toContain(formatCompanionAttack(shortbow))
    expect(activity).toMatch(/Resolve it at the table/)
    expect(activity).not.toMatch(/hits|misses|damage rolled/i)
    expect(recorded.state.companions![0]!.attacks).toEqual(familiar.attacks)

    const stored = {
      ...familiar,
      attacks: [
        {
          name: 'Needle',
          attackBonus: 3,
          damage: '1d4',
          damageType: 'piercing',
          notes: 'Stored on this companion record only.',
        },
      ],
    }
    const edited = {
      ...chained.state,
      companions: [stored],
    }
    expect(companionAttackOptions(edited.companions[0]!).map((row) => row.name)).toEqual(['Needle'])
    const custom = commandFamiliarAttack(edited, familiar.id, 'Needle')
    expect(custom.ok).toBe(true)
    if (!custom.ok) return
    expect(custom.state.companions![0]!.lastCommand).toContain('Needle: +3 to hit, 1d4 piercing.')
    expect(custom.state.companions![0]!.lastCommand).toContain('Stored on this companion record only.')
    expect(commandFamiliarAttack(edited, familiar.id, 'Shortbow').ok).toBe(false)

    const backup = toBackup(recorded.state, '2026-12-19T00:00:00.000Z', RULESET_2014_5E)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(backup.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.companions?.[0]?.lastCommand).toBe(activity)
  })

  it('records a permitted HOMEbrew attack from that companion’s stored list', () => {
    const permitted = setHomebrewCompanionsPermitted(sheetForFixture(RANGER_2014, { level: 2 }), true)
    const created = createHomebrewCompanion(permitted, {
      name: 'Thorn',
      source: 'template',
      templateId: 'pseudodragon',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const companion = created.state.companions![0]!
    expect(companionAttackOptions(companion).map((row) => row.name)).toEqual(['Bite', 'Sting'])
    const recorded = commandFamiliarAttack(created.state, companion.id, 'Sting')
    expect(recorded.ok).toBe(true)
    if (!recorded.ok) return
    const activity = recorded.state.companions![0]!.lastCommand ?? ''
    expect(activity).toMatch(/HOMEbrew attack recorded/)
    expect(activity).toContain('Sting: +4 to hit, 1d4+2 piercing.')
    expect(activity).toMatch(/DC 11 Constitution/)
    expect(activity).not.toMatch(/forgo one attack/)
    expect(activity).not.toMatch(/hit the target|damage rolled/i)
  })

  it('does not let the familiar attack path replace Beast Master commands', () => {
    const created = createBeastMasterCompanion(beastMaster(3), { formId: 'wolf', name: 'Fang' })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const beast = created.state.companions![0]!
    expect(companionAttackOptions(beast).some((row) => row.name === 'Bite')).toBe(true)
    const refused = commandFamiliarAttack(created.state, beast.id, 'Bite')
    expect(refused.ok).toBe(false)
    if (refused.ok) return
    expect(refused.errors.join(' ')).toMatch(/commanded to Attack/)
    const commanded = commandBeastCompanion(created.state, beast.id, 'Attack')
    expect(commanded.ok).toBe(true)
    if (!commanded.ok) return
    expect(commanded.state.companions![0]!.lastCommand).toContain('Attack action')
    expect(commandBeastCompanion(created.state, beast.id, 'Dodge').ok).toBe(false)
  })

  it('records Beast Master commands and Bestial Fury without resolving damage', () => {
    const created = createBeastMasterCompanion(beastMaster(11), { formId: 'panther', name: 'Shade' })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const commanded = commandBeastCompanion(created.state, created.companionId!, 'Attack')
    expect(commanded.ok).toBe(true)
    if (!commanded.ok) return
    expect(commanded.state.companions![0]!.lastCommand).toContain('two attacks')
    expect(commandBeastCompanion(created.state, created.companionId!, 'Attack', true).ok).toBe(false)
  })

  it('accepts Attack, Dash, Disengage, and Help as action commands and rejects Dodge', () => {
    const created = createBeastMasterCompanion(beastMaster(3), { formId: 'wolf', name: 'Fang' })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const id = created.companionId!
    for (const command of ['Attack', 'Dash', 'Disengage', 'Help'] as const) {
      const commanded = commandBeastCompanion(created.state, id, command)
      expect(commanded.ok).toBe(true)
      if (!commanded.ok) return
      expect(commanded.state.companions![0]!.lastCommand).toContain(command === 'Attack' ? 'Attack' : command)
    }
    const dodge = commandBeastCompanion(created.state, id, 'Dodge')
    expect(dodge.ok).toBe(false)
    if (dodge.ok) return
    expect(dodge.errors.join(' ')).toMatch(/no command/)
    const notes = companionBenefits(created.state, created.state.companions![0]!).notes.join(' ')
    expect(notes).toMatch(/Attack, Dash, Disengage, or Help/)
    expect(notes).toMatch(/If you issue no command, the beast takes the Dodge action/)
    expect(notes).not.toMatch(/Attack, Dash, Disengage, Dodge/)
  })

  it('allows Exceptional Training bonus commands from Ranger 7 and rejects them earlier', () => {
    const low = createBeastMasterCompanion(beastMaster(3), { formId: 'wolf', name: 'Fang' })
    expect(low.ok).toBe(true)
    if (!low.ok) return
    for (const command of ['Dash', 'Disengage', 'Help'] as const) {
      expect(commandBeastCompanion(low.state, low.companionId!, command, true).ok).toBe(false)
    }
    expect(commandBeastCompanion(low.state, low.companionId!, 'Dodge', true).ok).toBe(false)

    const trained = createBeastMasterCompanion(beastMaster(7), { formId: 'wolf', name: 'Fang' })
    expect(trained.ok).toBe(true)
    if (!trained.ok) return
    for (const command of ['Dash', 'Disengage', 'Help'] as const) {
      const commanded = commandBeastCompanion(trained.state, trained.companionId!, command, true)
      expect(commanded.ok).toBe(true)
      if (!commanded.ok) return
      expect(commanded.state.companions![0]!.lastCommand).toContain(command)
    }
    expect(commandBeastCompanion(trained.state, trained.companionId!, 'Attack', true).ok).toBe(false)
    const dodge = commandBeastCompanion(trained.state, trained.companionId!, 'Dodge')
    expect(dodge.ok).toBe(false)
    expect(commandBeastCompanion(trained.state, trained.companionId!, 'Dodge', true).ok).toBe(false)
    const notes = companionBenefits(trained.state, trained.state.companions![0]!).notes.join(' ')
    expect(notes).toMatch(/Exceptional Training: bonus action Dash, Disengage, or Help/)
    expect(notes).not.toMatch(/Dodge, or Help/)
  })

  it('round-trips managed companions and still reads a legacy tracker record', () => {
    const created = createFindFamiliar(wizardWithFamiliarSpell(), {
      formId: 'raven',
      name: 'Nib',
      spiritType: 'fiend',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const legacy = upsertCompanion(created.state, {
      ...emptyCompanion('wild-shape', 'Brown bear'),
      maxHp: 34,
      currentHp: 20,
      ac: 11,
    })
    const backup = toBackup(legacy, '2026-12-19T00:00:00.000Z', RULESET_2014_5E)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(backup.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.companions?.some((row) => row.origin === 'find-familiar' && row.name === 'Nib')).toBe(true)
    expect(parsed?.companions?.some((row) => row.kind === 'wild-shape' && row.name === 'Brown bear')).toBe(true)
    const refreshed = refreshManagedCompanions(parsed!)
    expect(refreshed.companions?.find((row) => row.name === 'Nib')?.spiritType).toBe('fiend')
  })
})

describe('creature library companion records', () => {
  it('copies library statistics onto a new companion and keeps the template unchanged', () => {
    const created = createFindFamiliar(wizardWithFamiliarSpell(), {
      formId: 'owl',
      name: 'Moth',
      spiritType: 'fey',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const familiar = created.state.companions![0]!
    const template = getCreatureTemplate('owl')!
    expect(familiar.templateId).toBe('owl')
    expect(familiar.ac).toBe(template.ac)
    expect(familiar.maxHp).toBe(template.maxHp)
    expect(familiar.speeds?.fly).toBe(60)
    expect(familiar.attacks?.[0]?.name).toBe('Talons')
    expect(familiar.creatureType).toBe('fey')
    expect(template.creatureType).toBe('beast')

    const edited = updateCompanionDetails(created.state, familiar.id, {
      name: 'Nightwing',
      currentHp: 1,
      ac: 99,
      notes: 'Scar over the left eye.',
    })
    expect(edited.ok).toBe(true)
    if (!edited.ok) return
    expect(edited.state.companions![0]!.name).toBe('Nightwing')
    expect(edited.state.companions![0]!.ac).toBe(11)
    expect(getCreatureTemplate('owl')?.ac).toBe(11)
    expect(getCreatureTemplate('owl')?.name).toBe('Owl')
  })

  it('refuses library bears, Large fliers, and swarms as 2014 Beast Master companions', () => {
    const ranger = beastMaster(3)
    const bear = createBeastMasterCompanion(ranger, { formId: 'black-bear', name: 'Ursula' })
    expect(bear.ok).toBe(false)
    if (bear.ok) return
    expect(bear.errors.join(' ')).toMatch(/CR 1\/4/)

    const giantBat = createBeastMasterCompanion(ranger, { formId: 'giant-bat', name: 'Shade' })
    expect(giantBat.ok).toBe(false)
    if (giantBat.ok) return
    expect(giantBat.errors.join(' ')).toMatch(/Medium or smaller/)

    const swarm = createBeastMasterCompanion(ranger, { formId: 'swarm-of-rats', name: 'Pack' })
    expect(swarm.ok).toBe(false)
    if (swarm.ok) return
    expect(swarm.errors.join(' ')).toMatch(/swarm/i)

    const hawk = createBeastMasterCompanion(ranger, { formId: 'hawk', name: 'Kite' })
    expect(hawk.ok).toBe(true)
    if (!hawk.ok) return
    expect(hawk.state.companions![0]!.baseAc).toBe(13)
    expect(hawk.state.companions![0]!.ac).toBe(15)
    expect(hawk.state.companions![0]!.speeds?.fly).toBe(60)
  })

  it('keeps Find Familiar, Pact of the Chain, and Beast Master records on separate rules', () => {
    const familiar = createFindFamiliar(wizardWithFamiliarSpell(), {
      formId: 'cat',
      name: 'Pip',
      spiritType: 'fey',
    })
    expect(familiar.ok).toBe(true)
    if (!familiar.ok) return
    expect(familiar.state.companions![0]!.origin).toBe('find-familiar')
    expect(companionBenefits(familiar.state, familiar.state.companions![0]!).canAttack).toBe(false)
    expect(createFindFamiliar(wizardWithFamiliarSpell(), { formId: 'imp', name: 'Ash', spiritType: 'fiend' }).ok).toBe(false)

    const chained = createPactChainFamiliar(chainWarlock(), { formId: 'quasit', name: 'Nix', spiritType: 'fiend' })
    expect(chained.ok).toBe(true)
    if (!chained.ok) return
    expect(chained.state.companions![0]!.origin).toBe('pact-of-the-chain')
    expect(chained.state.companions![0]!.creatureType).toBe('fiend')
    expect(companionBenefits(chained.state, chained.state.companions![0]!).chainAttack).toBe(true)
    expect(createPactChainFamiliar(chainWarlock(), { formId: 'wolf', name: 'Fang', spiritType: 'fey' }).ok).toBe(false)

    const beast = createBeastMasterCompanion(beastMaster(3), { formId: 'wolf', name: 'Fang' })
    expect(beast.ok).toBe(true)
    if (!beast.ok) return
    const wolf = beast.state.companions![0]!
    expect(wolf.origin).toBe('beast-master')
    expect(wolf.baseAc).toBe(13)
    expect(wolf.ac).toBe(15)
    expect(companionBenefits(beast.state, wolf).telepathy).toBe(false)
    expect(getCreatureTemplate('wolf')?.ac).toBe(13)
  })

  it('creates labelled custom and template HOMEbrew companions without official benefits', () => {
    const permitted = setHomebrewCompanionsPermitted(sheetForFixture(RANGER_2014, { level: 2 }), true)
    const custom = createHomebrewCompanion(permitted, {
      name: 'Clockwork fox',
      source: 'custom',
      custom: { creatureType: 'construct', size: 'Small', cr: '1/2', maxHp: 8, ac: 14, speed: '30 ft.', abilities: 'Darkvision.' },
    })
    expect(custom.ok).toBe(true)
    if (!custom.ok) return
    const fox = custom.state.companions![0]!
    expect(fox.origin).toBe('homebrew')
    expect(fox.templateId).toBeUndefined()
    expect(fox.notes).toContain('HOMEbrew')
    expect(fox.size).toBe('Small')
    expect(fox.ac).toBe(14)
    expect(companionBenefits(custom.state, fox).officialFamiliar).toBe(false)
    expect(companionBenefits(custom.state, fox).telepathy).toBe(false)

    const fromBear = createHomebrewCompanion(permitted, {
      name: 'Honey',
      source: 'template',
      templateId: 'black-bear',
    })
    expect(fromBear.ok).toBe(true)
    if (!fromBear.ok) return
    const bear = fromBear.state.companions![0]!
    expect(bear.origin).toBe('homebrew')
    expect(bear.templateId).toBe('black-bear')
    expect(bear.maxHp).toBe(19)
    expect(bear.ac).toBe(11)
    expect(companionBenefits(fromBear.state, bear).shareSpells).toBe(false)
    expect(companionBenefits(fromBear.state, bear).resummon).toBe(false)
  })

  it('keeps multiple companions as independent records', () => {
    const permitted = setHomebrewCompanionsPermitted(wizardWithFamiliarSpell(), true)
    const first = createHomebrewCompanion(permitted, {
      name: 'One',
      source: 'custom',
      custom: { maxHp: 5, ac: 12 },
    })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const second = createHomebrewCompanion(first.state, {
      name: 'Two',
      source: 'template',
      templateId: 'owl',
    })
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.state.companions).toHaveLength(2)
    const one = second.state.companions!.find((row) => row.name === 'One')!
    const two = second.state.companions!.find((row) => row.name === 'Two')!
    const hurt = setManagedCompanionHp(second.state, one.id, 2)
    expect(hurt.ok).toBe(true)
    if (!hurt.ok) return
    expect(hurt.state.companions!.find((row) => row.id === one.id)?.currentHp).toBe(2)
    expect(hurt.state.companions!.find((row) => row.id === two.id)?.currentHp).toBe(1)
    const renamed = updateCompanionDetails(hurt.state, two.id, { name: 'Moth', appearance: 'White owl' })
    expect(renamed.ok).toBe(true)
    if (!renamed.ok) return
    expect(renamed.state.companions!.find((row) => row.id === one.id)?.name).toBe('One')
    expect(renamed.state.companions!.find((row) => row.id === two.id)?.appearance).toBe('White owl')
  })

  it('persists template ids and still restores older companions that only stored a form id', () => {
    const created = createBeastMasterCompanion(beastMaster(3), { formId: 'panther', name: 'Shade' })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const backup = toBackup(created.state, '2026-12-19T00:00:00.000Z', RULESET_2014_5E)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(backup.character)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.companions?.[0]?.templateId).toBe('panther')
    expect(parsed?.companions?.[0]?.baseAc).toBe(12)
    expect(parsed?.companions?.[0]?.ac).toBe(14)

    const older = JSON.parse(JSON.stringify(backup.character)) as {
      companions: Array<Record<string, unknown>>
    }
    delete older.companions[0]!.templateId
    const olderErrors: string[] = []
    const restored = parseCharacter(older, olderErrors)
    expect(olderErrors).toEqual([])
    expect(restored?.companions?.[0]?.formId).toBe('panther')
    expect(restored?.companions?.[0]?.templateId).toBe('panther')

    const blank = sheetForFixture(RANGER_2014, { level: 1 })
    const blankBackup = toBackup(blank, '2026-12-19T00:00:00.000Z', RULESET_2014_5E)
    const blankErrors: string[] = []
    const blankParsed = parseCharacter(JSON.parse(JSON.stringify(blankBackup.character)) as unknown, blankErrors)
    expect(blankErrors).toEqual([])
    expect(blankParsed?.companions).toBeUndefined()
    expect(blankParsed?.identity.name).toBe(blank.identity.name)
  })
})
