import { describe, expect, it } from 'vitest'
import { createDefaultAdrik } from '../../../data/adrikFixture.ts'
import { classCatalog, classDefinition } from '../../../data/classCatalog.ts'
import { DATA_VERSION, RULESET_2014_5E, RULESET_2024_5E, SPELL_SLOT_LEVELS } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import {
  channelDivinityMax,
  clericCantripsKnown,
  clericSpellSlotsForLevel,
  destroyUndeadCr,
  preparedSpellLimit,
  wardingFlareMax,
} from '../../calculations.ts'
import { applyLevelUp, previewLevelUp } from '../../progression.ts'
import { applyLongRest, applyShortRest } from '../../resources.ts'
import { cantripLimit, cantripProgression } from '../../spellbook.ts'
import {
  ALL_ARCHITECTURE_FIXTURES,
  FIXTURE_CLERIC,
  FIXTURE_CLERIC_2014,
  applyEngineProgression,
  applyResourceRest,
  asSubject,
  engineReadiness,
  listClassResources,
  requiredPendingChoices,
  resolveChoices,
  resolveFeatures,
  restoreClassResource,
  selectPrepared,
  selectSubclass,
  sheetForFixture,
  spendClassResource,
  spellcastingView,
} from '../index.ts'
import {
  CLERIC_2014,
  CLERIC_CHANNEL_DIVINITY_ID,
  CLERIC_LIGHT_WARDING_FLARE_ID,
  LIGHT_DOMAIN_2014,
  destroyUndeadCrAt,
  engineDefinitionFor,
  productionClassDefinitions,
} from './index.ts'

function lightCleric(level: number, abilities?: { wis?: number }): CharacterState {
  return sheetForFixture(CLERIC_2014, {
    level,
    subclassId: 'cleric-light',
    choices: { 'cleric-class-skills': ['insight', 'religion'] },
    abilities: abilities?.wis != null ? { wis: abilities.wis } : { wis: 16 },
    name: 'Synthetic Light Cleric',
  })
}

function liveSlotMaxes(level: number): number[] {
  const slots = clericSpellSlotsForLevel(level)
  return SPELL_SLOT_LEVELS.map((slotLevel) => slots[slotLevel].max)
}

function viewOf(state: CharacterState) {
  const result = spellcastingView(asSubject(state, CLERIC_2014), CLERIC_2014)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  if (!result.ok || result.value.kind !== 'caster') throw new Error('expected caster view')
  return result.value
}

