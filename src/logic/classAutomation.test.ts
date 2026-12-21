import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { createDefaultAdrik, emptyAdrikLibrary } from '../data/adrikFixture.ts'
import { RULESET_2014_5E, RULESET_2024_5E, SPELL_SLOT_LEVELS } from '../types.ts'
import {
  applyCharacterProgression as applyCharacterProgressionCore,
  characterSavingThrowProficient,
  applyCharacterRest,
  applyEngineSheetMigration,
  applyPreparedCantrip,
  applyPreparedSpell,
  applyFeatureChoice,
  applySubclassSelection,
  cantripSelectionAvailability,
  completeCantripSelection,
  completeSpellPreparation,
  engineFeatures,
  engineSpellcastingView,
  listCharacterResources,
  migrateLegacyClassResources,
  previewCharacterProgression,
  resolveClassAutomation,
  restoreCharacterResource,
  spendCharacterResource,
  spellPreparationAvailability,
} from './classAutomation.ts'
import {
  ALL_ARCHITECTURE_FIXTURES,
  CLERIC_2014,
  CLERIC_CHANNEL_DIVINITY_ID,
  CLERIC_LIGHT_WARDING_FLARE_ID,
  FIGHTER_2014,
  FIGHTER_SECOND_WIND_ID,
  engineDefinitionFor,
  sheetForFixture,
} from './classEngine/index.ts'
import { wrapCharacter } from './characterLibrary.ts'
import { inspectBackupText } from './backup.ts'
import { migrateCharacter, toBackup, validateBackup } from './validate.ts'

function syntheticLight(level: number, abilities?: { wis?: number; con?: number }) {
  const sheet = sheetForFixture(CLERIC_2014, {
    level,
    subclassId: 'cleric-light',
    choices: { 'cleric-class-skills': ['insight', 'religion'] },
    abilities: {
      wis: abilities?.wis ?? 18,
      con: abilities?.con ?? 14,
    },
    name: 'Synthetic Light Cleric',
  })
  sheet.knownCantripIds = ['sacred-flame', 'thaumaturgy', 'light']
  return applyEngineSheetMigration(sheet, RULESET_2014_5E)
}

function restoredAdrik() {
  return migrateCharacter(createDefaultAdrik(), RULESET_2014_5E)
}

function casterOf(state: ReturnType<typeof restoredAdrik>) {
  const view = engineSpellcastingView(state, RULESET_2014_5E)
  expect(view?.kind).toBe('caster')
  if (view?.kind !== 'caster') throw new Error('expected caster')
  return view
}

function unusedOrdinaryCantrip(state: ReturnType<typeof restoredAdrik>, granted: string[] = ['light']): string {
  const known = new Set(state.knownCantripIds ?? [])
  const blocked = new Set(granted)
  const found = ['guidance', 'mending', 'resistance', 'spare-the-dying'].find(
    (id) => !known.has(id) && !blocked.has(id),
  )
  if (!found) throw new Error('no unused ordinary Cleric cantrip')
  return found
}

function closedLight(level: number, extraOrdinary: string[] = []) {
  let state = syntheticLight(level, { wis: 18 })
  for (const id of extraOrdinary) {
    const added = applyPreparedCantrip(state, RULESET_2014_5E, id)
    expect(added.result.ok).toBe(true)
    state = added.state
  }
  return completeCantripSelection(state, RULESET_2014_5E)
}

/** Existing progression regression cases use a deterministic legal +2 STR ASI when needed. */
function applyCharacterProgression(
  state: ReturnType<typeof restoredAdrik>,
  apply: Parameters<typeof applyCharacterProgressionCore>[1],
  ruleset: typeof RULESET_2014_5E,
) {
  const preview = previewCharacterProgression(state, ruleset)
  const improvement = preview?.asi && !apply.improvement
    ? { kind: 'increase' as const, increases: { str: 2 as const } }
    : undefined
  return applyCharacterProgressionCore(state, {
    ...apply,
    ...(improvement ? { improvement } : {}),
  }, ruleset)
}

function ordinaryCantripsOf(state: ReturnType<typeof restoredAdrik>) {
  const view = casterOf(state)
  return (state.knownCantripIds ?? []).filter((id) => !view.grantedCantripIds.includes(id))
}

