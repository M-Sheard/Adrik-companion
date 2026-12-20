import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { createDefaultAdrik } from '../data/adrikFixture.ts'
import { spellsOnList } from '../data/spellLibrary.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import { exportLibraryBackup, inspectBackupText } from './backup.ts'
import {
  applyCreationCantrip,
  applyCreationFeatureChoice,
  applyCreationKnownSpell,
  applyCreationMagicalSecret,
  blockingCreationChoices,
  canCompleteCreation,
  choiceIsCompletable,
  creationGateReasons,
  finalizeCreationSheet,
  pendingChoiceSummary,
  shouldPresentCreationChoices,
} from './choiceCompletion.ts'
import { createCharacter, createCharacterFromState, emptyLibrary, wrapCharacter } from './characterLibrary.ts'
import {
  BARD_2014,
  FIGHTER_2014,
  PALADIN_2014,
  RANGER_2014,
  ROGUE_2014,
  asSubject,
  requiredPendingChoices,
  selectChoice,
  sheetForFixture,
} from './classEngine/index.ts'
import { migrateCharacter, parseCharacter, toBackup, validateBackup } from './validate.ts'
import { engineChoices } from './classAutomation.ts'
import { ADRIK_LOCAL_ID } from '../types.ts'

function sheet(partial: {
  name: string
  className: string
  classId: string
  level?: number
  subclass?: string
  subclassId?: string | null
}) {
  return migrateCharacter(
    createBlankCharacter({
      name: partial.name,
      race: 'Human',
      className: partial.className,
      subclass: partial.subclass ?? '',
      level: partial.level ?? 1,
      ruleset: RULESET_2014_5E,
      classId: partial.classId,
      subclassId: partial.subclassId,
    }),
    RULESET_2014_5E,
  )
}

function fillCantrips(state: ReturnType<typeof sheet>, listId: string) {
  let next = state
  for (const spell of spellsOnList(listId).filter((row) => row.level === 0)) {
    if (!pendingChoiceSummary(next, RULESET_2014_5E).items.some((item) => item.id === 'spell:cantrips')) break
    const result = applyCreationCantrip(next, RULESET_2014_5E, spell.id)
    if (result.ok) next = result.state
  }
  return next
}

function fillKnown(state: ReturnType<typeof sheet>, listId: string) {
  let next = state
  for (const spell of spellsOnList(listId).filter((row) => row.level >= 1)) {
    if (!pendingChoiceSummary(next, RULESET_2014_5E).items.some((item) => item.id === 'spell:known')) break
    const result = applyCreationKnownSpell(next, RULESET_2014_5E, spell.id)
    if (result.ok) next = result.state
  }
  return next
}

function fillClassSkills(state: ReturnType<typeof sheet>) {
  const blocking = blockingCreationChoices(engineChoices(state, RULESET_2014_5E)).find(
    (row) => row.choiceId === 'class-skills',
  )
  if (!blocking) return state
  const result = applyCreationFeatureChoice(
    state,
    RULESET_2014_5E,
    blocking.featureId,
    blocking.allOptionIds.slice(0, blocking.pick),
  )
  return result.ok ? result.state : state
}

function fillRequiredFeatures(state: ReturnType<typeof sheet>) {
  let next = state
  for (let guard = 0; guard < 24; guard += 1) {
    const blocking = blockingCreationChoices(engineChoices(next, RULESET_2014_5E))
    if (!blocking.length) break
    const row = blocking[0]!
    const ids = row.eligibleOptionIds.slice(0, row.pick)
    const result = applyCreationFeatureChoice(next, RULESET_2014_5E, row.featureId, ids)
    if (!result.ok) break
    next = result.state
  }
  return next
}

