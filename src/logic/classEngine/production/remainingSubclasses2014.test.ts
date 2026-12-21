import { describe, expect, it } from 'vitest'
import { subclassDefinition } from '../../../data/classCatalog.ts'
import { isSpellOnList, librarySpellById } from '../../../data/spellLibrary.ts'
import { RULESET_2014_5E } from '../../../types.ts'
import type { CharacterState } from '../../../types.ts'
import {
    asSubject,
    BARBARIAN_2014,
    BARD_2014,
    CLERIC_2014,
  DRUID_2014,
  engineReadiness,
  FIGHTER_2014,
  learnKnownSpell,
  magicalSecretsBudget,
  moonWildShapeCrAt,
  MONK_2014,
  PALADIN_2014,
  productionClassDefinitions,
  RANGER_2014,
  requiredPendingChoices,
  resolveChoices,
  resolveFeatures,
  ROGUE_2014,
  scalingReadoutsFromFeatures,
  selectCantrip,
  selectChoice,
  selectKnownSpell,
  sheetForFixture,
  spellcastingView,
} from '../index.ts'

const PHB_SUBCLASS_COUNTS: Record<string, number> = {
  barbarian: 2,
  bard: 2,
  cleric: 7,
  druid: 2,
  fighter: 3,
  monk: 3,
  paladin: 3,
  ranger: 2,
  rogue: 3,
  sorcerer: 2,
  warlock: 3,
  wizard: 8,
}

function featuresOf(definition: Parameters<typeof resolveFeatures>[1], state: CharacterState) {
  const result = resolveFeatures(asSubject(state, definition), definition)
  expect(result.ok, result.ok ? '' : result.errors.join('; ')).toBe(true)
  return result.ok ? result.value : []
}

describe('complete 2014 PHB class system', () => {
  it('registers twelve production classes and forty implemented PHB subclasses', () => {
    const production = productionClassDefinitions(RULESET_2014_5E)
    expect(production).toHaveLength(12)
    let subclassCount = 0
    for (const definition of production) {
      const ready = engineReadiness(definition)
      expect(ready.ok, `${definition.id}: ${ready.ok ? '' : ready.errors.join('; ')}`).toBe(true)
      expect(definition.subclasses).toHaveLength(PHB_SUBCLASS_COUNTS[definition.id] ?? -1)
      for (const subclass of definition.subclasses) {
        expect(subclass.implemented, subclass.id).toBe(true)
        expect(subclassDefinition(definition.id, subclass.id, RULESET_2014_5E)?.implemented).toBe(true)
        subclassCount += 1
      }
    }
    expect(subclassCount).toBe(40)
  })
})