describe('class automation dispatcher', () => {
  it('requires and applies a structured ASI at a class improvement level', () => {
    const state = syntheticLight(3, { wis: 18 })
    const missing = applyCharacterProgressionCore(
      state,
      { hpGained: 5, asiNotes: '+2 Wis', notes: '', date: '2026-12-20' },
      RULESET_2014_5E,
    )
    expect(missing.ok).toBe(false)
    if (missing.ok) return
    expect(missing.errors[0]).toContain('Choose an Ability Score Improvement')

    const applied = applyCharacterProgressionCore(
      state,
      {
        hpGained: 5,
        asiNotes: '+2 Wis',
        improvement: { kind: 'increase', increases: { wis: 2 } },
        cantripLearn: unusedOrdinaryCantrip(state),
        notes: '',
        date: '2026-12-20',
      },
      RULESET_2014_5E,
    )
    expect(applied.ok, applied.ok ? '' : applied.errors.join('; ')).toBe(true)
    if (!applied.ok) return
    expect(applied.state.abilities.wis).toBe(20)
    expect(applied.state.baseAbilityScores?.wis).toBe(20)
    expect(applied.state.progression.history.at(-1)?.improvement).toEqual({
      kind: 'increase',
      increases: { wis: 2 },
    })
  })

  it('applies a Constitution ASI retroactively to maximum and current HP', () => {
    const state = syntheticLight(3, { con: 14 })
    const beforeMax = state.maxHp
    const beforeCurrent = state.currentHp
    const applied = applyCharacterProgressionCore(
      state,
      {
        hpGained: 5,
        asiNotes: '+2 Constitution',
        improvement: { kind: 'increase', increases: { con: 2 } },
        cantripLearn: unusedOrdinaryCantrip(state),
        notes: '',
        date: '2026-12-21',
      },
      RULESET_2014_5E,
    )
    expect(applied.ok, applied.ok ? '' : applied.errors.join('; ')).toBe(true)
    if (!applied.ok) return
    expect(applied.state.identity.level).toBe(4)
    expect(applied.state.abilities.con).toBe(16)
    expect(applied.state.maxHp).toBe(beforeMax + 5 + 4)
    expect(applied.state.currentHp).toBe(beforeCurrent + 5 + 4)
  })

  it('does not add retroactive HP when a Constitution increase leaves its modifier unchanged', () => {
    const state = syntheticLight(3, { con: 14 })
    const beforeMax = state.maxHp
    const applied = applyCharacterProgressionCore(
      state,
      {
        hpGained: 5,
        asiNotes: '+1 Constitution, +1 Strength',
        improvement: { kind: 'increase', increases: { con: 1, str: 1 } },
        cantripLearn: unusedOrdinaryCantrip(state),
        notes: '',
        date: '2026-12-21',
      },
      RULESET_2014_5E,
    )
    expect(applied.ok, applied.ok ? '' : applied.errors.join('; ')).toBe(true)
    if (applied.ok) expect(applied.state.maxHp).toBe(beforeMax + 5)
  })

  it('adds Tough hit points retroactively when selected at an ASI level', () => {
    const state = syntheticLight(3, { con: 14 })
    const beforeMax = state.maxHp
    const beforeCurrent = state.currentHp
    const applied = applyCharacterProgressionCore(
      state,
      {
        hpGained: 7,
        asiNotes: 'Tough',
        improvement: { kind: 'feat', featId: 'tough' },
        cantripLearn: unusedOrdinaryCantrip(state),
        notes: '',
        date: '2026-12-21',
      },
      RULESET_2014_5E,
    )
    expect(applied.ok, applied.ok ? '' : applied.errors.join('; ')).toBe(true)
    if (!applied.ok) return
    expect(applied.state.maxHp).toBe(beforeMax + 7 + 8)
    expect(applied.state.currentHp).toBe(beforeCurrent + 7 + 8)
    expect(applied.state.feats?.some((feat) => feat.featId === 'tough')).toBe(true)
  })

  it('includes an existing Tough feat in the next-level HP formula', () => {
    const state = syntheticLight(3, { con: 14 })
    const toughState = {
      ...state,
      feats: [{ featId: 'tough', name: 'Tough', level: 1, origin: 'asi' as const }],
    }
    const preview = previewCharacterProgression(toughState, RULESET_2014_5E)
    expect(preview?.hpAverage).toBe(9)
    expect(preview?.hpFormula).toContain('+ 2 (Tough)')
  })

  it('records an SRD feat selected instead of an ASI', () => {
    const state = syntheticLight(3, { wis: 18 })
    const applied = applyCharacterProgressionCore(
      state,
      {
        hpGained: 5,
        asiNotes: 'Athlete',
        improvement: { kind: 'feat', featId: 'athlete', abilityIncrease: 'dex' },
        cantripLearn: unusedOrdinaryCantrip(state),
        notes: '',
        date: '2026-12-20',
      },
      RULESET_2014_5E,
    )
    expect(applied.ok, applied.ok ? '' : applied.errors.join('; ')).toBe(true)
    if (!applied.ok) return
    expect(applied.state.abilities.dex).toBe(11)
    expect(applied.state.feats?.map((item) => item.featId)).toEqual(['athlete'])
    expect(applied.state.progression.history.at(-1)?.improvement).toEqual({
      kind: 'feat',
      featId: 'athlete',
      abilityIncrease: 'dex',
    })
  })

  it('rejects an ASI selection on a level that does not grant one', () => {
    const state = syntheticLight(4, { wis: 18 })
    const result = applyCharacterProgressionCore(
      state,
      {
        hpGained: 5,
        asiNotes: '',
        improvement: { kind: 'increase', increases: { str: 2 } },
        notes: '',
        date: '2026-12-20',
      },
      RULESET_2014_5E,
    )
    expect(result.ok).toBe(false)
  })

  it('applies the Resilient feat saving-throw proficiency to its chosen ability', () => {
    const state = syntheticLight(3)
    const resilient = {
      ...state,
      feats: [{ featId: 'resilient', name: 'Resilient', level: 1, origin: 'asi' as const, abilityIncrease: 'dex' as const }],
    }
    expect(characterSavingThrowProficient(resilient, RULESET_2014_5E, 'dex')).toBe(true)
    expect(characterSavingThrowProficient(resilient, RULESET_2014_5E, 'str')).toBe(false)
  })

  it('uses the production engine for a 2014 Cleric and never a fixture', () => {
    const adrik = restoredAdrik()
    const automation = resolveClassAutomation(adrik, RULESET_2014_5E)
    expect(automation.kind).toBe('engine')
    if (automation.kind !== 'engine') return
    expect(automation.definition).toBe(CLERIC_2014)
    expect(automation.definition.origin).toBe('production')
    expect(engineDefinitionFor('cleric', RULESET_2014_5E)?.origin).toBe('production')
    for (const fixture of ALL_ARCHITECTURE_FIXTURES) {
      expect(engineDefinitionFor(fixture.id, fixture.ruleset)).not.toBe(fixture)
    }
  })

  it('does not silently use 2014 Cleric automation for a 2024 Cleric-named sheet', () => {
    const sheet = createBlankCharacter({
      name: 'Cleric 2024',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 5,
      ruleset: RULESET_2024_5E,
    })
    expect(resolveClassAutomation(sheet, RULESET_2024_5E).kind).toBe('none')
    expect(engineSpellcastingView(sheet, RULESET_2024_5E)).toBeNull()
    expect(listCharacterResources(sheet, RULESET_2024_5E)).toEqual([])
    expect(previewCharacterProgression(sheet, RULESET_2024_5E)?.automation).toBe('none')
  })

  it('does not copy Adrik armour or HP onto a new 2014 Cleric', () => {
    const mira = createBlankCharacter({
      name: 'Mira',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    expect(mira.overrides.ac).toBe(false)
    expect(mira.ac).toBe(10)
    expect(mira.maxHp).toBe(28)
    expect(mira.equipment).toEqual([])
    expect(resolveClassAutomation(mira, RULESET_2014_5E).kind).toBe('engine')
  })

  it('leaves unsupported classes on the manual path', () => {
    const custom = createBlankCharacter({
      name: 'Ilyra',
      race: 'Human',
      className: 'Witch Knight',
      subclass: '',
      level: 3,
      ruleset: RULESET_2014_5E,
    })
    expect(resolveClassAutomation(custom, RULESET_2014_5E).kind).toBe('none')
    const preview = previewCharacterProgression(custom, RULESET_2014_5E)
    expect(preview?.automation).toBe('none')
    expect(preview?.preparedLimit).toBeNull()
    const next = applyCharacterProgression(
      custom,
      { hpGained: 5, asiNotes: '', notes: '', date: '2026-12-17' },
      RULESET_2014_5E,
    )
    expect(next.ok).toBe(true)
    if (!next.ok) return
    expect(next.state.identity.level).toBe(4)
    expect(next.state.channelDivinity.max).toBe(0)
    expect(next.state.classResourceUsage).toBeUndefined()
  })

  it('dispatches only engine or none', () => {
    const cleric = createBlankCharacter({
      name: 'Mira',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 1,
      ruleset: RULESET_2014_5E,
    })
    expect(resolveClassAutomation(cleric, RULESET_2014_5E).kind).toBe('engine')
    const barbarian = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Barbarian',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
    })
    expect(resolveClassAutomation(barbarian, RULESET_2014_5E).kind).toBe('engine')
    const wizard = createBlankCharacter({
      name: 'Ilyra',
      race: 'Human',
      className: 'Wizard',
      subclass: '',
      level: 3,
      ruleset: RULESET_2014_5E,
    })
    expect(resolveClassAutomation(wizard, RULESET_2014_5E).kind).toBe('engine')
    const custom = createBlankCharacter({
      name: 'Homebrew',
      race: 'Human',
      className: 'Witch Knight',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
    })
    expect(resolveClassAutomation(custom, RULESET_2014_5E).kind).toBe('none')
    const twentyTwentyFour = createBlankCharacter({
      name: 'Cleric 2024',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 5,
      ruleset: RULESET_2024_5E,
    })
    expect(resolveClassAutomation(twentyTwentyFour, RULESET_2024_5E).kind).toBe('none')
  })
})