function featuresOf(state: CharacterState) {
  const result = resolveFeatures(asSubject(state, CLERIC_2014), CLERIC_2014)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function resourcesOf(state: CharacterState) {
  const result = listClassResources(asSubject(state, CLERIC_2014), CLERIC_2014)
  expect(result.ok).toBe(true)
  return result.ok ? result.value : []
}

function mustSpend(state: CharacterState, id: string) {
  const result = spendClassResource(asSubject(state, CLERIC_2014), CLERIC_2014, id)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

function mustRest(state: CharacterState, rest: 'short' | 'long') {
  const result = applyResourceRest(asSubject(state, CLERIC_2014), CLERIC_2014, rest)
  expect(result.ok).toBe(true)
  return result.ok ? result.state : state
}

describe('production registry', () => {
  it('registers production 2014 classes and never returns fixtures', () => {
    expect(CLERIC_2014.origin).toBe('production')
    expect(CLERIC_2014.implemented).toBe(true)
    expect(CLERIC_2014.ruleset).toBe(RULESET_2014_5E)
    expect(engineDefinitionFor('cleric', RULESET_2014_5E)).toBe(CLERIC_2014)
    expect(engineDefinitionFor('cleric', RULESET_2014_5E)).not.toBe(FIXTURE_CLERIC_2014)
    expect(engineDefinitionFor('cleric', RULESET_2024_5E)).toBeNull()
    expect(engineDefinitionFor('wizard', RULESET_2014_5E)?.id).toBe('wizard')
    expect(productionClassDefinitions().map((row) => row.id).sort()).toEqual([
      'barbarian',
      'bard',
      'cleric',
      'druid',
      'fighter',
      'monk',
      'paladin',
      'ranger',
      'rogue',
      'sorcerer',
      'warlock',
      'wizard',
    ])
    expect(productionClassDefinitions()).toContain(CLERIC_2014)
    expect(productionClassDefinitions(RULESET_2024_5E)).toEqual([])
    for (const fixture of ALL_ARCHITECTURE_FIXTURES) {
      expect(fixture.origin).toBe('architecture-fixture')
      expect(productionClassDefinitions().includes(fixture)).toBe(false)
    }
    expect(FIXTURE_CLERIC.origin).toBe('architecture-fixture')
    expect(FIXTURE_CLERIC_2014.origin).toBe('architecture-fixture')
  })

  it('does not treat catalog stubs as engine production classes', () => {
    expect(classDefinition('cleric', RULESET_2014_5E)?.implemented).toBe(true)
    expect(classCatalog(RULESET_2024_5E)).toEqual([])
    expect(classDefinition('wizard', RULESET_2014_5E)?.implemented).toBe(true)
    expect(engineDefinitionFor('wizard', RULESET_2014_5E)?.id).toBe('wizard')
    expect(classDefinition('sorcerer', RULESET_2014_5E)?.implemented).toBe(true)
    expect(engineDefinitionFor('sorcerer', RULESET_2014_5E)?.id).toBe('sorcerer')
  })

  it('is engine-ready', () => {
    const ready = engineReadiness(CLERIC_2014)
    expect(ready.ok, ready.ok ? '' : ready.errors.join('; ')).toBe(true)
    expect(CLERIC_2014.progression).toHaveLength(20)
    expect(LIGHT_DOMAIN_2014.implemented).toBe(true)
  })
})

describe('2014 Cleric progression 1–20', () => {
  it('matches live 2014 slot, cantrip, Channel, Destroy Undead, and prepared math', () => {
    for (let level = 1; level <= 20; level += 1) {
      const sheet = lightCleric(level, { wis: 18 })
      const view = viewOf(sheet)
      expect(view.slotMaxes, `slots at ${level}`).toEqual(liveSlotMaxes(level))
      expect(view.cantripProgression).toEqual({ kind: 'supported', limit: clericCantripsKnown(level) })
      expect(view.preparedLimit).toBe(preparedSpellLimit(sheet, RULESET_2014_5E))
      expect(view.ability).toBe('wis')
      expect(view.pact).toBeNull()
      expect(view.replaceCantripOnLevelUp).toBe(false)
      expect(view.ritual).toBe('prepared')
      expect(destroyUndeadCrAt(level)).toBe(destroyUndeadCr(level) === '—' ? null : destroyUndeadCr(level))

      const channel = resourcesOf(sheet).find((row) => row.id === CLERIC_CHANNEL_DIVINITY_ID)
      const liveChannel = channelDivinityMax(level)
      if (liveChannel === 0) expect(channel).toBeUndefined()
      else expect(channel?.max).toBe(liveChannel)
    }
  })

  it('unlocks class features at the 2014 levels', () => {
    const at = (level: number) => featuresOf(lightCleric(level)).map((row) => row.id)
    expect(at(1)).toEqual(expect.arrayContaining(['cleric-spellcasting', 'cleric-divine-domain', 'cleric-proficiencies']))
    expect(at(1)).not.toContain('cleric-channel-divinity')
    expect(at(2)).toEqual(expect.arrayContaining(['cleric-channel-divinity', 'cleric-turn-undead']))
    expect(at(4)).toContain('cleric-asi-4')
    expect(at(5)).toContain('cleric-destroy-undead')
    expect(at(8)).toEqual(expect.arrayContaining(['cleric-asi-8', 'cleric-destroy-undead-8']))
    expect(at(10)).toContain('cleric-divine-intervention')
    expect(at(11)).toContain('cleric-destroy-undead-11')
    expect(at(12)).toContain('cleric-asi-12')
    expect(at(14)).toContain('cleric-destroy-undead-14')
    expect(at(16)).toContain('cleric-asi-16')
    expect(at(17)).toContain('cleric-destroy-undead-17')
    expect(at(19)).toContain('cleric-asi-19')
    expect(at(20)).toContain('cleric-divine-intervention-20')
  })

  it('records ASI events at 4, 8, 12, 16, and 19', () => {
    const asiLevels = CLERIC_2014.progression.filter((row) => row.events?.includes('asi')).map((row) => row.level)
    expect(asiLevels).toEqual([4, 8, 12, 16, 19])
    expect(CLERIC_2014.progression.some((row) => row.events?.includes('epic-boon'))).toBe(false)
  })

  it('gives every class feature a description', () => {
    for (const feature of CLERIC_2014.features) {
      expect(feature.description?.trim().length, feature.id).toBeGreaterThan(20)
    }
    const sheet = lightCleric(20)
    for (const feature of featuresOf(sheet).filter((row) => row.source !== 'subclass')) {
      expect(feature.description.trim().length, feature.id).toBeGreaterThan(20)
    }
  })
})

describe('Light Domain progression 1–20', () => {
  it('unlocks Light Domain features at 1, 2, 6, 8, and 17', () => {
    const ids = (level: number) => featuresOf(lightCleric(level)).map((row) => row.id)
    expect(ids(1)).toEqual(
      expect.arrayContaining([
        'cleric-light-bonus-cantrip',
        'cleric-light-domain-spells',
        'cleric-light-warding-flare',
      ]),
    )
    expect(ids(1)).not.toContain('cleric-light-radiance')
    expect(ids(2)).toContain('cleric-light-radiance')
    expect(ids(5)).not.toContain('cleric-light-improved-flare')
    expect(ids(6)).toContain('cleric-light-improved-flare')
    expect(ids(8)).toContain('cleric-light-potent-spellcasting')
    expect(ids(16)).not.toContain('cleric-light-corona')
    expect(ids(17)).toContain('cleric-light-corona')
  })

  it('always-prepares Light Domain spells by class level', () => {
    expect(viewOf(lightCleric(1)).alwaysPreparedIds).toEqual(['burning-hands', 'faerie-fire'])
    expect(viewOf(lightCleric(3)).alwaysPreparedIds).toEqual([
      'burning-hands',
      'faerie-fire',
      'flaming-sphere',
      'scorching-ray',
    ])
    expect(viewOf(lightCleric(5)).alwaysPreparedIds).toEqual([
      'burning-hands',
      'faerie-fire',
      'flaming-sphere',
      'scorching-ray',
      'daylight',
      'fireball',
    ])
    expect(viewOf(lightCleric(7)).alwaysPreparedIds).toContain('guardian-of-faith')
    expect(viewOf(lightCleric(7)).alwaysPreparedIds).toContain('wall-of-fire')
    expect(viewOf(lightCleric(9)).alwaysPreparedIds).toEqual([
      'burning-hands',
      'faerie-fire',
      'flaming-sphere',
      'scorching-ray',
      'daylight',
      'fireball',
      'guardian-of-faith',
      'wall-of-fire',
      'flame-strike',
      'scrying',
    ])
    expect(viewOf(lightCleric(20)).alwaysPreparedIds).toHaveLength(10)
  })

  it('grants the light cantrip outside the cantrip table', () => {
    const view = viewOf(lightCleric(1))
    expect(view.grantedCantripIds).toEqual(['light'])
    expect(view.cantripLimit).toBe(3)
  })

  it('matches live Warding Flare maximums from Wisdom', () => {
    for (const wis of [8, 10, 12, 14, 16, 18, 20]) {
      const sheet = lightCleric(5, { wis })
      const flare = resourcesOf(sheet).find((row) => row.id === CLERIC_LIGHT_WARDING_FLARE_ID)
      const mod = Math.floor((wis - 10) / 2)
      expect(flare?.max).toBe(wardingFlareMax(mod))
      expect(flare?.legacyDedicated).toBe(false)
      expect(flare?.recharge).toEqual({ short: 'none', long: 'all' })
    }
  })

  it('gives every Light Domain feature a description', () => {
    for (const feature of LIGHT_DOMAIN_2014.features) {
      expect(feature.description?.trim().length, feature.id).toBeGreaterThan(20)
    }
  })
})

describe('engine resources vs dedicated live fields', () => {
  it('stores Channel Divinity and Warding Flare used in classResourceUsage', () => {
    const sheet = lightCleric(6, { wis: 16 })
    const spentChannel = mustSpend(sheet, CLERIC_CHANNEL_DIVINITY_ID)
    expect(spentChannel.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(1)
    expect(spentChannel.channelDivinity).toEqual(sheet.channelDivinity)
    expect(spentChannel.wardingFlare).toEqual(sheet.wardingFlare)
    const spentFlare = mustSpend(spentChannel, CLERIC_LIGHT_WARDING_FLARE_ID)
    expect(spentFlare.classResourceUsage?.[CLERIC_LIGHT_WARDING_FLARE_ID]?.used).toBe(1)
    expect(spentFlare.channelDivinity).toEqual(sheet.channelDivinity)
    expect(spentFlare.wardingFlare).toEqual(sheet.wardingFlare)
  })

  it('restores Channel Divinity on a short rest and Warding Flare only on a long rest', () => {
    let sheet = lightCleric(6, { wis: 16 })
    sheet = mustSpend(sheet, CLERIC_CHANNEL_DIVINITY_ID)
    sheet = mustSpend(sheet, CLERIC_CHANNEL_DIVINITY_ID)
    sheet = mustSpend(sheet, CLERIC_LIGHT_WARDING_FLARE_ID)
    const afterShort = mustRest(sheet, 'short')
    expect(afterShort.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(0)
    expect(afterShort.classResourceUsage?.[CLERIC_LIGHT_WARDING_FLARE_ID]?.used).toBe(1)
    const afterLong = mustRest(sheet, 'long')
    expect(afterLong.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(0)
    expect(afterLong.classResourceUsage?.[CLERIC_LIGHT_WARDING_FLARE_ID]?.used).toBe(0)
  })

  it('uses Channel Divinity 1 / 2 / 3 at levels 2, 6, and 18', () => {
    expect(resourcesOf(lightCleric(2)).find((row) => row.id === CLERIC_CHANNEL_DIVINITY_ID)?.max).toBe(1)
    expect(resourcesOf(lightCleric(5)).find((row) => row.id === CLERIC_CHANNEL_DIVINITY_ID)?.max).toBe(1)
    expect(resourcesOf(lightCleric(6)).find((row) => row.id === CLERIC_CHANNEL_DIVINITY_ID)?.max).toBe(2)
    expect(resourcesOf(lightCleric(17)).find((row) => row.id === CLERIC_CHANNEL_DIVINITY_ID)?.max).toBe(2)
    expect(resourcesOf(lightCleric(18)).find((row) => row.id === CLERIC_CHANNEL_DIVINITY_ID)?.max).toBe(3)
    expect(resourcesOf(lightCleric(20)).find((row) => row.id === CLERIC_CHANNEL_DIVINITY_ID)?.max).toBe(3)
  })

  it('does not expose Warding Flare without Light Domain', () => {
    const life = sheetForFixture(CLERIC_2014, { level: 5, subclassId: 'cleric-life', abilities: { wis: 18 } })
    const ids = resourcesOf(life).map((row) => row.id)
    expect(ids).toContain(CLERIC_CHANNEL_DIVINITY_ID)
    expect(ids).not.toContain(CLERIC_LIGHT_WARDING_FLARE_ID)
  })
})

describe('Divine Domain choice', () => {
  it('requires a subclass at level 1 and uses the Divine Domain prompt', () => {
    const sheet = sheetForFixture(CLERIC_2014, { level: 1, subclassId: null })
    const pending = requiredPendingChoices(asSubject(sheet, CLERIC_2014), CLERIC_2014)
    expect(pending.ok).toBe(true)
    if (!pending.ok) return
    expect(pending.value.some((row) => row.choiceId === 'subclass' && row.kind === 'required-pending')).toBe(true)
    const choices = resolveChoices(asSubject(sheet, CLERIC_2014), CLERIC_2014)
    expect(choices.ok).toBe(true)
    if (!choices.ok) return
    const subclass = choices.value.find((row) => row.choiceId === 'subclass')
    expect(subclass?.prompt).toBe('Choose a Divine Domain')
    expect(subclass?.allOptionIds).toContain('cleric-light')
    expect(subclass?.allOptionIds).toContain('cleric-life')
  })

  it('blocks engine level-up until a domain is selected', () => {
    const sheet = sheetForFixture(CLERIC_2014, { level: 1, subclassId: null })
    const applied = applyEngineProgression(asSubject(sheet, CLERIC_2014), CLERIC_2014, {
      hpGained: 5,
      asiNotes: '',
      notes: '',
      date: '2026-12-17',
    })
    expect(applied.ok).toBe(false)
  })

  it('rejects an unknown domain and leaves state unchanged', () => {
    const sheet = sheetForFixture(CLERIC_2014, { level: 1, subclassId: null })
    const result = selectSubclass(asSubject(sheet, CLERIC_2014), CLERIC_2014, 'fx-cleric-life')
    expect(result.ok).toBe(false)
    expect(sheet.classes[0]?.subclassId).toBeNull()
  })

  it('stores Life Domain without granting Light Domain features', () => {
    const sheet = sheetForFixture(CLERIC_2014, { level: 5, subclassId: null })
    const chosen = selectSubclass(asSubject(sheet, CLERIC_2014), CLERIC_2014, 'cleric-life')
    expect(chosen.ok).toBe(true)
    if (!chosen.ok) return
    expect(chosen.state.classes[0]?.subclassId).toBe('cleric-life')
    const ids = featuresOf(chosen.state).map((row) => row.id)
    expect(ids).toContain('cleric-spellcasting')
    expect(ids).toContain('cleric-life-disciple')
    expect(ids).not.toContain('cleric-light-warding-flare')
    expect(viewOf(chosen.state).alwaysPreparedIds).toEqual(
      expect.arrayContaining(['bless', 'cure-wounds', 'lesser-restoration', 'spiritual-weapon']),
    )
    expect(viewOf(chosen.state).alwaysPreparedIds).not.toContain('fireball')
    expect(selectPrepared(asSubject(chosen.state, CLERIC_2014), CLERIC_2014, 'fireball').ok).toBe(false)
    expect(CLERIC_2014.subclasses.find((row) => row.id === 'cleric-life')?.implemented).toBe(true)
  })

  it('lets a Life Domain cleric drop a stored Fireball without allowing a new preparation', () => {
    const sheet = sheetForFixture(CLERIC_2014, {
      level: 5,
      subclassId: 'cleric-life',
      abilities: { wis: 18 },
    })
    const stored = { ...sheet, spellPreparationOpen: true, preparedSpellIds: ['fireball'] }
    const dropped = selectPrepared(asSubject(stored, CLERIC_2014), CLERIC_2014, 'fireball')
    expect(dropped.ok).toBe(true)
    if (!dropped.ok) return
    expect(dropped.state.preparedSpellIds ?? []).not.toContain('fireball')
    expect(selectPrepared(asSubject(dropped.state, CLERIC_2014), CLERIC_2014, 'fireball').ok).toBe(false)
  })
})

describe('ruleset isolation and unsafe definitions', () => {
  it('refuses a 2024 subject against the 2014 production Cleric', () => {
    const sheet = lightCleric(5)
    const view = spellcastingView({ state: sheet, ruleset: RULESET_2024_5E }, CLERIC_2014)
    expect(view.ok).toBe(false)
    const mixedFixture = spellcastingView({ state: sheet, ruleset: RULESET_2014_5E }, FIXTURE_CLERIC)
    expect(mixedFixture.ok).toBe(false)
  })

  it('does not use the 2024 fixture prepared table', () => {
    const sheet = lightCleric(5, { wis: 18 })
    expect(viewOf(sheet).preparation.kind).toBe('ability-plus-level')
    expect(viewOf(sheet).preparedLimit).toBe(9)
    const fixtureSnap = FIXTURE_CLERIC.spellcasting?.preparation
    expect(fixtureSnap?.kind).toBe('table')
  })
})

describe('live 2014 Cleric path is unchanged', () => {
  it('keeps Adrik on dedicated fields, live level-up, and live rest', () => {
    const adrik = createDefaultAdrik()
    expect(adrik.version).toBe(DATA_VERSION)
    expect(adrik.channelDivinity).toEqual({ max: 1, used: 0 })
    expect(adrik.wardingFlare).toEqual({ max: 4, used: 0 })
    expect(adrik.classResourceUsage).toBeUndefined()
    expect(preparedSpellLimit(adrik, RULESET_2014_5E)).toBe(9)
    expect(cantripProgression(adrik, RULESET_2014_5E)).toEqual({ kind: 'supported', limit: 4 })
    expect(cantripLimit(adrik, RULESET_2014_5E)).toBe(4)
    const preview = previewLevelUp(adrik, RULESET_2014_5E)
    expect(preview?.automatedClass).toBe('cleric')
    expect(preview?.channelMax).toBe(2)
    expect(preview?.flareMax).toBe(4)
    expect(preview?.spellSlots[3].max).toBe(3)
    const next = applyLevelUp(adrik, { hpGained: 8, asiNotes: '', notes: 'Confirmed', date: '2026-12-17' }, RULESET_2014_5E)
    expect(next.identity.level).toBe(6)
    expect(next.channelDivinity.max).toBe(2)
    expect(next.wardingFlare.max).toBe(4)
    expect(next.classResourceUsage).toBeUndefined()
    adrik.channelDivinity.used = 1
    adrik.wardingFlare.used = 2
    expect(applyShortRest(adrik).channelDivinity.used).toBe(0)
    expect(applyShortRest(adrik).wardingFlare.used).toBe(2)
    expect(applyLongRest(adrik, true, true, RULESET_2014_5E).wardingFlare.used).toBe(0)
  })

  it('does not write dedicated Channel or Flare when the production engine spends resources on an Adrik-shaped sheet', () => {
    const adrik = createDefaultAdrik()
    const spent = mustSpend(adrik, CLERIC_CHANNEL_DIVINITY_ID)
    expect(spent.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(1)
    expect(spent.channelDivinity).toEqual({ max: 1, used: 0 })
    expect(spent.wardingFlare).toEqual({ max: 4, used: 0 })
    const flare = mustSpend(spent, CLERIC_LIGHT_WARDING_FLARE_ID)
    expect(flare.classResourceUsage?.[CLERIC_LIGHT_WARDING_FLARE_ID]?.used).toBe(1)
    expect(flare.wardingFlare.used).toBe(0)
    const restored = restoreClassResource(asSubject(flare, CLERIC_2014), CLERIC_2014, CLERIC_CHANNEL_DIVINITY_ID)
    expect(restored.ok).toBe(true)
    if (!restored.ok) return
    expect(restored.state.channelDivinity.used).toBe(0)
    expect(restored.state.classResourceUsage?.[CLERIC_CHANNEL_DIVINITY_ID]?.used).toBe(0)
  })
})
