import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { createDefaultAdrik } from '../data/adrikFixture.ts'
import { CUSTOM_RACE_ID } from '../data/raceCatalog.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import { exportLibraryBackup, inspectBackupText } from './backup.ts'
import { calculatedSpeed } from './calculations.ts'
import {
  CUSTOM_CLASS_ID,
  buildNewCharacterDraft,
  classSelectLabel,
  creationClassOptions,
  creationRaceOptions,
  subclassRequiredFor,
  subclassSelectLabel,
  type CreationForm,
} from './characterCreation.ts'
import { createCharacter, emptyLibrary, wrapCharacter } from './characterLibrary.ts'
import { engineDefinitionFor } from './classEngine/production/index.ts'
import { resolveClassAutomation } from './classAutomation.ts'
import { ADRIK_LOCAL_ID } from '../types.ts'

function form(partial: Partial<CreationForm> & Pick<CreationForm, 'classId' | 'raceId'>): CreationForm {
  return {
    name: 'Test',
    ruleset: RULESET_2014_5E,
    customRace: '',
    customClass: '',
    subclassId: '',
    customSubclass: '',
    level: 1,
    ...partial,
  }
}

describe('creation class and race options', () => {
  it('lists 2014 catalog classes plus custom, and marks engine-backed classes automated', () => {
    const options = creationClassOptions(RULESET_2014_5E)
    const ids = options.map((row) => row.id)
    expect(ids).toContain('fighter')
    expect(ids).toContain('rogue')
    expect(ids).toContain('cleric')
    expect(ids).toContain('wizard')
    expect(ids[ids.length - 1]).toBe(CUSTOM_CLASS_ID)
    expect(options.find((row) => row.id === 'fighter')?.implemented).toBe(true)
    expect(options.find((row) => row.id === 'rogue')?.implemented).toBe(true)
    expect(options.find((row) => row.id === 'cleric')?.implemented).toBe(true)
    expect(options.find((row) => row.id === 'barbarian')?.implemented).toBe(true)
    expect(options.find((row) => row.id === 'monk')?.implemented).toBe(true)
    expect(options.find((row) => row.id === 'paladin')?.implemented).toBe(true)
    expect(options.find((row) => row.id === 'druid')?.implemented).toBe(true)
    expect(options.find((row) => row.id === 'ranger')?.implemented).toBe(true)
    expect(options.find((row) => row.id === 'bard')?.implemented).toBe(true)
    expect(options.find((row) => row.id === 'wizard')?.implemented).toBe(true)
    expect(options.find((row) => row.id === CUSTOM_CLASS_ID)?.implemented).toBe(false)
    expect(classSelectLabel(options.find((row) => row.id === 'fighter')!)).toBe('Fighter (automated)')
    expect(classSelectLabel(options.find((row) => row.id === 'wizard')!)).toBe('Wizard (automated)')
    expect(classSelectLabel(options.find((row) => row.id === CUSTOM_CLASS_ID)!)).toBe('Custom / Homebrew')
  })

  it('does not list 2014 classes on 2024, only Custom / Homebrew', () => {
    const options = creationClassOptions(RULESET_2024_5E)
    expect(options.map((row) => row.id)).toEqual([CUSTOM_CLASS_ID])
    expect(creationRaceOptions(RULESET_2024_5E).map((row) => row.id)).toContain('aasimar')
    expect(creationRaceOptions(RULESET_2024_5E).map((row) => row.id)).not.toContain('hill-dwarf')
    expect(creationRaceOptions(RULESET_2014_5E).map((row) => row.id)).toContain('hill-dwarf')
    expect(creationRaceOptions(RULESET_2014_5E).at(-1)?.id).toBe(CUSTOM_RACE_ID)
  })

  it('keeps subclasses on their own class and marks implemented subclasses', () => {
    const fighter = creationClassOptions(RULESET_2014_5E).find((row) => row.id === 'fighter')!
    const cleric = creationClassOptions(RULESET_2014_5E).find((row) => row.id === 'cleric')!
    expect(fighter.subclasses.map((row) => row.id)).toContain('fighter-battle-master')
    expect(fighter.subclasses.map((row) => row.id)).not.toContain('rogue-thief')
    expect(fighter.subclasses.find((row) => row.id === 'fighter-battle-master')?.implemented).toBe(true)
    expect(fighter.subclasses.find((row) => row.id === 'fighter-champion')?.implemented).toBe(true)
    expect(cleric.subclasses.find((row) => row.id === 'cleric-light')?.implemented).toBe(true)
    const barbarian = creationClassOptions(RULESET_2014_5E).find((row) => row.id === 'barbarian')!
    const monk = creationClassOptions(RULESET_2014_5E).find((row) => row.id === 'monk')!
    expect(barbarian.subclasses.find((row) => row.id === 'barbarian-berserker')?.implemented).toBe(true)
    expect(barbarian.subclasses.find((row) => row.id === 'barbarian-totem')?.implemented).toBe(true)
    expect(monk.subclasses.find((row) => row.id === 'monk-open-hand')?.implemented).toBe(true)
    expect(monk.subclasses.find((row) => row.id === 'monk-shadow')?.implemented).toBe(true)
    expect(monk.subclasses.find((row) => row.id === 'monk-four-elements')?.implemented).toBe(true)
    const paladin = creationClassOptions(RULESET_2014_5E).find((row) => row.id === 'paladin')!
    const druid = creationClassOptions(RULESET_2014_5E).find((row) => row.id === 'druid')!
    expect(paladin.subclasses.find((row) => row.id === 'paladin-devotion')?.implemented).toBe(true)
    expect(paladin.subclasses.find((row) => row.id === 'paladin-ancients')?.implemented).toBe(true)
    expect(paladin.subclasses.find((row) => row.id === 'paladin-vengeance')?.implemented).toBe(true)
    expect(druid.subclasses.find((row) => row.id === 'druid-land')?.implemented).toBe(true)
    expect(druid.subclasses.find((row) => row.id === 'druid-moon')?.implemented).toBe(true)
    const ranger = creationClassOptions(RULESET_2014_5E).find((row) => row.id === 'ranger')!
    const bard = creationClassOptions(RULESET_2014_5E).find((row) => row.id === 'bard')!
    expect(ranger.subclasses.find((row) => row.id === 'ranger-hunter')?.implemented).toBe(true)
    expect(ranger.subclasses.find((row) => row.id === 'ranger-beast-master')?.implemented).toBe(true)
    expect(bard.subclasses.find((row) => row.id === 'bard-valor')?.implemented).toBe(true)
    expect(bard.subclasses.find((row) => row.id === 'bard-lore')?.implemented).toBe(true)
    expect(subclassRequiredFor('ranger', 2, RULESET_2014_5E)).toBe(false)
    expect(subclassRequiredFor('ranger', 3, RULESET_2014_5E)).toBe(true)
    expect(subclassRequiredFor('bard', 3, RULESET_2014_5E)).toBe(true)
    expect(subclassRequiredFor('paladin', 2, RULESET_2014_5E)).toBe(false)
    expect(subclassRequiredFor('paladin', 3, RULESET_2014_5E)).toBe(true)
    expect(subclassRequiredFor('druid', 1, RULESET_2014_5E)).toBe(false)
    expect(subclassRequiredFor('druid', 2, RULESET_2014_5E)).toBe(true)
    expect(subclassRequiredFor('barbarian', 2, RULESET_2014_5E)).toBe(false)
    expect(subclassRequiredFor('barbarian', 3, RULESET_2014_5E)).toBe(true)
    expect(subclassRequiredFor('monk', 3, RULESET_2014_5E)).toBe(true)
    expect(subclassSelectLabel(fighter.subclasses.find((row) => row.id === 'fighter-champion')!)).toBe(
      'Champion (automated)',
    )
    expect(subclassRequiredFor('fighter', 1, RULESET_2014_5E)).toBe(false)
    expect(subclassRequiredFor('fighter', 3, RULESET_2014_5E)).toBe(true)
    expect(subclassRequiredFor('cleric', 1, RULESET_2014_5E)).toBe(true)
    expect(subclassRequiredFor('rogue', 2, RULESET_2014_5E)).toBe(false)
  })
})