describe('Adrik is an ordinary engine Cleric', () => {
  it('gives an Adrik-named fighter no Cleric gameplay', () => {
    const named = createBlankCharacter({
      name: 'Adrik Frostbeard',
      race: 'Hill Dwarf',
      className: 'Fighter',
      subclass: '',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    const automation = resolveClassAutomation(named, RULESET_2014_5E)
    expect(automation.kind).toBe('engine')
    if (automation.kind === 'engine') expect(automation.definition.id).toBe('fighter')
    expect(listCharacterResources(named, RULESET_2014_5E).some((row) => row.id.includes('channel'))).toBe(false)
    expect(engineFeatures(named, RULESET_2014_5E).some((row) => row.id.startsWith('cleric-'))).toBe(false)
    const view = engineSpellcastingView(named, RULESET_2014_5E)
    expect(view?.kind === 'none' || view == null).toBe(true)
  })

  it('matches a synthetic Light Domain Cleric when the relevant data matches', () => {
    const adrik = restoredAdrik()
    const synthetic = syntheticLight(5, { wis: adrik.abilities.wis, con: adrik.abilities.con })
    expect(resolveClassAutomation(adrik, RULESET_2014_5E).kind).toBe('engine')
    expect(resolveClassAutomation(synthetic, RULESET_2014_5E).kind).toBe('engine')
    const adrikView = casterOf(adrik)
    const synthView = casterOf(synthetic)
    expect(adrikView.preparedLimit).toBe(synthView.preparedLimit)
    expect(adrikView.cantripLimit).toBe(synthView.cantripLimit)
    expect(adrikView.slotMaxes).toEqual(synthView.slotMaxes)
    expect(adrikView.alwaysPreparedIds).toEqual(synthView.alwaysPreparedIds)
    expect(adrikView.grantedCantripIds).toEqual(synthView.grantedCantripIds)
    expect(listCharacterResources(adrik, RULESET_2014_5E).map((row) => [row.id, row.max])).toEqual(
      listCharacterResources(synthetic, RULESET_2014_5E).map((row) => [row.id, row.max]),
    )
    expect(engineFeatures(adrik, RULESET_2014_5E).map((row) => row.id)).toEqual(
      engineFeatures(synthetic, RULESET_2014_5E).map((row) => row.id),
    )
  })
})

describe('legacy resource migration', () => {
  it('copies dedicated used once and zeros dedicated fields', () => {
    const raw = createDefaultAdrik()
    raw.channelDivinity = { max: 1, used: 1 }
    raw.wardingFlare = { max: 4, used: 2 }
    const migrated = migrateCharacter(raw, RULESET_2014_5E)
    expect(migrated.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(1)
    expect(migrated.classResourceUsage?.[CLERIC_LIGHT_WARDING_FLARE_ID]?.used).toBe(2)
    expect(migrated.channelDivinity).toEqual({ max: 0, used: 0 })
    expect(migrated.wardingFlare).toEqual({ max: 0, used: 0 })
    const resources = listCharacterResources(migrated, RULESET_2014_5E)
    expect(resources.find((row) => row.id === CLERIC_CHANNEL_DIVINITY_ID)).toMatchObject({
      max: 1,
      used: 1,
      remaining: 0,
    })
    expect(resources.find((row) => row.id === CLERIC_LIGHT_WARDING_FLARE_ID)).toMatchObject({
      max: 4,
      used: 2,
      remaining: 2,
    })
  })

  it('does not let stale dedicated used overwrite existing engine used', () => {
    const raw = createDefaultAdrik()
    raw.classResourceUsage = {
      [CLERIC_CHANNEL_DIVINITY_ID]: { used: 1 },
      [CLERIC_LIGHT_WARDING_FLARE_ID]: { used: 0 },
    }
    raw.channelDivinity = { max: 1, used: 0 }
    raw.wardingFlare = { max: 4, used: 3 }
    const migrated = migrateLegacyClassResources(raw, RULESET_2014_5E)
    expect(migrated.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(1)
    expect(migrated.classResourceUsage?.[CLERIC_LIGHT_WARDING_FLARE_ID]?.used).toBe(0)
    expect(migrated.channelDivinity).toEqual({ max: 0, used: 0 })
    expect(migrated.wardingFlare).toEqual({ max: 0, used: 0 })
  })

  it('keeps a single mutable resource state after spend, restore, and rest', () => {
    let state = restoredAdrik()
    state = spendCharacterResource(state, RULESET_2014_5E, CLERIC_CHANNEL_DIVINITY_ID)
    state = spendCharacterResource(state, RULESET_2014_5E, CLERIC_LIGHT_WARDING_FLARE_ID)
    expect(state.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(1)
    expect(state.classResourceUsage?.[CLERIC_LIGHT_WARDING_FLARE_ID]?.used).toBe(1)
    expect(state.channelDivinity).toEqual({ max: 0, used: 0 })
    expect(state.wardingFlare).toEqual({ max: 0, used: 0 })
    state.channelDivinity = { max: 9, used: 9 }
    state.wardingFlare = { max: 9, used: 9 }
    const views = listCharacterResources(state, RULESET_2014_5E)
    expect(views.find((row) => row.id === CLERIC_CHANNEL_DIVINITY_ID)?.used).toBe(1)
    expect(views.find((row) => row.id === CLERIC_LIGHT_WARDING_FLARE_ID)?.used).toBe(1)
    const short = applyCharacterRest(state, 'short', RULESET_2014_5E)
    expect(short.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(0)
    expect(short.classResourceUsage?.[CLERIC_LIGHT_WARDING_FLARE_ID]?.used).toBe(1)
    const long = applyCharacterRest(state, 'long', RULESET_2014_5E)
    expect(long.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(0)
    expect(long.classResourceUsage?.[CLERIC_LIGHT_WARDING_FLARE_ID]?.used).toBe(0)
    const restored = restoreCharacterResource(
      spendCharacterResource(restoredAdrik(), RULESET_2014_5E, CLERIC_CHANNEL_DIVINITY_ID),
      RULESET_2014_5E,
      CLERIC_CHANNEL_DIVINITY_ID,
    )
    expect(restored.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(0)
  })

  it('migrates older imported backups without a DATA_VERSION bump', () => {
    const backup = toBackup(createDefaultAdrik(), '2026-01-01T00:00:00.000Z', RULESET_2014_5E)
    expect(backup.version).toBe(3)
    expect(backup.character.classResourceUsage).toBeUndefined()
    const parsed = validateBackup(backup)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.character.classResourceUsage).toBeUndefined()
    const inspected = inspectBackupText(JSON.stringify(backup))
    expect(inspected.kind).toBe('character')
    if (inspected.kind !== 'character') return
    expect(inspected.character.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(0)
    expect(inspected.character.channelDivinity).toEqual({ max: 0, used: 0 })
    expect(inspected.character.wardingFlare).toEqual({ max: 0, used: 0 })
  })
})

describe('progression, spellcasting, and rests', () => {
  it('levels a Light Cleric from 1 to 20 with slots, features, and ASI events', () => {
    let state = syntheticLight(1, { wis: 18, con: 14 })
    const historyStart = state.progression.history.length
    for (let to = 2; to <= 20; to += 1) {
      const preview = previewCharacterProgression(state, RULESET_2014_5E)
      expect(preview?.to).toBe(to)
      expect(preview?.requiredPending).toEqual([])
      expect(preview?.invalidChoices).toEqual([])
      if (to === 4 || to === 8 || to === 12 || to === 16 || to === 19) {
        expect(preview?.asi).toBe(true)
      }
      const applied = applyCharacterProgression(
        state,
        {
          hpGained: preview?.hpAverage ?? 5,
          asiNotes: preview?.asi ? '+2 Wis' : '',
          notes: '',
          date: '2026-12-17',
          ...(preview?.additionalOrdinaryCantrips
            ? { cantripLearn: unusedOrdinaryCantrip(state) }
            : {}),
        },
        RULESET_2014_5E,
      )
      expect(applied.ok, applied.ok ? '' : applied.errors.join('; ')).toBe(true)
      if (!applied.ok) return
      state = applied.state
      expect(state.identity.level).toBe(to)
      expect(state.hitDice.max).toBe(to)
      const view = casterOf(state)
      expect(view.slotMaxes).toBeTruthy()
      expect(SPELL_SLOT_LEVELS.some((level) => state.spellSlots[level].max === (view.slotMaxes?.[level - 1] ?? 0))).toBe(
        true,
      )
      for (const level of SPELL_SLOT_LEVELS) {
        expect(state.spellSlots[level].max).toBe(view.slotMaxes?.[level - 1] ?? 0)
      }
    }
    expect(state.progression.history).toHaveLength(historyStart + 19)
    expect(listCharacterResources(state, RULESET_2014_5E).find((row) => row.id === CLERIC_CHANNEL_DIVINITY_ID)?.max).toBe(
      3,
    )
    expect(engineFeatures(state, RULESET_2014_5E).some((row) => row.id === 'cleric-light-corona')).toBe(true)
  })

  it('blocks level-up when the Divine Domain is unresolved', () => {
    const sheet = sheetForFixture(CLERIC_2014, { level: 1, subclassId: null, name: 'Unchosen' })
    const preview = previewCharacterProgression(sheet, RULESET_2014_5E)
    expect(preview?.requiredPending.length).toBeGreaterThan(0)
    const applied = applyCharacterProgression(
      sheet,
      { hpGained: 5, asiNotes: '', notes: '', date: '2026-12-17' },
      RULESET_2014_5E,
    )
    expect(applied.ok).toBe(false)
    const chosen = applySubclassSelection(sheet, RULESET_2014_5E, 'cleric-light')
    expect(chosen.ok).toBe(true)
    if (!chosen.ok) return
    expect(chosen.state.identity.subclass).toBe('Light Domain')
    const skilled = applyFeatureChoice(chosen.state, RULESET_2014_5E, 'cleric-class-skills', [
      'insight',
      'religion',
    ])
    expect(skilled.ok).toBe(true)
    if (!skilled.ok) return
    const after = applyCharacterProgression(
      skilled.state,
      { hpGained: 5, asiNotes: '', notes: '', date: '2026-12-17' },
      RULESET_2014_5E,
    )
    expect(after.ok).toBe(true)
  })

  it('enforces prepared caps, spell levels, domain grants, and bonus cantrips', () => {
    const state = syntheticLight(5, { wis: 18 })
    const view = casterOf(state)
    expect(view.cantripLimit).toBe(4)
    expect(view.grantedCantripIds).toContain('light')
    expect(view.alwaysPreparedIds).toEqual(
      expect.arrayContaining(['burning-hands', 'faerie-fire', 'flaming-sphere', 'scorching-ray', 'daylight', 'fireball']),
    )
    const tooHigh = applyPreparedSpell(state, RULESET_2014_5E, 'guardian-of-faith')
    expect(tooHigh.result.ok).toBe(false)
    const bless = applyPreparedSpell(state, RULESET_2014_5E, 'bless')
    expect(bless.result.ok).toBe(true)
    expect(bless.state.preparedSpellIds).toContain('bless')
    const domain = applyPreparedSpell(bless.state, RULESET_2014_5E, 'fireball')
    expect(domain.result.ok).toBe(false)
    const guidance = applyPreparedCantrip(state, RULESET_2014_5E, 'guidance')
    expect(guidance.result.ok).toBe(true)
    const light = applyPreparedCantrip(guidance.state, RULESET_2014_5E, 'light')
    expect(light.result.ok).toBe(false)
    const ordinary = (guidance.state.knownCantripIds ?? []).filter((id) => id !== 'light')
    expect(ordinary).toContain('guidance')
    expect(ordinary).not.toContain('light')
    const viewAfter = casterOf(guidance.state)
    expect(viewAfter.knownCantripIds.filter((id) => !viewAfter.grantedCantripIds.includes(id)).length).toBeLessThanOrEqual(
      viewAfter.cantripLimit,
    )
  })

  it('keeps Adrik progression history across engine level-up', () => {
    const adrik = restoredAdrik()
    const before = adrik.progression.history.length
    const preview = previewCharacterProgression(adrik, RULESET_2014_5E)
    expect(preview?.to).toBe(6)
    expect(preview?.channelMax).toBe(2)
    const next = applyCharacterProgression(
      adrik,
      { hpGained: preview?.hpAverage ?? 6, asiNotes: '', notes: 'Confirmed', date: '2026-12-17' },
      RULESET_2014_5E,
    )
    expect(next.ok).toBe(true)
    if (!next.ok) return
    expect(next.state.identity.level).toBe(6)
    expect(next.state.progression.history).toHaveLength(before + 1)
    expect(next.state.spellSlots[3].max).toBe(3)
    expect(listCharacterResources(next.state, RULESET_2014_5E).find((row) => row.id === CLERIC_CHANNEL_DIVINITY_ID)?.max).toBe(
      2,
    )
  })
})

describe('2014 Cleric spell preparation timing', () => {
  it('gives a newly created 2014 Cleric an initial preparation opportunity', () => {
    const mira = createBlankCharacter({
      name: 'Mira',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    expect(mira.spellPreparationOpen).toBe(true)
    expect(spellPreparationAvailability(mira, RULESET_2014_5E)).toBe('open')
    const bless = applyPreparedSpell(mira, RULESET_2014_5E, 'bless')
    expect(bless.result.ok).toBe(true)
  })

  it('blocks ordinary prepared changes outside the preparation period', () => {
    const state = completeSpellPreparation(syntheticLight(5, { wis: 18 }), RULESET_2014_5E)
    expect(spellPreparationAvailability(state, RULESET_2014_5E)).toBe('closed')
    const blocked = applyPreparedSpell(state, RULESET_2014_5E, 'bless')
    expect(blocked.result.ok).toBe(false)
    expect(blocked.state.preparedSpellIds).toEqual([])
  })

  it('opens preparation after a long rest and not after a short rest', () => {
    const closed = completeSpellPreparation(syntheticLight(5, { wis: 18 }), RULESET_2014_5E)
    const short = applyCharacterRest(closed, 'short', RULESET_2014_5E)
    expect(spellPreparationAvailability(short, RULESET_2014_5E)).toBe('closed')
    const long = applyCharacterRest(closed, 'long', RULESET_2014_5E)
    expect(spellPreparationAvailability(long, RULESET_2014_5E)).toBe('open')
    const bless = applyPreparedSpell(long, RULESET_2014_5E, 'bless')
    expect(bless.result.ok).toBe(true)
  })

  it('allows multiple ordinary spell changes in the same preparation period', () => {
    const state = syntheticLight(5, { wis: 18 })
    const bless = applyPreparedSpell(state, RULESET_2014_5E, 'bless')
    expect(bless.result.ok).toBe(true)
    const bolt = applyPreparedSpell(bless.state, RULESET_2014_5E, 'guiding-bolt')
    expect(bolt.result.ok).toBe(true)
    expect(bolt.state.preparedSpellIds).toEqual(expect.arrayContaining(['bless', 'guiding-bolt']))
    const undone = applyPreparedSpell(bolt.state, RULESET_2014_5E, 'bless')
    expect(undone.result.ok).toBe(true)
    expect(undone.state.preparedSpellIds).toContain('guiding-bolt')
    expect(undone.state.preparedSpellIds).not.toContain('bless')
  })

  it('closes preparation when the player finishes without locking the cantrip selection window', () => {
    const prepared = applyPreparedSpell(syntheticLight(5, { wis: 18 }), RULESET_2014_5E, 'bless')
    expect(prepared.result.ok).toBe(true)
    const finished = completeSpellPreparation(prepared.state, RULESET_2014_5E)
    expect(spellPreparationAvailability(finished, RULESET_2014_5E)).toBe('closed')
    expect(cantripSelectionAvailability(finished, RULESET_2014_5E)).toBe('open')
    expect(applyPreparedSpell(finished, RULESET_2014_5E, 'cure-wounds').result.ok).toBe(false)
    expect(finished.preparedSpellIds).toContain('bless')
    const cantrip = applyPreparedCantrip(finished, RULESET_2014_5E, 'guidance')
    expect(cantrip.result.ok).toBe(true)
  })

  it('keeps existing prepared spells through migration and backup restore', () => {
    const adrik = { ...createDefaultAdrik(), preparedSpellIds: ['bless', 'cure-wounds'] }
    expect(adrik.spellPreparationOpen).toBeUndefined()
    const migrated = migrateCharacter(adrik, RULESET_2014_5E)
    expect(migrated.preparedSpellIds).toEqual(['bless', 'cure-wounds'])
    expect(spellPreparationAvailability(migrated, RULESET_2014_5E)).toBe('open')
    expect(migrated.spellPreparationOpen).toBe(true)
    const backup = toBackup(migrated, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    const parsed = validateBackup(JSON.parse(JSON.stringify(backup)))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.character.preparedSpellIds).toEqual(['bless', 'cure-wounds'])
    const restored = migrateCharacter(parsed.character, parsed.ruleset)
    expect(restored.preparedSpellIds).toEqual(['bless', 'cure-wounds'])
    const closed = completeSpellPreparation(restored, RULESET_2014_5E)
    const closedBackup = toBackup(closed, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    const closedParsed = validateBackup(JSON.parse(JSON.stringify(closedBackup)))
    expect(closedParsed.ok).toBe(true)
    if (!closedParsed.ok) return
    expect(closedParsed.character.preparedSpellIds).toEqual(['bless', 'cure-wounds'])
    expect(spellPreparationAvailability(closedParsed.character, closedParsed.ruleset)).toBe('closed')
    const inspected = inspectBackupText(JSON.stringify(closedBackup))
    expect(inspected.kind).toBe('character')
    if (inspected.kind !== 'character') return
    expect(inspected.character.preparedSpellIds).toEqual(['bless', 'cure-wounds'])
    expect(spellPreparationAvailability(inspected.character, inspected.ruleset)).toBe('closed')
  })

  it('still enforces preparation limits and domain protection during an open period', () => {
    const state = syntheticLight(5, { wis: 18 })
    const domain = applyPreparedSpell(state, RULESET_2014_5E, 'fireball')
    expect(domain.result.ok).toBe(false)
    const tooHigh = applyPreparedSpell(state, RULESET_2014_5E, 'guardian-of-faith')
    expect(tooHigh.result.ok).toBe(false)
    let next = state
    for (const id of [
      'bless',
      'cure-wounds',
      'guiding-bolt',
      'healing-word',
      'shield-of-faith',
      'aid',
      'hold-person',
      'spiritual-weapon',
      'spirit-guardians',
    ]) {
      const result = applyPreparedSpell(next, RULESET_2014_5E, id)
      expect(result.result.ok).toBe(true)
      next = result.state
    }
    expect(next.preparedSpellIds).toHaveLength(9)
    const over = applyPreparedSpell(next, RULESET_2014_5E, 'prayer-of-healing')
    expect(over.result.ok).toBe(false)
  })

  it('does not apply the 2014 Cleric lock to 2024 or unsupported classes', () => {
    const twentyTwentyFour = createBlankCharacter({
      name: 'Cleric 2024',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 5,
      ruleset: RULESET_2024_5E,
    })
    expect(spellPreparationAvailability(twentyTwentyFour, RULESET_2024_5E)).toBe('unrestricted')
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 3,
      ruleset: RULESET_2014_5E,
    })
    expect(spellPreparationAvailability(fighter, RULESET_2014_5E)).toBe('unrestricted')
    expect(completeSpellPreparation(fighter, RULESET_2014_5E).spellPreparationOpen).toBeUndefined()
    expect(cantripSelectionAvailability(twentyTwentyFour, RULESET_2024_5E)).toBe('unrestricted')
    expect(cantripSelectionAvailability(fighter, RULESET_2014_5E)).toBe('unrestricted')
  })
})

describe('2014 Cleric cantrip replacement', () => {
  it('lets a new 2014 Cleric choose starting ordinary cantrips', () => {
    const mira = createBlankCharacter({
      name: 'Mira',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 1,
      ruleset: RULESET_2014_5E,
    })
    expect(mira.cantripSelectionOpen).toBe(true)
    expect(cantripSelectionAvailability(mira, RULESET_2014_5E)).toBe('open')
    const first = applyPreparedCantrip(mira, RULESET_2014_5E, 'sacred-flame')
    expect(first.result.ok).toBe(true)
    const second = applyPreparedCantrip(first.state, RULESET_2014_5E, 'thaumaturgy')
    expect(second.result.ok).toBe(true)
    expect(second.state.knownCantripIds).toEqual(expect.arrayContaining(['sacred-flame', 'thaumaturgy']))
  })

  it('blocks unrestricted ordinary cantrip changes after the starting window closes', () => {
    const started = applyPreparedCantrip(syntheticLight(5, { wis: 18 }), RULESET_2014_5E, 'guidance')
    expect(started.result.ok).toBe(true)
    const closed = completeCantripSelection(started.state, RULESET_2014_5E)
    expect(cantripSelectionAvailability(closed, RULESET_2014_5E)).toBe('closed')
    expect(applyPreparedCantrip(closed, RULESET_2014_5E, 'mending').result.ok).toBe(false)
    expect(applyPreparedCantrip(closed, RULESET_2014_5E, 'thaumaturgy').result.ok).toBe(false)
    expect(closed.knownCantripIds).toEqual(started.state.knownCantripIds)
  })

  it('does not replace ordinary cantrips when gaining a Cleric level', () => {
    const closed = completeCantripSelection(syntheticLight(5, { wis: 18 }), RULESET_2014_5E)
    const preview = previewCharacterProgression(closed, RULESET_2014_5E)
    expect(preview?.replaceCantripOnLevelUp).toBe(false)
    const refused = applyCharacterProgression(
      closed,
      {
        hpGained: preview?.hpAverage ?? 6,
        asiNotes: '',
        notes: '',
        date: '2026-12-17',
        cantripReplace: { removeId: 'thaumaturgy', addId: 'guidance' },
      },
      RULESET_2014_5E,
    )
    expect(refused.ok).toBe(false)
    const applied = applyCharacterProgression(
      closed,
      {
        hpGained: preview?.hpAverage ?? 6,
        asiNotes: '',
        notes: '',
        date: '2026-12-17',
      },
      RULESET_2014_5E,
    )
    expect(applied.ok).toBe(true)
    if (!applied.ok) return
    expect(applied.state.identity.level).toBe(6)
    expect(applied.state.knownCantripIds).toEqual(closed.knownCantripIds)
    expect(applyPreparedCantrip(applied.state, RULESET_2014_5E, 'mending').result.ok).toBe(false)
  })

  it('does not open cantrip replacement on a long rest', () => {
    const closed = completeCantripSelection(syntheticLight(5, { wis: 18 }), RULESET_2014_5E)
    const before = [...(closed.knownCantripIds ?? [])]
    const rested = applyCharacterRest(closed, 'long', RULESET_2014_5E)
    expect(cantripSelectionAvailability(rested, RULESET_2014_5E)).toBe('closed')
    expect(spellPreparationAvailability(rested, RULESET_2014_5E)).toBe('open')
    expect(rested.knownCantripIds).toEqual(before)
    expect(applyPreparedCantrip(rested, RULESET_2014_5E, 'guidance').result.ok).toBe(false)
  })

  it('preserves Light Domain light and refuses to replace it', () => {
    const adrik = migrateCharacter(createDefaultAdrik(), RULESET_2014_5E)
    expect(adrik.knownCantripIds).toEqual(expect.arrayContaining(['light', 'sacred-flame', 'thaumaturgy']))
    const closed = completeCantripSelection(adrik, RULESET_2014_5E)
    expect(closed.knownCantripIds).toContain('light')
    const denied = applyCharacterProgression(
      closed,
      {
        hpGained: 6,
        asiNotes: '',
        notes: '',
        date: '2026-12-17',
        cantripReplace: { removeId: 'light', addId: 'guidance' },
      },
      RULESET_2014_5E,
    )
    expect(denied.ok).toBe(false)
    const swapped = applyCharacterProgression(
      closed,
      {
        hpGained: 6,
        asiNotes: '',
        notes: '',
        date: '2026-12-17',
        cantripReplace: { removeId: 'thaumaturgy', addId: 'guidance' },
      },
      RULESET_2014_5E,
    )
    expect(swapped.ok).toBe(false)
    const kept = applyCharacterProgression(
      closed,
      {
        hpGained: 6,
        asiNotes: '',
        notes: '',
        date: '2026-12-17',
      },
      RULESET_2014_5E,
    )
    expect(kept.ok).toBe(true)
    if (!kept.ok) return
    expect(kept.state.knownCantripIds).toContain('light')
    expect(kept.state.knownCantripIds).toContain('thaumaturgy')
    const view = casterOf(kept.state)
    expect(view.grantedCantripIds).toContain('light')
    const ordinary = (kept.state.knownCantripIds ?? []).filter((id) => !view.grantedCantripIds.includes(id))
    expect(ordinary).not.toContain('light')
    expect(ordinary.length).toBeLessThanOrEqual(view.cantripLimit)
  })
})

describe('2014 Cleric additional cantrips at 4 and 10', () => {
  it('lets a level 3 Cleric select one additional ordinary cantrip at 4', () => {
    const closed = closedLight(3, ['guidance'])
    expect(ordinaryCantripsOf(closed)).toHaveLength(3)
    const preview = previewCharacterProgression(closed, RULESET_2014_5E)
    expect(preview?.to).toBe(4)
    expect(preview?.additionalOrdinaryCantrips).toBe(1)
    expect(preview?.cantrips).toBe(4)
    const applied = applyCharacterProgression(
      closed,
      {
        hpGained: preview?.hpAverage ?? 5,
        asiNotes: '+2 Wis',
        notes: '',
        date: '2026-12-17',
        cantripLearn: 'mending',
      },
      RULESET_2014_5E,
    )
    expect(applied.ok, applied.ok ? '' : applied.errors.join('; ')).toBe(true)
    if (!applied.ok) return
    expect(applied.state.identity.level).toBe(4)
    expect(applied.state.knownCantripIds).toContain('mending')
    expect(applied.state.knownCantripIds).toContain('light')
    const ordinary = ordinaryCantripsOf(applied.state)
    expect(ordinary).toHaveLength(4)
    expect(ordinary).toEqual(expect.arrayContaining(['sacred-flame', 'thaumaturgy', 'guidance', 'mending']))
    expect(ordinary).not.toContain('light')
    expect(casterOf(applied.state).cantripLimit).toBe(4)
    expect(applyPreparedCantrip(applied.state, RULESET_2014_5E, 'resistance').result.ok).toBe(false)
  })

  it('grants the additional cantrip at 4 without a 2014 cantrip replacement', () => {
    const closed = closedLight(3, ['guidance'])
    const refused = applyCharacterProgression(
      closed,
      {
        hpGained: 5,
        asiNotes: '+2 Wis',
        notes: '',
        date: '2026-12-17',
        cantripLearn: 'mending',
        cantripReplace: { removeId: 'thaumaturgy', addId: 'resistance' },
      },
      RULESET_2014_5E,
    )
    expect(refused.ok).toBe(false)
    const applied = applyCharacterProgression(
      closed,
      {
        hpGained: 5,
        asiNotes: '+2 Wis',
        notes: '',
        date: '2026-12-17',
        cantripLearn: 'mending',
      },
      RULESET_2014_5E,
    )
    expect(applied.ok, applied.ok ? '' : applied.errors.join('; ')).toBe(true)
    if (!applied.ok) return
    expect(applied.state.identity.level).toBe(4)
    expect(applied.state.knownCantripIds).toContain('mending')
    expect(applied.state.knownCantripIds).toContain('thaumaturgy')
    expect(applied.state.knownCantripIds).toContain('light')
    const ordinary = ordinaryCantripsOf(applied.state)
    expect(ordinary).toHaveLength(4)
    expect(ordinary).toEqual(expect.arrayContaining(['sacred-flame', 'thaumaturgy', 'guidance', 'mending']))
    expect(casterOf(applied.state).grantedCantripIds).toContain('light')
    expect(casterOf(applied.state).cantripLimit).toBe(4)
  })

  it('lets a level 9 Cleric select one additional ordinary cantrip at 10', () => {
    const closed = closedLight(9, ['guidance', 'mending'])
    expect(ordinaryCantripsOf(closed)).toHaveLength(4)
    expect(casterOf(closed).cantripLimit).toBe(4)
    const preview = previewCharacterProgression(closed, RULESET_2014_5E)
    expect(preview?.to).toBe(10)
    expect(preview?.additionalOrdinaryCantrips).toBe(1)
    expect(preview?.cantrips).toBe(5)
    const applied = applyCharacterProgression(
      closed,
      {
        hpGained: preview?.hpAverage ?? 5,
        asiNotes: '',
        notes: '',
        date: '2026-12-17',
        cantripLearn: 'resistance',
      },
      RULESET_2014_5E,
    )
    expect(applied.ok, applied.ok ? '' : applied.errors.join('; ')).toBe(true)
    if (!applied.ok) return
    expect(applied.state.identity.level).toBe(10)
    const ordinary = ordinaryCantripsOf(applied.state)
    expect(ordinary).toHaveLength(5)
    expect(ordinary).toContain('resistance')
    expect(ordinary).not.toContain('light')
    expect(applied.state.knownCantripIds).toContain('light')
    expect(casterOf(applied.state).cantripLimit).toBe(5)
    expect(casterOf(applied.state).grantedCantripIds).toContain('light')
  })

  it('does not offer an additional cantrip at other Cleric levels', () => {
    for (const from of [1, 2, 4, 5, 8, 10, 15, 19]) {
      const preview = previewCharacterProgression(syntheticLight(from, { wis: 18 }), RULESET_2014_5E)
      expect(preview?.to).toBe(from + 1)
      expect(preview?.additionalOrdinaryCantrips, `level ${from}→${from + 1}`).toBe(0)
    }
    expect(previewCharacterProgression(syntheticLight(3, { wis: 18 }), RULESET_2014_5E)?.additionalOrdinaryCantrips).toBe(
      1,
    )
    expect(previewCharacterProgression(syntheticLight(9, { wis: 18 }), RULESET_2014_5E)?.additionalOrdinaryCantrips).toBe(
      1,
    )
    const skipped = applyCharacterProgression(
      completeCantripSelection(syntheticLight(5, { wis: 18 }), RULESET_2014_5E),
      {
        hpGained: 6,
        asiNotes: '',
        notes: '',
        date: '2026-12-17',
        cantripLearn: 'guidance',
      },
      RULESET_2014_5E,
    )
    expect(skipped.ok).toBe(false)
  })

  it('rejects invalid, duplicate, granted, and already-known additional cantrips', () => {
    const closed = closedLight(3, ['guidance'])
    const base = {
      hpGained: 5,
      asiNotes: '+2 Wis',
      notes: '',
      date: '2026-12-17',
    }
    expect(applyCharacterProgression(closed, { ...base }, RULESET_2014_5E).ok).toBe(false)
    expect(applyCharacterProgression(closed, { ...base, cantripLearn: 'light' }, RULESET_2014_5E).ok).toBe(false)
    expect(applyCharacterProgression(closed, { ...base, cantripLearn: 'sacred-flame' }, RULESET_2014_5E).ok).toBe(false)
    expect(applyCharacterProgression(closed, { ...base, cantripLearn: 'guidance' }, RULESET_2014_5E).ok).toBe(false)
    expect(applyCharacterProgression(closed, { ...base, cantripLearn: 'bless' }, RULESET_2014_5E).ok).toBe(false)
    expect(applyCharacterProgression(closed, { ...base, cantripLearn: 'not-a-spell' }, RULESET_2014_5E).ok).toBe(false)
    const sameAsReplace = applyCharacterProgression(
      closed,
      {
        ...base,
        cantripLearn: 'mending',
        cantripReplace: { removeId: 'thaumaturgy', addId: 'mending' },
      },
      RULESET_2014_5E,
    )
    expect(sameAsReplace.ok).toBe(false)
    const replaceGranted = applyCharacterProgression(
      closed,
      {
        ...base,
        cantripLearn: 'mending',
        cantripReplace: { removeId: 'light', addId: 'resistance' },
      },
      RULESET_2014_5E,
    )
    expect(replaceGranted.ok).toBe(false)
  })

  it('keeps restored Adrik cantrips unchanged on load, import, and a non-granting level-up', () => {
    const adrik = migrateCharacter(createDefaultAdrik(), RULESET_2014_5E)
    expect(adrik.knownCantripIds).toEqual(['light', 'sacred-flame', 'thaumaturgy'])
    const backup = toBackup(adrik, '2026-01-01T00:00:00.000Z', RULESET_2014_5E)
    const parsed = validateBackup(backup)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.character.knownCantripIds).toEqual(['light', 'sacred-flame', 'thaumaturgy'])
    const inspected = inspectBackupText(JSON.stringify(backup))
    expect(inspected.kind).toBe('character')
    if (inspected.kind !== 'character') return
    expect(inspected.character.knownCantripIds).toEqual(expect.arrayContaining(['light', 'sacred-flame', 'thaumaturgy']))
    expect(inspected.character.knownCantripIds).toHaveLength(3)
    const closed = completeCantripSelection(adrik, RULESET_2014_5E)
    const preview = previewCharacterProgression(closed, RULESET_2014_5E)
    expect(preview?.to).toBe(6)
    expect(preview?.additionalOrdinaryCantrips).toBe(0)
    const applied = applyCharacterProgression(
      closed,
      { hpGained: preview?.hpAverage ?? 6, asiNotes: '', notes: '', date: '2026-12-17' },
      RULESET_2014_5E,
    )
    expect(applied.ok).toBe(true)
    if (!applied.ok) return
    expect(applied.state.knownCantripIds).toEqual(closed.knownCantripIds)
    expect(ordinaryCantripsOf(applied.state)).toHaveLength(2)
    expect(casterOf(applied.state).cantripLimit).toBe(4)
    expect(applied.state.knownCantripIds).toContain('light')
  })

  it('does not apply additional-cantrip grants to 2024 or unsupported classes', () => {
    const twentyTwentyFour = createBlankCharacter({
      name: 'Cleric 2024',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 3,
      ruleset: RULESET_2024_5E,
    })
    expect(previewCharacterProgression(twentyTwentyFour, RULESET_2024_5E)?.additionalOrdinaryCantrips).toBe(0)
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 3,
      ruleset: RULESET_2014_5E,
    })
    expect(previewCharacterProgression(fighter, RULESET_2014_5E)?.additionalOrdinaryCantrips).toBe(0)
    const denied = applyCharacterProgression(
      fighter,
      {
        hpGained: 6,
        asiNotes: '',
        notes: '',
        date: '2026-12-17',
        cantripLearn: 'guidance',
      },
      RULESET_2014_5E,
    )
    expect(denied.ok).toBe(false)
  })
})

describe('library isolation', () => {
  it('keeps Adrik engine-backed and a custom class unautomated in one library', () => {
    const library = emptyAdrikLibrary()
    const adrik = migrateCharacter(library.characters[0]!.state, RULESET_2014_5E)
    const custom = createBlankCharacter({
      name: 'Ilyra',
      race: 'Human',
      className: 'Witch Knight',
      subclass: '',
      level: 3,
      ruleset: RULESET_2014_5E,
    })
    expect(resolveClassAutomation(adrik, RULESET_2014_5E).kind).toBe('engine')
    expect(resolveClassAutomation(custom, RULESET_2014_5E).kind).toBe('none')
    const wrapped = wrapCharacter(custom, { ruleset: RULESET_2014_5E })
    expect(wrapped.ruleset).toBe(RULESET_2014_5E)
    expect(listCharacterResources(custom, RULESET_2014_5E)).toEqual([])
  })
})

describe('Milestone 2.4E retirement', () => {
  it('imports a complete Adrik backup with his stats, spells, and equipment intact', () => {
    const original = createDefaultAdrik()
    const backup = toBackup(original, '2026-12-17T00:00:00.000Z', RULESET_2014_5E)
    const parsed = validateBackup(backup)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const migrated = migrateCharacter(parsed.character, parsed.ruleset)
    expect(migrated.identity.name).toBe('Adrik Frostbeard')
    expect(migrated.identity.race).toBe('Hill Dwarf')
    expect(migrated.identity.className).toBe('Cleric')
    expect(migrated.identity.subclass).toBe('Light Domain')
    expect(migrated.maxHp).toBe(38)
    expect(migrated.ac).toBe(18)
    expect(migrated.abilities.wis).toBe(18)
    expect(migrated.knownCantripIds).toEqual(['light', 'sacred-flame', 'thaumaturgy'])
    expect(migrated.equipment.map((item) => item.name)).toEqual(original.equipment.map((item) => item.name))
    expect(resolveClassAutomation(migrated, RULESET_2014_5E).kind).toBe('engine')
    const inspected = inspectBackupText(JSON.stringify(backup))
    expect(inspected.kind).toBe('character')
    if (inspected.kind !== 'character') return
    expect(inspected.character.identity.name).toBe('Adrik Frostbeard')
    expect(inspected.character.maxHp).toBe(38)
    expect(inspected.character.knownCantripIds).toEqual(['light', 'sacred-flame', 'thaumaturgy'])
  })

  it('lets a new 2014 Light Cleric spend and rest engine resources', () => {
    let state = migrateCharacter(
      createBlankCharacter({
        name: 'Mira',
        race: 'Human',
        className: 'Cleric',
        subclass: 'Light Domain',
        level: 5,
        ruleset: RULESET_2014_5E,
      }),
      RULESET_2014_5E,
    )
    expect(state.maxHp).not.toBe(38)
    expect(resolveClassAutomation(state, RULESET_2014_5E).kind).toBe('engine')
    const resources = listCharacterResources(state, RULESET_2014_5E)
    expect(resources.some((row) => row.id === CLERIC_CHANNEL_DIVINITY_ID)).toBe(true)
    expect(resources.some((row) => row.id === CLERIC_LIGHT_WARDING_FLARE_ID)).toBe(true)
    state = spendCharacterResource(state, RULESET_2014_5E, CLERIC_CHANNEL_DIVINITY_ID)
    expect(state.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(1)
    const short = applyCharacterRest(state, 'short', RULESET_2014_5E)
    expect(short.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(0)
    const spentFlare = spendCharacterResource(short, RULESET_2014_5E, CLERIC_LIGHT_WARDING_FLARE_ID)
    expect(spentFlare.classResourceUsage?.[CLERIC_LIGHT_WARDING_FLARE_ID]?.used).toBe(1)
    const long = applyCharacterRest(spentFlare, 'long', RULESET_2014_5E)
    expect(long.classResourceUsage?.[CLERIC_LIGHT_WARDING_FLARE_ID]?.used).toBe(0)
    expect(long.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(0)
  })
})

describe('Milestone 2.5 Fighter and Rogue dispatcher', () => {
  it('uses the production engine for 2014 Fighter and Rogue', () => {
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
    })
    const rogue = createBlankCharacter({
      name: 'Nix',
      race: 'Human',
      className: 'Rogue',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
    })
    expect(resolveClassAutomation(fighter, RULESET_2014_5E).kind).toBe('engine')
    expect(resolveClassAutomation(rogue, RULESET_2014_5E).kind).toBe('engine')
    expect(engineDefinitionFor('fighter', RULESET_2014_5E)).toBe(FIGHTER_2014)
    expect(engineSpellcastingView(fighter, RULESET_2014_5E)?.kind).toBe('none')
    expect(listCharacterResources(fighter, RULESET_2014_5E).some((row) => row.id === FIGHTER_SECOND_WIND_ID)).toBe(
      true,
    )
    expect(engineFeatures(rogue, RULESET_2014_5E).some((row) => row.id === 'rogue-sneak-attack')).toBe(true)
    const style = applyFeatureChoice(fighter, RULESET_2014_5E, 'fighter-fighting-style', ['defense'])
    expect(style.ok).toBe(true)
    const wizard = createBlankCharacter({
      name: 'Ilyra',
      race: 'High Elf',
      className: 'Wizard',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
    })
    expect(resolveClassAutomation(wizard, RULESET_2014_5E).kind).toBe('engine')
  })

  it('restores Fighter resources on a short rest through the dispatcher', () => {
    const sheet = sheetForFixture(FIGHTER_2014, {
      level: 2,
      choices: { 'fighter-fighting-style': ['defense'] },
      name: 'Bram',
    })
    const spent = spendCharacterResource(sheet, RULESET_2014_5E, FIGHTER_SECOND_WIND_ID)
    expect(spent.classResourceUsage?.[FIGHTER_SECOND_WIND_ID]?.used).toBe(1)
    const short = applyCharacterRest(spent, 'short', RULESET_2014_5E)
    expect(short.classResourceUsage?.[FIGHTER_SECOND_WIND_ID]?.used).toBe(0)
    expect(short.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]).toBeUndefined()
  })

  it('does not copy Cleric cantrip or preparation locks onto Fighter', () => {
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: 'Battle Master',
      level: 3,
      ruleset: RULESET_2014_5E,
    })
    expect(previewCharacterProgression(fighter, RULESET_2014_5E)?.additionalOrdinaryCantrips).toBe(0)
    expect(spellPreparationAvailability(fighter, RULESET_2014_5E)).toBe('unrestricted')
    expect(cantripSelectionAvailability(fighter, RULESET_2014_5E)).toBe('unrestricted')
  })
})