describe('generic choice completion', () => {
  it('presents completable level-1 Ranger choices and hides later Fighting Style', () => {
    const sheet = migrateCharacter(
      createBlankCharacter({
        name: 'Ryn',
        race: 'Human',
        className: 'Ranger',
        subclass: '',
        level: 1,
        ruleset: RULESET_2014_5E,
        classId: 'ranger',
      }),
      RULESET_2014_5E,
    )
    const gate = canCompleteCreation(sheet, RULESET_2014_5E)
    expect(gate.ok).toBe(false)
    if (gate.ok) return
    expect(gate.blocking.map((row) => row.featureId).sort()).toEqual([
      'ranger-class-skills',
      'ranger-favored-enemy',
      'ranger-favored-enemy-languages',
      'ranger-natural-explorer',
    ])
    expect(engineChoices(sheet, RULESET_2014_5E).some((row) => row.featureId === 'ranger-fighting-style')).toBe(false)
  })

  it('blocks Rogue creation while class skills or Expertise remain outstanding', () => {
    const sheet = migrateCharacter(
      createBlankCharacter({
        name: 'Nix',
        race: 'Human',
        className: 'Rogue',
        subclass: '',
        level: 1,
        ruleset: RULESET_2014_5E,
        classId: 'rogue',
      }),
      RULESET_2014_5E,
    )
    const pending = requiredPendingChoices(asSubject(sheet, ROGUE_2014), ROGUE_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'rogue-expertise')).toBe(true)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'rogue-class-skills')).toBe(true)
    const expertise = engineChoices(sheet, RULESET_2014_5E).find((row) => row.featureId === 'rogue-expertise')
    expect(expertise && choiceIsCompletable(expertise)).toBe(false)
    expect(canCompleteCreation(sheet, RULESET_2014_5E).ok).toBe(false)
    expect(blockingCreationChoices(engineChoices(sheet, RULESET_2014_5E)).map((row) => row.featureId).sort()).toEqual([
      'rogue-class-skills',
      'rogue-expertise',
    ])
  })

  it('blocks Fighter creation until Fighting Style is chosen, then clears the indicator', () => {
    let sheet = migrateCharacter(
      createBlankCharacter({
        name: 'Bram',
        race: 'Human',
        className: 'Fighter',
        subclass: '',
        level: 1,
        ruleset: RULESET_2014_5E,
        classId: 'fighter',
      }),
      RULESET_2014_5E,
    )
    expect(canCompleteCreation(sheet, RULESET_2014_5E).ok).toBe(false)
    expect(pendingChoiceSummary(sheet, RULESET_2014_5E).requiredCount).toBeGreaterThan(0)
    sheet = fillClassSkills(sheet)
    const chosen = selectChoice(asSubject(sheet, FIGHTER_2014), FIGHTER_2014, 'fighter-fighting-style', ['defense'])
    expect(chosen.ok).toBe(true)
    if (!chosen.ok) return
    sheet = chosen.state
    expect(canCompleteCreation(sheet, RULESET_2014_5E).ok).toBe(true)
    expect(pendingChoiceSummary(sheet, RULESET_2014_5E).requiredCount).toBe(0)
  })

  it('does not ask Bard for Expertise at level 1 and leaves custom/homebrew unflagged', () => {
    const bard = migrateCharacter(
      createBlankCharacter({
        name: 'Lute',
        race: 'Human',
        className: 'Bard',
        subclass: '',
        level: 1,
        ruleset: RULESET_2014_5E,
        classId: 'bard',
      }),
      RULESET_2014_5E,
    )
    expect(engineChoices(bard, RULESET_2014_5E).some((row) => row.featureId === 'bard-expertise')).toBe(false)
    expect(canCompleteCreation(bard, RULESET_2014_5E).ok).toBe(false)
    const custom = createBlankCharacter({
      name: 'Homebrew',
      race: 'Custom',
      className: 'Witch Knight',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
    })
    expect(pendingChoiceSummary(custom, RULESET_2014_5E).outstandingCount).toBe(0)
    const twentyFour = createBlankCharacter({
      name: 'Future',
      race: 'Human',
      className: 'Bard',
      subclass: '',
      level: 1,
      ruleset: RULESET_2024_5E,
    })
    expect(pendingChoiceSummary(twentyFour, RULESET_2024_5E).outstandingCount).toBe(0)
  })

  it('unlocks multiple Hunter choices together at 3 and requires the correct order for Expertise', () => {
    const sheet = sheetForFixture(RANGER_2014, {
      level: 3,
      subclassId: 'ranger-hunter',
      choices: {
        'ranger-favored-enemy': ['beasts'],
        'ranger-natural-explorer': ['forest'],
        'ranger-fighting-style': ['archery'],
      },
    })
    const pending = engineChoices(sheet, RULESET_2014_5E).filter((row) => row.kind === 'required-pending')
    expect(pending.some((row) => row.featureId === 'ranger-hunter-prey')).toBe(true)
    expect(pending.some((row) => row.featureId === 'ranger-favored-enemy')).toBe(false)

    const rogue = sheetForFixture(ROGUE_2014, { level: 1, subclassId: null })
    const tooSoon = selectChoice(asSubject(rogue, ROGUE_2014), ROGUE_2014, 'rogue-expertise', ['stealth'])
    expect(tooSoon.ok).toBe(false)
    rogue.skillProficiency = { ...rogue.skillProficiency, stealth: true, acrobatics: true }
    const ready = selectChoice(asSubject(rogue, ROGUE_2014), ROGUE_2014, 'rogue-expertise', ['stealth', 'acrobatics'])
    expect(ready.ok).toBe(true)
  })

  it('keeps pending indicators across save and restore, and does not flag Adrik for Ranger choices', () => {
    const unfinished = sheetForFixture(RANGER_2014, { level: 1, subclassId: null, name: 'Ryn' })
    const summary = pendingChoiceSummary(unfinished, RULESET_2014_5E)
    expect(summary.requiredCount).toBe(4)
    const backup = toBackup(unfinished, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    expect(validateBackup(backup).ok).toBe(true)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(unfinished)) as unknown, errors)
    expect(errors).toEqual([])
    expect(pendingChoiceSummary(parsed!, RULESET_2014_5E).requiredCount).toBe(4)

    const adrik = createDefaultAdrik()
    const adrikPending = pendingChoiceSummary(adrik, RULESET_2014_5E)
    expect(adrikPending.items.some((item) => item.prompt.toLowerCase().includes('favored'))).toBe(false)
    expect(adrikPending.items.some((item) => item.id.includes('ranger'))).toBe(false)

    const library = emptyLibrary()
    library.characters = [wrapCharacter(adrik, { id: ADRIK_LOCAL_ID, ruleset: RULESET_2014_5E })]
    library.activeCharacterId = ADRIK_LOCAL_ID
    const created = createCharacter(library, {
      name: 'Ryn',
      race: 'Human',
      className: 'Ranger',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'ranger',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const text = exportLibraryBackup(created.library, '2026-12-17T00:00:00.000Z')
    const inspected = inspectBackupText(text)
    expect(inspected.kind).toBe('library')
    if (inspected.kind !== 'library') return
    const restoredRyn = inspected.backup.characters.find((row) => row.state.identity.name === 'Ryn')
    expect(restoredRyn).toBeTruthy()
    expect(pendingChoiceSummary(restoredRyn!.state, RULESET_2014_5E).requiredCount).toBe(4)
    const restoredAdrik = inspected.backup.characters.find((row) => row.id === ADRIK_LOCAL_ID)
    expect(restoredAdrik?.state.identity.name).toBe(adrik.identity.name)
  })

  it('does not let a level-1 Bard finish until cantrips and known spells are selected', () => {
    let bard = fillRequiredFeatures(sheet({ name: 'Lute', className: 'Bard', classId: 'bard' }))
    const gate = canCompleteCreation(bard, RULESET_2014_5E)
    expect(gate.ok).toBe(false)
    if (gate.ok) return
    expect(gate.spells.map((row) => row.id).sort()).toEqual(['spell:cantrips', 'spell:known'])
    expect(creationGateReasons(gate)).toEqual(expect.arrayContaining(['Known cantrips', 'Known spells']))
    bard = fillCantrips(bard, 'bard')
    const mid = canCompleteCreation(bard, RULESET_2014_5E)
    expect(mid.ok).toBe(false)
    if (!mid.ok) expect(mid.spells.map((row) => row.id)).toEqual(['spell:known'])
    bard = fillKnown(bard, 'bard')
    expect(canCompleteCreation(bard, RULESET_2014_5E).ok).toBe(true)
    expect(pendingChoiceSummary(bard, RULESET_2014_5E).spellCount).toBe(0)
  })

  it('does not let a level-1 Cleric finish until required cantrips are selected', () => {
    let cleric = sheet({
      name: 'Bram',
      className: 'Cleric',
      classId: 'cleric',
      subclass: 'Light Domain',
      subclassId: 'cleric-light',
    })
    const gate = canCompleteCreation(cleric, RULESET_2014_5E)
    expect(gate.ok).toBe(false)
    if (gate.ok) return
    expect(gate.spells.map((row) => row.id)).toEqual(['spell:cantrips'])
    expect(gate.blocking.map((row) => row.featureId)).toEqual(['cleric-class-skills'])
    cleric = fillCantrips(fillClassSkills(cleric), 'cleric')
    expect(canCompleteCreation(cleric, RULESET_2014_5E).ok).toBe(true)
  })

  it('still gates Ranger level-1 feature choices and does not ask for known spells', () => {
    const ranger = sheet({ name: 'Ryn', className: 'Ranger', classId: 'ranger' })
    const gate = canCompleteCreation(ranger, RULESET_2014_5E)
    expect(gate.ok).toBe(false)
    if (gate.ok) return
    expect(gate.blocking.map((row) => row.featureId).sort()).toEqual([
      'ranger-class-skills',
      'ranger-favored-enemy',
      'ranger-favored-enemy-languages',
      'ranger-natural-explorer',
    ])
    expect(gate.spells).toEqual([])
    expect(engineChoices(ranger, RULESET_2014_5E).some((row) => row.featureId === 'ranger-fighting-style')).toBe(
      false,
    )
  })

  it('does not let a higher-level Bard finish without Magical Secrets', () => {
    let bard = fillRequiredFeatures(
      sheet({
        name: 'Lira',
        className: 'Bard',
        classId: 'bard',
        level: 10,
        subclass: 'College of Valor',
        subclassId: 'bard-valor',
      }),
    )
    const open = canCompleteCreation(bard, RULESET_2014_5E)
    expect(open.ok).toBe(false)
    if (open.ok) return
    expect(open.spells.some((row) => row.id === 'spell:magical-secrets')).toBe(true)
    expect(open.spells.some((row) => row.id === 'spell:known')).toBe(true)
    bard = fillCantrips(bard, 'bard')
    bard = fillKnown(bard, 'bard')
    bard = {
      ...bard,
      skillProficiency: {
        ...bard.skillProficiency,
        performance: true,
        persuasion: true,
        deception: true,
        insight: true,
      },
    }
    const expertise = selectChoice(asSubject(bard, BARD_2014), BARD_2014, 'bard-expertise', [
      'performance',
      'persuasion',
      'deception',
      'insight',
    ])
    expect(expertise.ok).toBe(true)
    if (!expertise.ok) return
    bard = expertise.state
    const afterKnown = canCompleteCreation(bard, RULESET_2014_5E)
    expect(afterKnown.ok).toBe(false)
    if (!afterKnown.ok) {
      expect(afterKnown.spells.map((row) => row.id)).toEqual(['spell:magical-secrets'])
    }
    const first = applyCreationMagicalSecret(bard, RULESET_2014_5E, 'fireball')
    expect(first.ok).toBe(true)
    if (!first.ok) return
    bard = first.state
    const second = applyCreationMagicalSecret(bard, RULESET_2014_5E, 'hunters-mark')
    expect(second.ok).toBe(true)
    if (!second.ok) return
    bard = second.state
    expect(canCompleteCreation(bard, RULESET_2014_5E).ok).toBe(true)
  })

  it('does not block prepared casters on daily preparation', () => {
    let paladin = fillClassSkills(
      sheet({
        name: 'Oath',
        className: 'Paladin',
        classId: 'paladin',
        level: 2,
      }),
    )
    const open = canCompleteCreation(paladin, RULESET_2014_5E)
    expect(open.ok).toBe(false)
    if (open.ok) return
    expect(open.spells).toEqual([])
    expect(open.blocking.some((row) => row.featureId === 'paladin-fighting-style')).toBe(true)
    const chosen = selectChoice(asSubject(paladin, PALADIN_2014), PALADIN_2014, 'paladin-fighting-style', [
      'defense',
    ])
    expect(chosen.ok).toBe(true)
    if (!chosen.ok) return
    paladin = chosen.state
    expect(paladin.preparedSpellIds ?? []).toEqual([])
    expect(canCompleteCreation(paladin, RULESET_2014_5E).ok).toBe(true)
  })

  it('keeps completed creation spells after close and reopen, and leaves existing classes unflagged', () => {
    let bard = fillKnown(
      fillCantrips(fillRequiredFeatures(sheet({ name: 'Lute', className: 'Bard', classId: 'bard' })), 'bard'),
      'bard',
    )
    expect(canCompleteCreation(bard, RULESET_2014_5E).ok).toBe(true)
    bard = finalizeCreationSheet(bard, RULESET_2014_5E)
    const library = emptyLibrary()
    const created = createCharacterFromState(library, bard, RULESET_2014_5E)
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const stored = created.library.characters[0]!.state
    expect(pendingChoiceSummary(stored, RULESET_2014_5E).spellCount).toBe(0)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(stored)) as unknown, errors)
    expect(errors).toEqual([])
    expect(pendingChoiceSummary(parsed!, RULESET_2014_5E).spellCount).toBe(0)
    expect((parsed!.knownSpellIds ?? []).length).toBeGreaterThanOrEqual(4)
    expect((parsed!.knownCantripIds ?? []).length).toBeGreaterThanOrEqual(2)

    const fighter = sheet({ name: 'Bram', className: 'Fighter', classId: 'fighter' })
    expect(shouldPresentCreationChoices(fighter, RULESET_2014_5E)).toBe(true)
    const adrik = createDefaultAdrik()
    expect(pendingChoiceSummary(adrik, RULESET_2014_5E).items.some((item) => item.id.includes('bard'))).toBe(false)
    expect(pendingChoiceSummary(adrik, RULESET_2014_5E).items.some((item) => item.id.includes('ranger'))).toBe(false)

    let rogue = sheet({ name: 'Nix', className: 'Rogue', classId: 'rogue' })
    expect(canCompleteCreation(rogue, RULESET_2014_5E).ok).toBe(false)
    expect(shouldPresentCreationChoices(rogue, RULESET_2014_5E)).toBe(true)
    const skills = applyCreationFeatureChoice(rogue, RULESET_2014_5E, 'rogue-class-skills', [
      'stealth',
      'acrobatics',
      'perception',
      'investigation',
    ])
    expect(skills.ok).toBe(true)
    if (!skills.ok) return
    rogue = skills.state
    const expertise = engineChoices(rogue, RULESET_2014_5E).find((row) => row.featureId === 'rogue-expertise')
    expect(expertise && choiceIsCompletable(expertise)).toBe(true)
    const picked = applyCreationFeatureChoice(rogue, RULESET_2014_5E, 'rogue-expertise', ['stealth', 'thieves-tools'])
    expect(picked.ok).toBe(true)
    if (!picked.ok) return
    expect(canCompleteCreation(picked.state, RULESET_2014_5E).ok).toBe(true)
  })

  it('keeps Cleric, Fighter, Barbarian, Monk, Paladin, Druid, Bard, and Ranger creation working', () => {
    const cleric = sheet({
      name: 'Bram',
      className: 'Cleric',
      classId: 'cleric',
      subclass: 'Light Domain',
      subclassId: 'cleric-light',
    })
    expect(canCompleteCreation(cleric, RULESET_2014_5E).ok).toBe(false)
    expect(
      canCompleteCreation(fillCantrips(fillClassSkills(cleric), 'cleric'), RULESET_2014_5E).ok,
    ).toBe(true)

    let fighter = fillClassSkills(sheet({ name: 'Bram', className: 'Fighter', classId: 'fighter' }))
    expect(canCompleteCreation(fighter, RULESET_2014_5E).ok).toBe(false)
    const style = selectChoice(asSubject(fighter, FIGHTER_2014), FIGHTER_2014, 'fighter-fighting-style', ['defense'])
    expect(style.ok).toBe(true)
    if (!style.ok) return
    fighter = style.state
    expect(canCompleteCreation(fighter, RULESET_2014_5E).ok).toBe(true)

    expect(
      canCompleteCreation(fillClassSkills(sheet({ name: 'Grit', className: 'Barbarian', classId: 'barbarian' })), RULESET_2014_5E)
        .ok,
    ).toBe(true)
    expect(
      canCompleteCreation(fillRequiredFeatures(sheet({ name: 'Reed', className: 'Monk', classId: 'monk' })), RULESET_2014_5E).ok,
    ).toBe(true)
    expect(
      canCompleteCreation(fillClassSkills(sheet({ name: 'Oath', className: 'Paladin', classId: 'paladin' })), RULESET_2014_5E)
        .ok,
    ).toBe(true)
    expect(
      canCompleteCreation(
        fillCantrips(fillClassSkills(sheet({ name: 'Moss', className: 'Druid', classId: 'druid' })), 'druid'),
        RULESET_2014_5E,
      ).ok,
    ).toBe(true)

    let bard = fillKnown(
      fillCantrips(fillRequiredFeatures(sheet({ name: 'Lute', className: 'Bard', classId: 'bard' })), 'bard'),
      'bard',
    )
    expect(canCompleteCreation(bard, RULESET_2014_5E).ok).toBe(true)

    let ranger = fillClassSkills(sheet({ name: 'Ryn', className: 'Ranger', classId: 'ranger' }))
    expect(canCompleteCreation(ranger, RULESET_2014_5E).ok).toBe(false)
    const enemy = selectChoice(asSubject(ranger, RANGER_2014), RANGER_2014, 'ranger-favored-enemy', ['beasts'])
    expect(enemy.ok).toBe(true)
    if (!enemy.ok) return
    ranger = enemy.state
    const languages = selectChoice(asSubject(ranger, RANGER_2014), RANGER_2014, 'ranger-favored-enemy-languages', [
      'common',
    ])
    expect(languages.ok).toBe(true)
    if (!languages.ok) return
    ranger = languages.state
    const terrain = selectChoice(asSubject(ranger, RANGER_2014), RANGER_2014, 'ranger-natural-explorer', ['forest'])
    expect(terrain.ok).toBe(true)
    if (!terrain.ok) return
    expect(canCompleteCreation(terrain.state, RULESET_2014_5E).ok).toBe(true)
  })
})