describe('buildNewCharacterDraft', () => {
  it('stores canonical class ids and catalog names for 2014 Fighter, Rogue, and Cleric', () => {
    const fighter = buildNewCharacterDraft(
      form({ name: 'Bram', raceId: 'human', classId: 'fighter', subclassId: 'fighter-battle-master', level: 3 }),
    )
    expect(fighter.ok).toBe(true)
    if (!fighter.ok) return
    expect(fighter.draft.classId).toBe('fighter')
    expect(fighter.draft.subclassId).toBe('fighter-battle-master')
    expect(fighter.draft.className).toBe('Fighter')
    expect(fighter.draft.subclass).toBe('Battle Master')
    expect(fighter.draft.race).toBe('Human')

    const rogue = buildNewCharacterDraft(
      form({ name: 'Nix', raceId: 'lightfoot-halfling', classId: 'rogue', subclassId: 'rogue-thief', level: 3 }),
    )
    expect(rogue.ok).toBe(true)
    if (!rogue.ok) return
    expect(rogue.draft.classId).toBe('rogue')
    expect(rogue.draft.subclassId).toBe('rogue-thief')
    expect(rogue.draft.race).toBe('Lightfoot Halfling')

    const cleric = buildNewCharacterDraft(
      form({ name: 'Mira', raceId: 'hill-dwarf', classId: 'cleric', subclassId: 'cleric-light', level: 1 }),
    )
    expect(cleric.ok).toBe(true)
    if (!cleric.ok) return
    expect(cleric.draft.classId).toBe('cleric')
    expect(cleric.draft.subclassId).toBe('cleric-light')
    expect(cleric.draft.race).toBe('Hill Dwarf')

    const paladin = buildNewCharacterDraft(
      form({ name: 'Rowan', raceId: 'human', classId: 'paladin', subclassId: 'paladin-devotion', level: 3 }),
    )
    expect(paladin.ok).toBe(true)
    if (!paladin.ok) return
    expect(paladin.draft.classId).toBe('paladin')
    expect(paladin.draft.subclassId).toBe('paladin-devotion')
    expect(paladin.draft.className).toBe('Paladin')
    expect(paladin.draft.subclass).toBe('Oath of Devotion')

    const druid = buildNewCharacterDraft(
      form({ name: 'Ash', raceId: 'human', classId: 'druid', subclassId: 'druid-land', level: 2 }),
    )
    expect(druid.ok).toBe(true)
    if (!druid.ok) return
    expect(druid.draft.classId).toBe('druid')
    expect(druid.draft.subclassId).toBe('druid-land')
    expect(druid.draft.className).toBe('Druid')
    expect(druid.draft.subclass).toBe('Circle of the Land')
  })

  it('defers fighter and rogue subclass below level 3 and requires cleric subclass at 1', () => {
    const fighter = buildNewCharacterDraft(form({ name: 'Bram', raceId: 'human', classId: 'fighter', level: 1 }))
    expect(fighter.ok).toBe(true)
    if (!fighter.ok) return
    expect(fighter.draft.subclassId).toBeNull()
    expect(fighter.draft.subclass).toBe('')

    const paladinEarly = buildNewCharacterDraft(form({ name: 'Rowan', raceId: 'human', classId: 'paladin', level: 1 }))
    expect(paladinEarly.ok).toBe(true)
    if (!paladinEarly.ok) return
    expect(paladinEarly.draft.subclassId).toBeNull()

    const missingOath = buildNewCharacterDraft(form({ name: 'Rowan', raceId: 'human', classId: 'paladin', level: 3 }))
    expect(missingOath.ok).toBe(false)

    const missingCircle = buildNewCharacterDraft(form({ name: 'Ash', raceId: 'human', classId: 'druid', level: 2 }))
    expect(missingCircle.ok).toBe(false)

    const druidEarly = buildNewCharacterDraft(form({ name: 'Ash', raceId: 'human', classId: 'druid', level: 1 }))
    expect(druidEarly.ok).toBe(true)
    if (!druidEarly.ok) return
    expect(druidEarly.draft.subclassId).toBeNull()

    const missingDomain = buildNewCharacterDraft(form({ name: 'Mira', raceId: 'human', classId: 'cleric', level: 1 }))
    expect(missingDomain.ok).toBe(false)

    const wrongSubclass = buildNewCharacterDraft(
      form({ name: 'Mira', raceId: 'human', classId: 'cleric', subclassId: 'fighter-champion', level: 1 }),
    )
    expect(wrongSubclass.ok).toBe(false)
    if (wrongSubclass.ok) return
    expect(wrongSubclass.reason).toMatch(/belongs to this class/)
  })

  it('rejects misspelled races and accepts Custom / Homebrew text', () => {
    expect(buildNewCharacterDraft(form({ raceId: 'humman', classId: 'fighter' })).ok).toBe(false)
    expect(buildNewCharacterDraft(form({ raceId: 'Hill Dwarf', classId: 'fighter' })).ok).toBe(false)
    const custom = buildNewCharacterDraft(
      form({ raceId: CUSTOM_RACE_ID, customRace: 'Moon-touched Human', classId: 'wizard' }),
    )
    expect(custom.ok).toBe(true)
    if (!custom.ok) return
    expect(custom.draft.race).toBe('Moon-touched Human')
    expect(custom.draft.classId).toBe('wizard')
    expect(custom.draft.className).toBe('Wizard')
  })

  it('does not let a 2014 class id through on 2024', () => {
    const result = buildNewCharacterDraft(
      form({ ruleset: RULESET_2024_5E, raceId: 'human', classId: 'fighter', subclassId: 'fighter-champion', level: 3 }),
    )
    expect(result.ok).toBe(false)
    const homebrew = buildNewCharacterDraft(
      form({
        ruleset: RULESET_2024_5E,
        raceId: 'goliath',
        classId: CUSTOM_CLASS_ID,
        customClass: 'Fighter',
        level: 1,
      }),
    )
    expect(homebrew.ok).toBe(true)
    if (!homebrew.ok) return
    expect(homebrew.draft.classId).toBeUndefined()
    expect(homebrew.draft.className).toBe('Fighter')
    expect(homebrew.draft.race).toBe('Goliath')
  })
})

