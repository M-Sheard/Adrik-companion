import { describe, expect, it } from 'vitest'
import { createBlankCharacter, createDefaultAdrik } from '../data/defaults.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import { exportLibraryBackup, inspectBackupText } from './backup.ts'
import {
  blockingCreationChoices,
  canCompleteCreation,
  choiceIsCompletable,
  pendingChoiceSummary,
} from './choiceCompletion.ts'
import { createCharacter, emptyLibrary, wrapCharacter } from './characterLibrary.ts'
import { FIGHTER_2014, RANGER_2014, ROGUE_2014, asSubject, requiredPendingChoices, selectChoice, sheetForFixture } from './classEngine/index.ts'
import { migrateCharacter, parseCharacter, toBackup, validateBackup } from './validate.ts'
import { engineChoices } from './classAutomation.ts'
import { ADRIK_LOCAL_ID } from '../types.ts'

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
      'ranger-favored-enemy',
      'ranger-natural-explorer',
    ])
    expect(engineChoices(sheet, RULESET_2014_5E).some((row) => row.featureId === 'ranger-fighting-style')).toBe(false)
  })

  it('does not block Rogue creation when Expertise has no eligible skills', () => {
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
    const expertise = engineChoices(sheet, RULESET_2014_5E).find((row) => row.featureId === 'rogue-expertise')
    expect(expertise && choiceIsCompletable(expertise)).toBe(false)
    expect(canCompleteCreation(sheet, RULESET_2014_5E).ok).toBe(true)
    expect(blockingCreationChoices(engineChoices(sheet, RULESET_2014_5E))).toEqual([])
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
    expect(canCompleteCreation(bard, RULESET_2014_5E).ok).toBe(true)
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
    expect(summary.requiredCount).toBe(2)
    const backup = toBackup(unfinished, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    expect(validateBackup(backup).ok).toBe(true)
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(unfinished)) as unknown, errors)
    expect(errors).toEqual([])
    expect(pendingChoiceSummary(parsed!, RULESET_2014_5E).requiredCount).toBe(2)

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
    expect(pendingChoiceSummary(restoredRyn!.state, RULESET_2014_5E).requiredCount).toBe(2)
    const restoredAdrik = inspected.backup.characters.find((row) => row.id === ADRIK_LOCAL_ID)
    expect(restoredAdrik?.state.identity.name).toBe(adrik.identity.name)
  })
})