describe('remaining domains, oaths, and martial subclasses', () => {
  it('prepares Life Domain spells and does not grant Light Domain Warding Flare', () => {
    const sheet = sheetForFixture(CLERIC_2014, {
      level: 5,
      subclassId: 'cleric-life',
      choices: { 'cleric-class-skills': ['insight', 'religion'] },
    })
    const ids = featuresOf(CLERIC_2014, sheet).map((row) => row.id)
    expect(ids).toContain('cleric-life-disciple')
    expect(ids).not.toContain('cleric-light-warding-flare')
    const view = spellcastingView(asSubject(sheet, CLERIC_2014), CLERIC_2014)
    expect(view.ok && view.value.kind === 'caster' && view.value.alwaysPreparedIds).toEqual(
      expect.arrayContaining(['bless', 'cure-wounds', 'revivify']),
    )
  })

  it('requires a Nature Domain druid cantrip and skill', () => {
    const sheet = sheetForFixture(CLERIC_2014, {
      level: 1,
      subclassId: 'cleric-nature',
      choices: { 'cleric-class-skills': ['insight', 'religion'] },
    })
    const pending = requiredPendingChoices(asSubject(sheet, CLERIC_2014), CLERIC_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'cleric-nature-acolyte')).toBe(true)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'cleric-nature-cantrip')).toBe(true)
    const cantrip = selectChoice(asSubject(sheet, CLERIC_2014), CLERIC_2014, 'cleric-nature-cantrip', ['shillelagh'])
    expect(cantrip.ok).toBe(true)
    if (!cantrip.ok) return
    const view = spellcastingView(asSubject(cantrip.state, CLERIC_2014), CLERIC_2014)
    expect(view.ok && view.value.kind === 'caster' && view.value.grantedCantripIds).toEqual(['shillelagh'])
  })

  it('grants Ancients oath spells as always prepared', () => {
    const sheet = sheetForFixture(PALADIN_2014, {
      level: 5,
      subclassId: 'paladin-ancients',
      choices: {
        'paladin-class-skills': ['athletics', 'persuasion'],
        'paladin-fighting-style': ['defense'],
      },
    })
    const view = spellcastingView(asSubject(sheet, PALADIN_2014), PALADIN_2014)
    expect(view.ok && view.value.kind === 'caster' && view.value.alwaysPreparedIds).toEqual(
      expect.arrayContaining(['ensnaring-strike', 'speak-with-animals', 'moonbeam', 'misty-step']),
    )
  })

  it('gives Champion Improved Critical at 3 and a second Fighting Style at 10', () => {
    const sheet = sheetForFixture(FIGHTER_2014, {
      level: 10,
      subclassId: 'fighter-champion',
      choices: {
        'fighter-class-skills': ['athletics', 'perception'],
        'fighter-fighting-style': ['defense'],
      },
    })
    const ids = featuresOf(FIGHTER_2014, sheet).map((row) => row.id)
    expect(ids).toContain('fighter-champion-improved-critical')
    expect(ids).toContain('fighter-champion-additional-fighting-style')
    const pending = requiredPendingChoices(asSubject(sheet, FIGHTER_2014), FIGHTER_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'fighter-champion-additional-fighting-style')).toBe(
      true,
    )
    const second = selectChoice(asSubject(sheet, FIGHTER_2014), FIGHTER_2014, 'fighter-champion-additional-fighting-style', [
      'archery',
    ])
    expect(second.ok).toBe(true)
    const choices = resolveChoices(asSubject(sheet, FIGHTER_2014), FIGHTER_2014)
    expect(choices.ok).toBe(true)
    if (!choices.ok) return
    const extra = choices.value.find((row) => row.featureId === 'fighter-champion-additional-fighting-style')
    expect(extra?.eligibleOptionIds).not.toContain('defense')
    expect(extra?.eligibleOptionIds).toContain('archery')
    const duplicate = selectChoice(
      asSubject(sheet, FIGHTER_2014),
      FIGHTER_2014,
      'fighter-champion-additional-fighting-style',
      ['defense'],
    )
    expect(duplicate.ok).toBe(false)
  })

  it('overlays Eldritch Knight third-caster slots and school restriction', () => {
    const sheet = sheetForFixture(FIGHTER_2014, {
      level: 3,
      subclassId: 'fighter-eldritch-knight',
      choices: {
        'fighter-class-skills': ['athletics', 'perception'],
        'fighter-fighting-style': ['defense'],
      },
    })
    const view = spellcastingView(asSubject(sheet, FIGHTER_2014), FIGHTER_2014)
    expect(view.ok, view.ok ? '' : view.errors.join('; ')).toBe(true)
    if (!view.ok || view.value.kind !== 'caster') return
    expect(view.value.slotProgression).toBe('third')
    expect(view.value.listId).toBe('wizard')
    expect(view.value.ability).toBe('int')
    expect(view.value.cantripLimit).toBe(2)
    expect(view.value.spellsKnownLimit).toBe(3)
    expect(view.value.slotMaxes?.[0]).toBe(2)
    const shield = learnKnownSpell(asSubject(sheet, FIGHTER_2014), FIGHTER_2014, 'shield')
    expect(shield.ok).toBe(true)
    if (!shield.ok) return
    const missile = learnKnownSpell(asSubject(shield.state, FIGHTER_2014), FIGHTER_2014, 'magic-missile')
    expect(missile.ok).toBe(true)
    if (!missile.ok) return
    expect(isSpellOnList('wizard', 'charm-person')).toBe(true)
    const charm = learnKnownSpell(asSubject(missile.state, FIGHTER_2014), FIGHTER_2014, 'charm-person')
    expect(charm.ok).toBe(true)
    if (!charm.ok) return
    const four = {
      ...charm.state,
      identity: { ...charm.state.identity, level: 4 },
      classes: charm.state.classes.map((row, index) => (index === 0 ? { ...row, levels: 4 } : row)),
    }
    const secondAny = learnKnownSpell(asSubject(four, FIGHTER_2014), FIGHTER_2014, 'sleep')
    expect(secondAny.ok).toBe(false)
    const school = learnKnownSpell(asSubject(four, FIGHTER_2014), FIGHTER_2014, 'thunderwave')
    expect(school.ok).toBe(true)
  })

  it('keeps Eldritch Knight cantrips at 3 from 10th through 20th', () => {
    for (const level of [10, 19, 20] as const) {
      const sheet = sheetForFixture(FIGHTER_2014, {
        level,
        subclassId: 'fighter-eldritch-knight',
        choices: {
          'fighter-class-skills': ['athletics', 'perception'],
          'fighter-fighting-style': ['defense'],
        },
      })
      const view = spellcastingView(asSubject(sheet, FIGHTER_2014), FIGHTER_2014)
      expect(view.ok && view.value.kind === 'caster').toBe(true)
      if (!view.ok || view.value.kind !== 'caster') return
      expect(view.value.cantripLimit, `EK cantrips at ${level}`).toBe(3)
    }
  })

  it('grants Arcane Trickster mage hand and Enchantment/Illusion restriction', () => {
    const sheet = sheetForFixture(ROGUE_2014, {
      level: 3,
      subclassId: 'rogue-arcane-trickster',
      choices: {
        'rogue-class-skills': ['stealth', 'perception', 'acrobatics', 'sleight-of-hand'],
        'rogue-expertise': ['stealth', 'perception'],
      },
    })
    const view = spellcastingView(asSubject(sheet, ROGUE_2014), ROGUE_2014)
    expect(view.ok && view.value.kind === 'caster').toBe(true)
    if (!view.ok || view.value.kind !== 'caster') return
    expect(view.value.grantedCantripIds).toContain('mage-hand')
    expect(view.value.cantripLimit).toBe(2)
    const silent = selectKnownSpell(asSubject(sheet, ROGUE_2014), ROGUE_2014, 'silent-image')
    expect(silent.ok).toBe(true)
    if (!silent.ok) return
    const charm = selectKnownSpell(asSubject(silent.state, ROGUE_2014), ROGUE_2014, 'charm-person')
    expect(charm.ok).toBe(true)
    if (!charm.ok) return
    const missile = selectKnownSpell(asSubject(charm.state, ROGUE_2014), ROGUE_2014, 'magic-missile')
    expect(missile.ok).toBe(true)
    if (!missile.ok) return
    const four = {
      ...missile.state,
      identity: { ...missile.state.identity, level: 4 },
      classes: missile.state.classes.map((row, index) => (index === 0 ? { ...row, levels: 4 } : row)),
    }
    const secondAny = selectKnownSpell(asSubject(four, ROGUE_2014), ROGUE_2014, 'burning-hands')
    expect(secondAny.ok).toBe(false)
    const extra = selectCantrip(asSubject(sheet, ROGUE_2014), ROGUE_2014, 'prestidigitation')
    expect(extra.ok).toBe(true)
  })

  it('adds Lore extra Magical Secrets at 6 without reducing the ordinary known table', () => {
    const lore = sheetForFixture(BARD_2014, {
      level: 6,
      subclassId: 'bard-lore',
      choices: { 'bard-class-skills': ['performance', 'persuasion', 'insight'] },
    })
    const budget = magicalSecretsBudget(lore, BARD_2014, 6)
    expect(budget.limit).toBe(2)
    expect(budget.tableIncluded).toBe(0)
    const ids = featuresOf(BARD_2014, lore).map((row) => row.id)
    expect(ids).toContain('bard-lore-cutting-words')
    expect(ids).not.toContain('bard-valor-combat-inspiration')
  })

  it('raises Moon wild shape CR above Land and requires Beast Master companion choice', () => {
    expect(moonWildShapeCrAt(2)).toBe('1')
    expect(moonWildShapeCrAt(6)).toBe('2')
    expect(moonWildShapeCrAt(18)).toBe('6')
    const moon = sheetForFixture(DRUID_2014, {
      level: 6,
      subclassId: 'druid-moon',
      choices: { 'druid-class-skills': ['nature', 'survival'] },
    })
    expect(featuresOf(DRUID_2014, moon).map((row) => row.id)).toContain('druid-moon-circle-forms')
    const beast = sheetForFixture(RANGER_2014, {
      level: 3,
      subclassId: 'ranger-beast-master',
      choices: {
        'ranger-class-skills': ['stealth', 'perception', 'survival'],
        'ranger-favored-enemy': ['beasts'],
        'ranger-natural-explorer': ['forest'],
        'ranger-fighting-style': ['archery'],
      },
    })
    const pending = requiredPendingChoices(asSubject(beast, RANGER_2014), RANGER_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'ranger-bm-companion')).toBe(true)
    const chosen = selectChoice(asSubject(beast, RANGER_2014), RANGER_2014, 'ranger-bm-companion', ['wolf'])
    expect(chosen.ok).toBe(true)

    const land = sheetForFixture(DRUID_2014, {
      level: 6,
      subclassId: 'druid-land',
      choices: {
        'druid-class-skills': ['nature', 'survival'],
        'druid-land-bonus-cantrip': ['produce-flame'],
        'druid-land-circle-spells': ['forest'],
      },
    })
    const landReadout = scalingReadoutsFromFeatures(featuresOf(DRUID_2014, land), 6).find(
      (row) => row.id === 'druid-wild-shape',
    )
    const moonReadout = scalingReadoutsFromFeatures(featuresOf(DRUID_2014, moon), 6).find(
      (row) => row.id === 'druid-wild-shape',
    )
    expect(landReadout?.value).toBe('CR 1/2')
    expect(landReadout?.note).not.toMatch(/Circle of the Moon/)
    expect(moonReadout?.value).toBe('CR 2')
    expect(moonReadout?.note).toMatch(/Circle of the Moon/)
    expect(moonReadout?.note).toMatch(/Swimming speeds are permitted/)
  })

  it('allows 2014 Beast Master companions with a fly speed', () => {
    const companion = RANGER_2014.subclasses
      .find((row) => row.id === 'ranger-beast-master')
      ?.features.find((row) => row.id === 'ranger-bm-companion')
    expect(companion?.description).not.toMatch(/no fly speed/)
    expect(companion?.choice?.options.map((row) => row.id)).toEqual(
      expect.arrayContaining(['wolf', 'hawk', 'other-cr-quarter']),
    )
    expect(companion?.choice?.options.find((row) => row.id === 'other-cr-quarter')?.name).not.toMatch(/no fly speed/)
    const beast = sheetForFixture(RANGER_2014, {
      level: 3,
      subclassId: 'ranger-beast-master',
      choices: {
        'ranger-class-skills': ['stealth', 'perception', 'survival'],
        'ranger-favored-enemy': ['beasts'],
        'ranger-natural-explorer': ['forest'],
        'ranger-fighting-style': ['archery'],
      },
    })
    const hawk = selectChoice(asSubject(beast, RANGER_2014), RANGER_2014, 'ranger-bm-companion', ['hawk'])
    expect(hawk.ok, hawk.ok ? '' : hawk.errors.join('; ')).toBe(true)
  })

  it('requires Totem Spirit and Four Elements discipline picks', () => {
    const totem = sheetForFixture(BARBARIAN_2014, {
      level: 3,
      subclassId: 'barbarian-totem',
      choices: { 'barbarian-class-skills': ['athletics', 'survival'] },
    })
    const pending = requiredPendingChoices(asSubject(totem, BARBARIAN_2014), BARBARIAN_2014)
    expect(pending.ok && pending.value.some((row) => row.featureId === 'barbarian-totem-spirit')).toBe(true)
    const elements = sheetForFixture(MONK_2014, {
      level: 3,
      subclassId: 'monk-four-elements',
      choices: { 'monk-class-skills': ['acrobatics', 'stealth'] },
    })
    const elementPending = requiredPendingChoices(asSubject(elements, MONK_2014), MONK_2014)
    expect(elementPending.ok && elementPending.value.some((row) => row.featureId === 'monk-four-elements-disciplines')).toBe(
      true,
    )
    const pick = selectChoice(asSubject(elements, MONK_2014), MONK_2014, 'monk-four-elements-disciplines', [
      'water-whip',
    ])
    expect(pick.ok).toBe(true)
  })

  it('grants Totem Warrior Spirit Seeker at 3rd level only, and not to Berserker', () => {
    const totem3 = sheetForFixture(BARBARIAN_2014, {
      level: 3,
      subclassId: 'barbarian-totem',
      choices: { 'barbarian-class-skills': ['athletics', 'survival'], 'barbarian-totem-spirit': ['bear'] },
    })
    const seeker = featuresOf(BARBARIAN_2014, totem3).find((row) => row.id === 'barbarian-totem-spirit-seeker')
    expect(seeker).toBeDefined()
    expect(seeker?.level).toBe(3)
    expect(seeker?.description).toMatch(/beast sense/i)
    expect(seeker?.description).toMatch(/speak with animals/i)
    const totem2 = sheetForFixture(BARBARIAN_2014, {
      level: 2,
      subclassId: 'barbarian-totem',
      choices: { 'barbarian-class-skills': ['athletics', 'survival'] },
    })
    expect(featuresOf(BARBARIAN_2014, totem2).some((row) => row.id === 'barbarian-totem-spirit-seeker')).toBe(false)
    const berserker3 = sheetForFixture(BARBARIAN_2014, {
      level: 3,
      subclassId: 'barbarian-berserker',
      choices: { 'barbarian-class-skills': ['athletics', 'survival'] },
    })
    expect(featuresOf(BARBARIAN_2014, berserker3).some((row) => row.id === 'barbarian-totem-spirit-seeker')).toBe(
      false,
    )
  })

  it('grants Life, Nature, Tempest, and War Domain 1st-level Bonus Proficiencies without leaking to other domains', () => {
    const life = featuresOf(
      CLERIC_2014,
      sheetForFixture(CLERIC_2014, {
        level: 1,
        subclassId: 'cleric-life',
        choices: { 'cleric-class-skills': ['insight', 'religion'] },
      }),
    )
    expect(
      life
        .find((row) => row.id === 'cleric-life-bonus-proficiency')
        ?.mechanics.some((m) => m.mechanicId === 'grant-armor-training' && Array.isArray(m.params?.kinds) && m.params.kinds.includes('heavy')),
    ).toBe(true)

    const nature = featuresOf(
      CLERIC_2014,
      sheetForFixture(CLERIC_2014, {
        level: 1,
        subclassId: 'cleric-nature',
        choices: {
          'cleric-class-skills': ['insight', 'religion'],
          'cleric-nature-acolyte': ['nature'],
          'cleric-nature-cantrip': ['shillelagh'],
        },
      }),
    )
    expect(
      nature
        .find((row) => row.id === 'cleric-nature-bonus-proficiency')
        ?.mechanics.some((m) => m.mechanicId === 'grant-armor-training' && Array.isArray(m.params?.kinds) && m.params.kinds.includes('heavy')),
    ).toBe(true)

    for (const [subclassId, featureId] of [
      ['cleric-tempest', 'cleric-tempest-bonus-proficiencies'],
      ['cleric-war', 'cleric-war-bonus-proficiencies'],
    ] as const) {
      const domainFeatures = featuresOf(
        CLERIC_2014,
        sheetForFixture(CLERIC_2014, {
          level: 1,
          subclassId,
          choices: { 'cleric-class-skills': ['insight', 'religion'] },
        }),
      )
      const bonus = domainFeatures.find((row) => row.id === featureId)
      expect(
        bonus?.mechanics.some(
          (m) => m.mechanicId === 'grant-armor-training' && Array.isArray(m.params?.kinds) && m.params.kinds.includes('heavy'),
        ),
      ).toBe(true)
      expect(
        bonus?.mechanics.some(
          (m) =>
            m.mechanicId === 'grant-proficiency' &&
            Array.isArray(m.params?.proficiencies) &&
            m.params.proficiencies.includes('martial-weapons'),
        ),
      ).toBe(true)
    }

    for (const subclassId of ['cleric-light', 'cleric-knowledge', 'cleric-trickery'] as const) {
      const other = featuresOf(
        CLERIC_2014,
        sheetForFixture(CLERIC_2014, {
          level: 1,
          subclassId,
          choices: { 'cleric-class-skills': ['insight', 'religion'] },
        }),
      )
      expect(other.some((row) => row.id.includes('bonus-proficienc'))).toBe(false)
    }
  })

  it('grants Assassin disguise kit and poisoner kit proficiencies at 3rd level and not to Thief', () => {
    const assassin = featuresOf(
      ROGUE_2014,
      sheetForFixture(ROGUE_2014, {
        level: 3,
        subclassId: 'rogue-assassin',
        choices: { 'rogue-class-skills': ['stealth', 'deception', 'perception', 'acrobatics'] },
      }),
    )
    const tools = assassin.find((row) => row.id === 'rogue-assassin-tools')
    expect(
      tools?.mechanics.some(
        (m) =>
          m.mechanicId === 'grant-proficiency' &&
          Array.isArray(m.params?.proficiencies) &&
          m.params.proficiencies.includes('disguise-kit') &&
          m.params.proficiencies.includes('poisoners-kit'),
      ),
    ).toBe(true)
    const thief = featuresOf(
      ROGUE_2014,
      sheetForFixture(ROGUE_2014, {
        level: 3,
        subclassId: 'rogue-thief',
        choices: { 'rogue-class-skills': ['stealth', 'deception', 'perception', 'acrobatics'] },
      }),
    )
    expect(thief.some((row) => row.id === 'rogue-assassin-tools')).toBe(false)
  })

  it('keeps Four Elements River of Hungry Flame gated at 17th level (2014 PHB)', () => {
    const monk11 = sheetForFixture(MONK_2014, {
      level: 11,
      subclassId: 'monk-four-elements',
      choices: { 'monk-class-skills': ['acrobatics', 'stealth'], 'monk-tools': ['flute'] },
    })
    const choices11 = resolveChoices(asSubject(monk11, MONK_2014), MONK_2014)
    expect(choices11.ok).toBe(true)
    if (!choices11.ok) return
    const disc11 = choices11.value.find((row) => row.featureId === 'monk-four-elements-disciplines')
    expect(disc11?.eligibleOptionIds).toEqual(
      expect.arrayContaining(['flames-of-the-phoenix', 'mist-stance', 'ride-the-wind']),
    )
    expect(disc11?.eligibleOptionIds).not.toContain('river-of-hungry-flame')

    const monk17 = sheetForFixture(MONK_2014, {
      level: 17,
      subclassId: 'monk-four-elements',
      choices: { 'monk-class-skills': ['acrobatics', 'stealth'], 'monk-tools': ['flute'] },
    })
    const choices17 = resolveChoices(asSubject(monk17, MONK_2014), MONK_2014)
    expect(choices17.ok).toBe(true)
    if (!choices17.ok) return
    const disc17 = choices17.value.find((row) => row.featureId === 'monk-four-elements-disciplines')
    expect(disc17?.eligibleOptionIds).toContain('river-of-hungry-flame')
  })

  it('exposes Way of Shadow minor illusion on spellcastingView without adding a Spellcasting system', () => {
    const shadow3 = sheetForFixture(MONK_2014, {
      level: 3,
      subclassId: 'monk-shadow',
      choices: { 'monk-class-skills': ['acrobatics', 'stealth'], 'monk-tools': ['flute'] },
    })
    const view3 = spellcastingView(asSubject(shadow3, MONK_2014), MONK_2014)
    expect(view3.ok).toBe(true)
    if (!view3.ok) return
    expect(view3.value.kind).toBe('none')
    expect(view3.value.grantedCantripIds).toEqual(['minor-illusion'])

    const shadow2 = sheetForFixture(MONK_2014, {
      level: 2,
      subclassId: 'monk-shadow',
      choices: { 'monk-class-skills': ['acrobatics', 'stealth'], 'monk-tools': ['flute'] },
    })
    const view2 = spellcastingView(asSubject(shadow2, MONK_2014), MONK_2014)
    expect(view2.ok && view2.value.kind === 'none' && (view2.value.grantedCantripIds ?? []).length === 0).toBe(true)

    const openHand = sheetForFixture(MONK_2014, {
      level: 3,
      subclassId: 'monk-open-hand',
      choices: { 'monk-class-skills': ['acrobatics', 'stealth'], 'monk-tools': ['flute'] },
    })
    const viewOpen = spellcastingView(asSubject(openHand, MONK_2014), MONK_2014)
    expect(viewOpen.ok && viewOpen.value.kind === 'none' && (viewOpen.value.grantedCantripIds ?? []).length === 0).toBe(
      true,
    )
  })
  it('resolves every spell explicitly granted by every 2014 class and subclass feature', () => {
    const grantedSpellIds = new Set<string>()
    const visit = (value: unknown): void => {
      if (Array.isArray(value)) {
        value.forEach(visit)
        return
      }
      if (!value || typeof value !== 'object') return
      const record = value as Record<string, unknown>
      if (typeof record.spellId === 'string' && record.spellId.trim()) {
        grantedSpellIds.add(record.spellId)
      }
      Object.values(record).forEach(visit)
    }

    productionClassDefinitions(RULESET_2014_5E).forEach(visit)
    expect(grantedSpellIds.size).toBeGreaterThan(0)
    const unresolved = [...grantedSpellIds].filter((id) => !librarySpellById(id))
    expect(unresolved).toEqual([])
  })

})