describe('created sheets', () => {
  it('resolves 2014 Fighter, Rogue, and Cleric to the production engines', () => {
    const fighterDraft = buildNewCharacterDraft(
      form({ name: 'Bram', raceId: 'human', classId: 'fighter', subclassId: 'fighter-battle-master', level: 3 }),
    )
    expect(fighterDraft.ok).toBe(true)
    if (!fighterDraft.ok) return
    const fighter = createBlankCharacter(fighterDraft.draft)
    expect(fighter.classes[0]?.classId).toBe('fighter')
    expect(fighter.classes[0]?.subclassId).toBe('fighter-battle-master')
    expect(fighter.hitDice.die).toBe(10)
    expect(engineDefinitionFor(fighter.classes[0]!.classId, RULESET_2014_5E)?.id).toBe('fighter')
    const fighterAuto = resolveClassAutomation(fighter, RULESET_2014_5E)
    expect(fighterAuto.kind).toBe('engine')
    if (fighterAuto.kind === 'engine') expect(fighterAuto.definition.id).toBe('fighter')

    const rogueDraft = buildNewCharacterDraft(
      form({ name: 'Nix', raceId: 'human', classId: 'rogue', subclassId: 'rogue-thief', level: 3 }),
    )
    expect(rogueDraft.ok).toBe(true)
    if (!rogueDraft.ok) return
    const rogue = createBlankCharacter(rogueDraft.draft)
    expect(rogue.hitDice.die).toBe(8)
    expect(rogue.classes[0]?.subclassId).toBe('rogue-thief')
    const rogueAuto = resolveClassAutomation(rogue, RULESET_2014_5E)
    expect(rogueAuto.kind).toBe('engine')
    if (rogueAuto.kind === 'engine') expect(rogueAuto.definition.id).toBe('rogue')

    const clericDraft = buildNewCharacterDraft(
      form({ name: 'Mira', raceId: 'hill-dwarf', classId: 'cleric', subclassId: 'cleric-light', level: 1 }),
    )
    expect(clericDraft.ok).toBe(true)
    if (!clericDraft.ok) return
    const cleric = createBlankCharacter(clericDraft.draft)
    expect(cleric.hitDice.die).toBe(8)
    expect(cleric.classes[0]?.classId).toBe('cleric')
    expect(cleric.classes[0]?.subclassId).toBe('cleric-light')
    expect(calculatedSpeed(cleric, RULESET_2014_5E)).toBe(25)
    const clericAuto = resolveClassAutomation(cleric, RULESET_2014_5E)
    expect(clericAuto.kind).toBe('engine')
    if (clericAuto.kind === 'engine') expect(clericAuto.definition.id).toBe('cleric')
  })

  it('stores a custom class without implying an engine', () => {
    const draft = buildNewCharacterDraft(
      form({ name: 'Ilyra', raceId: 'high-elf', classId: CUSTOM_CLASS_ID, customClass: 'Witch Knight' }),
    )
    expect(draft.ok).toBe(true)
    if (!draft.ok) return
    const custom = createBlankCharacter(draft.draft)
    expect(custom.classes).toEqual([])
    expect(custom.identity.className).toBe('Witch Knight')
    expect(engineDefinitionFor('custom', RULESET_2014_5E)).toBeNull()
    expect(resolveClassAutomation(custom, RULESET_2014_5E).kind).toBe('none')
  })

  it('resolves 2014 Wizard to the production engine', () => {
    const draft = buildNewCharacterDraft(form({ name: 'Ilyra', raceId: 'high-elf', classId: 'wizard' }))
    expect(draft.ok).toBe(true)
    if (!draft.ok) return
    const wizard = createBlankCharacter(draft.draft)
    expect(wizard.classes[0]?.classId).toBe('wizard')
    expect(wizard.hitDice.die).toBe(6)
    expect(engineDefinitionFor('wizard', RULESET_2014_5E)?.id).toBe('wizard')
    expect(resolveClassAutomation(wizard, RULESET_2014_5E).kind).toBe('engine')
  })

  it('drops a subclass that belongs to another class even if classId is passed directly', () => {
    const sheet = createBlankCharacter({
      name: 'Mira',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Champion',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'cleric',
      subclassId: 'fighter-champion',
    })
    expect(sheet.classes[0]?.classId).toBe('cleric')
    expect(sheet.classes[0]?.subclassId).toBeNull()
    expect(sheet.identity.subclass).toBe('')
  })

  it('defers a fighter subclass stored on a level 1 classId draft', () => {
    const sheet = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: 'Battle Master',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
      subclassId: 'fighter-battle-master',
    })
    expect(sheet.classes[0]?.subclassId).toBeNull()
    expect(sheet.identity.subclass).toBe('')
  })

  it('keeps name-only drafts working for legacy callers', () => {
    const sheet = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: 'Champion',
      level: 3,
      ruleset: RULESET_2014_5E,
    })
    expect(sheet.classes[0]?.classId).toBe('fighter')
    expect(sheet.classes[0]?.subclassId).toBe('fighter-champion')
    expect(sheet.identity.className).toBe('Fighter')
  })

  it('preserves custom race text and older non-canonical race strings', () => {
    const created = createBlankCharacter({
      name: 'Homebrew',
      race: 'Moon-touched Human',
      className: 'Star Knight',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
    })
    expect(created.identity.race).toBe('Moon-touched Human')
    expect(created.identity.className).toBe('Star Knight')
    expect(created.classes).toEqual([])
    expect(created.hitDice.die).toBe(8)

    const legacy = createBlankCharacter({
      name: 'Typo',
      race: 'Humman',
      className: 'Fightr',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
    })
    expect(legacy.identity.race).toBe('Humman')
    expect(legacy.identity.className).toBe('Fightr')
    expect(legacy.classes).toEqual([])
  })
})

describe('library, backup, and Adrik compatibility', () => {
  it('saves, reopens, backs up, and restores a structured creation without changing Adrik', () => {
    const adrik = wrapCharacter(createDefaultAdrik(), { id: ADRIK_LOCAL_ID, ruleset: RULESET_2014_5E })
    const adrikRace = adrik.state.identity.race
    const adrikClass = adrik.state.identity.className
    const adrikSubclass = adrik.state.identity.subclass
    const adrikClasses = JSON.parse(JSON.stringify(adrik.state.classes))

    const built = buildNewCharacterDraft(
      form({ name: 'Bram', raceId: 'human', classId: 'fighter', subclassId: 'fighter-battle-master', level: 3 }),
    )
    expect(built.ok).toBe(true)
    if (!built.ok) return
    const created = createCharacter({ ...emptyLibrary(), characters: [adrik], activeCharacterId: ADRIK_LOCAL_ID }, built.draft)
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const bram = created.library.characters.find((row) => row.state.identity.name === 'Bram')
    expect(bram?.state.classes[0]?.classId).toBe('fighter')
    expect(created.library.characters.find((row) => row.id === ADRIK_LOCAL_ID)?.state.identity.race).toBe(adrikRace)
    expect(created.library.characters.find((row) => row.id === ADRIK_LOCAL_ID)?.state.classes).toEqual(adrikClasses)

    const text = exportLibraryBackup(created.library, '2026-12-17T00:00:00.000Z')
    const inspected = inspectBackupText(text)
    expect(inspected.kind).toBe('library')
    if (inspected.kind !== 'library') return
    expect(inspected.summary.names).toEqual(expect.arrayContaining(['Adrik Frostbeard', 'Bram']))
    const restoredAdrik = inspected.backup.characters.find((row) => row.id === ADRIK_LOCAL_ID)
    const restoredBram = inspected.backup.characters.find((row) => row.state.identity.name === 'Bram')
    expect(restoredAdrik?.state.identity.race).toBe(adrikRace)
    expect(restoredAdrik?.state.identity.className).toBe(adrikClass)
    expect(restoredAdrik?.state.identity.subclass).toBe(adrikSubclass)
    expect(restoredBram?.state.classes[0]?.classId).toBe('fighter')
    expect(restoredBram?.state.classes[0]?.subclassId).toBe('fighter-battle-master')
    expect(restoredBram?.ruleset).toBe(RULESET_2014_5E)
  })

  it('projects Paladin and Druid spell slots on create without changing Adrik', () => {
    const paladinDraft = buildNewCharacterDraft(
      form({ name: 'Rowan', raceId: 'human', classId: 'paladin', subclassId: 'paladin-devotion', level: 5 }),
    )
    const druidDraft = buildNewCharacterDraft(
      form({ name: 'Ash', raceId: 'human', classId: 'druid', subclassId: 'druid-land', level: 3 }),
    )
    expect(paladinDraft.ok && druidDraft.ok).toBe(true)
    if (!paladinDraft.ok || !druidDraft.ok) return
    const paladin = createCharacter(emptyLibrary(), paladinDraft.draft)
    const druid = createCharacter(emptyLibrary(), druidDraft.draft)
    expect(paladin.ok && druid.ok).toBe(true)
    if (!paladin.ok || !druid.ok) return
    expect(paladin.library.characters[0]?.state.spellSlots[1].max).toBe(4)
    expect(paladin.library.characters[0]?.state.spellSlots[2].max).toBe(2)
    expect(paladin.library.characters[0]?.state.spellPreparationOpen).toBe(true)
    expect(druid.library.characters[0]?.state.spellSlots[1].max).toBe(4)
    expect(druid.library.characters[0]?.state.spellSlots[2].max).toBe(2)
    expect(druid.library.characters[0]?.state.spellPreparationOpen).toBe(true)
  })
})
